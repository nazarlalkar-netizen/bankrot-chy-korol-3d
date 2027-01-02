import {
  WHEEL_SECTORS,
  HOST_CHALLENGES,
  ROAST_STAMPS,
  BOT_PROVOKE_LINES,
  DEFAULT_GAME_RULES,
  DEFAULT_SCORING,
  DEFAULT_GIFT_TIERS,
  normalizeGiftTiers,
  resolveGiftPresetForCoins,
  MEME_OVERLAY_TYPES,
  SIM_BOTS,
  getPlayerTitle,
  getPlayerTitleBadge,
  normalizeWordGuess,
  parseChatAttempt,
  getDiceBearAvatar,
} from '../data/gameConstants.js';
import { scoreCommentForRoast, buildContextualBotLine } from '../ai/aiDirector.js';

const SEEN_WORDS_STORAGE_KEY = 'bankrot_korol_seen_words_v3';
const MAX_QUEUE_LENGTH = 12;
const RECENT_EVENTS_LIMIT = 50;
const COMBO_WINDOW_MS = 3000;
const QUIET_CPM_THRESHOLD = 12;
const CROWD_CPM_THRESHOLD = 40;

const SIM_BOT_IDS = new Set(SIM_BOTS.map((b) => String(b.uniqueId).toLowerCase()));

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function loadSeenWordIds() {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(SEEN_WORDS_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

function persistSeenWordIds(set) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SEEN_WORDS_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore quota issues
  }
}

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export class GameEngineCore {
  constructor(
    wordsList,
    {
      onChange,
      onSfx,
      onLetterMeme,
      onMemeAuto,
      onMemeOverlay,
      onBotSpeak,
      onBotStop,
      onRoast,
      onLikeExplosion,
      onGiftAlert,
    } = {}
  ) {
    this.allWords = wordsList;
    this.onChange = onChange || (() => {});
    this.onSfx = onSfx || (() => {});
    this.onLetterMeme = onLetterMeme || (() => {});
    this.onMemeAuto = onMemeAuto || (() => {});
    this.onMemeOverlay = onMemeOverlay || (() => {});
    this.onBotSpeak = onBotSpeak || (() => {});
    this.onBotStop = onBotStop || (() => {});
    this.onRoast = onRoast || (() => {});
    this.onLikeExplosion = onLikeExplosion || (() => {});
    this.onGiftAlert = onGiftAlert || (() => {});

    this.activeCategoryFilter = 'ALL';
    this.seenWordIds = loadSeenWordIds();
    this.deck = [];
    this.roundNumber = 0;
    this.currentWord = null;
    this.revealedMask = [];
    this.usedLetters = new Set();
    this.usedWrongLetters = new Set();
    this.hint1Visible = false;
    this.hint2Visible = false;
    this.donorName = '';
    this.roundStatus = 'playing'; // 'playing' | 'won' | 'timeout'
    this.roundWonAt = 0;

    this.players = new Map(); // uniqueId -> { uniqueId, nickname, avatar, score, hasShield, isKing, streak, lastActiveAt, afkWarning, afkWarnedAt }
    this.playerWordAttempts = new Map(); // uniqueId -> attempts used in current round
    this.playerLetterAttempts = new Map(); // uniqueId -> attempts used in current round
    this.playerCooldowns = new Map(); // uniqueId -> last letter timestamp
    this.playerRepeatOpenCount = new Map(); // uniqueId -> count of repeated hits on already-open letters
    this.lastWinnerId = null;
    this.lastTop1Id = null;
    this.afkCheckCounter = 0;

    this.letterWave = {
      secondsLeft: DEFAULT_GAME_RULES.waveDurationSec,
      duration: DEFAULT_GAME_RULES.waveDurationSec,
      paused: false,
      counts: new Map(), // letter -> { count, firstVoter }
      voters: new Map(), // uniqueId -> Set<letter>
      lastResult: null,
    };
    this.lastWaveTickAt = Date.now();

    // Adaptive CPM & Retention states
    this.commentTimestamps = [];
    this.cpm = 0;
    this.trafficMode = 'normal'; // 'quiet' | 'normal' | 'crowd'
    this.lastChatAt = Date.now();
    this.lastBotProvokeAt = 0;
    this.lastAntiSilenceAt = 0;

    // AI Director & v6 autonomous showrunner states
    this.roundElapsedSec = 0;
    this.roundStagnationSec = 0;
    this.wrongStreak = 0;
    this.lastMissTs = 0;
    this.lastMascotGiftTs = 0;
    this.lastMascotBankruptTs = 0;
    this.lastAutoMemeAt = 0;
    this.lastAutopilotSpeakAt = 0;
    this.roundIntroSpoken = false;
    this.roundJokeSpoken = false;
    this.recentBotHistory = [];
    this.botSpeechBusyUntil = 0;

    this.hypeUntil = 0;
    this.hypeCooldownUntil = 0;

    this.blitzActive = false;
    this.blitzSecondsLeft = 0;
    this.blitzMultiplier = 2;
    this.roundBonusMultiplier = 1;
    this.turboChallenge = null; // { id, reward, endsAt, byNickname, text }

    // v6 Round Bomb (75s) & Donate Fever x2 (45s every 3 rounds)
    this.bombTotalSec = DEFAULT_GAME_RULES.bombSeconds || 75;
    this.bombSecondsLeft = this.bombTotalSec;
    this.feverActive = false;
    this.feverSecondsLeft = 0;

    this.likeMeter = {
      current: 0,
      customTarget: DEFAULT_GAME_RULES.likeGoal || 10000,
      overflows: 0,
      lastChargeAt: 0,
    };

    // DJ queue & 90s donor chat capture windows
    this.djWindows = new Map(); // uniqueId -> { uniqueId, nickname, avatar, expiresAt, giftName }
    this.djQueue = []; // [{ id, uniqueId, nickname, avatar, trackTitle, status, createdAt, giftName }]
    this.activeDjTrack = null; // { id, uniqueId, nickname, avatar, trackTitle, startedAt }

    // VIP 4-digit PINs & pending secret word/topic requests
    this.vipInvites = new Map(); // pin -> { pin, uniqueId, nickname, avatar, giftName, createdAt, expiresAt, used }
    this.pendingVipRequests = []; // [{ id, pin, uniqueId, nickname, avatar, mode, wordSecret, text, clue, category, createdAt, status }]

    this.activeRoast = null;
    this.activeGiftAlert = null;
    this.activeVipNotice = null;
    this.activeAutoToast = null;
    this.activeMemeOverlay = null;
    this.lastMemeOverlayAt = 0;
    this.activeMemberWelcome = null;
    this.lastMemberWelcomeAt = 0;
    this.recentWelcomedMembers = new Map();
    this.giftComboBuffers = new Map(); // uniqueId -> { user, unitDiamonds, repeatCount, diamondCount, giftName, timer }

    this.eventQueue = [];
    this.activeEvent = null;
    this.activeEventSpinResolved = false;
    this.isSpinning = false;
    this.blackBoxActive = false;
    this.spinStartedAt = 0;

    this.currentSpinner = null;
    this.kingOfStream = null;
    this.recentEvents = [];

    this.settings = {
      cameraSlotEnabled: false,
      autoNextRound: DEFAULT_GAME_RULES.autoNextRound,
      letterMemesEnabled: true,
      musicEnabled: true,
      musicPreset: 'auto', // 'auto' | 'show' | 'drive' | 'tension'
      botEnabled: true,
      botSoundEnabled: true,
      botVoicePreset: 'announcer',
      aiMode: 'copilot', // 'off' | 'copilot' | 'autopilot'
      aiConfig: {
        hint1AfterSec: 35,
        hint2AfterSec: 65,
        autoBlitzEvery5: true,
      },
      botEvents: {
        win: true,
        gift: true,
        bankrupt: true,
        quiet: true,
      },
      gameRules: { ...DEFAULT_GAME_RULES },
      scoring: { ...DEFAULT_SCORING },
      giftTiers: normalizeGiftTiers(DEFAULT_GIFT_TIERS, DEFAULT_SCORING),
    };

    this.simStatus = {
      running: false,
      intensity: 5,
      profile: 'normal', // 'quiet' | 'normal' | 'crowd'
    };

    this.tiktokStatus = {
      state: 'disconnected', // 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'
      username: '',
      viewerCount: 0,
      error: null,
      lastTikTokEventAt: 0,
      commentsCount: 0,
      giftsCount: 0,
      likesCount: 0,
      reconnectAttempt: 0,
    };

    this.nextRoundTimer = null;
    this._emitTimer = null;
    this._lastEmitAt = 0;

    this._startNewRound(null, false);
  }

  _refillDeck() {
    const pool =
      this.activeCategoryFilter === 'ALL'
        ? this.allWords
        : this.allWords.filter((w) => w.category === this.activeCategoryFilter);
    const activePool = pool.length ? pool : this.allWords;

    let unseen = activePool.filter((w) => !this.seenWordIds.has(w.id));
    if (!unseen.length) {
      activePool.forEach((w) => this.seenWordIds.delete(w.id));
      persistSeenWordIds(this.seenWordIds);
      unseen = activePool;
    }
    this.deck = shuffleArray(unseen);
  }

  _ensurePlayer(user) {
    const uniqueId = String(user?.uniqueId || user?.nickname || 'guest').toLowerCase();
    const existing = this.players.get(uniqueId);
    const avatar = user?.avatar || existing?.avatar || getDiceBearAvatar(uniqueId);
    const nickname = (user?.nickname || existing?.nickname || uniqueId).slice(0, 24);
    if (existing) {
      existing.nickname = nickname;
      if (user?.avatar) existing.avatar = user.avatar;
      return existing;
    }
    const now = Date.now();
    const created = {
      uniqueId,
      nickname,
      avatar,
      score: 0,
      hasShield: false,
      isKing: false,
      streak: 0,
      lastActiveAt: now,
      afkWarning: false,
      afkWarnedAt: 0,
    };
    this.players.set(uniqueId, created);
    return created;
  }

  _touchPlayerActivity(player, now = Date.now()) {
    if (!player) return;
    player.lastActiveAt = now;
    player.afkWarning = false;
    player.afkWarnedAt = 0;
  }

  _addFeed(item) {
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ts: Date.now(),
      ...item,
    };
    this.recentEvents.unshift(entry);
    if (this.recentEvents.length > RECENT_EVENTS_LIMIT) {
      this.recentEvents.length = RECENT_EVENTS_LIMIT;
    }
    return entry;
  }

  _getSortedLeaderboard() {
    return Array.from(this.players.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 25)
      .map((p) => ({
        ...p,
        title: getPlayerTitle(p.score),
        titleBadge: getPlayerTitleBadge(p.score),
      }));
  }

  _isHypeActive(now = Date.now()) {
    return now < this.hypeUntil;
  }

  _getScoreMultiplier(now = Date.now()) {
    return Math.max(
      this.roundBonusMultiplier || 1,
      this.blitzActive ? this.blitzMultiplier || 2 : 1,
      this._isHypeActive(now) ? 2 : 1
    );
  }

  _getEffectiveLetterMode() {
    const mode = this.settings.gameRules?.letterScoringMode || 'auto';
    if (mode === 'instant') return 'instant';
    if (mode === 'wave') return 'wave';
    return this.cpm < 15 ? 'instant' : 'wave';
  }

  _getLikeTarget() {
    const raw = this.likeMeter.customTarget ?? this.settings.gameRules?.likeGoal ?? 10000;
    return clampInt(raw, 1000, 50000, 10000);
  }

  _recomputeTrafficMetrics(now = Date.now()) {
    const cutoff = now - 60000;
    while (this.commentTimestamps.length && this.commentTimestamps[0] < cutoff) {
      this.commentTimestamps.shift();
    }
    this.cpm = this.commentTimestamps.length;

    const configuredDuration = clampInt(this.settings.gameRules?.waveDurationSec, 5, 25, 12);
    this.letterWave.duration = configuredDuration;

    if (this.cpm < QUIET_CPM_THRESHOLD) {
      this.trafficMode = 'quiet';
    } else if (this.cpm >= CROWD_CPM_THRESHOLD) {
      this.trafficMode = 'crowd';
      if (now >= this.hypeCooldownUntil && !this._isHypeActive(now)) {
        this.hypeUntil = now + 30000;
        this.hypeCooldownUntil = now + 50000;
        this.onSfx('godmode');
        this._addFeed({
          type: 'system',
          nickname: 'ХАЙП-РЕЖИМ x2',
          text: `Чат розігнався до ${this.cpm} повідомлень/хв! Подвійні бали 30с! 🔥`,
        });
      }
    } else {
      this.trafficMode = 'normal';
    }

    if (this.letterWave.secondsLeft > this.letterWave.duration) {
      this.letterWave.secondsLeft = this.letterWave.duration;
    }
  }

  _getEffectiveMusicPreset(now = Date.now()) {
    const pref = this.settings.musicPreset || 'auto';
    if (pref !== 'auto' && this.settings.aiMode === 'off') return pref;
    const unrevealed = this.revealedMask.filter((v) => !v).length;
    if (this.roundStatus === 'playing' && unrevealed > 0 && unrevealed <= 2) {
      return 'tension';
    }
    if (
      this.blitzActive ||
      this.feverActive ||
      this._isHypeActive(now) ||
      this.roundBonusMultiplier >= 2 ||
      (this.turboChallenge && now < this.turboChallenge.endsAt)
    ) {
      return 'drive';
    }
    return pref !== 'auto' ? pref : 'show';
  }

  _showAutoToast(emoji, text, accent = '#FFB800', durationMs = 3600) {
    const now = Date.now();
    this.activeAutoToast = {
      id: `toast_${now}_${Math.random().toString(36).slice(2, 6)}`,
      emoji: emoji || '⚡',
      text: String(text || '').slice(0, 120),
      accent: accent || '#FFB800',
      ts: now,
      endsAt: now + durationMs,
    };
  }

  _showVipNotice({ nickname, avatar, giftName, diamondCount, title, subtitle, accent = '#FFB800', durationMs = 4500 }) {
    const now = Date.now();
    this.activeVipNotice = {
      id: `vipn_${now}_${Math.random().toString(36).slice(2, 6)}`,
      nickname,
      avatar,
      giftName,
      diamondCount,
      title,
      subtitle,
      accent,
      ts: now,
      endsAt: now + durationMs,
    };
  }

  _triggerAutoMeme({ emoji, text, accent = '#FFB800', sfxId = null, memeSlot = null, cooldownMs = 19000 }) {
    if (this.settings.gameRules?.autoMemesEnabled === false) return false;
    const now = Date.now();
    if (now - this.lastAutoMemeAt < cooldownMs) return false;
    this.lastAutoMemeAt = now;
    if (text) {
      this._showAutoToast(emoji, text, accent, 3800);
    }
    if (memeSlot) {
      this.onMemeAuto(memeSlot);
    } else if (sfxId) {
      this.onSfx(sfxId);
    }
    return true;
  }

  triggerMemeOverlay(memeId, { player = null, targetPlayer = null, customText = '', force = false } = {}) {
    if (!force && this.settings.gameRules?.memeOverlaysEnabled === false) return null;
    const now = Date.now();
    if (!force && now - this.lastMemeOverlayAt < 4500) return null;

    const meta = MEME_OVERLAY_TYPES.find((m) => m.id === memeId) || MEME_OVERLAY_TYPES[0];
    const resolvedPlayer = player
      ? {
          uniqueId: player.uniqueId,
          nickname: String(player.nickname || 'Гравець').slice(0, 20),
          avatar: player.avatar || getDiceBearAvatar(player.uniqueId || 'player'),
          score: Number(player.score || 0),
        }
      : this._getSortedLeaderboard()[0] || null;
    const resolvedTarget = targetPlayer
      ? {
          uniqueId: targetPlayer.uniqueId,
          nickname: String(targetPlayer.nickname || 'Суперник').slice(0, 20),
          avatar: targetPlayer.avatar || getDiceBearAvatar(targetPlayer.uniqueId || 'target'),
          score: Number(targetPlayer.score || 0),
        }
      : null;

    const overlay = {
      id: `mov_${now}_${Math.random().toString(36).slice(2, 6)}`,
      memeId: meta.id,
      title: meta.title,
      subtitle: customText || meta.subtitle,
      accent: meta.accent,
      player: resolvedPlayer,
      targetPlayer: resolvedTarget,
      ts: now,
      endsAt: now + (meta.durationMs || 2400),
    };
    this.lastMemeOverlayAt = now;
    this.activeMemeOverlay = overlay;
    this.onMemeOverlay(overlay);
    if (meta.sfxId) this.onSfx(meta.sfxId);
    this.emitChange(true);
    return overlay;
  }

  handleMemberJoin(user) {
    if (this.settings.gameRules?.memberWelcomeEnabled === false) return false;
    const now = Date.now();
    if (this.trafficMode === 'crowd') return false;
    if (now - this.lastMemberWelcomeAt < 6000) return false;

    const uid = String(user?.uniqueId || user?.nickname || 'guest').toLowerCase();
    const nickname = String(user?.nickname || user?.uniqueId || 'Гість').slice(0, 18);
    const prevWelcome = this.recentWelcomedMembers.get(uid) || 0;
    if (now - prevWelcome < 180000) return false;

    this.lastMemberWelcomeAt = now;
    this.recentWelcomedMembers.set(uid, now);
    if (this.recentWelcomedMembers.size > 400) {
      const oldest = this.recentWelcomedMembers.keys().next().value;
      if (oldest) this.recentWelcomedMembers.delete(oldest);
    }

    const avatar = user?.avatar || getDiceBearAvatar(uid);
    this.activeMemberWelcome = {
      id: `mem_${now}_${Math.random().toString(36).slice(2, 6)}`,
      uniqueId: uid,
      nickname,
      avatar,
      text: `👋 ${nickname} у студії! Пиши букву в чат!`,
      ts: now,
      endsAt: now + 3400,
    };

    if (this.trafficMode === 'quiet' && this._canBotSpeak('quiet')) {
      this._triggerDynamicBotEvent('quiet', 'member_welcome', { nick: nickname });
    }
    this.emitChange(false);
    return true;
  }

  _checkLeaderChange() {
    const top = this._getSortedLeaderboard()[0];
    if (!top || top.score <= 0) {
      this.lastTop1Id = null;
      return;
    }
    if (this.lastTop1Id && this.lastTop1Id !== top.uniqueId) {
      const prevTop = this.players.get(this.lastTop1Id) || null;
      this._triggerAutoMeme({
        emoji: '👑',
        text: `НОВИЙ КОРОЛЬ: ${top.nickname}!`,
        accent: '#FFB800',
        memeSlot: 10,
        cooldownMs: 18000,
      });
      this.triggerMemeOverlay('raid_duel', {
        player: top,
        targetPlayer: prevTop,
        customText: `${top.nickname} СКИНУВ ${prevTop?.nickname || 'ЛІДЕРА'} З ТРОНУ!`,
      });
    }
    this.lastTop1Id = top.uniqueId;
  }

  _triggerAiMeme(slot) {
    if (this.settings.aiMode === 'off' || this.settings.gameRules?.autoMemesEnabled === false) return;
    const now = Date.now();
    if (now - this.lastAutoMemeAt < 18000) return;
    this.lastAutoMemeAt = now;
    this.onMemeAuto(slot);
  }

  _canBotReact(reason = null) {
    const soundOn = this.settings.botSoundEnabled !== false;
    const bubbleOn = this.settings.gameRules?.mascotBubbleEnabled !== false;
    if (!soundOn && !bubbleOn) return false;
    if (this.settings.aiMode !== 'autopilot' && this.settings.botEnabled === false) return false;
    if (reason && this.settings.botEvents && this.settings.botEvents[reason] === false) {
      return false;
    }
    return true;
  }

  _canBotSpeak(reason = null) {
    return this._canBotReact(reason);
  }

  _recordBotLine(text) {
    if (!text) return;
    this.recentBotHistory.push(text);
    if (this.recentBotHistory.length > 25) {
      this.recentBotHistory.shift();
    }
  }

  _isHighPriorityBotEvent(reason, eventType, context = {}) {
    if (context?.priority) return true;
    if (['gift', 'win', 'bankrupt', 'manual'].includes(reason)) return true;
    return [
      'gift_tier1',
      'gift_tier2',
      'gift_tier3',
      'gift_tier4',
      'win',
      'bankrupt',
      'wheel_bankrupt',
      'wheel_shield_save',
      'wheel_jackpot',
      'wheel_gop_stop',
      'wheel_castling_win',
      'wheel_castling_fail',
      'wheel_double',
      'wheel_black_box',
      'wheel_open_letter',
      'wheel_points',
      'wheel_hint',
      'wheel_challenge',
      'wheel_shield_gain',
      'dj_order',
      'boss_raid',
      'king_tier4',
      'like_charge',
      'round_start',
      'bomb_explode',
      'donate_fever',
    ].includes(eventType);
  }

  _emitBotSpeechPayload(text, { reason = 'quiet', eventType = 'quiet', extra = null, priority = false } = {}) {
    const now = Date.now();
    const clean = String(text || '').trim();
    if (!clean) return false;
    if (!priority && now < (this.botSpeechBusyUntil || 0)) {
      return false;
    }
    const estimatedMs = Math.max(2200, Math.min(8200, 950 + clean.length * 75));
    this.botSpeechBusyUntil = now + estimatedMs + 600;
    this._recordBotLine(clean);
    const safeExtra = extra && typeof extra === 'object' ? { ...extra } : null;
    if (safeExtra) delete safeExtra._secretWord;
    this.onBotSpeak({
      text: clean,
      reason,
      eventType,
      extra: safeExtra,
      preset: this.settings.botVoicePreset || 'announcer',
      ts: now,
      estimatedMs,
      muted: this.settings.botSoundEnabled === false,
      bubbleEnabled: this.settings.gameRules?.mascotBubbleEnabled !== false,
      priority: Boolean(priority),
    });
    return true;
  }

  _speakAutopilotThrottled(text, cooldownMs = 7000) {
    if (!text || this.settings.aiMode !== 'autopilot' || !this._canBotReact('autopilot')) return;
    const now = Date.now();
    if (now - this.lastAutopilotSpeakAt < cooldownMs) return;
    if (this._emitBotSpeechPayload(text, { reason: 'autopilot', eventType: 'quiet', priority: false })) {
      this.lastAutopilotSpeakAt = now;
    }
  }

  _speakAutopilotDynamic(eventType, context = {}, cooldownMs = 7000) {
    if (this.settings.aiMode !== 'autopilot' || !this._canBotReact('autopilot')) return;
    const now = Date.now();
    const priority = this._isHighPriorityBotEvent('autopilot', eventType, context);
    if (!priority && now - this.lastAutopilotSpeakAt < cooldownMs) return;
    const text = buildContextualBotLine({
      eventType,
      gameState: this.getSnapshot(false),
      extra: context,
      recentHistory: this.recentBotHistory,
    });
    if (!text) return;
    if (this._emitBotSpeechPayload(text, { reason: 'autopilot', eventType, extra: context, priority })) {
      this.lastAutopilotSpeakAt = now;
    }
  }

  _triggerBotEvent(reason, text, extra = {}) {
    if (!text || !this._canBotReact(reason)) return;
    const priority = this._isHighPriorityBotEvent(reason, reason, extra);
    this._emitBotSpeechPayload(text, { reason, eventType: reason, extra, priority });
  }

  _triggerDynamicBotEvent(reason, eventType, context = {}) {
    if (!this._canBotReact(reason)) return;
    const priority = this._isHighPriorityBotEvent(reason, eventType, context);
    const now = Date.now();
    if (!priority && now < (this.botSpeechBusyUntil || 0)) return;
    const text = buildContextualBotLine({
      eventType,
      gameState: this.getSnapshot(false),
      extra: context,
      recentHistory: this.recentBotHistory,
    });
    if (!text) return;
    this._emitBotSpeechPayload(text, { reason, eventType, extra: context, priority });
  }

  _startNewRound(customWordObj = null, forceBlitz = false, blitzMult = 2) {
    if (this.nextRoundTimer) {
      clearTimeout(this.nextRoundTimer);
      this.nextRoundTimer = null;
    }

    // Clear ROUND_WIN modal cleanly if advancing early
    if (this.activeEvent?.type === 'ROUND_WIN') {
      this.activeEvent = null;
      this.activeEventSpinResolved = false;
      this.isSpinning = false;
      this.blackBoxActive = false;
      this.spinStartedAt = 0;
    }

    this.roundNumber += 1;
    if (customWordObj) {
      this.currentWord = customWordObj;
      this.donorName = customWordObj.donorName || '';
    } else {
      if (!this.deck.length) this._refillDeck();
      this.currentWord = this.deck.pop();
      this.donorName = '';
      if (this.currentWord?.id) {
        this.seenWordIds.add(this.currentWord.id);
        persistSeenWordIds(this.seenWordIds);
      }
    }

    const chars = Array.from(this.currentWord.word);
    this.revealedMask = chars.map(() => false);
    this.usedLetters.clear();
    this.usedWrongLetters.clear();
    this.playerWordAttempts.clear();
    this.playerLetterAttempts.clear();
    this.playerCooldowns.clear();
    this.playerRepeatOpenCount.clear();

    this.hint1Visible = false;
    this.hint2Visible = false;
    this.roundStatus = 'playing';
    this.roundWonAt = 0;
    this.roundBonusMultiplier = 1;
    this.turboChallenge = null;

    const rawBomb = Number(this.settings.gameRules?.bombSeconds ?? 75);
    this.bombTotalSec = rawBomb <= 0 ? 0 : clampInt(rawBomb, 30, 180, 75);
    this.bombSecondsLeft = this.bombTotalSec;

    // Adaptive Blitz round every 5th round or forced by host/Tier-4
    const allowAutoBlitz = this.settings.aiConfig?.autoBlitzEvery5 !== false;
    const isBlitz =
      Boolean(forceBlitz) || (allowAutoBlitz && this.roundNumber > 1 && this.roundNumber % 5 === 0);
    this.blitzActive = isBlitz;
    this.blitzSecondsLeft = isBlitz ? 45 : 0;
    this.blitzMultiplier = isBlitz ? Math.max(2, Number(blitzMult) || 2) : 2;

    // Auto Donate Fever x2 every 3 rounds (unless it is a Blitz round)
    const allowAutoFever = this.settings.gameRules?.autoFeverEnabled !== false;
    if (!isBlitz && allowAutoFever && this.roundNumber > 1 && this.roundNumber % 3 === 0) {
      const fSec = clampInt(this.settings.gameRules?.feverDurationSec, 15, 120, 45);
      this.feverActive = true;
      this.feverSecondsLeft = fSec;
      this.onSfx('fanfare');
      this._addFeed({
        type: 'system',
        nickname: '🔥 ДОНАТ-ЛИХОМАНКА x2',
        text: `Раунд #${this.roundNumber}! ${fSec}с подвійних балів x2 за всі подарунки!`,
      });
    }

    this.roundElapsedSec = 0;
    this.roundStagnationSec = 0;
    this.wrongStreak = 0;
    this.roundIntroSpoken = false;
    this.roundJokeSpoken = false;
    this.lastAntiSilenceAt = Date.now();

    if (isBlitz) {
      this.onSfx('airhorn');
      this._addFeed({
        type: 'system',
        nickname: `⚡ БЛІЦ x${this.blitzMultiplier}`,
        text: `Раунд #${this.roundNumber} у режимі БЛІЦ (45с • БАЛИ x${this.blitzMultiplier})!`,
      });
    }

    const dur = clampInt(this.settings.gameRules?.waveDurationSec, 5, 25, 12);
    this.letterWave.duration = dur;
    this.letterWave.secondsLeft = dur;
    this.letterWave.paused = false;
    this.letterWave.counts.clear();
    this.letterWave.voters.clear();
    this.letterWave.lastResult = null;
    this.lastWaveTickAt = Date.now();
    this.emitChange(true);
  }

  _explodeRoundBomb() {
    if (this.roundStatus !== 'playing' || !this.currentWord) return;
    this.roundStatus = 'timeout';
    this.roundWonAt = Date.now();
    this.blitzActive = false;
    this.blitzSecondsLeft = 0;
    this.blitzMultiplier = 2;
    this.roundBonusMultiplier = 1;
    this.turboChallenge = null;
    this.revealedMask = this.revealedMask.map(() => true);
    this.lastMascotBankruptTs = Date.now();

    this.onSfx('bankrupt');
    this._showAutoToast(
      '💥',
      `ЧАТ НЕ ВСТИГ! Слово: ${this.currentWord.word}`,
      '#FF2A54',
      3200
    );
    this._addFeed({
      type: 'system',
      nickname: '💣 ЧАТ НЕ ВСТИГ',
      text: `Бомба вибухнула! Слово було: «${this.currentWord.word}». Нове за 3с!`,
    });
    this._triggerDynamicBotEvent('quiet', 'bomb_explode', {
      word: this.currentWord.word,
    });

    if (this.nextRoundTimer) {
      clearTimeout(this.nextRoundTimer);
      this.nextRoundTimer = null;
    }
    if (this.settings.gameRules?.autoNextRound) {
      this.nextRoundTimer = setTimeout(() => {
        this.nextRoundTimer = null;
        if (this.roundStatus === 'timeout') {
          this._startNewRound(null, false);
        }
      }, 3000);
    }
    this.emitChange(true);
  }

  triggerDonateFever(durationSec = null) {
    const fSec = clampInt(
      durationSec ?? this.settings.gameRules?.feverDurationSec,
      15,
      120,
      45
    );
    this.feverActive = true;
    this.feverSecondsLeft = fSec;
    this.onSfx('fanfare');
    this._showAutoToast('🔥', `ДОНАТ-ЛИХОМАНКА x2 (${fSec}с)!`, '#FFB800', 4000);
    this._addFeed({
      type: 'system',
      nickname: '🔥 ДОНАТ-ЛИХОМАНКА x2',
      text: `Активовано золотий режим x2 за всі подарунки на ${fSec} секунд!`,
    });
    this._triggerDynamicBotEvent('gift', 'donate_fever', { seconds: fSec });
    this.emitChange(true);
  }

  triggerBlitzRound(mult = 2) {
    this.blitzActive = true;
    this.blitzSecondsLeft = 45;
    this.blitzMultiplier = Math.max(2, Number(mult) || 2);
    this.onSfx('airhorn');
    this._addFeed({
      type: 'system',
      nickname: `⚡ БЛІЦ x${this.blitzMultiplier}`,
      text: `Ведучий увімкнув БЛІЦ-РЕЖИМ (45с, усі бали x${this.blitzMultiplier})!`,
    });
    this._triggerBotEvent(
      'gift',
      `Увага! Бліц-раунд активовано! Сорок п’ять секунд і множник балів x${this.blitzMultiplier}!`
    );
    this.emitChange(true);
  }

  setCustomWord({ word, category, clue, hint1, hint2, hostJoke, donorName }) {
    const clean = String(word || '')
      .trim()
      .toUpperCase()
      .replace(/[^А-ЩЬЮЯЄІЇҐ]/g, '');
    if (clean.length < 4 || clean.length > 14) return false;
    this._startNewRound({
      id: `custom_${Date.now()}`,
      word: clean,
      category: category || 'ЗАМОВЛЕННЯ ЕФІРУ',
      clue: clue || 'Секретне слово, яке щойно замовили в ефірі!',
      hint1: hint1 || 'Слухайте уважно ведучого!',
      hint2: hint2 || 'Усе в руках чату!',
      hostJoke: hostJoke || 'Замовлення з чату залітає просто в 3D-табло!',
      donorName: donorName || '',
      difficulty: 2,
    });
    this._addFeed({
      type: 'system',
      nickname: 'Ведучий',
      text: `Запущено власне слово (${clean.length} літ.)`,
    });
    this.emitChange(true);
    return true;
  }

  setCategoryFilter(cat) {
    this.activeCategoryFilter = cat || 'ALL';
    this._refillDeck();
    this.emitChange(true);
  }

  nextRound() {
    this._startNewRound(null, false);
  }

  resetLeaderboard() {
    this.players.clear();
    this.playerWordAttempts.clear();
    this.playerLetterAttempts.clear();
    this.lastWinnerId = null;
    this.kingOfStream = null;
    this.currentSpinner = null;
    this._addFeed({ type: 'system', nickname: 'Система', text: 'Рейтинг ТОП-3 скинуто' });
    this.emitChange(true);
  }

  clearDemoBotsIfOnlyBots() {
    if (this.players.size === 0) return false;
    const onlyBots = Array.from(this.players.keys()).every((id) => SIM_BOT_IDS.has(id));
    if (!onlyBots) return false;

    this.players.clear();
    this.lastWinnerId = null;
    this.kingOfStream = null;
    this.currentSpinner = null;
    this.recentEvents = this.recentEvents.filter((ev) => ev.type === 'system').slice(0, 10);
    this._addFeed({
      type: 'system',
      nickname: 'LIVE Захист',
      text: 'Демо-ботів очищено перед живим ефіром TikTok LIVE!',
    });
    this.emitChange(true);
    return true;
  }

  unlockRound() {
    if (this.nextRoundTimer) {
      clearTimeout(this.nextRoundTimer);
      this.nextRoundTimer = null;
    }
    this.activeEvent = null;
    this.eventQueue = [];
    this.activeEventSpinResolved = false;
    this.isSpinning = false;
    this.blackBoxActive = false;
    this.spinStartedAt = 0;
    this.activeRoast = null;
    this.activeGiftAlert = null;
    this.letterWave.paused = false;
    this.letterWave.voters.clear();
    this.letterWave.secondsLeft = this.letterWave.duration;
    this.lastWaveTickAt = Date.now();

    if (this.roundStatus !== 'playing' || !this.currentWord || this.revealedMask.every(Boolean)) {
      this._addFeed({
        type: 'system',
        nickname: '🩺 Фікс',
        text: '🔓 Раунд розблоковано: запущено нове слово!',
      });
      this._startNewRound(null, false);
      return;
    }

    this.roundStatus = 'playing';
    this._addFeed({
      type: 'system',
      nickname: '🩺 Фікс',
      text: '🔓 Раунд розблоковано: прийом літер та слів відновлено!',
    });
    this.emitChange(true);
  }

  runWatchdog() {
    const now = Date.now();
    let recovered = false;

    if (this.isSpinning && this.activeEvent?.type === 'SPIN' && this.spinStartedAt && now - this.spinStartedAt > 12000) {
      try {
        this.resolveSpinEvent(this.activeEvent.id);
      } catch {
        // ignore resolve fallback error
      }
      this.activeEvent = null;
      this.activeEventSpinResolved = false;
      this.isSpinning = false;
      this.spinStartedAt = 0;
      this._activateNextEvent();
      this._addFeed({
        type: 'system',
        nickname: '🩺 Watchdog',
        text: 'Авто-фікс: завислий спін (>12с) завершено, чергу відновлено.',
      });
      recovered = true;
    } else if (this.isSpinning && (!this.activeEvent || this.activeEvent.type !== 'SPIN')) {
      this.isSpinning = false;
      this.spinStartedAt = 0;
      recovered = true;
    }

    if (this.activeEvent && this.activeEvent.type !== 'SPIN' && now >= (this.activeEvent.endsAt || 0) + 4000) {
      const finished = this.activeEvent;
      this.activeEvent = null;
      this.activeEventSpinResolved = false;
      this.blackBoxActive = false;
      if (finished.type === 'ROUND_WIN' && this.settings.gameRules?.autoNextRound) {
        this._startNewRound(null, false);
      } else {
        this._activateNextEvent();
      }
      recovered = true;
    }

    const delayMs = clampInt(this.settings.gameRules?.autoNextDelaySec, 2, 15, 5) * 1000;
    if (
      this.roundStatus === 'won' &&
      this.settings.gameRules?.autoNextRound &&
      !this.activeEvent &&
      this.roundWonAt &&
      now - this.roundWonAt > delayMs + 2500
    ) {
      this._startNewRound(null, false);
      recovered = true;
    }

    if (
      this.roundStatus === 'timeout' &&
      this.settings.gameRules?.autoNextRound &&
      !this.activeEvent &&
      this.roundWonAt &&
      now - this.roundWonAt > 5500
    ) {
      this._startNewRound(null, false);
      recovered = true;
    }

    if (
      this.roundStatus === 'playing' &&
      !this.letterWave.paused &&
      this._getEffectiveLetterMode() === 'wave' &&
      now - this.lastWaveTickAt > 4000
    ) {
      this.lastWaveTickAt = now;
      this.letterWave.secondsLeft = Math.max(0, this.letterWave.secondsLeft - 1);
      if (this.letterWave.secondsLeft <= 0) {
        this._resolveLetterWave();
      } else {
        recovered = true;
      }
    }

    if (recovered) {
      this.emitChange(true);
    }
  }

  togglePauseTimer(forceVal) {
    this.letterWave.paused = typeof forceVal === 'boolean' ? forceVal : !this.letterWave.paused;
    this.lastWaveTickAt = Date.now();
    this.emitChange(true);
  }

  setCameraSlotEnabled(val) {
    this.settings.cameraSlotEnabled = Boolean(val);
    this.emitChange(true);
  }

  setLikeTarget(target) {
    const clean = clampInt(target, 500, 50000, 10000);
    this.likeMeter.customTarget = clean;
    if (this.settings.gameRules) {
      this.settings.gameRules.likeGoal = clean;
    }
    this.emitChange(true);
  }

  updateGameRules(patch = {}) {
    if (!patch || typeof patch !== 'object') return;
    const prev = this.settings.gameRules || { ...DEFAULT_GAME_RULES };
    const nextLikeGoal = clampInt(patch.likeGoal ?? prev.likeGoal, 500, 50000, prev.likeGoal || 10000);
    const afkRaw = Number(patch.afkTimeoutMinutes);
    const rawBomb =
      patch.bombSeconds !== undefined ? Number(patch.bombSeconds) : Number(prev.bombSeconds ?? 75);
    const nextBombSec = rawBomb <= 0 ? 0 : clampInt(rawBomb, 30, 180, prev.bombSeconds ?? 75);
    const hasV2Layout = Number(patch.layoutVersion) >= 2;
    const prevTopSafeZonePx = clampInt(
      prev.topSafeZonePx,
      12,
      140,
      DEFAULT_GAME_RULES.topSafeZonePx ?? 38
    );
    const nextTopSafeZonePx =
      hasV2Layout && patch.topSafeZonePx !== undefined
        ? clampInt(patch.topSafeZonePx, 12, 140, prevTopSafeZonePx)
        : prevTopSafeZonePx;
    const next = {
      letterScoringMode: ['instant', 'wave', 'auto'].includes(patch.letterScoringMode)
        ? patch.letterScoringMode
        : prev.letterScoringMode,
      wordAttemptsLimit: [0, 1, 2, 3, 5].includes(Number(patch.wordAttemptsLimit))
        ? Number(patch.wordAttemptsLimit)
        : clampInt(patch.wordAttemptsLimit ?? prev.wordAttemptsLimit, 0, 20, prev.wordAttemptsLimit),
      letterAttemptsLimit: clampInt(
        patch.letterAttemptsLimit ?? prev.letterAttemptsLimit,
        0,
        33,
        prev.letterAttemptsLimit
      ),
      letterCooldownSec: clampInt(
        patch.letterCooldownSec ?? prev.letterCooldownSec,
        0,
        30,
        prev.letterCooldownSec
      ),
      waveDurationSec: clampInt(
        patch.waveDurationSec ?? prev.waveDurationSec,
        5,
        25,
        prev.waveDurationSec
      ),
      autoNextRound:
        typeof patch.autoNextRound === 'boolean' ? patch.autoNextRound : prev.autoNextRound,
      autoNextDelaySec: clampInt(
        patch.autoNextDelaySec ?? prev.autoNextDelaySec,
        3,
        15,
        prev.autoNextDelaySec
      ),
      topSafeZonePx: nextTopSafeZonePx,
      screenBrightnessPct: clampInt(
        patch.screenBrightnessPct ?? prev.screenBrightnessPct,
        70,
        110,
        prev.screenBrightnessPct ?? 88
      ),
      likeGoal: nextLikeGoal,
      afkTimeoutMinutes: [0, 2, 3, 5, 10].includes(afkRaw)
        ? afkRaw
        : clampInt(patch.afkTimeoutMinutes ?? prev.afkTimeoutMinutes, 0, 60, prev.afkTimeoutMinutes ?? 5),
      autoMemesEnabled:
        typeof patch.autoMemesEnabled === 'boolean'
          ? patch.autoMemesEnabled
          : prev.autoMemesEnabled !== false,
      bombSeconds: nextBombSec,
      autoFeverEnabled:
        typeof patch.autoFeverEnabled === 'boolean'
          ? patch.autoFeverEnabled
          : prev.autoFeverEnabled !== false,
      feverDurationSec: clampInt(
        patch.feverDurationSec ?? prev.feverDurationSec,
        15,
        120,
        prev.feverDurationSec ?? 45
      ),
      antiSilenceSec: clampInt(
        patch.antiSilenceSec ?? prev.antiSilenceSec,
        10,
        60,
        prev.antiSilenceSec ?? 18
      ),
      memeOverlaysEnabled:
        typeof patch.memeOverlaysEnabled === 'boolean'
          ? patch.memeOverlaysEnabled
          : prev.memeOverlaysEnabled !== false,
      memberWelcomeEnabled:
        typeof patch.memberWelcomeEnabled === 'boolean'
          ? patch.memberWelcomeEnabled
          : prev.memberWelcomeEnabled !== false,
      mascotBubbleEnabled:
        typeof patch.mascotBubbleEnabled === 'boolean'
          ? patch.mascotBubbleEnabled
          : prev.mascotBubbleEnabled !== false,
      layoutVersion: 3,
      bgMascotType: ['custom_glb', 'moai', 'skull', 'cat', 'off'].includes(patch.bgMascotType)
        ? patch.bgMascotType
        : ['custom_glb', 'moai', 'skull', 'cat', 'off'].includes(prev.bgMascotType)
        ? prev.bgMascotType
        : 'custom_glb',
      hostScale: Number.isFinite(Number(patch.hostScale ?? prev.hostScale))
        ? Math.round(Math.max(0.6, Math.min(1.8, Number(patch.hostScale ?? prev.hostScale))) * 100) / 100
        : 1.0,
      hostYawDeg: clampInt(patch.hostYawDeg ?? prev.hostYawDeg, -60, 60, prev.hostYawDeg ?? 0),
      hostOffsetY: Number.isFinite(Number(patch.hostOffsetY ?? prev.hostOffsetY))
        ? Math.round(Math.max(-0.5, Math.min(0.5, Number(patch.hostOffsetY ?? prev.hostOffsetY))) * 100) / 100
        : 0,
      hostMicEnabled:
        typeof patch.hostMicEnabled === 'boolean'
          ? patch.hostMicEnabled
          : prev.hostMicEnabled !== false,
    };
    this.settings.gameRules = next;
    this.settings.autoNextRound = next.autoNextRound;
    this.likeMeter.customTarget = next.likeGoal;
    this.letterWave.duration = next.waveDurationSec;
    if (this.letterWave.secondsLeft > next.waveDurationSec) {
      this.letterWave.secondsLeft = next.waveDurationSec;
    }
    this.bombTotalSec = next.bombSeconds;
    if (next.bombSeconds === 0) {
      this.bombSecondsLeft = 0;
    } else if (this.bombSecondsLeft === 0 && this.roundStatus === 'playing') {
      this.bombSecondsLeft = next.bombSeconds;
    } else if (this.bombSecondsLeft > next.bombSeconds) {
      this.bombSecondsLeft = next.bombSeconds;
    }
    this.emitChange(true);
  }

  _syncScoringFromTiers(tiers) {
    const sc = this.settings.scoring || { ...DEFAULT_SCORING };
    const clean = normalizeGiftTiers(tiers, sc);
    this.settings.giftTiers = clean;
    this.settings.scoring = {
      ...sc,
      tier1MinCoins: clean[0].minCoins,
      tier2MinCoins: clean[1].minCoins,
      tier3MinCoins: clean[2].minCoins,
      tier4MinCoins: clean[3].minCoins,
      tier1BasePoints: clean[0].points,
      tier2BasePoints: clean[1].points,
      tier3BasePoints: clean[2].points,
      tier4BasePoints: clean[3].points,
    };
  }

  updateGiftTiers(tiersPatch = []) {
    if (!Array.isArray(tiersPatch)) return;
    const prevTiers = normalizeGiftTiers(this.settings.giftTiers, this.settings.scoring);
    const merged = prevTiers.map((prevItem, idx) => {
      const incoming = tiersPatch.find((x) => Number(x?.tier) === prevItem.tier) || tiersPatch[idx] || {};
      const nextCoins = Number(incoming.minCoins ?? prevItem.minCoins);
      const coinsChanged = Number.isFinite(nextCoins) && Math.round(nextCoins) !== prevItem.minCoins;
      const preset = resolveGiftPresetForCoins(nextCoins);
      const incomingName = typeof incoming.giftName === 'string' ? incoming.giftName.trim() : '';
      const incomingEmoji = typeof incoming.giftEmoji === 'string' ? incoming.giftEmoji.trim() : '';
      return {
        ...prevItem,
        ...incoming,
        giftName:
          coinsChanged && (!incomingName || incomingName === prevItem.giftName)
            ? preset.giftName
            : incomingName || prevItem.giftName,
        giftEmoji:
          coinsChanged && (!incomingEmoji || incomingEmoji === prevItem.giftEmoji)
            ? preset.emoji
            : incomingEmoji || prevItem.giftEmoji,
      };
    });
    this._syncScoringFromTiers(merged);
    this.emitChange(true);
  }

  updateScoringSettings(patch = {}) {
    if (!patch || typeof patch !== 'object') return;
    const prev = this.settings.scoring || { ...DEFAULT_SCORING };
    const prevTiers = normalizeGiftTiers(this.settings.giftTiers, prev);

    const t1 = clampInt(patch.tier1MinCoins ?? prev.tier1MinCoins, 1, 5000, prev.tier1MinCoins || 30);
    const t2 = clampInt(patch.tier2MinCoins ?? prev.tier2MinCoins, t1 + 1, 10000, Math.max(t1 + 1, prev.tier2MinCoins || 99));
    const t3 = clampInt(patch.tier3MinCoins ?? prev.tier3MinCoins, t2 + 1, 20000, Math.max(t2 + 1, prev.tier3MinCoins || 199));
    const t4 = clampInt(patch.tier4MinCoins ?? prev.tier4MinCoins, t3 + 1, 50000, Math.max(t3 + 1, prev.tier4MinCoins || 500));

    const b1 = clampInt(patch.tier1BasePoints ?? prev.tier1BasePoints, 0, 100000, prev.tier1BasePoints || 500);
    const b2 = clampInt(patch.tier2BasePoints ?? prev.tier2BasePoints, 0, 100000, prev.tier2BasePoints || 1000);
    const b3 = clampInt(patch.tier3BasePoints ?? prev.tier3BasePoints, 0, 100000, prev.tier3BasePoints || 2000);
    const b4 = clampInt(patch.tier4BasePoints ?? prev.tier4BasePoints, 0, 100000, prev.tier4BasePoints || 5000);

    this.settings.scoring = {
      pointsPerLetter: clampInt(
        patch.pointsPerLetter ?? prev.pointsPerLetter,
        0,
        5000,
        prev.pointsPerLetter
      ),
      pointsPerWord: clampInt(
        patch.pointsPerWord ?? prev.pointsPerWord,
        0,
        25000,
        prev.pointsPerWord
      ),
      pointsPerDiamond: clampInt(
        patch.pointsPerDiamond ?? prev.pointsPerDiamond,
        0,
        5000,
        prev.pointsPerDiamond
      ),
      giftBaseBonus: clampInt(
        patch.giftBaseBonus ?? prev.giftBaseBonus,
        0,
        5000,
        prev.giftBaseBonus
      ),
      tier1MinCoins: t1,
      tier2MinCoins: t2,
      tier3MinCoins: t3,
      tier4MinCoins: t4,
      tier1BasePoints: b1,
      tier2BasePoints: b2,
      tier3BasePoints: b3,
      tier4BasePoints: b4,
      giftActionMode: ['points_banner_spin', 'points_banner_only'].includes(patch.giftActionMode)
        ? patch.giftActionMode
        : prev.giftActionMode,
      giftAlertsEnabled:
        typeof patch.giftAlertsEnabled === 'boolean'
          ? patch.giftAlertsEnabled
          : prev.giftAlertsEnabled,
    };

    const nextCoins = [t1, t2, t3, t4];
    const nextPts = [b1, b2, b3, b4];
    const syncedTiers = prevTiers.map((oldTier, i) => {
      const c = nextCoins[i];
      const preset = resolveGiftPresetForCoins(c);
      const coinsChanged = c !== oldTier.minCoins;
      return {
        ...oldTier,
        minCoins: c,
        points: nextPts[i],
        giftName: coinsChanged ? preset.giftName : oldTier.giftName,
        giftEmoji: coinsChanged ? preset.emoji : oldTier.giftEmoji,
      };
    });
    this.settings.giftTiers = normalizeGiftTiers(
      Array.isArray(patch.giftTiers) ? patch.giftTiers : syncedTiers,
      this.settings.scoring
    );
    this.emitChange(true);
  }

  setAiMode(mode) {
    const clean = ['off', 'copilot', 'autopilot'].includes(mode) ? mode : 'copilot';
    this.settings.aiMode = clean;
    if (clean === 'autopilot') {
      this.roundIntroSpoken = false;
    }
    this._addFeed({
      type: 'system',
      nickname: 'ШІ-Режисер',
      text:
        clean === 'autopilot'
          ? '🤖 Увімкнено АВТОПІЛОТ: ШІ повністю веде шоу!'
          : clean === 'copilot'
            ? '🧠 Увімкнено ШІ-АСИСТЕНТ: радар, музика і мем-реакції активні!'
            : '✋ ШІ-Режисер вимкнено (ручний режим).',
    });
    this.emitChange(true);
  }

  setAiConfig(patch = {}) {
    this.settings.aiConfig = {
      ...this.settings.aiConfig,
      ...(patch && typeof patch === 'object' ? patch : {}),
    };
    this.emitChange(true);
  }

  updateAudioSettings(patch = {}) {
    if (typeof patch.letterMemesEnabled === 'boolean') {
      this.settings.letterMemesEnabled = patch.letterMemesEnabled;
    }
    if (typeof patch.musicEnabled === 'boolean') {
      this.settings.musicEnabled = patch.musicEnabled;
    }
    if (typeof patch.musicPreset === 'string') {
      this.settings.musicPreset = patch.musicPreset;
    }
    if (typeof patch.botSoundEnabled === 'boolean') {
      this.settings.botSoundEnabled = patch.botSoundEnabled;
      if (!patch.botSoundEnabled) {
        this.onBotStop();
      }
    }
    if (typeof patch.botEnabled === 'boolean') {
      this.settings.botEnabled = patch.botEnabled;
      if (!patch.botEnabled && this.settings.aiMode !== 'autopilot') {
        this.onBotStop();
      }
    }
    if (typeof patch.botVoicePreset === 'string') {
      this.settings.botVoicePreset = patch.botVoicePreset;
    }
    if (patch.botEvents && typeof patch.botEvents === 'object') {
      this.settings.botEvents = { ...this.settings.botEvents, ...patch.botEvents };
    }
    this.emitChange(true);
  }

  roastComment({ nickname, avatar, text, stampId, aiGenerated = false }) {
    const stamp = ROAST_STAMPS.find((s) => s.id === stampId) || ROAST_STAMPS[0];
    const now = Date.now();
    this.activeRoast = {
      id: `roast_${now}`,
      nickname: String(nickname || 'Глядач').slice(0, 24),
      avatar: avatar || getDiceBearAvatar(nickname || 'roast'),
      text: String(text || '').slice(0, 140),
      stampId: stamp.id,
      label: stamp.label,
      shortLabel: stamp.shortLabel,
      emoji: stamp.emoji,
      accent: stamp.accent,
      memeSlot: stamp.memeSlot,
      aiGenerated: Boolean(aiGenerated),
      ts: now,
      durationMs: 4200,
      endsAt: now + 4200,
    };
    this.onRoast(this.activeRoast);
    this.emitChange(true);
  }

  speakCustomBotText(text, force = true) {
    const soundOn = this.settings.botSoundEnabled !== false;
    const bubbleOn = this.settings.gameRules?.mascotBubbleEnabled !== false;
    if (!soundOn && !bubbleOn) {
      this.onBotStop();
      return;
    }
    const clean = String(text || '').trim().slice(0, 220);
    if (!clean) return;
    if (force) {
      this._emitBotSpeechPayload(clean, {
        reason: 'manual',
        eventType: 'manual',
        priority: true,
      });
    } else {
      this._triggerBotEvent('quiet', clean);
    }
  }

  // ===== DJ QUEUE & SONG CONTROL =====
  _addDjTrack({ uniqueId, nickname, avatar, trackTitle, giftName = 'Кепка DJ' }) {
    const cleanTitle = String(trackTitle || '').trim().slice(0, 120);
    if (!cleanTitle) return null;
    const now = Date.now();
    const item = {
      id: `dj_${now}_${Math.random().toString(36).slice(2, 6)}`,
      uniqueId: String(uniqueId || 'guest').toLowerCase(),
      nickname: String(nickname || 'Гість').slice(0, 24),
      avatar: avatar || getDiceBearAvatar(uniqueId || 'dj'),
      trackTitle: cleanTitle,
      status: 'queued',
      giftName,
      createdAt: now,
    };
    this.djQueue.push(item);
    if (this.djQueue.length > 20) {
      this.djQueue.shift();
    }
    this.onSfx('bell');
    this._addFeed({
      type: 'system',
      nickname: `🎵 DJ ${item.nickname}`,
      avatar: item.avatar,
      text: `Замовив трек у чергу: «${cleanTitle}»`,
    });
    this._triggerDynamicBotEvent('gift', 'dj_order', {
      nickname: item.nickname,
      djNick: item.nickname,
      djTrackTitle: cleanTitle,
      trackTitle: cleanTitle,
      giftName,
      priority: true,
    });
    this.emitChange(true);
    return item;
  }

  addDjTrackManual({ uniqueId = 'host_dj', nickname = 'Чат', avatar = '', trackTitle }) {
    return this._addDjTrack({
      uniqueId,
      nickname,
      avatar,
      trackTitle,
      giftName: 'Вибір ведучого',
    });
  }

  editDjTrack(trackId, newTitle) {
    const clean = String(newTitle || '').trim().slice(0, 120);
    if (!clean) return false;
    const item = this.djQueue.find((t) => t.id === trackId);
    if (item) item.trackTitle = clean;
    if (this.activeDjTrack && this.activeDjTrack.id === trackId) {
      this.activeDjTrack.trackTitle = clean;
    }
    this.emitChange(true);
    return Boolean(item || (this.activeDjTrack && this.activeDjTrack.id === trackId));
  }

  playDjTrack(trackId) {
    const item = this.djQueue.find((t) => t.id === trackId);
    if (!item) return false;
    for (const row of this.djQueue) {
      if (row.status === 'playing') row.status = 'queued';
    }
    item.status = 'playing';
    this.activeDjTrack = {
      id: item.id,
      uniqueId: item.uniqueId,
      nickname: item.nickname,
      avatar: item.avatar,
      trackTitle: item.trackTitle,
      startedAt: Date.now(),
    };
    this._addFeed({
      type: 'system',
      nickname: `▶️ В ефірі: ${item.nickname}`,
      avatar: item.avatar,
      text: `Грає DJ-трек «${item.trackTitle}» (студійний фон на паузі)`,
    });
    this.emitChange(true);
    return true;
  }

  stopDjTrack(trackId = null) {
    const targetId = trackId || this.activeDjTrack?.id;
    if (targetId) {
      this.djQueue = this.djQueue.filter((t) => t.id !== targetId);
    }
    this.activeDjTrack = null;
    this.emitChange(true);
  }

  rejectDjTrack(trackId) {
    const idx = this.djQueue.findIndex((t) => t.id === trackId);
    if (idx === -1 && (!this.activeDjTrack || this.activeDjTrack.id !== trackId)) return false;
    const target = idx !== -1 ? this.djQueue[idx] : this.activeDjTrack;
    if (idx !== -1) this.djQueue.splice(idx, 1);
    if (this.activeDjTrack && this.activeDjTrack.id === trackId) {
      this.activeDjTrack = null;
    }
    const now = Date.now();
    this.djWindows.set(target.uniqueId, {
      uniqueId: target.uniqueId,
      nickname: target.nickname,
      avatar: target.avatar,
      giftName: target.giftName || 'DJ Заміна',
      expiresAt: now + 90000,
    });
    this._showAutoToast(
      '🚫',
      `Трек не пройшов фейс-контроль — ${target.nickname}, пиши іншу пісню!`,
      '#FF2A54',
      4500
    );
    this.onSfx('wrong');
    this._addFeed({
      type: 'system',
      nickname: `🚫 DJ ${target.nickname}`,
      avatar: target.avatar,
      text: `Трек «${target.trackTitle}» відхилено — 90с слот на нову назву відкрито!`,
    });
    this.emitChange(true);
    return true;
  }

  // ===== PLAYER MODERATION / AFK KICK =====
  kickPlayer(uniqueId) {
    const uid = String(uniqueId || '').toLowerCase();
    const p = this.players.get(uid);
    if (!p) return false;
    this.players.delete(uid);
    this.djWindows.delete(uid);
    if (this.kingOfStream?.uniqueId === uid) this.kingOfStream = null;
    if (this.lastWinnerId === uid) this.lastWinnerId = null;
    this._checkLeaderChange();
    this._addFeed({
      type: 'system',
      nickname: 'Вилучено з ТОПу',
      text: `${p.nickname} видалений із рейтингу ведучим.`,
    });
    this.emitChange(true);
    return true;
  }

  // ===== VIP PIN & SECRET DONOR WORD =====
  createVipPin({
    uniqueId = 'vip_host',
    nickname = 'VIP Король',
    avatar = '',
    giftName = 'Король Ефіру',
  } = {}) {
    const now = Date.now();
    for (const [k, inv] of this.vipInvites.entries()) {
      if (now - inv.createdAt > 30 * 60000) {
        this.vipInvites.delete(k);
      }
    }
    let pin = '';
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const candidate = String(1000 + Math.floor(Math.random() * 9000));
      if (!this.vipInvites.has(candidate)) {
        pin = candidate;
        break;
      }
    }
    if (!pin) pin = String(now).slice(-4);
    const invite = {
      pin,
      uniqueId: String(uniqueId || 'vip_host').toLowerCase(),
      nickname: String(nickname || 'VIP Король').slice(0, 24),
      avatar: avatar || getDiceBearAvatar(uniqueId || pin),
      giftName,
      createdAt: now,
      expiresAt: now + 15 * 60000,
      used: false,
    };
    this.vipInvites.set(pin, invite);
    this._addFeed({
      type: 'system',
      nickname: `🔑 VIP PIN: ${pin}`,
      avatar: invite.avatar,
      text: `Згенеровано VIP-код ${pin} для ${invite.nickname} (діє 15 хв).`,
    });
    this.emitChange(true);
    return invite;
  }

  verifyVipPin(rawPin) {
    const pin = String(rawPin || '').trim();
    const inv = this.vipInvites.get(pin);
    if (!inv) return { ok: false, error: 'Невірний PIN-код. Перевір цифри у ведучого!' };
    if (inv.used) return { ok: false, error: 'Цей PIN-код уже використано!' };
    if (Date.now() > inv.expiresAt) return { ok: false, error: 'Термін дії цього PIN-коду вичерпано!' };
    return {
      ok: true,
      invite: {
        pin: inv.pin,
        uniqueId: inv.uniqueId,
        nickname: inv.nickname,
        giftName: inv.giftName,
        expiresAt: inv.expiresAt,
      },
    };
  }

  submitVipWord({ pin, mode = 'word', word = '', topic = '', clue = '' }) {
    const check = this.verifyVipPin(pin);
    if (!check.ok) return check;
    const inv = this.vipInvites.get(String(pin || '').trim());
    const cleanMode = mode === 'topic' ? 'topic' : 'word';
    const now = Date.now();

    let request = null;
    if (cleanMode === 'word') {
      const cleanWord = String(word || '')
        .trim()
        .toUpperCase()
        .replace(/[^А-ЩЬЮЯЄІЇҐ]/g, '');
      if (cleanWord.length < 4 || cleanWord.length > 14) {
        return { ok: false, error: 'Слово має містити від 4 до 14 українських літер без цифр!' };
      }
      const cleanClue =
        String(clue || '').trim().slice(0, 140) || `Таємне слово-челендж від ${inv.nickname}!`;
      request = {
        id: `vipreq_${now}_${Math.random().toString(36).slice(2, 6)}`,
        pin: inv.pin,
        uniqueId: inv.uniqueId,
        nickname: inv.nickname,
        avatar: inv.avatar,
        mode: 'word',
        wordSecret: cleanWord,
        text: cleanWord,
        clue: cleanClue,
        category: 'VIP ВІД КОРОЛЯ',
        createdAt: now,
        status: 'pending',
      };
    } else {
      const cleanTopic = String(topic || word || '').trim().slice(0, 80);
      if (cleanTopic.length < 2) {
        return { ok: false, error: 'Введи тему (мінімум 2 символи)!' };
      }
      request = {
        id: `vipreq_${now}_${Math.random().toString(36).slice(2, 6)}`,
        pin: inv.pin,
        uniqueId: inv.uniqueId,
        nickname: inv.nickname,
        avatar: inv.avatar,
        mode: 'topic',
        wordSecret: '',
        text: cleanTopic,
        clue: '',
        category: 'VIP ТЕМА',
        createdAt: now,
        status: 'pending',
      };
    }

    inv.used = true;
    this.pendingVipRequests.unshift(request);
    if (this.pendingVipRequests.length > 15) this.pendingVipRequests.length = 15;
    this.onSfx('bell');
    this._addFeed({
      type: 'system',
      nickname: `👑 VIP-заявка (${inv.nickname})`,
      avatar: inv.avatar,
      text:
        request.mode === 'word'
          ? 'Надіслано секретне слово через /vip [ПРИХОВАНО — чекає підтвердження в пульті]'
          : `Замовлено тему для раунду: «${request.text}»`,
    });
    this.emitChange(true);
    return {
      ok: true,
      request: {
        id: request.id,
        mode: request.mode,
        nickname: request.nickname,
      },
    };
  }

  approveVipRequest(requestId, generatedWordObj = null) {
    const idx = this.pendingVipRequests.findIndex((r) => r.id === requestId);
    if (idx === -1) return false;
    const req = this.pendingVipRequests[idx];
    this.pendingVipRequests.splice(idx, 1);

    if (generatedWordObj?.word) {
      return this.setCustomWord({
        ...generatedWordObj,
        donorName: req.nickname,
      });
    }
    if (req.mode === 'word' && req.wordSecret) {
      return this.setCustomWord({
        word: req.wordSecret,
        category: 'VIP ВІД КОРОЛЯ',
        clue: req.clue || `Таємне слово від ${req.nickname}!`,
        hint1: 'Підказку знає лише Король ефіру та ведучий!',
        hint2: `Загадав гравець ${req.nickname}`,
        hostJoke: `Ого! Це слово особисто загадав Король ${req.nickname}!`,
        donorName: req.nickname,
      });
    }
    this.emitChange(true);
    return false;
  }

  rejectVipRequest(requestId) {
    const idx = this.pendingVipRequests.findIndex((r) => r.id === requestId);
    if (idx === -1) return false;
    const [req] = this.pendingVipRequests.splice(idx, 1);
    this._addFeed({
      type: 'system',
      nickname: `VIP ${req.nickname}`,
      text: 'VIP-заявку на слово відхилено ведучим.',
    });
    this.emitChange(true);
    return true;
  }

  revealHint(which = 1) {
    if (which === 2) this.hint2Visible = true;
    else this.hint1Visible = true;
    this.emitChange(true);
  }

  revealRandomLetter(count = 1) {
    if (!this.currentWord || this.roundStatus !== 'playing') return [];
    const chars = Array.from(this.currentWord.word);
    const hiddenIndices = [];
    for (let i = 0; i < chars.length; i++) {
      if (!this.revealedMask[i]) hiddenIndices.push(i);
    }
    if (!hiddenIndices.length) return [];

    const openedLetters = [];
    for (let n = 0; n < count; n++) {
      const remaining = [];
      for (let i = 0; i < chars.length; i++) {
        if (!this.revealedMask[i]) remaining.push(i);
      }
      if (!remaining.length) break;
      const pickIdx = remaining[Math.floor(Math.random() * remaining.length)];
      const ch = chars[pickIdx];
      // Reveal all identical copies of that letter on board cleanly
      for (let i = 0; i < chars.length; i++) {
        if (chars[i] === ch) this.revealedMask[i] = true;
      }
      this.usedLetters.add(ch);
      openedLetters.push(ch);
    }
    if (openedLetters.length) {
      this.roundStagnationSec = 0;
      if (this.settings.letterMemesEnabled) {
        this.onLetterMeme(openedLetters[0]);
      } else {
        this.onSfx('letter');
      }
    }
    this._checkAllLettersRevealed();
    this.emitChange(true);
    return openedLetters;
  }

  _checkAllLettersRevealed(openerPlayer = null) {
    if (this.roundStatus !== 'playing') return false;
    if (this.revealedMask.every(Boolean)) {
      const winner = openerPlayer || this._getSortedLeaderboard()[0] || {
        uniqueId: 'chat_team',
        nickname: 'Глядачі Чату',
        avatar: getDiceBearAvatar('chat'),
      };
      const wordPts = clampInt(this.settings.scoring?.pointsPerWord, 0, 25000, 250);
      this._winRound(winner, wordPts);
      return true;
    }
    return false;
  }

  _winRound(player, basePoints = null, { viaChatWord = false } = {}) {
    if (this.roundStatus !== 'playing') return;
    const ptsPerWord =
      basePoints !== null
        ? basePoints
        : clampInt(this.settings.scoring?.pointsPerWord, 0, 25000, 250);
    const mult = this._getScoreMultiplier();
    const bonusPoints = ptsPerWord * mult;
    const p = this._ensurePlayer(player);
    this._touchPlayerActivity(p);
    p.score += bonusPoints;

    const totalLen = Math.max(1, this.revealedMask.length);
    const hiddenBefore = this.revealedMask.filter((v) => !v).length;
    const hiddenRatio = hiddenBefore / totalLen;

    if (this.lastWinnerId === p.uniqueId) {
      p.streak = (p.streak || 1) + 1;
    } else {
      for (const pl of this.players.values()) pl.streak = 0;
      p.streak = 1;
      this.lastWinnerId = p.uniqueId;
    }

    this.roundStatus = 'won';
    this.roundWonAt = Date.now();
    this.lastMascotGiftTs = this.roundWonAt;
    this.blitzActive = false;
    this.blitzMultiplier = 2;
    this.roundBonusMultiplier = 1;
    this.turboChallenge = null;
    this.revealedMask = this.revealedMask.map(() => true);

    const delayMs = clampInt(this.settings.gameRules?.autoNextDelaySec, 3, 15, 5) * 1000;
    const streakNote = p.streak >= 2 ? ` • 🔥${p.streak} підряд!` : '';
    this._addFeed({
      type: 'system',
      nickname: p.nickname,
      avatar: p.avatar,
      text: `Вгадав слово «${this.currentWord.word}» (+${bonusPoints}${mult > 1 ? ` x${mult}` : ''})${streakNote}`,
    });

    if (p.streak >= 2) {
      this._triggerAutoMeme({
        emoji: '🔥',
        text: `${p.nickname} НА КУРАЖІ! Стрік ×${p.streak}!`,
        accent: '#FFB800',
        memeSlot: 11,
        cooldownMs: 16000,
      });
    }
    this._checkLeaderChange();

    if (viaChatWord && hiddenRatio > 0.5) {
      this.triggerMemeOverlay('brain_200iq', {
        player: p,
        customText: `ВГАДАВ З ПІВСЛОВА (${hiddenBefore}/${totalLen} ЗАКРИТО)!`,
      });
    } else {
      this.triggerMemeOverlay('thug_life', {
        player: p,
        customText: `ЗАБРАВ СЛОВО +${bonusPoints} БАЛІВ!`,
      });
    }

    this.enqueueEvent({
      type: 'ROUND_WIN',
      vip: true,
      durationMs: delayMs,
      payload: {
        winner: {
          uniqueId: p.uniqueId,
          nickname: p.nickname,
          avatar: p.avatar,
          streak: p.streak,
        },
        word: this.currentWord.word,
        points: bonusPoints,
        hostJoke: this.currentWord.hostJoke || '',
      },
    });

    if (this.nextRoundTimer) {
      clearTimeout(this.nextRoundTimer);
      this.nextRoundTimer = null;
    }
    if (this.settings.gameRules?.autoNextRound) {
      this.nextRoundTimer = setTimeout(() => {
        this.nextRoundTimer = null;
        if (this.roundStatus === 'won' && !this.activeEvent) {
          this._startNewRound(null, false);
        }
      }, delayMs + 800);
    }

    this._triggerDynamicBotEvent('win', 'win', {
      nickname: p.nickname,
      points: bonusPoints,
    });
    this.emitChange(true);
  }

  _applyLetterToBoard(letter, player) {
    const chars = Array.from(this.currentWord.word);
    let opened = 0;
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] === letter && !this.revealedMask[i]) {
        this.revealedMask[i] = true;
        opened += 1;
      }
    }

    this.usedLetters.add(letter);
    const now = Date.now();
    const mult = this._getScoreMultiplier(now);
    const ptsPerLetter = clampInt(this.settings.scoring?.pointsPerLetter, 0, 5000, 40);

    if (opened > 0) {
      this.roundStagnationSec = 0;
      this.wrongStreak = 0;
      let turboBonus = 0;
      if (this.turboChallenge && now < this.turboChallenge.endsAt) {
        turboBonus = this.turboChallenge.reward || 500;
        this.turboChallenge = null;
        this.onSfx('fanfare');
        this._showAutoToast('⚡', `${player.nickname} забрав Турбо-Челендж +${turboBonus}!`, '#00F5A0', 3600);
        this._addFeed({
          type: 'system',
          nickname: player.nickname,
          avatar: player.avatar,
          text: `⚡ Виконав 20с Турбо-Челендж за літеру «${letter}» (+${turboBonus} б.)!`,
        });
      }

      const pts = opened * ptsPerLetter * mult + turboBonus;
      player.score += pts;
      this.letterWave.lastResult = {
        letter,
        found: true,
        count: opened,
        points: pts,
        openerName: player.nickname,
        openerAvatar: player.avatar,
        ts: now,
      };
      if (this.settings.letterMemesEnabled) {
        this.onLetterMeme(letter);
      } else {
        this.onSfx('letter');
      }
      this._addFeed({
        type: 'system',
        nickname: player.nickname,
        avatar: player.avatar,
        text: `Відкрив літеру «${letter}» ×${opened} (+${pts})!`,
      });
      this._checkLeaderChange();

      const won = this._checkAllLettersRevealed(player);
      if (!won) {
        const remainingCount = this.revealedMask.filter((v) => !v).length;
        if (remainingCount === 1) {
          this._triggerAutoMeme({
            emoji: '😱',
            text: 'ОСТАННЯ ЛІТЕРА! Хто встигне першим?!',
            accent: '#FF2A54',
            sfxId: 'tension',
            cooldownMs: 18000,
          });
        }
        if (this.settings.aiMode === 'autopilot') {
          this._speakAutopilotDynamic(
            'letter_open',
            { nickname: player.nickname, letter, openedCount: opened, points: pts },
            8500
          );
        }
      }
      return { found: true, opened, pts };
    }

    this.usedWrongLetters.add(letter);
    this.wrongStreak += 1;
    this.lastMissTs = now;
    this.letterWave.lastResult = {
      letter,
      found: false,
      count: 0,
      points: 0,
      openerName: player.nickname,
      openerAvatar: player.avatar,
      ts: now,
    };
    this.onSfx('wrong');
    if (this.wrongStreak >= 3) {
      const streakSnapshot = this.wrongStreak;
      this.wrongStreak = 0;
      this._triggerAutoMeme({
        emoji: '🧠',
        text: 'IQ ЧАТУ ВПАВ — три промахи поспіль!',
        accent: '#FF2A54',
        memeSlot: 9,
        cooldownMs: 18000,
      });
      this.triggerMemeOverlay('clown_eyes', {
        player,
        customText: '3 ПРОМАХИ ПОСПІЛЬ — ЧАТ ЖОРСТКО МІМО!',
      });
      this._triggerDynamicBotEvent('quiet', 'letter_miss', {
        nickname: player.nickname,
        letter,
        missStreak: streakSnapshot,
        priority: true,
      });
    } else if (this.settings.aiMode === 'autopilot') {
      this._speakAutopilotDynamic(
        'letter_miss',
        { nickname: player.nickname, letter, missStreak: this.wrongStreak },
        8500
      );
    }
    return { found: false, opened: 0, pts: 0 };
  }

  handleChatMessage(user, rawText) {
    const text = String(rawText || '').trim();
    if (!text) return;
    const now = Date.now();
    this.lastChatAt = now;
    this.commentTimestamps.push(now);
    this._recomputeTrafficMetrics(now);

    const player = this._ensurePlayer(user);
    this._touchPlayerActivity(player, now);

    // Priority check: 90-sec DJ Song Window for Tier 2 donors
    const djWin = this.djWindows.get(player.uniqueId);
    if (djWin) {
      if (now >= djWin.expiresAt) {
        this.djWindows.delete(player.uniqueId);
      } else {
        const preParsed = parseChatAttempt(text, this.currentWord?.word || '');
        if (preParsed.type !== 'letter' && text.length > 2) {
          this.djWindows.delete(player.uniqueId);
          this._addFeed({
            type: 'chat',
            uniqueId: player.uniqueId,
            nickname: player.nickname,
            avatar: player.avatar,
            text,
            chatBadge: '🎵 DJ Замовлення',
          });
          this._addDjTrack({
            uniqueId: player.uniqueId,
            nickname: player.nickname,
            avatar: player.avatar,
            trackTitle: text.slice(0, 120),
            giftName: djWin.giftName || 'Капелюх DJ',
          });
          this.emitChange(true);
          return;
        }
      }
    }

    const parsed = parseChatAttempt(text, this.currentWord?.word || '');
    const radar = scoreCommentForRoast(text, this.currentWord?.word || '');

    const feedItem = this._addFeed({
      type: 'chat',
      uniqueId: player.uniqueId,
      nickname: player.nickname,
      avatar: player.avatar,
      text,
      aiPick: radar.isHot,
      aiScore: radar.score,
      aiBadge: radar.badge,
      chatBadge: parsed.isChatter ? '💬' : '',
      parsedType: parsed.type,
      parsedLetter: parsed.letter || '',
      isChatter: Boolean(parsed.isChatter),
    });

    if (this.roundStatus !== 'playing' || !this.currentWord) {
      this.emitChange(false);
      return;
    }

    const rules = this.settings.gameRules || DEFAULT_GAME_RULES;

    // 1. Single Ukrainian letter (including anti-spam bypasses & Latin lookalikes)
    if (parsed.type === 'letter') {
      const letter = parsed.letter;
      const chars = Array.from(this.currentWord.word);
      const isAlreadyAllOpen =
        chars.includes(letter) && chars.every((c, idx) => c !== letter || this.revealedMask[idx]);
      const isAlreadyTriedWrong = this.usedWrongLetters.has(letter);

      if (isAlreadyAllOpen) {
        const prevRep = this.playerRepeatOpenCount.get(player.uniqueId) || 0;
        const nextRep = prevRep + 1;
        this.playerRepeatOpenCount.set(player.uniqueId, nextRep);
        if (nextRep >= 2) {
          this.playerRepeatOpenCount.set(player.uniqueId, 0);
          this.lastMissTs = now;
          this._triggerAutoMeme({
            emoji: '👀',
            text: `${player.nickname}, очі відкрий! «${letter}» вже відкрита!`,
            accent: '#38BDF8',
            memeSlot: 4,
            cooldownMs: 18000,
          });
          this.triggerMemeOverlay('clown_eyes', {
            player,
            customText: `«${letter}» ВЖЕ ВІДКРИТА НА ТАБЛО!`,
          });
          this._triggerDynamicBotEvent('quiet', 'letter_repeat', {
            nickname: player.nickname,
            letter,
            repeatAlreadyOpen: true,
          });
          this.emitChange(true);
          return;
        }
        if (this.settings.aiMode === 'autopilot') {
          this._speakAutopilotDynamic(
            'letter_repeat',
            { nickname: player.nickname, letter, repeatAlreadyOpen: true },
            8500
          );
        }
        this.emitChange(false);
        return;
      }

      if (isAlreadyTriedWrong) {
        this.emitChange(false);
        return;
      }

      const cooldownMs = clampInt(rules.letterCooldownSec, 0, 30, 2) * 1000;
      const lastLetterAt = this.playerCooldowns.get(player.uniqueId) || 0;
      if (cooldownMs > 0 && now - lastLetterAt < cooldownMs) {
        feedItem.chatBadge = '⏳ Кулдаун';
        this.emitChange(false);
        return;
      }

      const letterLimit = clampInt(rules.letterAttemptsLimit, 0, 33, 0);
      const usedLettersCount = this.playerLetterAttempts.get(player.uniqueId) || 0;
      if (letterLimit > 0 && usedLettersCount >= letterLimit) {
        feedItem.chatBadge = `⛔ Ліміт літер (${letterLimit})`;
        this.emitChange(false);
        return;
      }

      this.playerCooldowns.set(player.uniqueId, now);
      this.playerLetterAttempts.set(player.uniqueId, usedLettersCount + 1);

      const effectiveMode = this._getEffectiveLetterMode();
      if (effectiveMode === 'instant') {
        this._applyLetterToBoard(letter, player);
        this.emitChange(true);
        return;
      }

      let votedSet = this.letterWave.voters.get(player.uniqueId);
      if (!votedSet) {
        votedSet = new Set();
        this.letterWave.voters.set(player.uniqueId, votedSet);
      }
      if (!votedSet.has(letter)) {
        votedSet.add(letter);
        const entry = this.letterWave.counts.get(letter) || {
          count: 0,
          firstVoter: {
            uniqueId: player.uniqueId,
            nickname: player.nickname,
            avatar: player.avatar,
          },
        };
        entry.count += 1;
        this.letterWave.counts.set(letter, entry);
      }
      this.emitChange(false);
      return;
    }

    // 2. Full word guess (2+ letters, casual chatter already excluded in parseChatAttempt)
    if (parsed.type === 'word') {
      const wordLimit = clampInt(rules.wordAttemptsLimit, 0, 20, 0);
      const usedWordsCount = this.playerWordAttempts.get(player.uniqueId) || 0;

      if (wordLimit > 0 && usedWordsCount >= wordLimit) {
        feedItem.chatBadge = `⛔ Ліміт слів (${usedWordsCount}/${wordLimit})`;
        this.emitChange(false);
        return;
      }

      const targetNorm = normalizeWordGuess(this.currentWord.word);
      if (parsed.wordNorm === targetNorm) {
        this._winRound(player, null, { viaChatWord: true });
        return;
      }

      const isDirectGuessShape = parsed.wordNorm.length <= 24 && parsed.tokenCount <= 3;
      if (isDirectGuessShape) {
        const nextCount = usedWordsCount + 1;
        this.playerWordAttempts.set(player.uniqueId, nextCount);
        this.lastMissTs = now;
        if (wordLimit > 0) {
          feedItem.chatBadge = `❌ ${nextCount}/${wordLimit}`;
        }
      }
    }

    this.emitChange(false);
  }

  forceChatGuess(user, rawText) {
    if (this.roundStatus !== 'playing' || !this.currentWord) {
      return { ok: false, reason: 'Немає активного раунду' };
    }
    const text = String(rawText || '').trim();
    if (!text) return { ok: false, reason: 'Порожнє повідомлення' };

    const player = this._ensurePlayer(user);
    this._touchPlayerActivity(player);
    const targetNorm = normalizeWordGuess(this.currentWord.word);
    const parsed = parseChatAttempt(text, this.currentWord.word);
    const fullNorm = normalizeWordGuess(text);

    if (
      (parsed.wordNorm && parsed.wordNorm === targetNorm) ||
      (targetNorm.length >= 4 && fullNorm.includes(targetNorm))
    ) {
      this._addFeed({
        type: 'system',
        nickname: '✅ Ведучий зарахував',
        avatar: player.avatar,
        text: `Зараховано слово від ${player.nickname}: «${this.currentWord.word}»!`,
      });
      this._winRound(player, null, { viaChatWord: true });
      return { ok: true, kind: 'word' };
    }

    let letterToApply = parsed.letter;
    if (!letterToApply) {
      const upper = text.toUpperCase();
      const explicitMatch = upper.match(/(?:БУКВА|ЛІТЕРА|Б|Л)[\s:.\-,!]+([А-ЩЬЮЯЄІЇҐ])/);
      const isolatedMatch = upper.match(/(?:^|\s)([А-ЩЬЮЯЄІЇҐ])(?:\s|$|[!.,?0-9])/);
      letterToApply = explicitMatch?.[1] || isolatedMatch?.[1] || '';
    }

    if (letterToApply) {
      const res = this._applyLetterToBoard(letterToApply, player);
      this._addFeed({
        type: 'system',
        nickname: '✅ Ведучий зарахував',
        avatar: player.avatar,
        text: `Зараховано літеру «${letterToApply}» від ${player.nickname} (${res.found ? `+${res.pts}` : 'мимо'}).`,
      });
      this.emitChange(true);
      return { ok: true, kind: 'letter', letter: letterToApply, found: res.found };
    }

    this._addFeed({
      type: 'system',
      nickname: 'ℹ️ Зарахування',
      text: `Не знайдено букви чи слова «${this.currentWord.word}» у репліці: «${text.slice(0, 40)}»`,
    });
    this.emitChange(true);
    return { ok: false, reason: 'Не знайдено літери чи збігу слова' };
  }

  handleLike(user, rawCount = 1) {
    const count = Math.max(1, Number(rawCount || 1));
    const player = this._ensurePlayer(user);
    this._touchPlayerActivity(player);
    const mult = this._getScoreMultiplier();
    player.score += Math.min(25, Math.max(1, Math.round(count / 10))) * mult;

    const target = this._getLikeTarget();
    this.likeMeter.current += count;
    if (this.likeMeter.current >= target) {
      this.likeMeter.current = this.likeMeter.current % target;
      this.likeMeter.overflows += 1;
      this.likeMeter.lastChargeAt = Date.now();

      this.onLikeExplosion();
      this.onSfx('fanfare');

      this._addFeed({
        type: 'system',
        nickname: '⚡ НАРОДНИЙ СПІН (100%)',
        avatar: player.avatar,
        text: `Шкала лайків заповнена (${target.toLocaleString('uk-UA')})! Безкоштовний Спін!`,
      });

      this.enqueueEvent({
        type: 'LIKE_CHARGE',
        durationMs: 2800,
        payload: {
          player: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
          target,
        },
      });
      this.enqueueSpin(player, { comboCount: 2, multiplier: Math.max(2, mult) });
      this._triggerDynamicBotEvent('gift', 'like_charge', {
        nickname: player.nickname,
        target,
        priority: true,
      });
      this.emitChange(true);
      return;
    }
    this.emitChange(false);
  }

  _emitGiftBannerAndPoints(player, { giftName, tier, unitDiamonds, repeatCount, customHeadline = '' }) {
    const scoring = this.settings.scoring || DEFAULT_SCORING;
    const tiers = normalizeGiftTiers(this.settings.giftTiers, scoring);
    const tierObj = tiers[Math.max(0, Math.min(3, Number(tier || 1) - 1))];
    const perCoin = clampInt(scoring.pointsPerDiamond, 0, 5000, 5);
    const roundMult = this._getScoreMultiplier();
    const feverMult = this.feverActive ? 2 : 1;
    const totalDiamonds = Math.max(1, unitDiamonds * repeatCount);

    const tierBase = clampInt(tierObj?.points, 0, 100000, 500);
    const coinRate = tier === 4 ? perCoin * 2 : perCoin;

    const giftPoints = Math.round((tierBase + totalDiamonds * coinRate) * roundMult * feverMult);
    player.score += giftPoints;
    this._checkLeaderChange();
    this.lastMascotGiftTs = Date.now();

    if (scoring.giftAlertsEnabled !== false) {
      const now = Date.now();
      const dur = tier >= 2 ? 4500 : 3500;
      const feverTag = this.feverActive ? ' 🔥x2' : '';
      const alertObj = {
        id: `gift_${now}_${Math.random().toString(36).slice(2, 6)}`,
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        tier,
        count: repeatCount,
        diamondCount: totalDiamonds,
        points: giftPoints,
        feverActive: this.feverActive,
        headline: customHeadline
          ? `${customHeadline.replace('{{POINTS}}', String(giftPoints))}${feverTag}`
          : '',
        ts: now,
        endsAt: now + dur,
      };
      this.activeGiftAlert = alertObj;
      this.onGiftAlert(alertObj);
      this.onSfx(tier >= 2 ? 'fanfare' : 'cash');
    }

    return { totalDiamonds, giftPoints };
  }

  handleGift(user, giftInfo) {
    const scoring = this.settings.scoring || DEFAULT_SCORING;
    const tiers = normalizeGiftTiers(this.settings.giftTiers, scoring);
    const t1Min = tiers[0].minCoins;
    const t2Min = tiers[1].minCoins;
    const t3Min = tiers[2].minCoins;
    const t4Min = tiers[3].minCoins;

    const unitDiamonds = Math.max(
      0,
      Number(giftInfo?.unitDiamonds ?? giftInfo?.diamondCount ?? 0)
    );
    const repeatCount = Math.max(1, Number(giftInfo?.repeatCount ?? giftInfo?.comboCount ?? 1));
    const totalDiamonds = Math.max(
      unitDiamonds,
      Number(giftInfo?.diamondCount ?? unitDiamonds * repeatCount)
    );
    const giftName = giftInfo?.giftName || 'Подарунок';
    const actionMode = scoring.giftActionMode || 'points_banner_spin';

    // STRICT FILTER: Ignore ANY gift whose unit value is below Tier 1 threshold
    if (unitDiamonds < t1Min) {
      const uid = String(user?.uniqueId || user?.nickname || 'guest').toLowerCase();
      const nick = String(user?.nickname || user?.uniqueId || 'Гість').slice(0, 24);
      const avatar = user?.avatar || getDiceBearAvatar(uid);
      this._addFeed({
        type: 'gift_ignored',
        uniqueId: uid,
        nickname: nick,
        avatar,
        giftName,
        unitDiamonds,
        diamondCount: totalDiamonds,
        text: `ігнор <${t1Min}🪙 (${giftName} ${unitDiamonds}🪙 ×${repeatCount})`,
      });
      this.emitChange(false);
      return { ignored: true, unitDiamonds };
    }

    let tier = 1;
    if (unitDiamonds >= t4Min) tier = 4;
    else if (unitDiamonds >= t3Min) tier = 3;
    else if (unitDiamonds >= t2Min) tier = 2;

    // Fallback cleanly if matched tier was toggled off
    while (tier >= 1 && tiers[tier - 1]?.enabled === false) {
      tier -= 1;
    }
    if (tier < 1) {
      return { ignored: true, unitDiamonds };
    }

    const player = this._ensurePlayer(user);
    this._touchPlayerActivity(player);

    if (actionMode === 'points_banner_only') {
      const { giftPoints } = this._emitGiftBannerAndPoints(player, {
        giftName,
        tier,
        unitDiamonds,
        repeatCount,
      });
      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier,
        text: `надіслав ${giftName} ×${repeatCount} (${totalDiamonds}🪙) → +${giftPoints} балів!`,
      });
      this.emitChange(true);
      return { ignored: false, tier, giftPoints };
    }

    // TIER 4: КОРОЛЬ ЕФІРУ
    if (tier === 4) {
      const preTop = this._getSortedLeaderboard()[0];
      const { giftPoints } = this._emitGiftBannerAndPoints(player, {
        giftName,
        tier: 4,
        unitDiamonds,
        repeatCount,
        customHeadline: `${tiers[3].giftEmoji} КОРОЛЬ ${player.nickname} • +{{POINTS}} БАЛІВ • БЛІЦ x3 + /vip!`,
      });

      let raidText = '';
      if (preTop && preTop.uniqueId !== player.uniqueId && preTop.score > 0) {
        const victim = this.players.get(preTop.uniqueId);
        if (victim) {
          const cut = Math.round(victim.score * 0.5);
          victim.score = Math.max(0, victim.score - cut);
          raidText = ` • -50% (${cut}) у ${victim.nickname}`;
        }
      }

      this.blitzActive = true;
      this.blitzSecondsLeft = 45;
      this.blitzMultiplier = 3;

      const vipInvite = this.createVipPin({
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
      });

      this._showVipNotice({
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        title: `${tiers[3].giftEmoji} КОРОЛЬ ЕФІРУ: ${player.nickname}`,
        subtitle: `СУПЕР-БЛІЦ x3 (45с)${raidText} • VIP-Слово (/vip)`,
        accent: '#FFB800',
        durationMs: 5200,
      });

      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier: 4,
        text: `надіслав ${giftName} ×${repeatCount} (${totalDiamonds}🪙) → +${giftPoints}, -50% лідеру, БЛІЦ x3 та VIP PIN ${vipInvite.pin}! ${tiers[3].giftEmoji}`,
      });

      this.triggerMemeOverlay('god_mode', {
        player,
        customText: `КОРОЛЬ ${player.nickname} • +${giftPoints} БАЛІВ!`,
      });
      this.enqueueGodMode(player, giftPoints);
      this._triggerDynamicBotEvent('gift', 'gift_tier4', {
        nickname: player.nickname,
        giftName,
        tier: 4,
        points: giftPoints,
        priority: true,
      });
      this.emitChange(true);
      return { ignored: false, tier: 4, giftPoints, vipPin: vipInvite.pin };
    }

    // TIER 3: РЕЙД БОСА
    if (tier === 3) {
      const preTop = this._getSortedLeaderboard()[0];
      const { giftPoints } = this._emitGiftBannerAndPoints(player, {
        giftName,
        tier: 3,
        unitDiamonds,
        repeatCount,
      });

      let raidText = '';
      let raidVictim = null;
      if (preTop && preTop.uniqueId !== player.uniqueId && preTop.score > 0) {
        const victim = this.players.get(preTop.uniqueId);
        const stolen = Math.max(100, Math.round(victim.score * 0.3));
        victim.score = Math.max(0, victim.score - stolen);
        player.score += stolen;
        raidVictim = victim;
        raidText = `Вкрав -${stolen} (30%) у ${victim.nickname}!`;
      } else {
        player.hasShield = true;
        this.roundBonusMultiplier = Math.max(this.roundBonusMultiplier, 2);
        raidText = '🛡️ Щит Анти-Банкроту + x2 бали на раунд!';
      }

      this.revealRandomLetter(2);
      this.onSfx('airhorn');
      this._checkLeaderChange();

      this._showVipNotice({
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        title: `${tiers[2].giftEmoji} РЕЙД БОСА: ${player.nickname}`,
        subtitle: `${raidText} • +2 літери + Супер-Спін x2!`,
        accent: '#A855F7',
        durationMs: 4500,
      });

      this.triggerMemeOverlay('raid_duel', {
        player,
        targetPlayer: raidVictim,
        customText: raidText,
      });

      this.enqueueEvent({
        type: 'BOSS_RAID',
        vip: true,
        durationMs: 4200,
        payload: {
          player: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
          points: giftPoints,
          raidText,
        },
      });
      this.enqueueSpin(player, { comboCount: repeatCount, multiplier: 2, vip: true });

      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier: 3,
        text: `надіслав ${giftName} (${totalDiamonds}🪙) → +${giftPoints}, +2 літ., ${raidText} + Супер-Спін x2! ${tiers[2].giftEmoji}`,
      });
      this._triggerDynamicBotEvent('gift', 'gift_tier3', {
        nickname: player.nickname,
        giftName,
        tier: 3,
        points: giftPoints,
        priority: true,
      });
      this.emitChange(true);
      return { ignored: false, tier: 3, giftPoints };
    }

    // TIER 2: DJ ЕФІРУ — ЗАМОВЛЕННЯ ПІСНІ
    if (tier === 2) {
      const { giftPoints } = this._emitGiftBannerAndPoints(player, {
        giftName,
        tier: 2,
        unitDiamonds,
        repeatCount,
        customHeadline: `🎵 DJ ${player.nickname} • +{{POINTS}} БАЛІВ! Пиши назву пісні в чат!`,
      });

      const now = Date.now();
      this.djWindows.set(player.uniqueId, {
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        expiresAt: now + 90000,
      });

      this.revealRandomLetter(1);
      this._showVipNotice({
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        title: `🎵 DJ ${player.nickname} • +${giftPoints} БАЛІВ!`,
        subtitle: '90с вікно відкрито — пиши назву пісні в чат TikTok!',
        accent: '#00F5A0',
        durationMs: 4500,
      });

      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier: 2,
        text: `надіслав ${giftName} (${totalDiamonds}🪙) → +${giftPoints}, +1 літ. + DJ-слот 90с! ${tiers[1].giftEmoji}`,
      });
      this._triggerDynamicBotEvent('gift', 'gift_tier2', {
        nickname: player.nickname,
        giftName,
        tier: 2,
        points: giftPoints,
        priority: true,
      });
      this.emitChange(true);
      return { ignored: false, tier: 2, giftPoints };
    }

    // TIER 1: ЗАРЯД -> points + VIP 3D Spin
    const { giftPoints } = this._emitGiftBannerAndPoints(player, {
      giftName,
      tier: 1,
      unitDiamonds,
      repeatCount,
      customHeadline: `${tiers[0].giftEmoji} ${player.nickname} • ${giftName} • +{{POINTS}} БАЛІВ + VIP-СПІН!`,
    });
    const mult = repeatCount >= 2 ? Math.min(8, 1 + Math.floor(Math.log2(repeatCount) + 0.5)) : 1;
    this._addFeed({
      type: 'gift',
      uniqueId: player.uniqueId,
      nickname: player.nickname,
      avatar: player.avatar,
      giftName,
      diamondCount: totalDiamonds,
      tier: 1,
      text: `надіслав ${giftName} ×${repeatCount} (${totalDiamonds}🪙) → +${giftPoints} і крутить 3D-Барабан! ${tiers[0].giftEmoji}`,
    });
    this.triggerMemeOverlay('thug_life', {
      player,
      customText: `${giftName} • +${giftPoints} БАЛІВ!`,
    });
    this.enqueueSpin(player, { comboCount: repeatCount, multiplier: mult });
    this._triggerDynamicBotEvent('gift', 'gift_tier1', {
      nickname: player.nickname,
      giftName,
      tier: 1,
      points: giftPoints,
      priority: true,
    });
    this.emitChange(true);
    return { ignored: false, tier: 1, giftPoints };
  }

  _flushGiftCombo(uniqueId) {
    const buf = this.giftComboBuffers.get(uniqueId);
    if (!buf) return;
    this.giftComboBuffers.delete(uniqueId);
    clearTimeout(buf.timer);

    const { user, unitDiamonds, diamonds, count, giftName } = buf;
    this.handleGift(user, {
      giftName,
      unitDiamonds,
      repeatCount: count,
      diamondCount: diamonds,
      aggregateCombo: false,
    });
  }

  enqueueSpin(
    user,
    { comboCount = 1, multiplier = 1, vip = false, forcedSectorIndex = null, durationMs = 6100 } = {}
  ) {
    const player = this._ensurePlayer(user);
    const hasForced =
      typeof forcedSectorIndex === 'number' &&
      forcedSectorIndex >= 0 &&
      forcedSectorIndex < WHEEL_SECTORS.length;
    const sectorIndex = hasForced
      ? forcedSectorIndex
      : Math.floor(Math.random() * WHEEL_SECTORS.length);
    this.enqueueEvent({
      type: 'SPIN',
      vip: Boolean(vip),
      durationMs,
      payload: {
        spinner: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        sectorIndex,
        sector: WHEEL_SECTORS[sectorIndex],
        comboCount,
        multiplier,
      },
    });
  }

  triggerTestSector(sectorIdOrIndex, user = null) {
    let idx = -1;
    if (typeof sectorIdOrIndex === 'number') {
      idx = sectorIdOrIndex;
    } else {
      idx = WHEEL_SECTORS.findIndex((s) => s.id === sectorIdOrIndex);
    }
    if (idx < 0 || idx >= WHEEL_SECTORS.length) idx = 0;

    const top = this._getSortedLeaderboard()[0];
    const targetUser = user ||
      top || {
        uniqueId: 'test_spinner',
        nickname: 'ТестКолеса',
        avatar: getDiceBearAvatar('test_spinner'),
      };
    const p = this._ensurePlayer(targetUser);
    this._touchPlayerActivity(p);
    if (p.score < 500) p.score = 1200;
    this.enqueueSpin(p, {
      comboCount: 1,
      multiplier: 1,
      vip: true,
      forcedSectorIndex: idx,
      durationMs: 2800,
    });
    this._addFeed({
      type: 'system',
      nickname: '🧪 Тест сектора',
      avatar: p.avatar,
      text: `Примусовий запуск колеса на «${WHEEL_SECTORS[idx].label}» для ${p.nickname}`,
    });
    this.emitChange(true);
    return WHEEL_SECTORS[idx];
  }

  triggerTestEvent(kind, user = null) {
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    const targetUser = user || {
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    };
    const tiers = normalizeGiftTiers(this.settings.giftTiers, this.settings.scoring);
    if (kind === 'ignored1' || kind === 'rose') {
      const belowCoins = Math.max(1, Math.min(1, tiers[0].minCoins - 1));
      return this.handleGift(targetUser, {
        giftName: 'Троянда 🌹',
        unitDiamonds: belowCoins,
        repeatCount: 1,
        diamondCount: belowCoins,
      });
    }
    if (kind === 'tier1') {
      const t1 = tiers[0];
      return this.handleGift(targetUser, {
        giftName: `${t1.giftName} ${t1.giftEmoji}`,
        unitDiamonds: t1.minCoins,
        repeatCount: 1,
        diamondCount: t1.minCoins,
      });
    }
    if (kind === 'tier2' || kind === 'box') {
      const t2 = tiers[1];
      return this.handleGift(targetUser, {
        giftName: `${t2.giftName} ${t2.giftEmoji}`,
        unitDiamonds: t2.minCoins,
        repeatCount: 1,
        diamondCount: t2.minCoins,
      });
    }
    if (kind === 'tier3' || kind === 'sniper') {
      const t3 = tiers[2];
      return this.handleGift(targetUser, {
        giftName: `${t3.giftName} ${t3.giftEmoji}`,
        unitDiamonds: t3.minCoins,
        repeatCount: 1,
        diamondCount: t3.minCoins,
      });
    }
    if (kind === 'tier4' || kind === 'galaxy') {
      const t4 = tiers[3];
      return this.handleGift(targetUser, {
        giftName: `${t4.giftName} ${t4.giftEmoji}`,
        unitDiamonds: t4.minCoins,
        repeatCount: 1,
        diamondCount: t4.minCoins,
      });
    }
    if (kind === 'like100') {
      return this.handleLike(targetUser, this._getLikeTarget());
    }
    if (kind === 'blitz') {
      return this.triggerBlitzRound(2);
    }
    if (kind === 'fever') {
      return this.triggerDonateFever();
    }
    if (kind === 'win' && this.currentWord?.word) {
      return this.handleChatMessage(targetUser, this.currentWord.word);
    }
    return null;
  }

  enqueueBlackBox(user) {
    const player = this._ensurePlayer(user);
    const outcomes = ['plus_1200', 'open_2', 'round_x2', 'fart_troll'];
    const pick = outcomes[Math.floor(Math.random() * outcomes.length)];

    let effectTitle = '';
    let effectDesc = '';
    if (pick === 'plus_1200') {
      effectTitle = 'КІБЕР-КЕШ +1200 💰';
      effectDesc = '+1200 балів прямо в рейтинг!';
    } else if (pick === 'open_2') {
      effectTitle = 'ПОДВІЙНЕ ВІДКРИТТЯ 🔓';
      effectDesc = '+2 літери на 3D-табло та +300 балів!';
    } else if (pick === 'round_x2') {
      effectTitle = 'ТУРБО-РАУНД x2 🔥';
      effectDesc = 'Усі бали в цьому раунді множаться на x2!';
    } else {
      effectTitle = '🤡 МЕМ-ТРОЛІНГ!';
      effectDesc = '🤡 +1 бал і пук із ревербом 💨';
    }

    this.enqueueEvent({
      type: 'BLACK_BOX',
      durationMs: 4000,
      payload: {
        player: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        outcome: pick,
        effectTitle,
        effectDesc,
      },
    });
  }

  enqueueSniper(user) {
    const player = this._ensurePlayer(user);
    const mult = this._getScoreMultiplier();
    this.enqueueEvent({
      type: 'SNIPER',
      vip: true,
      durationMs: 4200,
      payload: {
        player: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        points: 2000 * mult,
        alreadyCredited: true,
      },
    });
  }

  enqueueGodMode(user, creditedPoints = null) {
    const player = this._ensurePlayer(user);
    const mult = this._getScoreMultiplier();
    this.enqueueEvent({
      type: 'GOD_MODE',
      vip: true,
      durationMs: 10000,
      payload: {
        player: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        points: creditedPoints !== null ? creditedPoints : 5000 * mult,
        alreadyCredited: creditedPoints !== null,
      },
    });
  }

  enqueueChallenge(triggerPlayer = null) {
    const challengeText = HOST_CHALLENGES[Math.floor(Math.random() * HOST_CHALLENGES.length)];
    this.enqueueEvent({
      type: 'HOST_CHALLENGE',
      durationMs: 12000,
      payload: {
        challengeText,
        by: triggerPlayer?.nickname || 'Колесо Хаосу',
      },
    });
  }

  enqueueEvent(evt) {
    const eventObj = {
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...evt,
    };

    if (this.eventQueue.length >= MAX_QUEUE_LENGTH && !eventObj.vip) {
      const targetUser =
        eventObj.payload?.spinner || eventObj.payload?.player || eventObj.payload?.winner;
      if (targetUser) {
        const p = this._ensurePlayer(targetUser);
        const bonus = 350 * this._getScoreMultiplier();
        p.score += bonus;
        this._addFeed({
          type: 'system',
          nickname: p.nickname,
          avatar: p.avatar,
          text: `🎁 Черга переповнена (12/12) → миттєвий бонус +${bonus} балів!`,
        });
        this.emitChange(true);
      }
      return;
    }

    if (eventObj.vip) {
      const firstNonVip = this.eventQueue.findIndex((item) => !item.vip);
      if (firstNonVip === -1) this.eventQueue.push(eventObj);
      else this.eventQueue.splice(firstNonVip, 0, eventObj);
    } else {
      this.eventQueue.push(eventObj);
    }

    if (!this.activeEvent) {
      this._activateNextEvent();
    } else {
      this.emitChange(true);
    }
  }

  _activateNextEvent() {
    if (this.activeEvent || !this.eventQueue.length) {
      this.isSpinning = this.activeEvent?.type === 'SPIN';
      this.blackBoxActive = this.activeEvent?.type === 'BLACK_BOX';
      return;
    }
    const next = this.eventQueue.shift();
    const now = Date.now();
    next.startedAt = now;
    next.endsAt = now + (next.durationMs || 4000);
    this.activeEvent = next;
    this.activeEventSpinResolved = false;

    this.isSpinning = next.type === 'SPIN';
    this.blackBoxActive = next.type === 'BLACK_BOX';
    this.spinStartedAt = next.type === 'SPIN' ? now : 0;

    if (next.type === 'SPIN') {
      this.currentSpinner = next.payload.spinner;
    } else if (next.type === 'BLACK_BOX') {
      this.currentSpinner = next.payload.player;
      this._applyBlackBoxOutcome(next);
    } else if (next.type === 'SNIPER') {
      const p = this._ensurePlayer(next.payload.player);
      if (!next.payload.alreadyCredited) {
        p.score += next.payload.points || 2000;
        this.revealRandomLetter(2);
      }
    } else if (next.type === 'GOD_MODE') {
      const p = this._ensurePlayer(next.payload.player);
      if (!next.payload.alreadyCredited) {
        p.score += next.payload.points || 5000;
      }
      for (const pl of this.players.values()) pl.isKing = false;
      p.isKing = true;
      this.kingOfStream = {
        uniqueId: p.uniqueId,
        nickname: p.nickname,
        avatar: p.avatar,
        expiresAt: now + 10000,
      };
    }

    this.emitChange(true);
  }

  _applyBlackBoxOutcome(event) {
    const p = this._ensurePlayer(event.payload.player);
    const mult = this._getScoreMultiplier();
    const out = event.payload.outcome;
    if (out === 'open_2') {
      p.score += 300 * mult;
      this.revealRandomLetter(2);
      this.onSfx('bell');
    } else if (out === 'plus_1200') {
      p.score += 1200 * mult;
      this.onSfx('cash');
    } else if (out === 'round_x2') {
      this.roundBonusMultiplier = Math.max(this.roundBonusMultiplier, 2);
      this.onSfx('fanfare');
    } else if (out === 'fart_troll') {
      p.score += 1;
      this.onSfx('fart');
      this.onMemeAuto(2);
    } else {
      p.score += 600 * mult;
      this.onSfx('box');
    }
    this._checkLeaderChange();
  }

  resolveSpinEvent(eventId) {
    const ev = this.activeEvent;
    if (!ev || ev.id !== eventId || ev.type !== 'SPIN' || this.activeEventSpinResolved) return;
    this.activeEventSpinResolved = true;

    const sector = ev.payload.sector;
    const spinner = this._ensurePlayer(ev.payload.spinner);
    const spinMult = Number(ev.payload.multiplier || 1);
    const totalMult = spinMult * this._getScoreMultiplier();
    let resultBanner = `${sector.label}`;

    let botReaction = null;

    if (sector.type === 'points' || sector.type === 'jackpot') {
      const gain = (sector.value || (sector.type === 'jackpot' ? 1000 : 500)) * totalMult;
      spinner.score += gain;
      resultBanner = `${spinner.nickname}: +${gain} балів${spinMult > 1 ? ` (×${spinMult}!)` : ''}`;
      if (sector.type === 'jackpot') {
        ev.payload.outcomeVisual = 'jackpot';
        this.onSfx('fanfare');
        this.onMemeAuto(10);
        botReaction = {
          reason: 'gift',
          eventType: 'wheel_jackpot',
          context: {
            nickname: spinner.nickname,
            sectorType: sector.type,
            sectorLabel: sector.label,
            gain,
            points: gain,
            priority: true,
          },
        };
      } else {
        ev.payload.outcomeVisual = 'gold';
        this.onSfx(sector.value === 777 ? 'bell' : 'cash');
        botReaction = {
          reason: 'gift',
          eventType: 'wheel_points',
          context: {
            nickname: spinner.nickname,
            sectorType: sector.type,
            sectorLabel: sector.label,
            gain,
            points: gain,
            priority: true,
          },
        };
      }
    } else if (sector.type === 'double') {
      this.roundBonusMultiplier = Math.max(this.roundBonusMultiplier, 2);
      ev.payload.outcomeVisual = 'gold';
      resultBanner = `⚡ x2 БАЛІВ! Усі бали раунду ×${this.roundBonusMultiplier} для всіх!`;
      this.onSfx('fanfare');
      botReaction = {
        reason: 'gift',
        eventType: 'wheel_double',
        context: {
          nickname: spinner.nickname,
          sectorType: sector.type,
          sectorLabel: sector.label,
          priority: true,
        },
      };
    } else if (sector.type === 'open_letter') {
      const gain = (sector.value || 300) * totalMult;
      spinner.score += gain;
      this.revealRandomLetter(spinMult >= 3 ? 2 : 1);
      resultBanner = `🔓 ЛІТЕРА+! ${spinner.nickname} відкриває літеру +${gain} б.!`;
      botReaction = {
        reason: 'gift',
        eventType: 'wheel_open_letter',
        context: {
          nickname: spinner.nickname,
          sectorType: sector.type,
          sectorLabel: sector.label,
          gain,
          points: gain,
          priority: true,
        },
      };
    } else if (sector.type === 'bankrupt') {
      if (spinner.hasShield) {
        spinner.hasShield = false;
        ev.payload.outcomeVisual = 'shield';
        resultBanner = `🛡️ Щит врятував ${spinner.nickname} від БАНКРОТУ!`;
        this.onSfx('shield_break');
        botReaction = {
          reason: 'bankrupt',
          eventType: 'wheel_shield_save',
          context: {
            nickname: spinner.nickname,
            sectorType: sector.type,
            sectorLabel: sector.label,
            shieldSaved: true,
            priority: true,
          },
        };
      } else {
        const burned = spinner.score < 300 ? spinner.score : Math.round(spinner.score * 0.5);
        spinner.score = Math.max(0, spinner.score - burned);
        resultBanner =
          burned > 0
            ? `💀 БАНКРОТ! ${spinner.nickname} втратив ${burned} балів!`
            : `💀 БАНКРОТ у 0 для ${spinner.nickname}!`;
        ev.payload.outcomeVisual = 'bankrupt';
        this.lastMascotBankruptTs = Date.now();
        this.onSfx('bankrupt');
        this._triggerAutoMeme({
          emoji: '💀',
          text: `БАНКРОТ для ${spinner.nickname}!`,
          accent: '#FF2A54',
          memeSlot: 1,
          cooldownMs: 12000,
        });
        this.triggerMemeOverlay('wasted', {
          player: spinner,
          customText: burned > 0 ? `СПАЛИВ -${burned} БАЛІВ!` : 'ПОТРАЧЕНО У НУЛЬ!',
        });
        botReaction = {
          reason: 'bankrupt',
          eventType: 'bankrupt',
          context: {
            nickname: spinner.nickname,
            sectorType: sector.type,
            sectorLabel: sector.label,
            burned,
            shieldSaved: false,
            priority: true,
          },
        };
      }
    } else if (sector.type === 'gop_stop') {
      const sorted = this._getSortedLeaderboard();
      const victimRow = sorted.find((pl) => pl.uniqueId !== spinner.uniqueId && pl.score > 0);
      if (victimRow) {
        const victim = this.players.get(victimRow.uniqueId);
        const stolen = Math.max(50, Math.round(victim.score * 0.25));
        victim.score = Math.max(0, victim.score - stolen);
        spinner.score += stolen;
        resultBanner = `🔫 ГОП-СТОП! ${spinner.nickname} гопнув ${victim.nickname} на +${stolen} балів!`;
        this.onMemeAuto(8);
        this.triggerMemeOverlay('raid_duel', {
          player: spinner,
          targetPlayer: victim,
          customText: `ГОП-СТОП! ВІДЖАВ +${stolen} БАЛІВ!`,
        });
        botReaction = {
          reason: 'gift',
          eventType: 'wheel_gop_stop',
          context: {
            nickname: spinner.nickname,
            victim: victim.nickname,
            stolen,
            sectorType: sector.type,
            sectorLabel: sector.label,
            priority: true,
          },
        };
      } else {
        const gain = 400 * totalMult;
        spinner.score += gain;
        resultBanner = `🔫 ГОП-СТОП! +${gain} балів для ${spinner.nickname}!`;
        botReaction = {
          reason: 'gift',
          eventType: 'wheel_points',
          context: {
            nickname: spinner.nickname,
            sectorType: sector.type,
            sectorLabel: sector.label,
            gain,
            points: gain,
            priority: true,
          },
        };
      }
      this.onSfx('airhorn');
    } else if (sector.type === 'black_box') {
      resultBanner = `📦 ЧОРНА СКРИНЬКА летить для ${spinner.nickname}!`;
      this.enqueueBlackBox(spinner);
      botReaction = {
        reason: 'gift',
        eventType: 'wheel_black_box',
        context: {
          nickname: spinner.nickname,
          sectorType: sector.type,
          sectorLabel: sector.label,
          effectTitle: 'Чорна скринька',
          priority: true,
        },
      };
    } else if (sector.type === 'hint') {
      let gain = (sector.value || 250) * totalMult;
      if (!this.hint1Visible) this.hint1Visible = true;
      else if (!this.hint2Visible) this.hint2Visible = true;
      else gain = 450 * totalMult;
      spinner.score += gain;
      resultBanner = `💡 Підказка відкрита! +${gain} балів (${spinner.nickname})`;
      this.onSfx('bell');
      botReaction = {
        reason: 'gift',
        eventType: 'wheel_hint',
        context: {
          nickname: spinner.nickname,
          sectorType: sector.type,
          sectorLabel: sector.label,
          gain,
          points: gain,
          priority: true,
        },
      };
    } else if (sector.type === 'castling') {
      const sorted = this._getSortedLeaderboard();
      const top3Others = sorted.slice(0, 3).filter((pl) => pl.uniqueId !== spinner.uniqueId);
      if (top3Others.length > 0) {
        const pickRow = top3Others[Math.floor(Math.random() * top3Others.length)];
        const target = this.players.get(pickRow.uniqueId);
        const oldSpinnerScore = spinner.score;
        const oldTargetScore = target.score;
        spinner.score = oldTargetScore;
        target.score = oldSpinnerScore;
        if (spinner.score > oldSpinnerScore) {
          resultBanner = `🔄 РОКІРОВКА: СЮДИИИ! ${spinner.nickname} забрав ${spinner.score} б. у ${target.nickname}!`;
          this.onSfx('fanfare');
          botReaction = {
            reason: 'gift',
            eventType: 'wheel_castling_win',
            context: {
              nickname: spinner.nickname,
              target: target.nickname,
              sectorType: sector.type,
              sectorLabel: sector.label,
              priority: true,
            },
          };
        } else {
          resultBanner = `🔄 РОКІРОВКА: 💀 ОЙ, НЕ ТУДИ! ${spinner.nickname} помінявся з ${target.nickname}!`;
          this.onSfx('wrong');
          if (this.settings.letterMemesEnabled) this.onLetterMeme('Б');
          botReaction = {
            reason: 'gift',
            eventType: 'wheel_castling_fail',
            context: {
              nickname: spinner.nickname,
              target: target.nickname,
              sectorType: sector.type,
              sectorLabel: sector.label,
              priority: true,
            },
          };
        }
      } else {
        const gain = 200 * totalMult;
        spinner.score += gain;
        this.revealRandomLetter(1);
        resultBanner = `🔄 РОКІРОВКА відкрила літеру +${gain} б.!`;
        this.onSfx('box');
        botReaction = {
          reason: 'gift',
          eventType: 'wheel_open_letter',
          context: {
            nickname: spinner.nickname,
            sectorType: sector.type,
            sectorLabel: sector.label,
            gain,
            points: gain,
            priority: true,
          },
        };
      }
    } else if (sector.type === 'challenge') {
      const now = Date.now();
      const reward = sector.value || 500;
      this.turboChallenge = {
        id: `turbo_${now}`,
        reward,
        endsAt: now + 20000,
        byNickname: spinner.nickname,
        text: `⚡ ЧЕЛЕНДЖ 20с! Наступна правильна літера = +${reward} балів!`,
      };
      resultBanner = `🔥 ЧЕЛЕНДЖ 20с! Наступна правильна літера = +${reward} б.!`;
      this.onSfx('airhorn');
      botReaction = {
        reason: 'gift',
        eventType: 'wheel_challenge',
        context: {
          nickname: spinner.nickname,
          sectorType: sector.type,
          sectorLabel: sector.label,
          reward,
          priority: true,
        },
      };
    } else if (sector.type === 'shield') {
      spinner.hasShield = true;
      const gain = (sector.value || 300) * totalMult;
      spinner.score += gain;
      resultBanner = `🛡️ ${spinner.nickname} отримує Щит Анти-Банкроту + ${gain} б.!`;
      this.onSfx('bell');
      botReaction = {
        reason: 'gift',
        eventType: 'wheel_shield_gain',
        context: {
          nickname: spinner.nickname,
          sectorType: sector.type,
          sectorLabel: sector.label,
          gain,
          points: gain,
          priority: true,
        },
      };
    }

    this._checkLeaderChange();
    ev.payload.resultBanner = resultBanner;
    ev.endsAt = Math.min(ev.endsAt, Date.now() + 1400);
    this._addFeed({
      type: 'system',
      nickname: spinner.nickname,
      avatar: spinner.avatar,
      text: resultBanner,
    });
    if (botReaction && this.roundStatus === 'playing') {
      this._triggerDynamicBotEvent(botReaction.reason, botReaction.eventType, botReaction.context);
    }
    this.emitChange(true);
  }

  tickSecond() {
    const now = Date.now();
    this._recomputeTrafficMetrics(now);
    let dirty = false;

    if (this.kingOfStream && now >= this.kingOfStream.expiresAt) {
      this.kingOfStream = null;
      dirty = true;
    }

    if (this.activeRoast && now >= this.activeRoast.endsAt) {
      this.activeRoast = null;
      dirty = true;
    }

    if (this.activeGiftAlert && now >= this.activeGiftAlert.endsAt) {
      this.activeGiftAlert = null;
      dirty = true;
    }

    if (this.activeVipNotice && now >= this.activeVipNotice.endsAt) {
      this.activeVipNotice = null;
      dirty = true;
    }

    if (this.activeAutoToast && now >= this.activeAutoToast.endsAt) {
      this.activeAutoToast = null;
      dirty = true;
    }

    if (this.turboChallenge && now >= this.turboChallenge.endsAt) {
      this.turboChallenge = null;
      dirty = true;
    }

    if (this.activeMemeOverlay && now >= this.activeMemeOverlay.endsAt) {
      this.activeMemeOverlay = null;
      dirty = true;
    }

    if (this.activeMemberWelcome && now >= this.activeMemberWelcome.endsAt) {
      this.activeMemberWelcome = null;
      dirty = true;
    }

    for (const [uid, win] of this.djWindows.entries()) {
      if (now >= win.expiresAt) {
        this.djWindows.delete(uid);
        dirty = true;
      }
    }

    // Donate Fever x2 countdown (runs smoothly for 45s)
    if (this.feverActive && !this.letterWave.paused) {
      this.feverSecondsLeft = Math.max(0, (this.feverSecondsLeft || 0) - 1);
      if (this.feverSecondsLeft <= 0) {
        this.feverActive = false;
        this.feverSecondsLeft = 0;
        this._addFeed({
          type: 'system',
          nickname: '🔥 Донат-Лихоманка',
          text: 'Донат-Лихоманка x2 завершилась! Чекайте наступний цикл!',
        });
      }
      dirty = true;
    }

    // AFK Eviction check every 5 seconds
    this.afkCheckCounter = (this.afkCheckCounter + 1) % 5;
    const afkMin = clampInt(this.settings.gameRules?.afkTimeoutMinutes, 0, 60, 5);
    if (this.afkCheckCounter === 0 && afkMin > 0 && this.players.size > 0) {
      const timeoutMs = afkMin * 60000;
      const warnMs = Math.max(15000, timeoutMs - 30000);
      for (const [uid, p] of Array.from(this.players.entries())) {
        if (this.activeDjTrack?.uniqueId === uid) continue;
        if (this.isSpinning && this.currentSpinner?.uniqueId === uid) continue;
        const idleMs = now - (p.lastActiveAt || now);
        if (idleMs >= timeoutMs) {
          this.players.delete(uid);
          this.djWindows.delete(uid);
          if (this.kingOfStream?.uniqueId === uid) this.kingOfStream = null;
          if (this.lastWinnerId === uid) this.lastWinnerId = null;
          this._checkLeaderChange();
          this._addFeed({
            type: 'system',
            nickname: '⏳ AFK-виліт',
            text: `${p.nickname} вибув через ${afkMin} хв без активності.`,
          });
          dirty = true;
        } else if (idleMs >= warnMs && !p.afkWarning) {
          p.afkWarning = true;
          p.afkWarnedAt = now;
          this._showAutoToast(
            '⏳',
            `${p.nickname}, напиши літеру або слово — виліт через 30с!`,
            '#F59E0B',
            3500
          );
          dirty = true;
        }
      }
    }

    // Active event queue lifecycle
    if (this.activeEvent) {
      if (this.activeEvent.type === 'SPIN' && !this.activeEventSpinResolved) {
        if (now >= this.activeEvent.startedAt + 4900) {
          this.resolveSpinEvent(this.activeEvent.id);
        }
      }
      if (now >= this.activeEvent.endsAt) {
        const finished = this.activeEvent;
        this.activeEvent = null;
        this.activeEventSpinResolved = false;
        this.isSpinning = false;
        this.blackBoxActive = false;
        this.spinStartedAt = 0;

        if (finished.type === 'ROUND_WIN' && this.settings.gameRules?.autoNextRound) {
          this._startNewRound(null, false);
        }
        this._activateNextEvent();
        dirty = true;
      }
    }

    // Blitz 45-sec timer
    if (this.roundStatus === 'playing' && !this.letterWave.paused && this.blitzActive) {
      this.blitzSecondsLeft -= 1;
      if (this.blitzSecondsLeft <= 0) {
        this.blitzActive = false;
        this.blitzSecondsLeft = 0;
        this.blitzMultiplier = 2;
        this.onSfx('bell');
        this._addFeed({
          type: 'system',
          nickname: '⚡ БЛІЦ',
          text: `Час бліцу вичерпано! Слово було: ${this.currentWord.word}`,
        });
        this._startNewRound(null, false);
        return;
      }
      dirty = true;
    }

    // Autonomous Showrunner: Round Bomb + Auto Hints + Anti-Silence + AI Autopilot
    if (this.roundStatus === 'playing' && !this.letterWave.paused) {
      this.roundElapsedSec += 1;
      this.roundStagnationSec += 1;

      if (this.bombTotalSec > 0 && !this.blitzActive) {
        if (!this.hint1Visible && this.roundElapsedSec >= 25 && this.currentWord?.hint1) {
          this.revealHint(1);
          if (this.settings.aiMode !== 'off') {
            this._triggerDynamicBotEvent('quiet', 'hint1', {});
          }
        }
        if (!this.hint2Visible && this.roundElapsedSec >= 45 && this.currentWord?.hint2) {
          this.revealHint(2);
          if (this.settings.aiMode !== 'off') {
            this._triggerDynamicBotEvent('quiet', 'hint2', {});
          }
        }

        this.bombSecondsLeft = Math.max(0, (this.bombSecondsLeft || 0) - 1);
        if (this.bombSecondsLeft > 0 && this.bombSecondsLeft <= 15) {
          this.onSfx('bomb_tick');
        }
        if (this.bombSecondsLeft <= 0) {
          this._explodeRoundBomb();
          return;
        }
        dirty = true;
      }

      const antiSec = clampInt(this.settings.gameRules?.antiSilenceSec, 10, 60, 18);
      if (
        !this.isSpinning &&
        !this.activeEvent &&
        this.settings.aiMode !== 'off' &&
        now - this.lastChatAt >= antiSec * 1000 &&
        now - this.lastAntiSilenceAt >= antiSec * 1000
      ) {
        this.lastAntiSilenceAt = now;
        const hiddenCount = this.revealedMask.filter((v) => !v).length;
        if (hiddenCount > 1) {
          const opened = this.revealRandomLetter(1);
          if (opened.length) {
            this._showAutoToast(
              '⚡',
              `Чат притих (${antiSec}с) → відкрили літеру «${opened[0]}»!`,
              '#00F5A0',
              3400
            );
            this._triggerDynamicBotEvent('quiet', 'anti_silence', {
              action: 'letter',
              letter: opened[0],
            });
          }
        } else if (!this.turboChallenge) {
          this.turboChallenge = {
            id: `turbo_${now}`,
            reward: 150,
            endsAt: now + 20000,
            byNickname: 'ШІ-Режисер',
            text: '⚡ ЧЕЛЕНДЖ АНТИ-ТИША! +150 балів за літеру (20с)!',
          };
          this.onSfx('airhorn');
          this._showAutoToast('🔥', 'ЧЕЛЕНДЖ +150 БАЛІВ (20с)! Пиши літеру!', '#FFB800', 3400);
          this._triggerDynamicBotEvent('quiet', 'anti_silence', {
            action: 'challenge',
            reward: 150,
          });
          dirty = true;
        }
      }

      if (this.settings.aiMode === 'autopilot') {
        const h1Sec = Math.max(15, Number(this.settings.aiConfig?.hint1AfterSec || 35));
        const h2Sec = Math.max(h1Sec + 15, Number(this.settings.aiConfig?.hint2AfterSec || 65));

        if (!this.roundIntroSpoken && this.roundElapsedSec >= 2 && this.currentWord) {
          this.roundIntroSpoken = true;
          this._speakAutopilotDynamic('round_start', {}, 2000);
        } else if (!this.roundJokeSpoken && this.roundElapsedSec >= 22 && this.currentWord?.hostJoke) {
          this.roundJokeSpoken = true;
          this._speakAutopilotThrottled(this.currentWord.hostJoke, 8000);
        } else if (!this.hint1Visible && this.roundStagnationSec >= h1Sec && this.currentWord?.hint1) {
          this.revealHint(1);
          this._speakAutopilotDynamic('hint1', {}, 6000);
        } else if (!this.hint2Visible && this.roundStagnationSec >= h2Sec && this.currentWord?.hint2) {
          this.revealHint(2);
          this._speakAutopilotDynamic('hint2', {}, 6000);
        } else if (now - this.lastChatAt >= 20000 && now - this.lastBotProvokeAt >= 20000) {
          this.lastBotProvokeAt = now;
          this._speakAutopilotDynamic('quiet', {}, 10000);
        }
      } else if (
        this.settings.botEnabled &&
        this.trafficMode === 'quiet' &&
        now - this.lastChatAt >= 25000 &&
        now - this.lastBotProvokeAt >= 25000
      ) {
        this.lastBotProvokeAt = now;
        this._triggerDynamicBotEvent('quiet', 'quiet', {});
      }
    }

    // Letter wave adaptive countdown
    if (this.roundStatus === 'playing' && !this.letterWave.paused) {
      this.lastWaveTickAt = now;
      if (this._getEffectiveLetterMode() === 'wave') {
        this.letterWave.secondsLeft -= 1;
        if (this.letterWave.secondsLeft <= 0) {
          this._resolveLetterWave();
          return;
        }
        dirty = true;
      }
    }

    if (dirty) {
      this.emitChange(false);
    }
  }

  _resolveLetterWave() {
    const entries = Array.from(this.letterWave.counts.entries()).sort((a, b) => b[1].count - a[1].count);
    if (entries.length > 0) {
      const [letter, info] = entries[0];
      const voter = this._ensurePlayer(info.firstVoter);
      this._applyLetterToBoard(letter, voter);
    }

    this.letterWave.counts.clear();
    this.letterWave.voters.clear();
    this.letterWave.secondsLeft = this.letterWave.duration;
    this.lastWaveTickAt = Date.now();
    this.emitChange(true);
  }

  getTopVotedLetters() {
    return Array.from(this.letterWave.counts.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 3)
      .map(([letter, info]) => ({ letter, count: info.count }));
  }

  getSnapshot(includeSecret = true) {
    const now = Date.now();
    const chars = this.currentWord ? Array.from(this.currentWord.word) : [];
    const revealedLetters = chars.map((ch, idx) => (this.revealedMask[idx] ? ch : null));
    const hypeActive = this._isHypeActive(now);

    const activeVipInvites = includeSecret
      ? Array.from(this.vipInvites.values())
          .filter((inv) => !inv.used && now < inv.expiresAt)
          .sort((a, b) => b.createdAt - a.createdAt)
      : [];

    const pendingVipList = includeSecret ? this.pendingVipRequests.slice() : [];
    const activeDjWinList = includeSecret
      ? Array.from(this.djWindows.values()).filter((w) => now < w.expiresAt)
      : [];

    return {
      round: {
        roundNumber: this.roundNumber,
        category: this.currentWord?.category || '',
        activeCategoryFilter: this.activeCategoryFilter,
        clue: this.currentWord?.clue || '',
        hint1: this.currentWord?.hint1 || '',
        hint2: this.currentWord?.hint2 || '',
        hostJoke: includeSecret ? this.currentWord?.hostJoke || '' : undefined,
        difficulty: this.currentWord?.difficulty || 2,
        hint1Visible: this.hint1Visible,
        hint2Visible: this.hint2Visible,
        wordLength: chars.length,
        revealedLetters,
        usedLetters: Array.from(this.usedLetters),
        usedWrongLetters: Array.from(this.usedWrongLetters),
        letterModeEffective: this._getEffectiveLetterMode(),
        wordSecret: includeSecret ? this.currentWord?.word || '' : undefined,
        donorName: this.donorName,
        status: this.roundStatus,
        blitzActive: this.blitzActive,
        blitzSecondsLeft: this.blitzSecondsLeft,
        blitzMultiplier: this.blitzMultiplier,
        roundBonusMultiplier: this.roundBonusMultiplier,
        bombTotalSec: this.bombTotalSec,
        bombSecondsLeft: this.bombSecondsLeft,
        feverActive: this.feverActive,
        feverSecondsLeft: this.feverSecondsLeft,
        wrongStreak: this.wrongStreak,
        lastMissTs: this.lastMissTs,
        lastMascotGiftTs: this.lastMascotGiftTs,
        lastMascotBankruptTs: this.lastMascotBankruptTs,
      },
      leaderboard: this._getSortedLeaderboard(),
      letterWave: {
        secondsLeft: this.letterWave.secondsLeft,
        duration: this.letterWave.duration,
        paused: this.letterWave.paused,
        topLetters: this.getTopVotedLetters(),
        lastResult: this.letterWave.lastResult,
      },
      traffic: {
        cpm: this.cpm,
        mode: this.trafficMode,
        hypeActive,
        hypeSecondsLeft: hypeActive ? Math.max(0, Math.ceil((this.hypeUntil - now) / 1000)) : 0,
        multiplier: this._getScoreMultiplier(now),
      },
      likeMeter: {
        current: this.likeMeter.current,
        target: this._getLikeTarget(),
        customTarget: this.likeMeter.customTarget,
        overflows: this.likeMeter.overflows,
        lastChargeAt: this.likeMeter.lastChargeAt,
      },
      djQueue: this.djQueue.slice(),
      activeDjTrack: this.activeDjTrack,
      activeDjWindows: activeDjWinList,
      turboChallenge:
        this.turboChallenge && now < this.turboChallenge.endsAt
          ? {
              ...this.turboChallenge,
              secondsLeft: Math.max(0, Math.ceil((this.turboChallenge.endsAt - now) / 1000)),
            }
          : null,
      vipInvites: activeVipInvites,
      pendingVipRequests: pendingVipList,
      activeEvent: this.activeEvent,
      activeRoast: this.activeRoast,
      activeGiftAlert: this.activeGiftAlert,
      activeVipNotice: this.activeVipNotice,
      activeAutoToast: this.activeAutoToast,
      activeMemeOverlay: this.activeMemeOverlay,
      activeMemberWelcome: this.activeMemberWelcome,
      isSpinning: this.isSpinning,
      blackBoxActive: this.blackBoxActive,
      queueLength: this.eventQueue.length,
      currentSpinner: this.currentSpinner,
      kingOfStream: this.kingOfStream,
      recentEvents: this.recentEvents.slice(),
      giftTiers: normalizeGiftTiers(this.settings.giftTiers, this.settings.scoring),
      settings: {
        ...this.settings,
        giftTiers: normalizeGiftTiers(this.settings.giftTiers, this.settings.scoring),
        effectiveMusicPreset: this._getEffectiveMusicPreset(now),
      },
      aiMode: this.settings.aiMode,
      aiConfig: { ...this.settings.aiConfig },
      simStatus: { ...this.simStatus },
      tiktokStatus: { ...this.tiktokStatus },
    };
  }

  emitChange(immediate = false) {
    const now = Date.now();
    if (immediate || now - this._lastEmitAt >= 200) {
      if (this._emitTimer) {
        clearTimeout(this._emitTimer);
        this._emitTimer = null;
      }
      this._lastEmitAt = now;
      this.onChange(this.getSnapshot(true), this);
      return;
    }

    if (!this._emitTimer) {
      const delay = Math.max(16, 200 - (now - this._lastEmitAt));
      this._emitTimer = setTimeout(() => {
        this._emitTimer = null;
        this._lastEmitAt = Date.now();
        this.onChange(this.getSnapshot(true), this);
      }, delay);
    }
  }
}
