import { BOT_VOICE_PRESETS } from '../data/gameConstants.js';
import { musicEngine } from './musicEngine.js';

class TtsBot {
  constructor() {
    this.enabled = false;
    this.muted = false;
    this.preset = 'announcer';
    this.volume = 0.9;
    this.ukVoice = null;
    this._bound = false;
    this._bindVoices();
  }

  _bindVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || this._bound) return;
    this._bound = true;
    const pick = () => {
      const voices = window.speechSynthesis.getVoices?.() || [];
      this.ukVoice =
        voices.find((v) => /^uk/i.test(v.lang)) ||
        voices.find((v) => /ukrain/i.test(v.name)) ||
        null;
    };
    pick();
    window.speechSynthesis.addEventListener?.('voiceschanged', pick);
  }

  isSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val) || 0));
    if (this.volume <= 0) this.stop();
  }

  setPreset(preset) {
    this.preset = preset || 'announcer';
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.muted) this.stop();
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) this.stop();
  }

  stop() {
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
    musicEngine.setBotSpeaking(false);
  }

  speak({ text, preset } = {}) {
    if (!this.enabled || this.muted || this.volume <= 0) {
      this.stop();
      return;
    }
    if (!text || !this.isSupported()) return;
    this._bindVoices();

    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'uk-UA';
      if (this.ukVoice) u.voice = this.ukVoice;

      const profile =
        BOT_VOICE_PRESETS.find((p) => p.id === (preset || this.preset)) || BOT_VOICE_PRESETS[0];
      u.rate = profile.rate;
      u.pitch = profile.pitch;
      u.volume = this.volume;

      u.onstart = () => musicEngine.setBotSpeaking(true);
      u.onend = () => musicEngine.setBotSpeaking(false);
      u.onerror = () => musicEngine.setBotSpeaking(false);

      window.speechSynthesis.speak(u);
    } catch {
      musicEngine.setBotSpeaking(false);
    }
  }
}

export const ttsBot = new TtsBot();
