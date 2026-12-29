import { WORDS } from '../data/words.js';
import {
  SIM_BOTS,
  FUNNY_WRONG_GUESSES,
  MEME_SLOTS,
  getDiceBearAvatar,
} from '../data/gameConstants.js';
import { GameEngineCore } from './gameEngineCore.js';

const CHANNEL_NAME = 'bankrot_korol_3d_sync_v1';
const STORAGE_KEY = 'bankrot_korol_3d_demo_snapshot';

const UKR_FREQ_LETTERS = [
  'А', 'О', 'Е', 'И', 'І', 'Н', 'Т', 'Р', 'С', 'К', 'Л', 'М', 'П', 'В', 'Д', 'Я', 'У', 'З', 'Б',
];

export class LocalDemoEngine {
  constructor({ role = 'viewer', onState, onSfx, onMemeTrigger, onMemeSync }) {
    this.role = role; // 'viewer' | 'admin'
    this.onState = onState || (() => {});
    this.onSfx = onSfx || (() => {});
    this.onMemeTrigger = onMemeTrigger || (() => {});
    this.onMemeSync = onMemeSync || (() => {});
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
    this.isLeader = role === 'admin';
    this.tickTimer = null;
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
          this.setSimulator(true, 4);
        }
      }, 1400);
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
    });

    this.tickTimer = setInterval(() => {
      if (this.role === 'admin' || !this.hasRemoteAdmin) {
        this.core.tickSecond();
      }
    }, 1000);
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
        this.setSimulator(false, 4, true);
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
        this.channel?.postMessage({ type: 'state:sync', state: this.core.getSnapshot(true), from: 'admin' });
        this.onMemeSync({ requestAll: true });
      } else if (msg.type === 'wheel:landed') {
        this.core.resolveSpinEvent(msg.eventId);
      }
    } else {
      if (msg.type === 'admin:hello' || (msg.type === 'state:sync' && msg.from === 'admin')) {
        if (!this.hasRemoteAdmin) {
          this.hasRemoteAdmin = true;
          this.setSimulator(false, 4, true);
        }
        this.remoteState = msg.state;
        this.onState(msg.state);
      } else if (msg.type === 'sfx:play') {
        this.onSfx(msg.sfxId);
      } else if (msg.type === 'meme:trigger') {
        this.onMemeTrigger(msg.payload);
      } else if (msg.type === 'meme:sync-slot') {
        this.onMemeSync({ slot: msg.slot, item: msg.item });
      } else if (msg.type === 'meme:sync-all') {
        this.onMemeSync({ all: msg.items });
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

  broadcastMemeSlot(slot, item) {
    this.channel?.postMessage({ type: 'meme:sync-slot', slot, item });
  }

  broadcastAllMemes(items) {
    this.channel?.postMessage({ type: 'meme:sync-all', items });
  }

  notifyWheelLanded(eventId) {
    if (this.hasRemoteAdmin && this.role === 'viewer') {
      this.channel?.postMessage({ type: 'wheel:landed', eventId });
    } else {
      this.core?.resolveSpinEvent(eventId);
    }
  }

  setSimulator(running, intensity = 5, silent = false) {
    if (!this.core) return;
    this.core.simStatus = { running: Boolean(running), intensity: Number(intensity) || 5 };
    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
    if (running) {
      const intervalMs = Math.max(380, 2200 - intensity * 175);
      this.simTimer = setInterval(() => {
        this._emitSimulatedMessage();
      }, intervalMs);
    }
    if (!silent) {
      this.core.emitChange();
    }
  }

  _emitSimulatedMessage() {
    if (!this.core) return;
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    const user = {
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    };

    const roll = Math.random();
    if (roll < 0.66) {
      const wordChars = Array.from(this.core.currentWord?.word || '');
      const hiddenChars = wordChars.filter((c, i) => !this.core.revealedMask[i]);
      let ch;
      if (hiddenChars.length && Math.random() < 0.52) {
        ch = hiddenChars[Math.floor(Math.random() * hiddenChars.length)];
      } else {
        ch = UKR_FREQ_LETTERS[Math.floor(Math.random() * UKR_FREQ_LETTERS.length)];
      }
      this.core.handleChatMessage(user, ch);
    } else if (roll < 0.88) {
      const guess = FUNNY_WRONG_GUESSES[Math.floor(Math.random() * FUNNY_WRONG_GUESSES.length)];
      this.core.handleChatMessage(user, guess);
    } else if (roll < 0.96) {
      const isTier2 = Math.random() < 0.25;
      this.core.handleGift(user, {
        giftName: isTier2 ? 'Капелюх 🎩' : 'Троянда 🌹',
        diamondCount: isTier2 ? 29 : 1,
      });
    } else {
      const openCount = this.core.revealedMask.filter(Boolean).length;
      if (openCount >= Math.ceil(this.core.revealedMask.length * 0.45)) {
        this.core.handleChatMessage(user, this.core.currentWord.word);
      } else {
        const guess = FUNNY_WRONG_GUESSES[Math.floor(Math.random() * FUNNY_WRONG_GUESSES.length)];
        this.core.handleChatMessage(user, guess);
      }
    }
  }

  triggerTestEvent(kind) {
    if (!this.core) return;
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    const user = {
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    };
    if (kind === 'rose') {
      this.core.handleGift(user, { giftName: 'Троянда 🌹', diamondCount: 1 });
    } else if (kind === 'box') {
      this.core.handleGift(user, { giftName: 'Неонова Скринька 📦', diamondCount: 49 });
    } else if (kind === 'sniper') {
      this.core.handleGift(user, { giftName: 'Снайпер-Промінь 🎯', diamondCount: 199 });
    } else if (kind === 'galaxy') {
      this.core.handleGift(user, { giftName: 'Галактика 🌌', diamondCount: 1000 });
    } else if (kind === 'win') {
      this.core.handleChatMessage(user, this.core.currentWord.word);
    }
  }

  destroy() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.simTimer) clearInterval(this.simTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this._onStorage);
    }
    this.channel?.close();
  }
}
