import { LETTER_MEMES_33 } from '../data/gameConstants.js';
import { musicEngine } from './musicEngine.js';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.volume = 0.78;
    this.unlocked = false;

    // Hybrid MP3 caches (12 slots + 33 letters)
    this.customMemes = new Map(); // slot -> { name, dataUrl }
    this.customLetterMemes = new Map(); // letter -> { name, dataUrl }
    this.decodedCache = new Map();
    this.staticProbeCache = new Map();

    // Active single-channel meme stopper (prevents overlapping audio mud)
    this.activeMemeSource = null;
    this.activeMemeHtml = null;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.16, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      musicEngine.attachContext(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
    this.unlocked = ctx.state === 'running';
    return this.unlocked;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1.5, Number(val) || 0));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setCustomMemeMap(mapObj) {
    this.customMemes.clear();
    for (const key of this.decodedCache.keys()) {
      if (key.startsWith('slot:')) this.decodedCache.delete(key);
    }
    if (!mapObj) return;
    Object.entries(mapObj).forEach(([slotKey, item]) => {
      if (item?.dataUrl) {
        this.customMemes.set(Number(slotKey), item);
      }
    });
  }

  setCustomMemeSlot(slot, item) {
    const s = Number(slot);
    if (!item || !item.dataUrl) {
      this.customMemes.delete(s);
    } else {
      this.customMemes.set(s, item);
      for (const key of this.decodedCache.keys()) {
        if (key.startsWith(`slot:${s}:`)) this.decodedCache.delete(key);
      }
    }
  }

  setCustomLetterMemesMap(mapObj) {
    this.customLetterMemes.clear();
    for (const key of this.decodedCache.keys()) {
      if (key.startsWith('letter:')) this.decodedCache.delete(key);
    }
    if (!mapObj) return;
    Object.entries(mapObj).forEach(([letter, item]) => {
      if (item?.dataUrl) {
        this.customLetterMemes.set(String(letter).toUpperCase(), item);
      }
    });
  }

  setCustomLetterMemeSlot(letter, item) {
    const l = String(letter || '').toUpperCase();
    if (!item || !item.dataUrl) {
      this.customLetterMemes.delete(l);
    } else {
      this.customLetterMemes.set(l, item);
      for (const key of this.decodedCache.keys()) {
        if (key.startsWith(`letter:${l}:`)) this.decodedCache.delete(key);
      }
    }
  }

  stopActiveMeme() {
    if (this.activeMemeSource) {
      try {
        this.activeMemeSource.stop();
        this.activeMemeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeMemeSource = null;
    }
    if (this.activeMemeHtml) {
      try {
        this.activeMemeHtml.pause();
        this.activeMemeHtml.src = '';
      } catch {
        // ignore
      }
      this.activeMemeHtml = null;
    }
  }

  async _playAudioUrl(cacheKey, url, exclusiveMeme = false) {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    if (ctx.state !== 'running') return false;

    if (exclusiveMeme) {
      this.stopActiveMeme();
    }

    try {
      let buffer = this.decodedCache.get(cacheKey);
      if (!buffer) {
        const res = await fetch(url);
        if (!res.ok) return false;
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('text/html')) return false;
        const arrBuf = await res.arrayBuffer();
        buffer = await ctx.decodeAudioData(arrBuf);
        this.decodedCache.set(cacheKey, buffer);
      }
      if (exclusiveMeme) this.stopActiveMeme();
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.compressor);
      src.start();
      if (exclusiveMeme) {
        this.activeMemeSource = src;
        src.onended = () => {
          if (this.activeMemeSource === src) this.activeMemeSource = null;
        };
      }
      musicEngine.duckFor(Math.min(5000, Math.max(900, Math.round((buffer.duration || 1.2) * 1000))));
      return true;
    } catch {
      try {
        if (exclusiveMeme) this.stopActiveMeme();
        const audio = new Audio(url);
        audio.volume = Math.min(1, this.volume);
        if (exclusiveMeme) this.activeMemeHtml = audio;
        await audio.play();
        musicEngine.duckFor(1800);
        return true;
      } catch {
        return false;
      }
    }
  }

  async playMeme(slot) {
    const s = Number(slot);
    this.stopActiveMeme();
    musicEngine.duckFor(1400);

    const custom = this.customMemes.get(s);
    if (custom?.dataUrl) {
      const ok = await this._playAudioUrl(`slot:${s}:${custom.updatedAt || 1}`, custom.dataUrl, true);
      if (ok) return;
    }

    if (
      import.meta.env?.VITE_STATIC_SOUNDS === 'true' &&
      this.staticProbeCache.get(`slot:${s}`) !== false
    ) {
      const staticUrl = `/sounds/memes/slot-${s}.mp3`;
      const ok = await this._playAudioUrl(`static:slot:${s}`, staticUrl, true);
      if (ok) {
        this.staticProbeCache.set(`slot:${s}`, true);
        return;
      }
      this.staticProbeCache.set(`slot:${s}`, false);
    }

    this.playMemeSynth(s);
  }

  async playLetterMeme(letter) {
    const l = String(letter || '').toUpperCase();
    if (!l) return;
    this.stopActiveMeme();
    musicEngine.duckFor(1200);

    const custom = this.customLetterMemes.get(l);
    if (custom?.dataUrl) {
      const ok = await this._playAudioUrl(`letter:${l}:${custom.updatedAt || 1}`, custom.dataUrl, true);
      if (ok) return;
    }

    this.playLetterMemeSynth(l);
  }

  _tone(freq, type, startOffset, duration, peakGain = 0.25, endFreq = null) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  _noise(startOffset, duration, filterFreq = 1800, filterType = 'bandpass', peakGain = 0.2) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || ctx.state !== 'running') return;
    const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + startOffset);
    filter.Q.setValueAtTime(1.5, ctx.currentTime + startOffset);

    const gain = ctx.createGain();
    const t0 = ctx.currentTime + startOffset;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.start(t0);
    src.stop(t0 + duration + 0.01);
  }

  // Unique synthesized fallback sound for each of the 33 Ukrainian letters
  playLetterMemeSynth(letter) {
    const entry = LETTER_MEMES_33.find((x) => x.letter === letter);
    const idx = entry?.idx || 1;
    const style = idx % 8;
    const base = 260 + ((idx * 37) % 440);

    if (idx === 1) {
      // А — Крик бабака
      this._tone(680, 'sawtooth', 0, 0.42, 0.24, 960);
      this._tone(960, 'sawtooth', 0.42, 0.22, 0.2, 620);
      return;
    }
    if (idx === 2) {
      // Б — Bruh
      this._tone(165, 'sawtooth', 0, 0.42, 0.26, 78);
      this._tone(95, 'sine', 0, 0.5, 0.34, 48);
      return;
    }
    if (idx === 3) {
      // В — Vine Boom
      this._tone(130, 'sine', 0, 0.85, 0.52, 28);
      this._noise(0, 0.18, 420, 'lowpass', 0.28);
      return;
    }
    if (idx === 10) {
      // З — Каса Ka-Ching
      this._noise(0, 0.07, 3600, 'highpass', 0.2);
      this._tone(1568, 'sine', 0.06, 0.35, 0.24);
      this._tone(2093, 'sine', 0.11, 0.5, 0.26);
      return;
    }
    if (idx === 15) {
      // К — Кря!
      this._tone(540, 'sawtooth', 0, 0.11, 0.22, 420);
      this._tone(540, 'sawtooth', 0.14, 0.14, 0.22, 360);
      return;
    }
    if (idx === 33) {
      // Я — Дан-дан-даан!
      this._tone(196, 'sawtooth', 0, 0.14, 0.24);
      this._tone(196, 'sawtooth', 0.18, 0.14, 0.24);
      this._tone(185, 'sawtooth', 0.36, 0.65, 0.28);
      return;
    }

    switch (style) {
      case 0: // Arcade chord up
        [base, base * 1.25, base * 1.5].forEach((f, i) =>
          this._tone(f, 'triangle', i * 0.055, 0.18, 0.2)
        );
        break;
      case 1: // Funny slide up
        this._tone(base * 0.7, 'sine', 0, 0.22, 0.24, base * 1.9);
        break;
      case 2: // Punchy comic blip
        this._tone(base * 1.4, 'square', 0, 0.09, 0.14, base * 0.7);
        this._tone(base * 1.8, 'triangle', 0.1, 0.16, 0.2);
        break;
      case 3: // Double bounce
        this._tone(base, 'triangle', 0, 0.12, 0.22, base * 1.3);
        this._tone(base * 1.5, 'triangle', 0.13, 0.2, 0.22, base * 1.9);
        break;
      case 4: // Dramatic drop
        this._tone(base * 1.2, 'sawtooth', 0, 0.32, 0.2, base * 0.42);
        break;
      case 5: // Xbox achievement bell chime
        this._tone(784, 'sine', 0, 0.22, 0.2);
        this._tone(1174.66, 'sine', 0.08, 0.38, 0.22);
        break;
      case 6: // Staccato meme trill
        [0, 0.06, 0.12].forEach((off, i) =>
          this._tone(base + i * 90, 'triangle', off, 0.09, 0.2)
        );
        break;
      default: // Power bass + sparkle
        this._tone(base * 0.5, 'triangle', 0, 0.25, 0.26, 65);
        this._tone(base * 2, 'sine', 0.04, 0.22, 0.16);
        break;
    }
  }

  // 12 Distinct Meme Synths
  playMemeSynth(slot) {
    switch (Number(slot)) {
      case 1:
        this._tone(130, 'sine', 0, 0.95, 0.55, 28);
        this._tone(92, 'triangle', 0, 0.65, 0.35, 32);
        this._noise(0, 0.22, 420, 'lowpass', 0.32);
        this._tone(240, 'sawtooth', 0.14, 0.18, 0.14, 70);
        break;
      case 2:
        this._tone(440, 'sawtooth', 0, 0.22, 0.18, 415);
        this._tone(415, 'sawtooth', 0.23, 0.22, 0.18, 392);
        this._tone(392, 'sawtooth', 0.46, 0.22, 0.18, 370);
        this._tone(370, 'sawtooth', 0.69, 0.62, 0.2, 195);
        break;
      case 3:
        [523.25, 659.25, 783.99, 659.25, 880, 1046.5].forEach((f, idx) => {
          this._tone(f, 'triangle', idx * 0.065, 0.14, 0.22, f * 1.12);
        });
        break;
      case 4:
        this._tone(165, 'sawtooth', 0, 0.45, 0.26, 78);
        this._tone(95, 'sine', 0, 0.55, 0.38, 48);
        this._noise(0, 0.12, 650, 'bandpass', 0.16);
        break;
      case 5:
        this.playSiren();
        break;
      case 6:
        this._tone(196, 'sawtooth', 0, 0.16, 0.26);
        this._tone(98, 'triangle', 0, 0.16, 0.3);
        this._tone(196, 'sawtooth', 0.22, 0.16, 0.26);
        this._tone(98, 'triangle', 0.22, 0.16, 0.3);
        this._tone(185, 'sawtooth', 0.44, 0.95, 0.32);
        this._tone(92.5, 'sine', 0.44, 0.95, 0.36);
        break;
      case 7:
        this.playRimshot();
        break;
      case 8:
        this._noise(0, 0.08, 3500, 'highpass', 0.22);
        this._tone(1567.98, 'sine', 0.07, 0.45, 0.26);
        this._tone(2093, 'sine', 0.11, 0.65, 0.28);
        this._tone(3135.96, 'sine', 0.13, 0.55, 0.16);
        break;
      case 9:
        this.playBankrupt();
        break;
      case 10:
        this.playWinFanfare();
        break;
      case 11:
        this.playAirhorn();
        break;
      case 12:
        this.playApplause();
        break;
      default:
        break;
    }
  }

  playWheelWindup() {
    this._tone(165, 'triangle', 0, 0.24, 0.11, 310);
    [0.03, 0.1, 0.17].forEach((offset, idx) => {
      const f = 540 + idx * 140;
      this._tone(f, 'triangle', offset, 0.025, 0.09, f * 0.65);
      this._noise(offset, 0.014, 2400 + idx * 350, 'bandpass', 0.055);
    });
  }

  playTick(omega = 6) {
    const absOmega = Math.abs(Number(omega) || 0);
    const norm = Math.min(1, Math.max(0, absOmega / 16));
    const isSlowCrawl = absOmega < 2.6;

    // Sharp metallic transient + wood-body thump whose timbre shifts with wheel speed
    const bodyFreq = isSlowCrawl ? 560 + norm * 240 : 760 + norm * 520;
    const bodyDur = isSlowCrawl ? 0.048 : 0.028;
    const bodyGain = isSlowCrawl ? 0.2 : 0.13 + norm * 0.06;
    this._tone(bodyFreq, 'triangle', 0, bodyDur, bodyGain, bodyFreq * 0.42);
    this._tone(bodyFreq * 1.92, 'sine', 0, 0.018, 0.075, bodyFreq * 1.15);
    this._noise(0, isSlowCrawl ? 0.02 : 0.012, isSlowCrawl ? 2200 : 3200, 'highpass', 0.09);
  }

  playLetterOpen() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this._tone(f, 'triangle', idx * 0.045, 0.22, 0.2);
      this._tone(f * 2, 'sine', idx * 0.045, 0.16, 0.08);
    });
  }

  playWrongLetter() {
    this._tone(210, 'sawtooth', 0, 0.16, 0.16, 140);
    this._tone(155, 'sawtooth', 0.12, 0.24, 0.18, 95);
  }

  playWinFanfare() {
    musicEngine.duckFor(1300);
    const seq = [
      { f: 523.25, t: 0, d: 0.14 },
      { f: 659.25, t: 0.11, d: 0.14 },
      { f: 783.99, t: 0.22, d: 0.14 },
      { f: 1046.5, t: 0.34, d: 0.48 },
      { f: 783.99, t: 0.46, d: 0.16 },
      { f: 1046.5, t: 0.62, d: 0.65 },
    ];
    seq.forEach((n) => {
      this._tone(n.f, 'triangle', n.t, n.d, 0.24);
      this._tone(n.f * 0.5, 'sine', n.t, n.d, 0.14);
    });
  }

  playBankrupt() {
    musicEngine.duckFor(1100);
    this._tone(340, 'sawtooth', 0, 0.25, 0.22, 240);
    this._tone(260, 'sawtooth', 0.22, 0.28, 0.22, 180);
    this._tone(190, 'sawtooth', 0.46, 0.42, 0.24, 65);
    this._tone(90, 'sine', 0.46, 0.55, 0.28, 38);
  }

  playBoxOpen() {
    musicEngine.duckFor(1000);
    this._tone(220, 'sine', 0, 0.35, 0.18, 880);
    this._tone(440, 'triangle', 0.15, 0.28, 0.16, 1320);
    [880, 1174.66, 1567.98].forEach((f, i) => {
      this._tone(f, 'sine', 0.36 + i * 0.05, 0.35, 0.18);
    });
  }

  playGodMode() {
    musicEngine.duckFor(1600);
    this._tone(130, 'sawtooth', 0, 0.9, 0.28, 36);
    this._tone(95, 'sine', 0.02, 1.15, 0.36, 32);
    this._noise(0, 0.35, 450, 'lowpass', 0.22);
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f) => {
      this._tone(f, 'triangle', 0.18, 1.25, 0.12);
    });
  }

  playAirhorn() {
    musicEngine.duckFor(1000);
    const freqs = [392, 493.88, 587.33];
    freqs.forEach((f) => {
      this._tone(f, 'sawtooth', 0, 0.16, 0.13);
      this._tone(f, 'sawtooth', 0.2, 0.16, 0.13);
      this._tone(f, 'sawtooth', 0.4, 0.48, 0.15);
    });
  }

  playRimshot() {
    this._tone(185, 'triangle', 0, 0.1, 0.26, 95);
    this._noise(0, 0.07, 1900, 'bandpass', 0.22);
    this._tone(160, 'triangle', 0.15, 0.12, 0.28, 80);
    this._noise(0.15, 0.08, 1500, 'bandpass', 0.24);
    this._noise(0.32, 0.42, 6500, 'highpass', 0.28);
  }

  playDrumroll() {
    musicEngine.duckFor(1300);
    for (let i = 0; i < 16; i++) {
      const t = i * 0.065;
      const gain = 0.08 + (i / 16) * 0.18;
      this._tone(135 + (i % 2) * 14, 'triangle', t, 0.055, gain * 0.6, 85);
      this._noise(t, 0.05, 2200, 'bandpass', gain);
    }
    this._tone(523.25, 'triangle', 1.06, 0.35, 0.22);
  }

  playSiren() {
    musicEngine.duckFor(1100);
    for (let i = 0; i < 2; i++) {
      const base = i * 0.48;
      this._tone(520, 'sawtooth', base, 0.24, 0.16, 980);
      this._tone(980, 'sawtooth', base + 0.24, 0.24, 0.16, 520);
    }
  }

  playBell() {
    [1046.5, 1567.98, 2093].forEach((f, idx) => {
      this._tone(f, 'sine', 0, 0.75 - idx * 0.12, 0.22 / (idx + 1));
    });
  }

  playApplause() {
    musicEngine.duckFor(1400);
    for (let i = 0; i < 18; i++) {
      const t = i * 0.07 + Math.random() * 0.03;
      this._noise(t, 0.12, 1600 + Math.random() * 1400, 'bandpass', 0.14);
    }
  }

  playById(sfxId) {
    if (String(sfxId).startsWith('meme_')) {
      const slot = Number(String(sfxId).replace('meme_', ''));
      this.playMeme(slot);
      return;
    }
    if (String(sfxId).startsWith('letter_')) {
      const letter = String(sfxId).replace('letter_', '');
      this.playLetterMeme(letter);
      return;
    }
    switch (sfxId) {
      case 'drumroll':
        this.playDrumroll();
        break;
      case 'rimshot':
        this.playRimshot();
        break;
      case 'fanfare':
        this.playWinFanfare();
        break;
      case 'bankrupt':
        this.playBankrupt();
        break;
      case 'siren':
        this.playSiren();
        break;
      case 'godmode':
        this.playGodMode();
        break;
      case 'bell':
        this.playBell();
        break;
      case 'applause':
        this.playApplause();
        break;
      case 'airhorn':
        this.playAirhorn();
        break;
      case 'box':
        this.playBoxOpen();
        break;
      case 'letter':
        this.playLetterOpen();
        break;
      case 'cash':
        this.playMeme(8);
        break;
      case 'fart':
        this.playLetterMeme('Ь');
        break;
      case 'shield_break':
        this.playBoxOpen();
        this.playWrongLetter();
        break;
      case 'tension':
        this.playDrumroll();
        break;
      case 'windup':
        this.playWheelWindup();
        break;
      case 'tick':
        this.playTick(6);
        break;
      case 'bomb_tick':
        this._tone(1320, 'triangle', 0, 0.055, 0.2, 880);
        this._tone(2100, 'sine', 0.01, 0.03, 0.1);
        break;
      case 'wrong':
        this.playWrongLetter();
        break;
      default:
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
