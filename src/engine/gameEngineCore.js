import {
  WHEEL_SECTORS,
  HOST_CHALLENGES,
  ROAST_STAMPS,
  BOT_PROVOKE_LINES,
  DEFAULT_GAME_RULES,
  DEFAULT_SCORING,
  SIM_BOTS,
  getPlayerTitle,
  getPlayerTitleBadge,
  normalizeWordGuess,
  parseChatAttempt,
  getDiceBearAvatar,
} from '../data/gameConstants.js';
import { scoreCommentForRoast } from '../ai/aiDirector.js';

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
      onBotSpeak,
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
    this.onBotSpeak = onBotSpeak || (() => {});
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
    this.roundStatus = 'playing'; // 'playing' | 'won'
    this.roundWonAt = 0;

    this.players = new Map(); // uniqueId -> { uniqueId, nickname, avatar, score, hasShield, isKing, streak }
    this.playerWordAttempts = new Map(); // uniqueId -> attempts used in current round
    this.playerLetterAttempts = new Map(); // uniqueId -> attempts used in current round
    this.playerCooldowns = new Map(); // uniqueId -> last letter timestamp
    this.lastWinnerId = null;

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

    // AI Director states
    this.roundElapsedSec = 0;
    this.roundStagnationSec = 0;
    this.wrongStreak = 0;
    this.lastAutoMemeAt = 0;
    this.lastAutopilotSpeakAt = 0;
    this.roundIntroSpoken = false;
    this.roundJokeSpoken = false;

    this.hypeUntil = 0;
    this.hypeCooldownUntil = 0;

    this.blitzActive = false;
    this.blitzSecondsLeft = 0;

    this.likeMeter = {
      current: 0,
      customTarget: null, // null = adaptive (150 quiet / 500 normal / 1000 crowd)
      overflows: 0,
      lastChargeAt: 0,
    };

    this.activeRoast = null;
    this.activeGiftAlert = null;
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
    const created = {
      uniqueId,
      nickname,
      avatar,
      score: 0,
      hasShield: false,
      isKing: false,
      streak: 0,
    };
    this.players.set(uniqueId, created);
    return created;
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
    if (this.blitzActive || this._isHypeActive(now)) return 2;
    return 1;
  }

  _getEffectiveLetterMode() {
    const mode = this.settings.gameRules?.letterScoringMode || 'auto';
    if (mode === 'instant') return 'instant';
    if (mode === 'wave') return 'wave';
    return this.cpm < 15 ? 'instant' : 'wave';
  }

  _getLikeTarget() {
    if (this.likeMeter.customTarget && Number(this.likeMeter.customTarget) >= 50) {
      return Number(this.likeMeter.customTarget);
    }
    if (this.trafficMode === 'crowd' || this.cpm >= CROWD_CPM_THRESHOLD) return 1000;
    if (this.cpm >= 20) return 500;
    return 150;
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
    if (this.blitzActive || this._isHypeActive(now)) {
      return 'drive';
    }
    return pref !== 'auto' ? pref : 'show';
  }

  _triggerAiMeme(slot) {
    if (this.settings.aiMode === 'off') return;
    const now = Date.now();
    if (now - this.lastAutoMemeAt < 14000) return;
    this.lastAutoMemeAt = now;
    this.onMemeAuto(slot);
  }

  _speakAutopilotThrottled(text, cooldownMs = 7000) {
    if (!text || this.settings.aiMode !== 'autopilot') return;
    const now = Date.now();
    if (now - this.lastAutopilotSpeakAt < cooldownMs) return;
    this.lastAutopilotSpeakAt = now;
    this.onBotSpeak({
      text,
      reason: 'autopilot',
      preset: this.settings.botVoicePreset || 'announcer',
      ts: now,
    });
  }

  _triggerBotEvent(reason, text) {
    if (!text) return;
    if (this.settings.aiMode !== 'autopilot' && !this.settings.botEnabled) return;
    if (reason && this.settings.botEvents && this.settings.botEvents[reason] === false) {
      return;
    }
    this.onBotSpeak({
      text,
      reason,
      preset: this.settings.botVoicePreset || 'announcer',
      ts: Date.now(),
    });
  }

  _startNewRound(customWordObj = null, forceBlitz = false) {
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

    this.hint1Visible = false;
    this.hint2Visible = false;
    this.roundStatus = 'playing';
    this.roundWonAt = 0;

    // Adaptive Blitz round every 5th round or forced by host
    const allowAutoBlitz = this.settings.aiConfig?.autoBlitzEvery5 !== false;
    const isBlitz =
      Boolean(forceBlitz) || (allowAutoBlitz && this.roundNumber > 1 && this.roundNumber % 5 === 0);
    this.blitzActive = isBlitz;
    this.blitzSecondsLeft = isBlitz ? 45 : 0;

    this.roundElapsedSec = 0;
    this.roundStagnationSec = 0;
    this.wrongStreak = 0;
    this.roundIntroSpoken = false;
    this.roundJokeSpoken = false;

    if (isBlitz) {
      this.onSfx('airhorn');
      this._addFeed({
        type: 'system',
        nickname: '⚡ БЛІЦ-РАУНД',
        text: `Раунд #${this.roundNumber} у режимі БЛІЦ (45с • БАЛИ x2)!`,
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

  triggerBlitzRound() {
    this.blitzActive = true;
    this.blitzSecondsLeft = 45;
    this.onSfx('airhorn');
    this._addFeed({
      type: 'system',
      nickname: '⚡ БЛІЦ x2',
      text: 'Ведучий увімкнув БЛІЦ-РЕЖИМ (45с, усі бали x2)!',
    });
    this._triggerBotEvent('gift', 'Увага! Бліц-раунд активовано! Сорок п’ять секунд і подвійні бали!');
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
    const n = Number(target);
    this.likeMeter.customTarget = Number.isFinite(n) && n >= 50 ? Math.round(n) : null;
    this.emitChange(true);
  }

  updateGameRules(patch = {}) {
    if (!patch || typeof patch !== 'object') return;
    const prev = this.settings.gameRules || { ...DEFAULT_GAME_RULES };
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
    };
    this.settings.gameRules = next;
    this.settings.autoNextRound = next.autoNextRound;
    this.letterWave.duration = next.waveDurationSec;
    if (this.letterWave.secondsLeft > next.waveDurationSec) {
      this.letterWave.secondsLeft = next.waveDurationSec;
    }
    this.emitChange(true);
  }

  updateScoringSettings(patch = {}) {
    if (!patch || typeof patch !== 'object') return;
    const prev = this.settings.scoring || { ...DEFAULT_SCORING };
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
      giftActionMode: ['points_banner_spin', 'points_banner_only'].includes(patch.giftActionMode)
        ? patch.giftActionMode
        : prev.giftActionMode,
      giftAlertsEnabled:
        typeof patch.giftAlertsEnabled === 'boolean'
          ? patch.giftAlertsEnabled
          : prev.giftAlertsEnabled,
    };
    this.emitChange(true);
  }

  setAiMode(mode) {
    const clean = ['off', 'copilot', 'autopilot'].includes(mode) ? mode : 'copilot';
    this.settings.aiMode = clean;
    if (clean === 'autopilot') {
      this.settings.botEnabled = true;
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
    if (typeof patch.botEnabled === 'boolean') {
      this.settings.botEnabled = patch.botEnabled;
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
    const clean = String(text || '').trim().slice(0, 220);
    if (!clean) return;
    if (force) {
      this.onBotSpeak({
        text: clean,
        reason: 'manual',
        preset: this.settings.botVoicePreset || 'announcer',
        ts: Date.now(),
      });
    } else {
      this._triggerBotEvent('quiet', clean);
    }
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
      const wordPts = clampInt(this.settings.scoring?.pointsPerWord, 0, 25000, 300);
      this._winRound(winner, wordPts);
      return true;
    }
    return false;
  }

  _winRound(player, basePoints = null) {
    if (this.roundStatus === 'won') return;
    const ptsPerWord =
      basePoints !== null
        ? basePoints
        : clampInt(this.settings.scoring?.pointsPerWord, 0, 25000, 300);
    const mult = this._getScoreMultiplier();
    const bonusPoints = ptsPerWord * mult;
    const p = this._ensurePlayer(player);
    p.score += bonusPoints;

    if (this.lastWinnerId === p.uniqueId) {
      p.streak = (p.streak || 1) + 1;
    } else {
      for (const pl of this.players.values()) pl.streak = 0;
      p.streak = 1;
      this.lastWinnerId = p.uniqueId;
    }

    this.roundStatus = 'won';
    this.roundWonAt = Date.now();
    this.blitzActive = false;
    this.revealedMask = this.revealedMask.map(() => true);

    const delayMs = clampInt(this.settings.gameRules?.autoNextDelaySec, 3, 15, 5) * 1000;
    const streakNote = p.streak >= 2 ? ` • 🔥${p.streak} підряд!` : '';
    this._addFeed({
      type: 'system',
      nickname: p.nickname,
      avatar: p.avatar,
      text: `Вгадав слово «${this.currentWord.word}» (+${bonusPoints}${mult > 1 ? ` x${mult}` : ''})${streakNote}`,
    });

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

    // Guaranteed fallback transition timer if autoNextRound is on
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

    this._triggerBotEvent(
      'win',
      `Браво, ${p.nickname}! Слово ${this.currentWord.word} розгадано! Плюс ${bonusPoints} балів у рейтинг!`
    );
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
    const mult = this._getScoreMultiplier();
    const ptsPerLetter = clampInt(this.settings.scoring?.pointsPerLetter, 0, 5000, 50);

    if (opened > 0) {
      this.roundStagnationSec = 0;
      this.wrongStreak = 0;
      const pts = opened * ptsPerLetter * mult;
      player.score += pts;
      this.letterWave.lastResult = {
        letter,
        found: true,
        count: opened,
        points: pts,
        openerName: player.nickname,
        openerAvatar: player.avatar,
        ts: Date.now(),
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
      const won = this._checkAllLettersRevealed(player);
      if (!won && this.settings.aiMode === 'autopilot') {
        this._speakAutopilotThrottled(`Є літера ${letter}! ${player.nickname} забирає ${pts} балів!`, 8500);
      }
      return { found: true, opened, pts };
    }

    this.usedWrongLetters.add(letter);
    this.wrongStreak += 1;
    this.letterWave.lastResult = {
      letter,
      found: false,
      count: 0,
      points: 0,
      openerName: player.nickname,
      openerAvatar: player.avatar,
      ts: Date.now(),
    };
    this.onSfx('wrong');
    if (this.wrongStreak >= 3) {
      this.wrongStreak = 0;
      this._triggerAiMeme(9); // Epic fail trombone on 3 misses in a row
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
      chatBadge: '',
    });

    if (this.roundStatus !== 'playing' || !this.currentWord) {
      this.emitChange(false);
      return;
    }

    const parsed = parseChatAttempt(text);
    const rules = this.settings.gameRules || DEFAULT_GAME_RULES;

    // 1. Single Ukrainian letter (including Latin lookalikes)
    if (parsed.type === 'letter') {
      const letter = parsed.letter;
      const chars = Array.from(this.currentWord.word);
      const isAlreadyAllOpen =
        chars.includes(letter) && chars.every((c, idx) => c !== letter || this.revealedMask[idx]);
      const isAlreadyTriedWrong = this.usedWrongLetters.has(letter);

      if (isAlreadyAllOpen || isAlreadyTriedWrong) {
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

      // Wave mode: track voted letters per user without blocking other valid letters later in same wave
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

    // 2. Full word guess (2+ letters, ignoring spaces/hyphens/case & Latin lookalikes)
    if (parsed.type === 'word') {
      const wordLimit = clampInt(rules.wordAttemptsLimit, 0, 20, 0);
      const usedWordsCount = this.playerWordAttempts.get(player.uniqueId) || 0;

      if (wordLimit > 0 && usedWordsCount >= wordLimit) {
        feedItem.chatBadge = `⛔ Ліміт слів (${usedWordsCount}/${wordLimit})`;
        this.emitChange(false);
        return;
      }

      const targetNorm = normalizeWordGuess(this.currentWord.word);
      const isDirectGuessShape = parsed.wordNorm.length <= 24 && parsed.tokenCount <= 3;

      if (isDirectGuessShape) {
        const nextCount = usedWordsCount + 1;
        this.playerWordAttempts.set(player.uniqueId, nextCount);
        if (parsed.wordNorm === targetNorm) {
          this._winRound(player);
          return;
        }
        if (wordLimit > 0) {
          feedItem.chatBadge = `❌ ${nextCount}/${wordLimit}`;
        }
      } else if (parsed.wordNorm === targetNorm) {
        this._winRound(player);
        return;
      }
    }

    this.emitChange(false);
  }

  handleLike(user, rawCount = 1) {
    const count = Math.max(1, Number(rawCount || 1));
    const player = this._ensurePlayer(user);
    const mult = this._getScoreMultiplier();
    player.score += Math.min(25, Math.max(1, Math.round(count / 5))) * mult;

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
        nickname: '⚡ ЗАРЯД ЧАТУ 100%',
        avatar: player.avatar,
        text: `Шкала лайків заповнена (${target})! Безкоштовний Спін!`,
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
      this.emitChange(true);
      return;
    }
    this.emitChange(false);
  }

  _emitGiftBannerAndPoints(player, giftName, unitDiamonds, repeatCount) {
    const scoring = this.settings.scoring || DEFAULT_SCORING;
    const baseBonus = clampInt(scoring.giftBaseBonus, 0, 5000, 50);
    const perCoin = clampInt(scoring.pointsPerDiamond, 0, 5000, 25);
    const roundMult = this._getScoreMultiplier();
    const totalDiamonds = Math.max(1, unitDiamonds * repeatCount);
    const giftPoints = Math.round((baseBonus + totalDiamonds * perCoin) * roundMult);

    player.score += giftPoints;

    if (scoring.giftAlertsEnabled !== false) {
      const now = Date.now();
      const alertObj = {
        id: `gift_${now}_${Math.random().toString(36).slice(2, 6)}`,
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        count: repeatCount,
        diamondCount: totalDiamonds,
        points: giftPoints,
        ts: now,
        endsAt: now + 3500,
      };
      this.activeGiftAlert = alertObj;
      this.onGiftAlert(alertObj);
      this.onSfx('cash');
    }

    return { totalDiamonds, giftPoints };
  }

  handleGift(user, giftInfo) {
    const player = this._ensurePlayer(user);
    const unitDiamonds = Math.max(
      1,
      Number(giftInfo?.unitDiamonds ?? giftInfo?.diamondCount ?? 1)
    );
    const repeatCount = Math.max(1, Number(giftInfo?.repeatCount ?? giftInfo?.comboCount ?? 1));
    const totalDiamonds = Math.max(unitDiamonds, Number(giftInfo?.diamondCount || unitDiamonds * repeatCount));
    const giftName = giftInfo?.giftName || 'Подарунок';
    const actionMode = this.settings.scoring?.giftActionMode || 'points_banner_spin';

    // Explicit demo combo aggregation only when aggregateCombo: true
    if (giftInfo?.aggregateCombo && totalDiamonds < 100 && actionMode === 'points_banner_spin') {
      let buf = this.giftComboBuffers.get(player.uniqueId);
      if (buf) {
        buf.unitDiamonds = unitDiamonds;
        buf.diamonds += totalDiamonds;
        buf.count += repeatCount;
        buf.giftName = giftName;
        buf.user = player;
        this.emitChange(false);
        return;
      }
      buf = {
        user: player,
        unitDiamonds,
        diamonds: totalDiamonds,
        count: repeatCount,
        giftName,
        timer: setTimeout(() => this._flushGiftCombo(player.uniqueId), COMBO_WINDOW_MS),
      };
      this.giftComboBuffers.set(player.uniqueId, buf);
      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier: totalDiamonds >= 16 ? 2 : 1,
        text: `кинув ${giftName} ×${repeatCount} (${totalDiamonds}💎)… (збір комбо 3с)`,
      });
      this.emitChange(false);
      return;
    }

    // Immediate guaranteed points + top banner notification for EVERY gift (even 1 Rose!)
    const { giftPoints } = this._emitGiftBannerAndPoints(player, giftName, unitDiamonds, repeatCount);

    if (actionMode === 'points_banner_only') {
      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier: totalDiamonds >= 500 ? 4 : totalDiamonds >= 100 ? 3 : totalDiamonds >= 16 ? 2 : 1,
        text: `надіслав ${giftName} ×${repeatCount} (${totalDiamonds}💎) → +${giftPoints} балів!`,
      });
      this.emitChange(true);
      return;
    }

    // Tier 4: God Mode (500+ coins)
    if (totalDiamonds >= 500) {
      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier: 4,
        text: `надіслав ${giftName} ×${repeatCount} (${totalDiamonds}💎) → +${giftPoints} і КОРОЛЬ ЕФІРУ! 👑`,
      });
      this.enqueueGodMode(player);
      this._triggerBotEvent(
        'gift',
        `Увага! ${player.nickname} залетів із ${giftName}! Усім на коліна, це Король ефіру!`
      );
      return;
    }

    // Tier 3: Sniper (100–499 coins)
    if (totalDiamonds >= 100) {
      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier: 3,
        text: `надіслав ${giftName} ×${repeatCount} (${totalDiamonds}💎) → +${giftPoints} і СНАЙПЕР-УДАР! 🎯`,
      });
      this.enqueueSniper(player);
      this._triggerBotEvent('gift', `Снайпер-удар від ${player.nickname}! Дві літери летять на табло!`);
      return;
    }

    // Tier 2: Black Box (16–99 coins)
    if (totalDiamonds >= 16) {
      this._addFeed({
        type: 'gift',
        uniqueId: player.uniqueId,
        nickname: player.nickname,
        avatar: player.avatar,
        giftName,
        diamondCount: totalDiamonds,
        tier: 2,
        text: `надіслав ${giftName} ×${repeatCount} (${totalDiamonds}💎) → +${giftPoints} і ЧОРНА СКРИНЬКА! 📦`,
      });
      this.enqueueBlackBox(player);
      this._triggerBotEvent('gift', `Чорна скринька летить у центр для ${player.nickname}!`);
      return;
    }

    // Tier 1: Rose / Heart / 1-15 coins -> Spin 3D Wheel
    const mult = repeatCount >= 2 ? Math.min(8, 1 + Math.floor(Math.log2(repeatCount) + 0.5)) : 1;
    this._addFeed({
      type: 'gift',
      uniqueId: player.uniqueId,
      nickname: player.nickname,
      avatar: player.avatar,
      giftName,
      diamondCount: totalDiamonds,
      tier: 1,
      text: `надіслав ${giftName} ×${repeatCount} (${totalDiamonds}💎) → +${giftPoints} і крутить 3D-Барабан! 🎡`,
    });
    this.enqueueSpin(player, { comboCount: repeatCount, multiplier: mult });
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

  enqueueSpin(user, { comboCount = 1, multiplier = 1 } = {}) {
    const player = this._ensurePlayer(user);
    const sectorIndex = Math.floor(Math.random() * WHEEL_SECTORS.length);
    this.enqueueEvent({
      type: 'SPIN',
      durationMs: 6100,
      payload: {
        spinner: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        sectorIndex,
        sector: WHEEL_SECTORS[sectorIndex],
        comboCount,
        multiplier,
      },
    });
  }

  enqueueBlackBox(user) {
    const player = this._ensurePlayer(user);
    const outcomes = ['open_2', 'steal_40', 'plus_1200', 'challenge', 'shield'];
    const pick = outcomes[Math.floor(Math.random() * outcomes.length)];

    let effectTitle = '';
    let effectDesc = '';
    if (pick === 'open_2') {
      effectTitle = 'ПОДВІЙНЕ ВІДКРИТТЯ 🔓';
      effectDesc = '+2 літери на 3D-табло та +300 балів!';
    } else if (pick === 'steal_40') {
      effectTitle = 'МЕГА ГОП-СТОП 🦝';
      effectDesc = 'Краде 40% балів у поточного ТОП-1!';
    } else if (pick === 'plus_1200') {
      effectTitle = 'КІБЕР-КЕШ +1200 💎';
      effectDesc = '+1200 балів прямо в рейтинг!';
    } else if (pick === 'challenge') {
      effectTitle = 'ПАСТКА ВЕДУЧОМУ 🔥';
      effectDesc = 'Ведучий отримує терміновий челендж!';
    } else {
      effectTitle = 'ЩИТ АНТИ-БАНКРОТ 🛡️';
      effectDesc = 'Захист від наступного Банкрота + 400 балів!';
    }

    this.enqueueEvent({
      type: 'BLACK_BOX',
      durationMs: 4200,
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
      },
    });
  }

  enqueueGodMode(user) {
    const player = this._ensurePlayer(user);
    const mult = this._getScoreMultiplier();
    this.enqueueEvent({
      type: 'GOD_MODE',
      vip: true,
      durationMs: 10000,
      payload: {
        player: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        points: 5000 * mult,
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
      p.score += next.payload.points || 2000;
      this.revealRandomLetter(2);
    } else if (next.type === 'GOD_MODE') {
      const p = this._ensurePlayer(next.payload.player);
      p.score += next.payload.points || 5000;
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
    } else if (out === 'steal_40') {
      const top = this._getSortedLeaderboard()[0];
      if (top && top.uniqueId !== p.uniqueId && top.score > 0) {
        const stolen = Math.max(100, Math.round(top.score * 0.4));
        const victim = this.players.get(top.uniqueId);
        if (victim) victim.score = Math.max(0, victim.score - stolen);
        p.score += stolen;
      } else {
        p.score += 800 * mult;
      }
    } else if (out === 'plus_1200') {
      p.score += 1200 * mult;
    } else if (out === 'challenge') {
      this.enqueueChallenge(p);
    } else if (out === 'shield') {
      p.hasShield = true;
      p.score += 400 * mult;
    }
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

    if (sector.type === 'points' || sector.type === 'jackpot') {
      const gain = sector.value * totalMult;
      spinner.score += gain;
      resultBanner = `${spinner.nickname}: +${gain} балів${spinMult > 1 ? ` (МЕГА ×${spinMult}!)` : ''}`;
      if (sector.type === 'jackpot') {
        ev.payload.outcomeVisual = 'jackpot';
        this.onSfx('fanfare');
        this._triggerAiMeme(10);
      } else {
        this.onSfx('letter');
      }
    } else if (sector.type === 'double') {
      const gained = (spinner.score > 0 ? spinner.score : 400) * Math.max(1, spinMult);
      spinner.score += gained;
      resultBanner = `${spinner.nickname}: x2 БАЛІВ (+${gained})!`;
      this.onSfx('fanfare');
    } else if (sector.type === 'open_letter') {
      const gain = 200 * totalMult;
      spinner.score += gain;
      this.revealRandomLetter(spinMult >= 3 ? 2 : 1);
      resultBanner = `${spinner.nickname}: відкрив літеру (+${gain})!`;
    } else if (sector.type === 'bankrupt') {
      if (spinner.hasShield) {
        spinner.hasShield = false;
        resultBanner = `🛡️ Щит Анти-Банкрот врятував ${spinner.nickname}!`;
        this.onSfx('bell');
      } else if (spinner.score > 0) {
        const burned = Math.round(spinner.score * 0.5);
        spinner.score = Math.max(0, spinner.score - burned);
        resultBanner = `💀 БАНКРОТ! ${spinner.nickname} втратив ${burned} балів!`;
        ev.payload.outcomeVisual = 'bankrupt';
        this.onSfx('bankrupt');
        this._triggerAiMeme(1);
        this._triggerBotEvent('bankrupt', `Ой-ой! ${spinner.nickname} ловить Банкрот і спалює половину балів!`);
      } else {
        const leaderTop = this._getSortedLeaderboard().find((pl) => pl.score > 0);
        if (leaderTop) {
          const leader = this.players.get(leaderTop.uniqueId);
          const burned = Math.round(leader.score * 0.3);
          leader.score = Math.max(0, leader.score - burned);
          resultBanner = `💀 БАНКРОТ у 0! Спалено 30% (${burned}) у ТОП-1 ${leader.nickname}!`;
          this._triggerBotEvent('bankrupt', `Жорсткий Банкрот у нуль забирає тридцять відсотків у лідера ${leader.nickname}!`);
        } else {
          resultBanner = `💀 БАНКРОТ! Але у всіх по нулях!`;
        }
        ev.payload.outcomeVisual = 'bankrupt';
        this.onSfx('bankrupt');
        this._triggerAiMeme(1);
      }
    } else if (sector.type === 'gop_stop') {
      const sorted = this._getSortedLeaderboard();
      const victimRow = sorted.find((pl) => pl.uniqueId !== spinner.uniqueId && pl.score > 0);
      if (victimRow) {
        const victim = this.players.get(victimRow.uniqueId);
        const stolen = Math.max(100, Math.round(victim.score * 0.35));
        victim.score = Math.max(0, victim.score - stolen);
        spinner.score += stolen;
        resultBanner = `🦝 ГОП-СТОП! ${spinner.nickname} забрав ${stolen} у ${victim.nickname}!`;
        this._triggerAiMeme(8);
      } else {
        const gain = 350 * totalMult;
        spinner.score += gain;
        resultBanner = `🦝 ГОП-СТОП! Бонус +${gain} для ${spinner.nickname}!`;
      }
      this.onSfx('airhorn');
    } else if (sector.type === 'black_box') {
      resultBanner = `📦 ЧОРНА СКРИНЬКА для ${spinner.nickname}!`;
      this.enqueueBlackBox(spinner);
    } else if (sector.type === 'hint') {
      if (!this.hint1Visible) this.hint1Visible = true;
      else this.hint2Visible = true;
      const gain = 150 * totalMult;
      spinner.score += gain;
      resultBanner = `🎤 Підказка на екрані! (+${gain} ${spinner.nickname})`;
      this.onSfx('bell');
    } else if (sector.type === 'castling') {
      const sorted = this._getSortedLeaderboard();
      if (sorted.length >= 2) {
        const p1 = this.players.get(sorted[0].uniqueId);
        const p2 = this.players.get(sorted[1].uniqueId);
        if (p1 && p2) {
          const tmp = p1.score;
          p1.score = p2.score;
          p2.score = tmp;
        }
        resultBanner = `🔄 РОКІРОВКА! ${sorted[0].nickname} ↔ ${sorted[1].nickname} + літера!`;
      } else {
        resultBanner = `🔄 РОКІРОВКА відкрила літеру!`;
      }
      this.revealRandomLetter(1);
      this.onSfx('box');
    } else if (sector.type === 'challenge') {
      resultBanner = `🔥 ЧЕЛЕНДЖ ВЕДУЧОМУ від ${spinner.nickname}!`;
      this.enqueueChallenge(spinner);
    }

    ev.payload.resultBanner = resultBanner;
    ev.endsAt = Math.min(ev.endsAt, Date.now() + 1400);
    this._addFeed({
      type: 'system',
      nickname: spinner.nickname,
      avatar: spinner.avatar,
      text: resultBanner,
    });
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

    // AI Autopilot full-host loop + quiet silence breaker
    if (this.roundStatus === 'playing' && !this.letterWave.paused) {
      this.roundElapsedSec += 1;
      this.roundStagnationSec += 1;

      if (this.settings.aiMode === 'autopilot') {
        const h1Sec = Math.max(15, Number(this.settings.aiConfig?.hint1AfterSec || 35));
        const h2Sec = Math.max(h1Sec + 15, Number(this.settings.aiConfig?.hint2AfterSec || 65));

        if (!this.roundIntroSpoken && this.roundElapsedSec >= 2 && this.currentWord) {
          this.roundIntroSpoken = true;
          this._speakAutopilotThrottled(
            `Раунд ${this.roundNumber}. Категорія: ${this.currentWord.category}. ${this.currentWord.clue}`,
            2000
          );
        } else if (!this.roundJokeSpoken && this.roundElapsedSec >= 22 && this.currentWord?.hostJoke) {
          this.roundJokeSpoken = true;
          this._speakAutopilotThrottled(this.currentWord.hostJoke, 8000);
        } else if (!this.hint1Visible && this.roundStagnationSec >= h1Sec && this.currentWord?.hint1) {
          this.revealHint(1);
          this._speakAutopilotThrottled(`Підказка один від ШІ: ${this.currentWord.hint1}`, 6000);
        } else if (!this.hint2Visible && this.roundStagnationSec >= h2Sec && this.currentWord?.hint2) {
          this.revealHint(2);
          this._speakAutopilotThrottled(`Рятувальна підказка два: ${this.currentWord.hint2}`, 6000);
        } else if (now - this.lastChatAt >= 20000 && now - this.lastBotProvokeAt >= 20000) {
          this.lastBotProvokeAt = now;
          const line = BOT_PROVOKE_LINES[Math.floor(Math.random() * BOT_PROVOKE_LINES.length)];
          this._speakAutopilotThrottled(line, 10000);
        }
      } else if (
        this.settings.botEnabled &&
        this.trafficMode === 'quiet' &&
        now - this.lastChatAt >= 25000 &&
        now - this.lastBotProvokeAt >= 25000
      ) {
        this.lastBotProvokeAt = now;
        const line = BOT_PROVOKE_LINES[Math.floor(Math.random() * BOT_PROVOKE_LINES.length)];
        this._triggerBotEvent('quiet', line);
      }
    }

    // Letter wave adaptive countdown (never blocked by non-win active events!)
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
      activeEvent: this.activeEvent,
      activeRoast: this.activeRoast,
      activeGiftAlert: this.activeGiftAlert,
      isSpinning: this.isSpinning,
      blackBoxActive: this.blackBoxActive,
      queueLength: this.eventQueue.length,
      currentSpinner: this.currentSpinner,
      kingOfStream: this.kingOfStream,
      recentEvents: this.recentEvents.slice(),
      settings: {
        ...this.settings,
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
