const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const LOCAL_RTC_CHANNEL = 'bankrot_korol_3d_rtc_v1';

/**
 * WebRTC Audio Bridge:
 * Streams host microphone from /admin -> / with <150ms latency.
 * Works over Socket.IO (Render) OR BroadcastChannel (Demo same-browser tabs).
 */
export class WebRTCHostBridge {
  constructor({ socket = null, onLevel, onStateChange } = {}) {
    this.socket = socket;
    this.onLevel = onLevel || (() => {});
    this.onStateChange = onStateChange || (() => {});
    this.peers = new Map(); // viewerId -> RTCPeerConnection
    this.stream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.gainNode = null;
    this.processedStream = null;
    this.isActive = false;
    this.volume = 1.0;
    this.levelRaf = 0;

    this.bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(LOCAL_RTC_CHANNEL) : null;
    if (this.bc) {
      this.bc.onmessage = (e) => this._handleSignal(e.data);
    }
    this._bindSocket();
  }

  setSocket(socket) {
    this.socket = socket;
    this._bindSocket();
    if (this.isActive && this.socket) {
      this.socket.emit('rtc:host-ready');
    }
  }

  _bindSocket() {
    if (!this.socket) return;
    this.socket.off('rtc:viewer-join');
    this.socket.off('rtc:answer');
    this.socket.off('rtc:ice-candidate');

    this.socket.on('rtc:viewer-join', ({ viewerId }) => {
      if (this.isActive) this._createOfferForViewer(viewerId);
    });
    this.socket.on('rtc:answer', ({ viewerId, sdp }) => {
      this._handleAnswer(viewerId, sdp);
    });
    this.socket.on('rtc:ice-candidate', ({ fromId, candidate }) => {
      this._handleIce(fromId, candidate);
    });
  }

  _emitSignal(event, payload) {
    if (this.socket?.connected) {
      this.socket.emit(event, payload);
    }
    this.bc?.postMessage({ event, payload });
  }

  _handleSignal(msg) {
    if (!msg?.event) return;
    const { event, payload } = msg;
    if (event === 'rtc:viewer-join' && this.isActive) {
      this._createOfferForViewer(payload.viewerId);
    } else if (event === 'rtc:answer') {
      this._handleAnswer(payload.viewerId, payload.sdp);
    } else if (event === 'rtc:ice-candidate' && payload.toRole === 'host') {
      this._handleIce(payload.fromId, payload.candidate);
    }
  }

  async startMic() {
    if (this.stream) {
      this.setTransmitting(true);
      return true;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(this.stream);
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = this.volume;

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 128;

      const dest = this.audioCtx.createMediaStreamDestination();
      source.connect(this.gainNode);
      this.gainNode.connect(this.analyser);
      this.gainNode.connect(dest);
      this.processedStream = dest.stream;

      this.setTransmitting(true);
      this._startMeter();
      this._emitSignal('rtc:host-ready', {});
      this.onStateChange({ ready: true, transmitting: true, error: null });
      return true;
    } catch (err) {
      this.onStateChange({
        ready: false,
        transmitting: false,
        error: err?.message || 'Немає доступу до мікрофона',
      });
      return false;
    }
  }

  setTransmitting(active) {
    this.isActive = Boolean(active);
    if (this.stream) {
      this.stream.getAudioTracks().forEach((t) => {
        t.enabled = this.isActive;
      });
    }
    if (this.processedStream) {
      this.processedStream.getAudioTracks().forEach((t) => {
        t.enabled = this.isActive;
      });
    }
    if (this.isActive) {
      this._emitSignal('rtc:host-ready', {});
    } else {
      this._emitSignal('rtc:host-stop', {});
      this.onLevel(0);
    }
    this.onStateChange({ ready: Boolean(this.stream), transmitting: this.isActive, error: null });
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1.5, Number(val) || 0));
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.setTargetAtTime(this.volume, this.audioCtx.currentTime, 0.02);
    }
  }

  _startMeter() {
    if (!this.analyser) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    const loop = () => {
      this.levelRaf = requestAnimationFrame(loop);
      if (!this.isActive) {
        this.onLevel(0);
        return;
      }
      this.analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const avg = sum / data.length / 255;
      const level = Math.min(1, avg * 2.2);
      this.onLevel(level);
    };
    this.levelRaf = requestAnimationFrame(loop);
  }

  async _createOfferForViewer(viewerId) {
    if (!this.processedStream || !viewerId) return;
    const existing = this.peers.get(viewerId);
    if (existing) existing.close();

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(viewerId, pc);

    this.processedStream.getTracks().forEach((track) => {
      pc.addTrack(track, this.processedStream);
    });

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this._emitSignal('rtc:ice-candidate', {
          toId: viewerId,
          toRole: 'viewer',
          fromId: 'host',
          candidate: e.candidate,
        });
      }
    };

    const offer = await pc.createOffer({ offerToReceiveAudio: false });
    await pc.setLocalDescription(offer);
    this._emitSignal('rtc:offer', { viewerId, sdp: offer });
  }

  async _handleAnswer(viewerId, sdp) {
    const pc = this.peers.get(viewerId);
    if (pc && sdp) {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp)).catch(() => {});
    }
  }

  async _handleIce(fromId, candidate) {
    const pc = this.peers.get(fromId);
    if (pc && candidate) {
      await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
    }
  }

  destroy() {
    cancelAnimationFrame(this.levelRaf);
    this.setTransmitting(false);
    this.peers.forEach((pc) => pc.close());
    this.peers.clear();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.audioCtx?.close().catch(() => {});
    this.bc?.close();
  }
}

export class WebRTCViewerBridge {
  constructor({ socket = null, onLevel, onHostStatus } = {}) {
    this.socket = socket;
    this.onLevel = onLevel || (() => {});
    this.onHostStatus = onHostStatus || (() => {});
    this.viewerId = `v_${Math.random().toString(36).slice(2, 9)}`;
    this.pc = null;
    this.audioCtx = null;
    this.analyser = null;
    this.gainNode = null;
    this.hiddenAudio = null;
    this.remoteStream = null;
    this.hostLive = false;
    this.levelRaf = 0;

    this.bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(LOCAL_RTC_CHANNEL) : null;
    if (this.bc) {
      this.bc.onmessage = (e) => this._handleSignal(e.data);
    }
    this._bindSocket();
    this._announceJoin();
  }

  setSocket(socket) {
    this.socket = socket;
    this._bindSocket();
    this._announceJoin();
  }

  _bindSocket() {
    if (!this.socket) return;
    this.socket.off('rtc:host-ready');
    this.socket.off('rtc:host-stop');
    this.socket.off('rtc:offer');
    this.socket.off('rtc:ice-candidate');

    this.socket.on('rtc:host-ready', () => {
      this.hostLive = true;
      this.onHostStatus(true);
      this._announceJoin();
    });
    this.socket.on('rtc:host-stop', () => {
      this.hostLive = false;
      this.onHostStatus(false);
      this.onLevel(0);
    });
    this.socket.on('rtc:offer', ({ viewerId, sdp }) => {
      if (!viewerId || viewerId === this.viewerId) {
        this._acceptOffer(sdp);
      }
    });
    this.socket.on('rtc:ice-candidate', ({ toId, candidate }) => {
      if ((!toId || toId === this.viewerId) && this.pc && candidate) {
        this.pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
    });
  }

  _emitSignal(event, payload) {
    if (this.socket?.connected) {
      this.socket.emit(event, payload);
    }
    this.bc?.postMessage({ event, payload });
  }

  _handleSignal(msg) {
    if (!msg?.event) return;
    const { event, payload } = msg;
    if (event === 'rtc:host-ready') {
      this.hostLive = true;
      this.onHostStatus(true);
      this._announceJoin();
    } else if (event === 'rtc:host-stop') {
      this.hostLive = false;
      this.onHostStatus(false);
      this.onLevel(0);
    } else if (event === 'rtc:offer' && payload.viewerId === this.viewerId) {
      this._acceptOffer(payload.sdp);
    } else if (
      event === 'rtc:ice-candidate' &&
      payload.toRole === 'viewer' &&
      payload.toId === this.viewerId
    ) {
      this.pc?.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
    }
  }

  _announceJoin() {
    this._emitSignal('rtc:viewer-join', { viewerId: this.viewerId });
  }

  async unlockAudio() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    if (this.audioCtx?.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }
    if (this.remoteStream) {
      this._attachStreamToAudioGraph(this.remoteStream);
    }
  }

  async _acceptOffer(sdp) {
    if (this.pc) this.pc.close();
    this.pc = new RTCPeerConnection(RTC_CONFIG);

    this.pc.onicecandidate = (e) => {
      if (e.candidate) {
        this._emitSignal('rtc:ice-candidate', {
          toRole: 'host',
          fromId: this.viewerId,
          candidate: e.candidate,
        });
      }
    };

    this.pc.ontrack = (e) => {
      const stream = e.streams?.[0] || new MediaStream([e.track]);
      this.remoteStream = stream;
      this.hostLive = true;
      this.onHostStatus(true);
      this._attachStreamToAudioGraph(stream);
    };

    await this.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    this._emitSignal('rtc:answer', { viewerId: this.viewerId, sdp: answer });
  }

  _attachStreamToAudioGraph(stream) {
    // Hidden muted <audio> keeps Chromium's WebRTC audio pipeline flowing into WebAudio
    if (!this.hiddenAudio) {
      this.hiddenAudio = document.createElement('audio');
      this.hiddenAudio.muted = true;
      this.hiddenAudio.playsInline = true;
    }
    this.hiddenAudio.srcObject = stream;
    this.hiddenAudio.play().catch(() => {});

    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }

    try {
      const src = this.audioCtx.createMediaStreamSource(stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 128;
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = 1.0;

      src.connect(this.analyser);
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.audioCtx.destination);
      this._startAnalyserLoop();
    } catch {
      // Fallback if context not unlocked yet
    }
  }

  _startAnalyserLoop() {
    cancelAnimationFrame(this.levelRaf);
    if (!this.analyser) return;
    const buf = new Uint8Array(this.analyser.frequencyBinCount);
    const loop = () => {
      this.levelRaf = requestAnimationFrame(loop);
      if (!this.hostLive) {
        this.onLevel(0);
        return;
      }
      this.analyser.getByteFrequencyData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i];
      const norm = Math.min(1, (sum / buf.length / 255) * 2.4);
      this.onLevel(norm);
    };
    this.levelRaf = requestAnimationFrame(loop);
  }

  destroy() {
    cancelAnimationFrame(this.levelRaf);
    this.pc?.close();
    this.audioCtx?.close().catch(() => {});
    if (this.hiddenAudio) {
      this.hiddenAudio.srcObject = null;
      this.hiddenAudio = null;
    }
    this.bc?.close();
  }
}
