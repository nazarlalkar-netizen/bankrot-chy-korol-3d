import { WORDS } from '../data/words.js';
import {
  SIM_BOTS,
  FUNNY_WRONG_GUESSES,
  MEME_SLOTS,
  LETTER_MEMES_33,
  getDiceBearAvatar,
} from '../data/gameConstants.js';
import { GameEngineCore } from './gameEngineCore.js';

const CHANNEL_NAME = 'bankrot_korol_3d_sync_v3';
const STORAGE_KEY = 'bankrot_korol_3d_demo_snapshot_v3';

const UKR_FREQ_LETTERS = [
  'А', 'О', 'Е', 'И', 'І', 'Н', 'Т', 'Р', 'С', 'К', 'Л', 'М', 'П', 'В', 'Д', 'Я', 'У', 'З', 'Б',
];

const SIM_PROFILES = {
  quiet: { intervalMs: 1850, burst: 1, label: 'Малий онлайн' },
  normal: { intervalMs: 900, burst: 1, label: 'Нормальний онлайн' },
  crowd: { intervalMs: 220, burst: 3, label: 'Натовп 500+' },
};

export class LocalDemoEngine {
  constructor({
    role = 'viewer',
    onState,
    onSfx,
    onMemeTrigger,
    onMemeOverlay,
    onMemeSync,
    onLetterMeme,
    onLetterMemeSync,
    onMusicSync,
    onBotSpeak,
    onBotStop,
    onRoast,
    onGiftAlert,
    onLikeExplosion,
    onHostAction,
  }) {
    this.role = role; // 'viewer' | 'admin'
    this.onState = onState || (() => {});
    this.onSfx = onSfx || (() => {});
    this.onMemeTrigger = onMemeTrigger || (() => {});
    this.onMemeOverlay = onMemeOverlay || (() => {});
    this.onMemeSync = onMemeSync || (() => {});
    this.onLetterMeme = onLetterMeme || (() => {});
    this.onLetterMemeSync = onLetterMemeSync || (() => {});
    this.onMusicSync = onMusicSync || (() => {});
    this.onBotSpeak = onBotSpeak || (() => {});
    this.onBotStop = onBotStop || (() => {});
    this.onRoast = onRoast || (() => {});
    this.onGiftAlert = onGiftAlert || (() => {});
    this.onLikeExplosion = onLikeExplosion || (() => {});
    this.onHostAction = onHostAction || (() => {});

    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
    this.isLeader = role === 'admin';
    this.tickTimer = null;
    this.watchdogTimer = null;
    this.simTimer = null;
    this.remoteState = null;

    this._initLeaderEngine();
    if (this.role === 'viewer') {
      this.hasRemoteAdmin = false;
    }

    if (this.channel) {
      this.channel.onmessage = (e) => this._onBroadcast(e.data);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', this._onStorage);
    }

    if (this.role === 'viewer') {
      this.channel?.postMessage({ type: 'viewer:hello' });
      setTimeout(() => {
        if (!this.hasRemoteAdmin && this.core && !this.core.simStatus.running) {
          this.setSimulator(true, 4, false, 'normal');
        }
      }, 1300);
    } else {
      this.channel?.postMessage({ type: 'admin:hello', state: this.core.getSnapshot(true) });
    }
  }

  _initLeaderEngine() {
    this.core = new GameEngineCore(WORDS, {
      onChange: (snapshot) => {
        if (this.role === 'admin' || !this.hasRemoteAdmin) {
          this._broadcastState(snapshot);
          this.onState(snapshot);
        }
      },
      onSfx: (sfxId) => {
        this.onSfx(sfxId);
        if (this.role === 'admin') {
          this.channel?.postMessage({ type: 'sfx:play', sfxId });
        }
      },
      onLetterMeme: (letter) => {
        const ch = typeof letter === 'string' ? letter : letter?.letter;
        const payload = { letter: ch, ts: Date.now() };
        this.onLetterMeme(payload);
        if (this.role === 'admin') {
          this.channel?.postMessage({ type: 'letter:meme-play', payload });
        }
      },
      onMemeAuto: (slot) => {
        this.playMeme(slot);
      },
      onMemeOverlay: (payload) => {
        this.onMemeOverlay(payload);
        if (this.role === 'admin') {
          this.channel?.postMessage({ type: 'meme-overlay:trigger', payload });
        }
      },
      onBotSpeak: (payload) => {
        this.onBotSpeak(payload);
        if (this.role === 'admin') {
          this.channel?.postMessage({ type: 'bot:speak', payload });
        }
      },
      onBotStop: () => {
        this.onBotStop();
        if (this.role === 'admin') {
          this.channel?.postMessage({ type: 'bot:stop' });
        }
      },
      onRoast: (payload) => {
        this.onRoast(payload);
        if (this.role === 'admin') {
          this.channel?.postMessage({ type: 'roast:trigger', payload });
        }
      },
      onGiftAlert: (payload) => {
        this.onGiftAlert(payload);
        if (this.role === 'admin') {
          this.channel?.postMessage({ type: 'gift:alert', payload });
        }
      },
      onLikeExplosion: (payload) => {
        this.onLikeExplosion(payload);
        if (this.role === 'admin') {
          this.channel?.postMessage({ type: 'like:explosion', payload });
        }
      },
    });

    this.tickTimer = setInterval(() => {
      if (this.role === 'admin' || !this.hasRemoteAdmin) {
        this.core.tickSecond();
      }
    }, 1000);

    this.watchdogTimer = setInterval(() => {
      if (this.role === 'admin' || !this.hasRemoteAdmin) {
        this.core.runWatchdog();
      }
    }, 3000);
  }

  _broadcastState(snapshot) {
    try {
      this.channel?.postMessage({ type: 'state:sync', state: snapshot, from: this.role });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ts: Date.now(), state: snapshot }));
    } catch {
      // Ignore storage quota issues
    }
  }

  _onStorage = (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue || this.role === 'admin') return;
    try {
      const parsed = JSON.parse(e.newValue);
      if (parsed?.state) {
        this.hasRemoteAdmin = true;
        this.setSimulator(false, 4, true, 'normal');
        this.remoteState = parsed.state;
        this.onState(parsed.state);
      }
    } catch {
      // ignore
    }
  };

  _onBroadcast(msg) {
    if (!msg) return;
    if (this.role === 'admin') {
      if (msg.type === 'viewer:hello') {
        this.channel?.postMessage({
          type: 'state:sync',
          state: this.core.getSnapshot(true),
          from: 'admin',
        });
        this.onMemeSync({ requestAll: true });
        this.onLetterMemeSync({ requestAll: true });
        this.onMusicSync({ requestTrack: true });
      } else if (msg.type === 'wheel:landed') {
        this.core.resolveSpinEvent(msg.eventId);
      } else if (msg.type === 'vip:verify') {
        this.channel?.postMessage({
          type: 'vip:verify-res',
          requestId: msg.requestId,
          result: this.core.verifyVipPin(msg.pin),
        });
      } else if (msg.type === 'vip:submit') {
        this.channel?.postMessage({
          type: 'vip:submit-res',
          requestId: msg.requestId,
          result: this.core.submitVipWord(msg.payload || {}),
        });
      }
    } else {
      if (msg.type === 'admin:hello' || (msg.type === 'state:sync' && msg.from === 'admin')) {
        if (!this.hasRemoteAdmin) {
          this.hasRemoteAdmin = true;
          this.setSimulator(false, 4, true, 'normal');
        }
        this.remoteState = msg.state;
        this.onState(msg.state);
      } else if (msg.type === 'sfx:play') {
        this.onSfx(msg.sfxId);
      } else if (msg.type === 'meme:trigger') {
        this.onMemeTrigger(msg.payload);
      } else if (msg.type === 'meme-overlay:trigger') {
        this.onMemeOverlay(msg.payload);
      } else if (msg.type === 'letter:meme-play') {
        this.onLetterMeme(msg.payload);
      } else if (msg.type === 'bot:speak') {
        this.onBotSpeak(msg.payload);
      } else if (msg.type === 'bot:stop') {
        this.onBotStop();
      } else if (msg.type === 'roast:trigger') {
        this.onRoast(msg.payload);
      } else if (msg.type === 'gift:alert') {
        this.onGiftAlert(msg.payload);
      } else if (msg.type === 'like:explosion') {
        this.onLikeExplosion(msg.payload);
      } else if (msg.type === 'meme:sync-slot') {
        this.onMemeSync({ slot: msg.slot, item: msg.item });
      } else if (msg.type === 'meme:sync-all') {
        this.onMemeSync({ all: msg.items });
      } else if (msg.type === 'letter-meme:sync-slot') {
        this.onLetterMemeSync({ letter: msg.letter, item: msg.item });
      } else if (msg.type === 'letter-meme:sync-all') {
        this.onLetterMemeSync({ all: msg.items });
      } else if (msg.type === 'music:sync') {
        this.onMusicSync({ track: msg.track });
      } else if (msg.type === 'host:action') {
        this.onHostAction(msg.payload);
      }
    }
  }

  getState() {
    return this.remoteState || this.core?.getSnapshot(true);
  }

  nextRound() {
    this.core?.nextRound();
  }

  revealLetter() {
    this.core?.revealRandomLetter(1);
  }

  revealHint(which) {
    this.core?.revealHint(which);
  }

  triggerBlitz() {
    this.core?.triggerBlitzRound();
  }

  manualSpin() {
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    this.core?.enqueueSpin({
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    });
  }

  triggerBlackBox() {
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    this.core?.enqueueBlackBox({
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    });
  }

  togglePause() {
    this.core?.togglePauseTimer();
  }

  setCameraSlot(val) {
    this.core?.setCameraSlotEnabled(val);
  }

  setCategoryFilter(cat) {
    this.core?.setCategoryFilter(cat);
  }

  resetLeaderboard() {
    this.core?.resetLeaderboard();
  }

  setCustomWord(payload) {
    return this.core?.setCustomWord(payload);
  }

  setLikeTarget(target) {
    this.core?.setLikeTarget(target);
  }

  setAiMode(mode) {
    this.core?.setAiMode(mode);
  }

  setAiConfig(patch) {
    this.core?.setAiConfig(patch);
  }

  updateAudioSettings(patch) {
    this.core?.updateAudioSettings(patch);
  }

  updateGameRules(patch) {
    this.core?.updateGameRules(patch);
  }

  updateScoringSettings(patch) {
    this.core?.updateScoringSettings(patch);
  }

  updateGiftTiers(tiersPatch) {
    this.core?.updateGiftTiers(tiersPatch);
  }

  forceChatGuess(user, text) {
    return this.core?.forceChatGuess(user, text);
  }

  triggerDonateFever(durationSec = null) {
    this.core?.triggerDonateFever(durationSec);
  }

  triggerMemeOverlay(payload = {}) {
    return this.core?.triggerMemeOverlay(payload.memeId, {
      ...payload,
      force: true,
    });
  }

  unlockRound() {
    this.core?.unlockRound();
  }

  clearDemoBotsIfOnlyBots() {
    return this.core?.clearDemoBotsIfOnlyBots();
  }

  roastComment(payload) {
    this.core?.roastComment(payload);
  }

  speakBotText(text) {
    this.core?.speakCustomBotText(text, true);
  }

  playDjTrack(trackId) {
    return this.core?.playDjTrack(trackId);
  }

  stopDjTrack(trackId = null) {
    return this.core?.stopDjTrack(trackId);
  }

  rejectDjTrack(trackId) {
    return this.core?.rejectDjTrack(trackId);
  }

  editDjTrack(trackId, title) {
    return this.core?.editDjTrack(trackId, title);
  }

  addDjTrackManual(payload) {
    return this.core?.addDjTrackManual(payload);
  }

  kickPlayer(uniqueId) {
    return this.core?.kickPlayer(uniqueId);
  }

  createVipPin(payload) {
    return this.core?.createVipPin(payload);
  }

  approveVipRequest(requestId, generatedWordObj = null) {
    return this.core?.approveVipRequest(requestId, generatedWordObj);
  }

  rejectVipRequest(requestId) {
    return this.core?.rejectVipRequest(requestId);
  }

  triggerTestSector(sectorIdOrIndex) {
    return this.core?.triggerTestSector(sectorIdOrIndex);
  }

  triggerHostAction(action) {
    if (!action) return;
    const payload = { action, ts: Date.now() };
    this.onHostAction(payload);
    this.channel?.postMessage({ type: 'host:action', payload });
  }

  playSfx(sfxId) {
    this.onSfx(sfxId);
    this.channel?.postMessage({ type: 'sfx:play', sfxId });
  }

  playMeme(slot) {
    const meme = MEME_SLOTS.find((m) => m.slot === Number(slot)) || MEME_SLOTS[0];
    const payload = { slot: meme.slot, meme, ts: Date.now() };
    this.onMemeTrigger(payload);
    this.channel?.postMessage({ type: 'meme:trigger', payload });
  }

  playLetterMeme(letter) {
    const up = String(letter || '').toUpperCase();
    const meta = LETTER_MEMES_33.find((x) => x.letter === up) || LETTER_MEMES_33[0];
    const payload = {
      letter: meta.letter,
      memeTitle: meta.memeTitle,
      ts: Date.now(),
    };
    this.onLetterMeme(payload);
    this.channel?.postMessage({ type: 'letter:meme-play', payload });
  }

  broadcastMemeSlot(slot, item) {
    this.channel?.postMessage({ type: 'meme:sync-slot', slot, item });
  }

  broadcastAllMemes(items) {
    this.channel?.postMessage({ type: 'meme:sync-all', items });
  }

  broadcastLetterMemeSlot(letter, item) {
    this.channel?.postMessage({ type: 'letter-meme:sync-slot', letter, item });
  }

  broadcastAllLetterMemes(items) {
    this.channel?.postMessage({ type: 'letter-meme:sync-all', items });
  }

  broadcastMusicTrack(track) {
    this.channel?.postMessage({ type: 'music:sync', track });
  }

  notifyWheelLanded(eventId) {
    if (this.hasRemoteAdmin && this.role === 'viewer') {
      this.channel?.postMessage({ type: 'wheel:landed', eventId });
    } else {
      this.core?.resolveSpinEvent(eventId);
    }
  }

  setSimulator(running, intensity = 5, silent = false, profile = null) {
    if (!this.core) return;
    const prevProfile = this.core.simStatus?.profile || 'normal';
    const activeProfile = profile && SIM_PROFILES[profile] ? profile : prevProfile;
    const numIntensity = Number(intensity) || 5;
    this.core.simStatus = {
      running: Boolean(running),
      intensity: numIntensity,
      profile: activeProfile,
    };

    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }

    if (running) {
      const preset = SIM_PROFILES[activeProfile] || SIM_PROFILES.normal;
      const intervalMs =
        activeProfile === 'crowd'
          ? preset.intervalMs
          : activeProfile === 'quiet'
            ? preset.intervalMs
            : Math.max(380, 2100 - numIntensity * 170);

      this.simTimer = setInterval(() => {
        const count = activeProfile === 'crowd' ? 1 + Math.floor(Math.random() * preset.burst) : 1;
        for (let i = 0; i < count; i += 1) {
          this._emitSimulatedMessage(activeProfile);
        }
      }, intervalMs);
    }

    if (!silent) {
      this.core.emitChange();
    }
  }

  _emitSimulatedMessage(profile = 'normal') {
    if (!this.core) return;
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    const user = {
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    };

    if (Math.random() < 0.1) {
      this.core.handleMemberJoin(user);
    }

    if (Math.random() < (profile === 'crowd' ? 0.85 : 0.45)) {
      const likeCount = profile === 'crowd' ? 10 + Math.floor(Math.random() * 25) : 3 + Math.floor(Math.random() * 9);
      this.core.handleLike(user, likeCount);
    }

    const roll = Math.random();
    if (roll < 0.65) {
      const wordChars = Array.from(this.core.currentWord?.word || '');
      const hiddenChars = wordChars.filter((c, i) => !this.core.revealedMask[i]);
      let ch;
      if (hiddenChars.length && Math.random() < 0.54) {
        ch = hiddenChars[Math.floor(Math.random() * hiddenChars.length)];
      } else {
        ch = UKR_FREQ_LETTERS[Math.floor(Math.random() * UKR_FREQ_LETTERS.length)];
      }
      this.core.handleChatMessage(user, ch);
    } else if (roll < 0.88) {
      const guess = FUNNY_WRONG_GUESSES[Math.floor(Math.random() * FUNNY_WRONG_GUESSES.length)];
      this.core.handleChatMessage(user, guess);
    } else if (roll < 0.96) {
      const t1 = this.core.settings?.giftTiers?.[0];
      const isTier1 = Math.random() < 0.35;
      const coins = isTier1 ? Number(t1?.minCoins || 30) : 1;
      this.core.handleGift(user, {
        giftName: isTier1 ? `${t1?.giftName || 'Пончик'} ${t1?.giftEmoji || '🍩'}` : 'Троянда 🌹',
        unitDiamonds: coins,
        repeatCount: 1,
        diamondCount: coins,
      });
    } else {
      const openCount = this.core.revealedMask.filter(Boolean).length;
      if (openCount >= Math.ceil(this.core.revealedMask.length * 0.48)) {
        this.core.handleChatMessage(user, this.core.currentWord.word);
      } else {
        const guess = FUNNY_WRONG_GUESSES[Math.floor(Math.random() * FUNNY_WRONG_GUESSES.length)];
        this.core.handleChatMessage(user, guess);
      }
    }
  }

  triggerTestEvent(kind) {
    if (!this.core) return null;
    return this.core.triggerTestEvent(kind);
  }

  destroy() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.watchdogTimer) clearInterval(this.watchdogTimer);
    if (this.simTimer) clearInterval(this.simTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this._onStorage);
    }
    this.channel?.close();
  }
}
