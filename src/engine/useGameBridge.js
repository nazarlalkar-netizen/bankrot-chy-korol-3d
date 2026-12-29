import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { LocalDemoEngine } from './localGameEngine.js';
import { WebRTCHostBridge, WebRTCViewerBridge } from '../audio/webrtcBridge.js';
import { soundEngine } from '../audio/soundEngine.js';
import {
  loadAllCustomMemes,
  saveCustomMeme,
  deleteCustomMeme,
  fileToDataUrl,
} from '../audio/memeStore.js';
import { MEME_SLOTS } from '../data/gameConstants.js';

const SETTINGS_KEY = 'bankrot_korol_3d_conn_v1';

function loadConnSettings() {
  const envUrl = import.meta.env?.VITE_BACKEND_URL || '';
  try {
    const params = new URLSearchParams(window.location.search);
    const urlParam = params.get('server');
    if (urlParam) {
      const clean = urlParam.trim().replace(/\/+$/, '');
      const saved = { mode: 'live', backendUrl: clean };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(saved));
      return saved;
    }
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        mode: parsed.mode === 'live' && parsed.backendUrl ? 'live' : 'demo',
        backendUrl: parsed.backendUrl || envUrl,
      };
    }
  } catch {
    // ignore
  }
  return {
    mode: envUrl ? 'live' : 'demo',
    backendUrl: envUrl,
  };
}

export function useGameBridge(role = 'viewer') {
  const [conn, setConn] = useState(() => loadConnSettings());
  const [gameState, setGameState] = useState(null);
  const [socketStatus, setSocketStatus] = useState('offline');
  const [socketError, setSocketError] = useState(null);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [hostMicLive, setHostMicLive] = useState(false);
  const [micState, setMicState] = useState({ ready: false, transmitting: false, error: null });
  const [customMemes, setCustomMemes] = useState({}); // { [slot]: { slot, name, dataUrl, size, updatedAt } }
  const [activeMemeTrigger, setActiveMemeTrigger] = useState(null);

  const hostVoiceLevelRef = useRef(0);
  const demoRef = useRef(null);
  const socketRef = useRef(null);
  const rtcHostRef = useRef(null);
  const rtcViewerRef = useRef(null);
  const customMemesRef = useRef({});

  // Hydrate custom MP3 memes from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    loadAllCustomMemes().then((map) => {
      if (!mounted) return;
      customMemesRef.current = map;
      setCustomMemes(map);
      soundEngine.setCustomMemeMap(map);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === SETTINGS_KEY && e.newValue) {
        try {
          const next = JSON.parse(e.newValue);
          setConn({
            mode: next.mode === 'live' && next.backendUrl ? 'live' : 'demo',
            backendUrl: next.backendUrl || '',
          });
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const updateConnection = useCallback((mode, backendUrl) => {
    const cleanUrl = String(backendUrl || '').trim().replace(/\/+$/, '');
    const next = {
      mode: mode === 'live' && cleanUrl ? 'live' : 'demo',
      backendUrl: cleanUrl,
    };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setConn(next);
  }, []);

  useEffect(() => {
    demoRef.current?.destroy();
    demoRef.current = null;
    socketRef.current?.disconnect();
    socketRef.current = null;
    rtcHostRef.current?.destroy();
    rtcHostRef.current = null;
    rtcViewerRef.current?.destroy();
    rtcViewerRef.current = null;

    const applySyncedMemeSlot = (slot, item) => {
      const s = Number(slot);
      soundEngine.setCustomMemeSlot(s, item);
      setCustomMemes((prev) => {
        const next = { ...prev };
        if (item?.dataUrl) {
          next[s] = item;
          saveCustomMeme(s, item);
        } else {
          delete next[s];
          deleteCustomMeme(s);
        }
        customMemesRef.current = next;
        return next;
      });
    };

    if (conn.mode === 'demo' || !conn.backendUrl) {
      setSocketStatus('demo');
      setSocketError(null);

      const engine = new LocalDemoEngine({
        role,
        onState: (snapshot) => setGameState(snapshot),
        onSfx: (sfxId) => soundEngine.playById(sfxId),
        onMemeTrigger: (payload) => {
          if (payload?.slot && role === 'viewer') {
            soundEngine.playMeme(payload.slot);
          }
          setActiveMemeTrigger(payload);
        },
        onMemeSync: (syncMsg) => {
          if (syncMsg?.requestAll && role === 'admin') {
            engine.broadcastAllMemes(customMemesRef.current);
          } else if (syncMsg?.all) {
            Object.entries(syncMsg.all).forEach(([slot, item]) => applySyncedMemeSlot(slot, item));
          } else if (syncMsg?.slot) {
            applySyncedMemeSlot(syncMsg.slot, syncMsg.item);
          }
        },
      });
      demoRef.current = engine;
      setGameState(engine.getState());

      if (role === 'admin') {
        rtcHostRef.current = new WebRTCHostBridge({
          onLevel: (lvl) => {
            hostVoiceLevelRef.current = lvl;
          },
          onStateChange: (st) => {
            setMicState(st);
            setHostMicLive(st.transmitting);
          },
        });
      } else {
        rtcViewerRef.current = new WebRTCViewerBridge({
          onLevel: (lvl) => {
            hostVoiceLevelRef.current = lvl;
          },
          onHostStatus: (live) => setHostMicLive(live),
        });
      }

      return () => {
        engine.destroy();
        rtcHostRef.current?.destroy();
        rtcViewerRef.current?.destroy();
      };
    }

    // LIVE SOCKET.IO MODE (Render)
    setSocketStatus('connecting');
    setSocketError(null);

    const socket = io(conn.backendUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1200,
    });
    socketRef.current = socket;

    if (role === 'admin') {
      rtcHostRef.current = new WebRTCHostBridge({
        socket,
        onLevel: (lvl) => {
          hostVoiceLevelRef.current = lvl;
        },
        onStateChange: (st) => {
          setMicState(st);
          setHostMicLive(st.transmitting);
        },
      });
    } else {
      rtcViewerRef.current = new WebRTCViewerBridge({
        socket,
        onLevel: (lvl) => {
          hostVoiceLevelRef.current = lvl;
        },
        onHostStatus: (live) => setHostMicLive(live),
      });
    }

    socket.on('connect', () => {
      setSocketStatus('connected');
      setSocketError(null);
      socket.emit('client:register', { role });
      if (role === 'viewer') {
        rtcViewerRef.current?.setSocket(socket);
      } else {
        rtcHostRef.current?.setSocket(socket);
        // Push locally stored custom MP3 memes to server so remote screen receives them
        Object.values(customMemesRef.current).forEach((item) => {
          if (item?.slot && item?.dataUrl) {
            socket.emit('meme:upload', item);
          }
        });
      }
    });

    socket.on('connect_error', (err) => {
      setSocketStatus('error');
      setSocketError(err?.message || 'Помилка з’єднання з сервером');
    });

    socket.on('disconnect', () => {
      setSocketStatus('offline');
    });

    socket.on('state:sync', (snapshot) => {
      setGameState(snapshot);
    });

    socket.on('sfx:play', ({ sfxId }) => {
      soundEngine.playById(sfxId);
    });

    socket.on('meme:trigger', (payload) => {
      if (payload?.slot) {
        soundEngine.playMeme(payload.slot);
        setActiveMemeTrigger(payload);
      }
    });

    socket.on('meme:sync-slot', ({ slot, item }) => {
      applySyncedMemeSlot(slot, item);
    });

    socket.on('meme:sync-all', ({ items }) => {
      if (items) {
        Object.entries(items).forEach(([slot, item]) => applySyncedMemeSlot(slot, item));
      }
    });

    return () => {
      socket.disconnect();
      rtcHostRef.current?.destroy();
      rtcViewerRef.current?.destroy();
    };
  }, [conn.mode, conn.backendUrl, role]);

  const unlockStudioAudio = useCallback(async () => {
    await soundEngine.unlock();
    await rtcViewerRef.current?.unlockAudio();
    setAudioUnlocked(true);
  }, []);

  const toggleHostMic = useCallback(async (forceVal = null) => {
    const bridge = rtcHostRef.current;
    if (!bridge) return;
    if (!bridge.stream) {
      await bridge.startMic();
      return;
    }
    const next = typeof forceVal === 'boolean' ? forceVal : !bridge.isActive;
    bridge.setTransmitting(next);
  }, []);

  const setHostMicVolume = useCallback((vol) => {
    rtcHostRef.current?.setVolume(vol);
  }, []);

  const setStudioSfxVolume = useCallback((vol) => {
    soundEngine.setVolume(vol);
  }, []);

  const uploadMemeFile = useCallback(
    async (slot, file) => {
      const dataUrl = await fileToDataUrl(file);
      const entry = await saveCustomMeme(slot, {
        name: file.name,
        dataUrl,
        size: file.size,
      });
      soundEngine.setCustomMemeSlot(slot, entry);
      setCustomMemes((prev) => {
        const next = { ...prev, [slot]: entry };
        customMemesRef.current = next;
        return next;
      });
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('meme:upload', entry);
      } else {
        demoRef.current?.broadcastMemeSlot(slot, entry);
      }
      return entry;
    },
    [conn.mode]
  );

  const removeMemeFile = useCallback(
    async (slot) => {
      await deleteCustomMeme(slot);
      soundEngine.setCustomMemeSlot(slot, null);
      setCustomMemes((prev) => {
        const next = { ...prev };
        delete next[slot];
        customMemesRef.current = next;
        return next;
      });
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('meme:delete', { slot });
      } else {
        demoRef.current?.broadcastMemeSlot(slot, null);
      }
    },
    [conn.mode]
  );

  const actions = {
    nextRound: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:next-round');
      } else {
        demoRef.current?.nextRound();
      }
    },
    revealLetter: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:reveal-letter');
      } else {
        demoRef.current?.revealLetter();
      }
    },
    revealHint: (which) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:reveal-hint', { which });
      } else {
        demoRef.current?.revealHint(which);
      }
    },
    manualSpin: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:manual-spin');
      } else {
        demoRef.current?.manualSpin();
      }
    },
    triggerBlackBox: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:black-box');
      } else {
        demoRef.current?.triggerBlackBox();
      }
    },
    togglePause: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:toggle-pause');
      } else {
        demoRef.current?.togglePause();
      }
    },
    setCameraSlot: (val) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:camera-slot', { enabled: val });
      } else {
        demoRef.current?.setCameraSlot(val);
      }
    },
    setCategoryFilter: (cat) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:category-filter', { category: cat });
      } else {
        demoRef.current?.setCategoryFilter(cat);
      }
    },
    resetLeaderboard: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:reset-leaderboard');
      } else {
        demoRef.current?.resetLeaderboard();
      }
    },
    setCustomWord: (payload) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:custom-word', payload);
        return true;
      }
      return demoRef.current?.setCustomWord(payload);
    },
    playSfx: (sfxId) => {
      soundEngine.unlock().then(() => soundEngine.playById(sfxId));
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:play-sfx', { sfxId });
      } else {
        demoRef.current?.playSfx(sfxId);
      }
    },
    playMeme: (slot) => {
      const s = Number(slot);
      const meme = MEME_SLOTS.find((m) => m.slot === s) || MEME_SLOTS[0];
      soundEngine.unlock().then(() => soundEngine.playMeme(s));
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:play-meme', { slot: s, meme });
      } else {
        demoRef.current?.playMeme(s);
      }
    },
    notifyWheelLanded: (eventId) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('wheel:landed', { eventId });
      } else {
        demoRef.current?.notifyWheelLanded(eventId);
      }
    },
    setSimulator: (running, intensity) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:sim-toggle', { running, intensity });
      } else {
        demoRef.current?.setSimulator(running, intensity);
      }
    },
    triggerTestEvent: (kind) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:test-event', { kind });
      } else {
        demoRef.current?.triggerTestEvent(kind);
      }
    },
    connectTikTok: (username) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('tiktok:connect', { username });
      }
    },
    disconnectTikTok: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('tiktok:disconnect');
      }
    },
  };

  return {
    conn,
    updateConnection,
    gameState,
    socketStatus,
    socketError,
    audioUnlocked,
    unlockStudioAudio,
    hostMicLive,
    micState,
    hostVoiceLevelRef,
    customMemes,
    activeMemeTrigger,
    uploadMemeFile,
    removeMemeFile,
    toggleHostMic,
    setHostMicVolume,
    setStudioSfxVolume,
    actions,
  };
}
