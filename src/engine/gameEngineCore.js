import {
  WHEEL_SECTORS,
  HOST_CHALLENGES,
  normalizeWordGuess,
  normalizeSingleLetter,
  getDiceBearAvatar,
} from '../data/gameConstants.js';

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class GameEngineCore {
  constructor(wordsList, { onChange, onSfx } = {}) {
    this.allWords = wordsList;
    this.onChange = onChange || (() => {});
    this.onSfx = onSfx || (() => {});

    this.activeCategoryFilter = 'ALL';
    this.deck = [];
    this.roundNumber = 0;
    this.currentWord = null;
    this.revealedMask = [];
    this.hint1Visible = false;
    this.hint2Visible = false;
    this.donorName = '';
    this.roundStatus = 'playing'; // 'playing' | 'won'

    this.players = new Map(); // uniqueId -> { uniqueId, nickname, avatar, score, hasShield, isKing }
    this.letterWave = {
      secondsLeft: 15,
      duration: 15,
      paused: false,
      counts: new Map(), // letter -> { count, firstVoter }
      voters: new Set(), // uniqueIds in current wave
      lastResult: null,
    };

    this.eventQueue = [];
    this.activeEvent = null;
    this.activeEventSpinResolved = false;

    this.currentSpinner = null;
    this.kingOfStream = null;
    this.recentEvents = [];

    this.settings = {
      cameraSlotEnabled: false,
      autoNextRound: true,
    };

    this.simStatus = {
      running: false,
      intensity: 5,
    };

    this.tiktokStatus = {
      state: 'disconnected',
      username: '',
      viewerCount: 0,
      error: null,
    };

    this.nextRoundTimer = null;
    this._startNewRound();
  }

  _refillDeck() {
    const pool =
      this.activeCategoryFilter === 'ALL'
        ? this.allWords
        : this.allWords.filter((w) => w.category === this.activeCategoryFilter);
    this.deck = shuffleArray(pool.length ? pool : this.allWords);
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
    };
    this.players.set(uniqueId, created);
    return created;
  }

  _addFeed(item) {
    this.recentEvents.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ts: Date.now(),
      ...item,
    });
    if (this.recentEvents.length > 36) {
      this.recentEvents.length = 36;
    }
  }

  _getSortedLeaderboard() {
    return Array.from(this.players.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 25);
  }

  _startNewRound(customWordObj = null) {
    if (this.nextRoundTimer) {
      clearTimeout(this.nextRoundTimer);
      this.nextRoundTimer = null;
    }
    this.roundNumber += 1;
    if (customWordObj) {
      this.currentWord = customWordObj;
      this.donorName = customWordObj.donorName || '';
    } else {
      if (!this.deck.length) this._refillDeck();
      this.currentWord = this.deck.pop();
      this.donorName = '';
    }

    const chars = Array.from(this.currentWord.word);
    this.revealedMask = chars.map(() => false);
    this.hint1Visible = false;
    this.hint2Visible = false;
    this.roundStatus = 'playing';

    this.letterWave.secondsLeft = this.letterWave.duration;
    this.letterWave.counts.clear();
    this.letterWave.voters.clear();
    this.letterWave.lastResult = null;
    this.emitChange();
  }

  setCustomWord({ word, category, clue, hint1, hint2, donorName }) {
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
      donorName: donorName || '',
      difficulty: 2,
    });
    this._addFeed({
      type: 'system',
      nickname: 'Ведучий',
      text: `Запущено власне слово (${clean.length} літ.)`,
    });
    this.emitChange();
    return true;
  }

  setCategoryFilter(cat) {
    this.activeCategoryFilter = cat || 'ALL';
    this._refillDeck();
    this.emitChange();
  }

  nextRound() {
    this._startNewRound();
  }

  resetLeaderboard() {
    this.players.clear();
    this.kingOfStream = null;
    this.currentSpinner = null;
    this._addFeed({ type: 'system', nickname: 'Система', text: 'Рейтинг ТОП-3 скинуто' });
    this.emitChange();
  }

  togglePauseTimer(forceVal) {
    this.letterWave.paused = typeof forceVal === 'boolean' ? forceVal : !this.letterWave.paused;
    this.emitChange();
  }

  setCameraSlotEnabled(val) {
    this.settings.cameraSlotEnabled = Boolean(val);
    this.emitChange();
  }

  revealHint(which = 1) {
    if (which === 2) this.hint2Visible = true;
    else this.hint1Visible = true;
    this.emitChange();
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
      this.revealedMask[pickIdx] = true;
      openedLetters.push(ch);
    }
    if (openedLetters.length) {
      this.onSfx('letter');
    }
    this._checkAllLettersRevealed();
    this.emitChange();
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
      this._winRound(winner, 1000);
      return true;
    }
    return false;
  }

  _winRound(player, bonusPoints = 1000) {
    if (this.roundStatus === 'won') return;
    const p = this._ensurePlayer(player);
    p.score += bonusPoints;
    this.roundStatus = 'won';
    this.revealedMask = this.revealedMask.map(() => true);
    this._addFeed({
      type: 'system',
      nickname: p.nickname,
      avatar: p.avatar,
      text: `Вгадав слово «${this.currentWord.word}» (+${bonusPoints})!`,
    });

    this.enqueueEvent({
      type: 'ROUND_WIN',
      durationMs: 5200,
      payload: {
        winner: { uniqueId: p.uniqueId, nickname: p.nickname, avatar: p.avatar },
        word: this.currentWord.word,
        points: bonusPoints,
      },
    });
    this.emitChange();
  }

  handleChatMessage(user, rawText) {
    const text = String(rawText || '').trim();
    if (!text) return;
    const player = this._ensurePlayer(user);

    this._addFeed({
      type: 'chat',
      uniqueId: player.uniqueId,
      nickname: player.nickname,
      avatar: player.avatar,
      text,
    });

    if (this.roundStatus !== 'playing') {
      this.emitChange();
      return;
    }

    // 1. Check single Ukrainian letter vote
    const singleLetter = normalizeSingleLetter(text);
    if (singleLetter) {
      const chars = Array.from(this.currentWord.word);
      const isAlreadyAllOpen = chars.every((c, idx) => c !== singleLetter || this.revealedMask[idx]);
      const existsInWord = chars.includes(singleLetter);
      if (!isAlreadyAllOpen || !existsInWord) {
        if (!this.letterWave.voters.has(player.uniqueId)) {
          this.letterWave.voters.add(player.uniqueId);
          const entry = this.letterWave.counts.get(singleLetter) || {
            count: 0,
            firstVoter: {
              uniqueId: player.uniqueId,
              nickname: player.nickname,
              avatar: player.avatar,
            },
          };
          entry.count += 1;
          this.letterWave.counts.set(singleLetter, entry);
        }
      }
      this.emitChange();
      return;
    }

    // 2. Check full word guess immediately
    const guessNorm = normalizeWordGuess(text);
    const targetNorm = normalizeWordGuess(this.currentWord.word);
    if (guessNorm && guessNorm === targetNorm) {
      this._winRound(player, 1000);
      return;
    }

    this.emitChange();
  }

  handleGift(user, giftInfo) {
    const player = this._ensurePlayer(user);
    const diamonds = Math.max(1, Number(giftInfo?.diamondCount || 1));
    const giftName = giftInfo?.giftName || 'Подарунок';

    let tier = 1;
    let actionLabel = 'крутить 3D-Барабан!';
    if (diamonds >= 500) {
      tier = 4;
      actionLabel = 'вмикає КОРОЛЯ ЕФІРУ! 👑';
    } else if (diamonds >= 100) {
      tier = 3;
      actionLabel = 'б’є СНАЙПЕР-УДАРОМ! 🎯';
    } else if (diamonds >= 16) {
      tier = 2;
      actionLabel = 'відкриває ЧОРНУ СКРИНЬКУ! 📦';
    }

    this._addFeed({
      type: 'gift',
      uniqueId: player.uniqueId,
      nickname: player.nickname,
      avatar: player.avatar,
      giftName,
      diamondCount: diamonds,
      tier,
      text: `кинув ${giftName} (${diamonds}💎) → ${actionLabel}`,
    });

    if (tier === 1) {
      this.enqueueSpin(player);
    } else if (tier === 2) {
      this.enqueueBlackBox(player);
    } else if (tier === 3) {
      this.enqueueSniper(player);
    } else {
      this.enqueueGodMode(player);
    }
  }

  enqueueSpin(user) {
    const player = this._ensurePlayer(user);
    const sectorIndex = Math.floor(Math.random() * WHEEL_SECTORS.length);
    this.enqueueEvent({
      type: 'SPIN',
      durationMs: 6100,
      payload: {
        spinner: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        sectorIndex,
        sector: WHEEL_SECTORS[sectorIndex],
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
    this.enqueueEvent({
      type: 'SNIPER',
      durationMs: 4200,
      payload: {
        player: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        points: 2000,
      },
    });
  }

  enqueueGodMode(user) {
    const player = this._ensurePlayer(user);
    this.enqueueEvent({
      type: 'GOD_MODE',
      durationMs: 10000,
      payload: {
        player: { uniqueId: player.uniqueId, nickname: player.nickname, avatar: player.avatar },
        points: 5000,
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
    this.eventQueue.push(eventObj);
    if (!this.activeEvent) {
      this._activateNextEvent();
    } else {
      this.emitChange();
    }
  }

  _activateNextEvent() {
    if (this.activeEvent || !this.eventQueue.length) return;
    const next = this.eventQueue.shift();
    const now = Date.now();
    next.startedAt = now;
    next.endsAt = now + (next.durationMs || 4000);
    this.activeEvent = next;
    this.activeEventSpinResolved = false;

    if (next.type === 'SPIN') {
      this.currentSpinner = next.payload.spinner;
    } else if (next.type === 'BLACK_BOX') {
      this.currentSpinner = next.payload.player;
      this._applyBlackBoxOutcome(next);
    } else if (next.type === 'SNIPER') {
      const p = this._ensurePlayer(next.payload.player);
      p.score += 2000;
      this.revealRandomLetter(2);
    } else if (next.type === 'GOD_MODE') {
      const p = this._ensurePlayer(next.payload.player);
      p.score += 5000;
      for (const pl of this.players.values()) pl.isKing = false;
      p.isKing = true;
      this.kingOfStream = {
        uniqueId: p.uniqueId,
        nickname: p.nickname,
        avatar: p.avatar,
        expiresAt: now + 10000,
      };
    }

    this.emitChange();
  }

  _applyBlackBoxOutcome(event) {
    const p = this._ensurePlayer(event.payload.player);
    const out = event.payload.outcome;
    if (out === 'open_2') {
      p.score += 300;
      this.revealRandomLetter(2);
    } else if (out === 'steal_40') {
      const top = this._getSortedLeaderboard()[0];
      if (top && top.uniqueId !== p.uniqueId && top.score > 0) {
        const stolen = Math.max(100, Math.round(top.score * 0.4));
        top.score = Math.max(0, top.score - stolen);
        p.score += stolen;
      } else {
        p.score += 800;
      }
    } else if (out === 'plus_1200') {
      p.score += 1200;
    } else if (out === 'challenge') {
      this.enqueueChallenge(p);
    } else if (out === 'shield') {
      p.hasShield = true;
      p.score += 400;
    }
  }

  resolveSpinEvent(eventId) {
    const ev = this.activeEvent;
    if (!ev || ev.id !== eventId || ev.type !== 'SPIN' || this.activeEventSpinResolved) return;
    this.activeEventSpinResolved = true;

    const sector = ev.payload.sector;
    const spinner = this._ensurePlayer(ev.payload.spinner);
    let resultBanner = `${sector.label}`;

    if (sector.type === 'points' || sector.type === 'jackpot') {
      spinner.score += sector.value;
      resultBanner = `${spinner.nickname}: +${sector.value} балів!`;
      if (sector.type === 'jackpot') this.onSfx('fanfare');
      else this.onSfx('letter');
    } else if (sector.type === 'double') {
      const gained = spinner.score > 0 ? spinner.score : 400;
      spinner.score += gained;
      resultBanner = `${spinner.nickname}: x2 БАЛІВ (+${gained})!`;
      this.onSfx('fanfare');
    } else if (sector.type === 'open_letter') {
      spinner.score += 200;
      this.revealRandomLetter(1);
      resultBanner = `${spinner.nickname}: відкрив літеру (+200)!`;
    } else if (sector.type === 'bankrupt') {
      if (spinner.hasShield) {
        spinner.hasShield = false;
        resultBanner = `🛡️ Щит Анти-Банкрот врятував ${spinner.nickname}!`;
        this.onSfx('bell');
      } else if (spinner.score > 0) {
        const burned = Math.round(spinner.score * 0.5);
        spinner.score = Math.max(0, spinner.score - burned);
        resultBanner = `💀 БАНКРОТ! ${spinner.nickname} втратив ${burned} балів!`;
        this.onSfx('bankrupt');
      } else {
        const leader = this._getSortedLeaderboard().find((pl) => pl.score > 0);
        if (leader) {
          const burned = Math.round(leader.score * 0.3);
          leader.score = Math.max(0, leader.score - burned);
          resultBanner = `💀 БАНКРОТ у 0! Спалено 30% (${burned}) у ТОП-1 ${leader.nickname}!`;
        } else {
          resultBanner = `💀 БАНКРОТ! Але у всіх по нулях!`;
        }
        this.onSfx('bankrupt');
      }
    } else if (sector.type === 'gop_stop') {
      const sorted = this._getSortedLeaderboard();
      const victim = sorted.find((pl) => pl.uniqueId !== spinner.uniqueId && pl.score > 0);
      if (victim) {
        const stolen = Math.max(100, Math.round(victim.score * 0.35));
        victim.score = Math.max(0, victim.score - stolen);
        spinner.score += stolen;
        resultBanner = `🦝 ГОП-СТОП! ${spinner.nickname} забрав ${stolen} у ${victim.nickname}!`;
      } else {
        spinner.score += 350;
        resultBanner = `🦝 ГОП-СТОП! Бонус +350 для ${spinner.nickname}!`;
      }
      this.onSfx('airhorn');
    } else if (sector.type === 'black_box') {
      resultBanner = `📦 ЧОРНА СКРИНЬКА для ${spinner.nickname}!`;
      this.enqueueBlackBox(spinner);
    } else if (sector.type === 'hint') {
      if (!this.hint1Visible) this.hint1Visible = true;
      else this.hint2Visible = true;
      spinner.score += 150;
      resultBanner = `🎤 Підказка на екрані! (+150 ${spinner.nickname})`;
      this.onSfx('bell');
    } else if (sector.type === 'castling') {
      const sorted = this._getSortedLeaderboard();
      if (sorted.length >= 2) {
        const tmp = sorted[0].score;
        sorted[0].score = sorted[1].score;
        sorted[1].score = tmp;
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
    // Keep result banner visible briefly (~1.4s), then advance queue
    ev.endsAt = Math.min(ev.endsAt, Date.now() + 1400);
    this._addFeed({
      type: 'system',
      nickname: spinner.nickname,
      avatar: spinner.avatar,
      text: resultBanner,
    });
    this.emitChange();
  }

  tickSecond() {
    const now = Date.now();

    // Expire King of Stream visual mode after 10s
    if (this.kingOfStream && now >= this.kingOfStream.expiresAt) {
      this.kingOfStream = null;
      this.emitChange();
    }

    // Check active event completion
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

        if (finished.type === 'ROUND_WIN' && this.settings.autoNextRound) {
          this._startNewRound();
        }
        this._activateNextEvent();
        this.emitChange();
      }
    }

    // Letter wave 15-sec countdown
    if (this.roundStatus === 'playing' && !this.letterWave.paused) {
      this.letterWave.secondsLeft -= 1;
      if (this.letterWave.secondsLeft <= 0) {
        this._resolveLetterWave();
      } else {
        this.emitChange();
      }
    }
  }

  _resolveLetterWave() {
    const entries = Array.from(this.letterWave.counts.entries()).sort((a, b) => b[1].count - a[1].count);
    if (entries.length > 0) {
      const [letter, info] = entries[0];
      const chars = Array.from(this.currentWord.word);
      let opened = 0;
      for (let i = 0; i < chars.length; i++) {
        if (chars[i] === letter && !this.revealedMask[i]) {
          this.revealedMask[i] = true;
          opened += 1;
        }
      }
      const voter = this._ensurePlayer(info.firstVoter);
      if (opened > 0) {
        const pts = opened * 150;
        voter.score += pts;
        this.letterWave.lastResult = {
          letter,
          found: true,
          count: opened,
          points: pts,
          openerName: voter.nickname,
          openerAvatar: voter.avatar,
          ts: Date.now(),
        };
        this.onSfx('letter');
        this._addFeed({
          type: 'system',
          nickname: voter.nickname,
          avatar: voter.avatar,
          text: `Хвиля відкрила «${letter}» ×${opened} (+${pts})!`,
        });
        this._checkAllLettersRevealed(voter);
      } else {
        this.letterWave.lastResult = {
          letter,
          found: false,
          count: 0,
          points: 0,
          openerName: voter.nickname,
          openerAvatar: voter.avatar,
          ts: Date.now(),
        };
        this.onSfx('wrong');
      }
    }

    this.letterWave.counts.clear();
    this.letterWave.voters.clear();
    this.letterWave.secondsLeft = this.letterWave.duration;
    this.emitChange();
  }

  getTopVotedLetters() {
    return Array.from(this.letterWave.counts.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 3)
      .map(([letter, info]) => ({ letter, count: info.count }));
  }

  getSnapshot(includeSecret = true) {
    const chars = this.currentWord ? Array.from(this.currentWord.word) : [];
    const revealedLetters = chars.map((ch, idx) => (this.revealedMask[idx] ? ch : null));

    return {
      round: {
        roundNumber: this.roundNumber,
        category: this.currentWord?.category || '',
        activeCategoryFilter: this.activeCategoryFilter,
        clue: this.currentWord?.clue || '',
        hint1: this.currentWord?.hint1 || '',
        hint2: this.currentWord?.hint2 || '',
        hint1Visible: this.hint1Visible,
        hint2Visible: this.hint2Visible,
        wordLength: chars.length,
        revealedLetters,
        wordSecret: includeSecret ? this.currentWord?.word || '' : undefined,
        donorName: this.donorName,
        status: this.roundStatus,
      },
      leaderboard: this._getSortedLeaderboard(),
      letterWave: {
        secondsLeft: this.letterWave.secondsLeft,
        duration: this.letterWave.duration,
        paused: this.letterWave.paused,
        topLetters: this.getTopVotedLetters(),
        lastResult: this.letterWave.lastResult,
      },
      activeEvent: this.activeEvent,
      queueLength: this.eventQueue.length,
      currentSpinner: this.currentSpinner,
      kingOfStream: this.kingOfStream,
      recentEvents: this.recentEvents,
      settings: { ...this.settings },
      simStatus: { ...this.simStatus },
      tiktokStatus: { ...this.tiktokStatus },
    };
  }

  emitChange() {
    this.onChange(this.getSnapshot(true), this);
  }
}
