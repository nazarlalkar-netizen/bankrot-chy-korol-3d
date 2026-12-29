/**
 * Процедурна музика + авто-приглушення (Auto-Ducking) для прямих ефірів TikTok.
 * 3 пресети без авторських прав:
 * - show: "Нічне Телешоу" (стильний фанк-сінтвейв грув)
 * - drive: "Кібер-Драйв" (енергійний ритм для Бліцу та Хайпу)
 * - tension: "Напруга Фіналу" (саспенс при <= 2 літерах)
 * Плюс підтримка власного MP3-треку в циклі.
 */
class MusicEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.duckGain = null;
    this.enabled = false;
    this.preset = 'show';
    this.volume = 0.28;

    this.stepIdx = 0;
    this.timerId = null;

    // Custom MP3 music state
    this.customTrack = null; // { name, dataUrl, updatedAt }
    this.customBuffer = null;
    this.customBufferKey = '';
    this.customSource = null;
    this.customHtmlAudio = null;

    // Ducking states
    this.hostTalkingUntil = 0;
    this.botSpeaking = false;
    this.sfxDuckUntil = 0;
    this.duckInterval = null;
    this.currentlyDucked = false;
  }

  attachContext(audioCtx) {
    if (!audioCtx || this.ctx === audioCtx) return;
    this.ctx = audioCtx;
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime);

    this.duckGain = this.ctx.createGain();
    this.duckGain.gain.setValueAtTime(1.0, this.ctx.currentTime);

    this.masterGain.connect(this.duckGain);
    this.duckGain.connect(this.ctx.destination);
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1.0, Number(val) || 0));
    if (this.ctx && this.masterGain && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
    this._syncHtmlAudioVolume();
  }

  setEnabled(flag) {
    const next = Boolean(flag);
    if (this.enabled === next) return;
    this.enabled = next;
    if (this.enabled) {
      this._startPlayback();
    } else {
      this._stopPlayback();
    }
  }

  setPreset(nextPreset) {
    const clean = ['show', 'drive', 'tension'].includes(nextPreset) ? nextPreset : 'show';
    if (this.preset === clean) return;
    this.preset = clean;
    if (this.enabled && !this.customTrack) {
      this._restartSynthLoop();
    }
  }

  setCustomTrack(track) {
    if (!track?.dataUrl) {
      this.customTrack = null;
      this.customBuffer = null;
      this.customBufferKey = '';
      this._stopCustomTrack();
      if (this.enabled) {
        this._restartSynthLoop();
      }
      return;
    }
    this.customTrack = track;
    if (this.enabled) {
      this._stopSynthLoop();
      this._startCustomTrack();
    }
  }

  setHostLevel(rmsLevel) {
    if (Number(rmsLevel || 0) > 0.05) {
      this.hostTalkingUntil = Date.now() + 360;
      this._evaluateDuck();
    }
  }

  setBotSpeaking(isSpeaking) {
    this.botSpeaking = Boolean(isSpeaking);
    this._evaluateDuck();
  }

  duckFor(ms = 1200) {
    const until = Date.now() + Math.max(300, ms);
    if (until > this.sfxDuckUntil) {
      this.sfxDuckUntil = until;
    }
    this._evaluateDuck();
  }

  _evaluateDuck() {
    const now = Date.now();
    const shouldDuck =
      this.botSpeaking || now < this.hostTalkingUntil || now < this.sfxDuckUntil;

    if (shouldDuck !== this.currentlyDucked) {
      this.currentlyDucked = shouldDuck;
      if (this.ctx && this.duckGain) {
        const target = shouldDuck ? 0.25 : 1.0;
        const tc = shouldDuck ? 0.05 : 0.28;
        this.duckGain.gain.setTargetAtTime(target, this.ctx.currentTime, tc);
      }
      this._syncHtmlAudioVolume();
    }
  }

  _syncHtmlAudioVolume() {
    if (!this.customHtmlAudio) return;
    const duckMult = this.currentlyDucked ? 0.25 : 1.0;
    this.customHtmlAudio.volume = Math.max(0, Math.min(1, this.volume * duckMult));
  }

  _startPlayback() {
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
    if (!this.duckInterval) {
      this.duckInterval = setInterval(() => this._evaluateDuck(), 120);
    }
    if (this.customTrack?.dataUrl) {
      this._stopSynthLoop();
      this._startCustomTrack();
    } else {
      this._restartSynthLoop();
    }
  }

  _stopPlayback() {
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
    }
    this._stopSynthLoop();
    this._stopCustomTrack();
    if (this.duckInterval) {
      clearInterval(this.duckInterval);
      this.duckInterval = null;
    }
  }

  async _startCustomTrack() {
    this._stopCustomTrack();
    if (!this.customTrack?.dataUrl || !this.enabled) return;

    const key = `${this.customTrack.updatedAt || 1}:${this.customTrack.name}`;
    try {
      if (this.ctx && this.ctx.state === 'running' && this.masterGain) {
        if (!this.customBuffer || this.customBufferKey !== key) {
          const res = await fetch(this.customTrack.dataUrl);
          const arr = await res.arrayBuffer();
          this.customBuffer = await this.ctx.decodeAudioData(arr);
          this.customBufferKey = key;
        }
        if (!this.enabled || !this.customTrack) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.customBuffer;
        src.loop = true;
        src.connect(this.masterGain);
        src.start();
        this.customSource = src;
        return;
      }
    } catch {
      // Fallback below via HTMLAudioElement
    }

    try {
      const audio = new Audio(this.customTrack.dataUrl);
      audio.loop = true;
      this.customHtmlAudio = audio;
      this._syncHtmlAudioVolume();
      await audio.play();
    } catch {
      // Wait for user audio unlock
    }
  }

  _stopCustomTrack() {
    if (this.customSource) {
      try {
        this.customSource.stop();
        this.customSource.disconnect();
      } catch {
        // ignore
      }
      this.customSource = null;
    }
    if (this.customHtmlAudio) {
      try {
        this.customHtmlAudio.pause();
        this.customHtmlAudio.src = '';
      } catch {
        // ignore
      }
      this.customHtmlAudio = null;
    }
  }

  _restartSynthLoop() {
    this._stopSynthLoop();
    if (!this.enabled) return;
    const stepMs = this.preset === 'drive' ? 115 : this.preset === 'tension' ? 127 : 138; // 16th notes
    this.timerId = setInterval(() => this._tickStep(), stepMs);
  }

  _stopSynthLoop() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  _playVoice(freq, type, dur, peak, endFreq = null) {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + 0.015;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _playHat(peak = 0.06, dur = 0.04) {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const len = Math.max(128, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    const g = this.ctx.createGain();
    const t0 = this.ctx.currentTime + 0.015;
    g.gain.setValueAtTime(peak, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(t0);
  }

  _tickStep() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.enabled || this.customTrack) return;
    const s = this.stepIdx % 16;
    this.stepIdx = (this.stepIdx + 1) % 64;

    if (this.preset === 'show') {
      // 1. "Нічне Телешоу" (Funk / Synthwave groove in C minor)
      const bassNotes = [65.41, 0, 65.41, 77.78, 0, 87.31, 0, 98.0, 65.41, 0, 77.78, 0, 87.31, 98.0, 116.54, 98.0];
      if (s % 4 === 0) this._playVoice(110, 'sine', 0.16, 0.34, 42);
      if (s === 4 || s === 12) this._playHat(0.11, 0.09);
      if (s % 2 === 0) this._playHat(0.045, 0.03);
      const b = bassNotes[s];
      if (b) this._playVoice(b, 'triangle', 0.18, 0.24);
      if (s === 2 || s === 10) {
        [261.63, 311.13, 392.0].forEach((f) => this._playVoice(f, 'sine', 0.22, 0.075));
      }
    } else if (this.preset === 'drive') {
      // 2. "Кібер-Драйв" (Energetic electro-arcade for Blitz / Hype)
      if (s % 4 === 0) this._playVoice(135, 'sine', 0.15, 0.42, 36);
      if (s === 4 || s === 12) this._playHat(0.16, 0.11);
      if (s % 2 === 1) this._playHat(0.06, 0.035);
      const arp = [130.81, 155.56, 196.0, 261.63, 196.0, 155.56, 233.08, 196.0];
      const f = arp[s % arp.length];
      this._playVoice(f * 0.5, 'sawtooth', 0.11, 0.15);
      if (s % 2 === 0) this._playVoice(f * 2, 'square', 0.08, 0.065);
    } else {
      // 3. "Напруга Фіналу" (Heartbeat suspense pulse)
      if (s === 0 || s === 6 || s === 8) this._playVoice(78, 'sine', 0.2, 0.36, 32);
      if (s % 2 === 0) this._playVoice(920, 'triangle', 0.025, 0.06);
      if (s === 0) {
        [261.63, 311.13, 370.0].forEach((f) => this._playVoice(f, 'triangle', 0.7, 0.055));
      }
    }
  }
}

export const musicEngine = new MusicEngine();
