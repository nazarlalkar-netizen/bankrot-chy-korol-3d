import { BOT_VOICE_PRESETS } from '../data/gameConstants.js';
import { musicEngine } from './musicEngine.js';

const VOWEL_RE = /[аеєиіїоуюяaeiouy]/i;
const PAUSE_RE = /[,.;:!?—–\-\s]/;

class TtsBot {
  constructor() {
    this.enabled = false;
    this.muted = false;
    this.preset = 'announcer';
    this.volume = 0.9;
    this.ukVoice = null;
    this.isSpeaking = false;
    this.lipLevel = 0;
    this._bound = false;
    this._speechSeq = 0;
    this._lipTimer = null;
    this._safetyTimer = null;
    this._callbacks = {
      onSpeechStart: null,
      onSpeechBoundary: null,
      onSpeechEnd: null,
      onLipLevel: null,
    };
    this._bindVoices();
  }

  setCallbacks({ onSpeechStart, onSpeechBoundary, onSpeechEnd, onLipLevel } = {}) {
    this._callbacks = {
      onSpeechStart: typeof onSpeechStart === 'function' ? onSpeechStart : null,
      onSpeechBoundary: typeof onSpeechBoundary === 'function' ? onSpeechBoundary : null,
      onSpeechEnd: typeof onSpeechEnd === 'function' ? onSpeechEnd : null,
      onLipLevel: typeof onLipLevel === 'function' ? onLipLevel : null,
    };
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

  _clearTimers() {
    if (this._lipTimer) {
      clearInterval(this._lipTimer);
      this._lipTimer = null;
    }
    if (this._safetyTimer) {
      clearTimeout(this._safetyTimer);
      this._safetyTimer = null;
    }
  }

  _setLip(val) {
    const clamped = Math.max(0, Math.min(1, Number(val) || 0));
    this.lipLevel = clamped;
    this._callbacks.onLipLevel?.(clamped);
  }

  _finishSpeech(seq, text = '', completed = true) {
    if (seq !== this._speechSeq && seq !== -1) return;
    this._clearTimers();
    const wasSpeaking = this.isSpeaking;
    this.isSpeaking = false;
    this._setLip(0);
    musicEngine.setBotSpeaking(false);
    if (wasSpeaking || seq === -1) {
      this._callbacks.onSpeechEnd?.({ text, completed });
    }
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
    this._speechSeq += 1;
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this._finishSpeech(-1, '', false);
  }

  estimateDurationMs(text, preset = null) {
    const clean = String(text || '').trim();
    const profile =
      BOT_VOICE_PRESETS.find((p) => p.id === (preset || this.preset)) || BOT_VOICE_PRESETS[0];
    const rate = Math.max(0.65, Number(profile?.rate || 1));
    return Math.max(1400, Math.min(9000, Math.round((700 + clean.length * 66) / rate)));
  }

  speak({ text, preset } = {}) {
    if (!this.enabled || this.muted || this.volume <= 0) {
      this.stop();
      return { started: false, durationMs: 0 };
    }
    const clean = String(text || '').trim();
    if (!clean || !this.isSupported()) {
      return { started: false, durationMs: 0 };
    }
    this._bindVoices();

    const seq = ++this._speechSeq;
    this._clearTimers();
    const profile =
      BOT_VOICE_PRESETS.find((p) => p.id === (preset || this.preset)) || BOT_VOICE_PRESETS[0];
    const estDurationMs = this.estimateDurationMs(clean, profile.id);

    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'uk-UA';
      if (this.ukVoice) u.voice = this.ukVoice;

      u.rate = profile.rate;
      u.pitch = profile.pitch;
      u.volume = this.volume;

      let speechStartedAt = 0;
      let boundaryBoostUntil = 0;
      let cursorOverrideRatio = null;

      const startCadence = () => {
        if (seq !== this._speechSeq || this.muted || !this.enabled) return;
        this.isSpeaking = true;
        speechStartedAt = Date.now();
        musicEngine.setBotSpeaking(true);
        this._callbacks.onSpeechStart?.({ text: clean, durationMs: estDurationMs });

        if (this._lipTimer) clearInterval(this._lipTimer);
        this._lipTimer = setInterval(() => {
          if (seq !== this._speechSeq || !this.isSpeaking || this.muted || !this.enabled) {
            this._finishSpeech(seq, clean, false);
            return;
          }
          const now = Date.now();
          const elapsed = now - speechStartedAt;
          const progress =
            cursorOverrideRatio !== null
              ? cursorOverrideRatio
              : Math.min(0.98, elapsed / Math.max(800, estDurationMs));
          const charIdx = Math.min(clean.length - 1, Math.floor(progress * clean.length));
          const ch = clean[charIdx] || ' ';
          const t = (elapsed / 1000) * Math.max(0.75, profile.rate);

          let baseEnergy = 0.42;
          if (PAUSE_RE.test(ch)) {
            baseEnergy = 0.1;
          } else if (VOWEL_RE.test(ch)) {
            baseEnergy = 0.84;
          } else {
            baseEnergy = 0.48;
          }

          const osc = 0.42 + 0.58 * Math.abs(Math.sin(t * 11.4) * 0.65 + Math.cos(t * 17.8) * 0.35);
          const boost = now < boundaryBoostUntil ? 0.24 : 0;
          const level = Math.max(0.06, Math.min(1, baseEnergy * osc + boost));
          this._setLip(level);
        }, 48);

        if (this._safetyTimer) clearTimeout(this._safetyTimer);
        this._safetyTimer = setTimeout(() => {
          this._finishSpeech(seq, clean, true);
        }, estDurationMs + 3200);
      };

      u.onstart = startCadence;

      u.onboundary = (ev) => {
        if (seq !== this._speechSeq || this.muted || !this.enabled) return;
        boundaryBoostUntil = Date.now() + 170;
        if (typeof ev?.charIndex === 'number' && clean.length > 0) {
          cursorOverrideRatio = Math.max(0, Math.min(0.98, ev.charIndex / clean.length));
        }
        this._setLip(0.92);
        this._callbacks.onSpeechBoundary?.({
          text: clean,
          charIndex: ev?.charIndex ?? 0,
          durationMs: estDurationMs,
        });
      };

      u.onend = () => {
        this._finishSpeech(seq, clean, true);
      };

      u.onerror = () => {
        this._finishSpeech(seq, clean, false);
      };

      window.speechSynthesis.speak(u);
      return { started: true, durationMs: estDurationMs };
    } catch {
      this._finishSpeech(seq, clean, false);
      return { started: false, durationMs: 0 };
    }
  }
}

export const ttsBot = new TtsBot();
