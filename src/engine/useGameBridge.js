import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { LocalDemoEngine } from './localGameEngine.js';
import { WebRTCHostBridge, WebRTCViewerBridge } from '../audio/webrtcBridge.js';
import { soundEngine } from '../audio/soundEngine.js';
import { musicEngine } from '../audio/musicEngine.js';
import { ttsBot } from '../audio/ttsBot.js';
import {
  loadAllCustomMemes,
  saveCustomMeme,
  deleteCustomMeme,
  loadAllLetterMemes,
  saveLetterMeme,
  deleteLetterMeme,
  loadCustomMusic,
  saveCustomMusic,
  deleteCustomMusic,
  fileToDataUrl,
  MAX_MEME_FILE_BYTES,
  MAX_LETTER_FILE_BYTES,
  MAX_MUSIC_FILE_BYTES,
} from '../audio/memeStore.js';
import {
  MEME_SLOTS,
  DEFAULT_GAME_RULES,
  DEFAULT_SCORING,
  DEFAULT_GIFT_TIERS,
  normalizeGiftTiers,
  resolveGiftPresetForCoins,
} from '../data/gameConstants.js';
import { WORDS } from '../data/words.js';
import {
  generateMemeWord,
  generateAiRoast,
  verifyGeminiApiKey,
  generateContextualGeminiLine,
} from '../ai/aiDirector.js';

const SETTINGS_KEY = 'bankrot_korol_3d_conn_v1';
const AUDIO_PREFS_KEY = 'bankrot_korol_3d_audio_prefs_v3';
const GEMINI_KEY_STORAGE = 'bankrot_korol_3d_gemini_key_v1';
const HOST_PREFS_KEY = 'bankrot_korol_3d_host_prefs_v4';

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

function loadAudioPrefs() {
  const defaults = { musicVolume: 0.34, memeVolume: 0.72, botVolume: 0.85, hostVolume: 1.0 };
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    if (raw) {
      return { ...defaults, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return defaults;
}

function loadStoredGeminiKey() {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

function loadHostPrefs() {
  const defaults = {
    gameRules: { ...DEFAULT_GAME_RULES },
    scoring: { ...DEFAULT_SCORING },
    giftTiers: DEFAULT_GIFT_TIERS.map((t) => ({ ...t })),
    botSoundEnabled: true,
  };
  try {
    const raw = localStorage.getItem(HOST_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const storedRules = parsed?.gameRules || {};
      const needsV7LayoutMigration = Number(storedRules.layoutVersion || 0) < 2;
      const needsV10HostMigration = Number(storedRules.layoutVersion || 0) < 3;
      const validMascot = ['custom_glb', 'moai', 'skull', 'cat', 'off'].includes(storedRules.bgMascotType)
        ? storedRules.bgMascotType
        : 'custom_glb';
      const migratedRules = {
        ...DEFAULT_GAME_RULES,
        ...storedRules,
        ...(needsV7LayoutMigration ? { topSafeZonePx: 38 } : {}),
        layoutVersion: 3,
        bgMascotType: needsV10HostMigration ? 'custom_glb' : validMascot,
      };
      const result = {
        gameRules: migratedRules,
        scoring: { ...DEFAULT_SCORING, ...(parsed?.scoring || {}) },
        giftTiers:
          Array.isArray(parsed?.giftTiers) && parsed.giftTiers.length === 4
            ? parsed.giftTiers
            : defaults.giftTiers,
        botSoundEnabled:
          typeof parsed?.botSoundEnabled === 'boolean' ? parsed.botSoundEnabled : true,
      };
      if (needsV7LayoutMigration || needsV10HostMigration) {
        localStorage.setItem(HOST_PREFS_KEY, JSON.stringify(result));
      }
      return result;
    }
  } catch {
    // ignore
  }
  return defaults;
}

function saveHostPrefs(prefs) {
  try {
    localStorage.setItem(HOST_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function useGameBridge(role = 'viewer', options = {}) {
  const silentMirror = Boolean(options?.silentMirror);

  const [conn, setConn] = useState(() => loadConnSettings());
  const [geminiKey, setGeminiKey] = useState(() => loadStoredGeminiKey());
  const [audioPrefs, setAudioPrefs] = useState(() => loadAudioPrefs());
  const [gameState, setGameState] = useState(null);
  const [socketStatus, setSocketStatus] = useState('offline');
  const [socketError, setSocketError] = useState(null);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [hostMicLive, setHostMicLive] = useState(false);
  const [micState, setMicState] = useState({ ready: false, transmitting: false, error: null });
  const [localMusicPreview, setLocalMusicPreview] = useState(false);

  const [customMemes, setCustomMemes] = useState({});
  const [letterMemes, setLetterMemes] = useState({});
  const [customMusic, setCustomMusic] = useState(null);

  const [activeMemeTrigger, setActiveMemeTrigger] = useState(null);
  const [activeRoastTrigger, setActiveRoastTrigger] = useState(null);
  const [activeGiftAlert, setActiveGiftAlert] = useState(null);
  const [likeExplosionTs, setLikeExplosionTs] = useState(0);
  const [activeMascotSpeech, setActiveMascotSpeech] = useState(null);
  const [activeHostAction, setActiveHostAction] = useState(null);

  const hostVoiceLevelRef = useRef(0);
  const mascotLipLevelRef = useRef(0);
  const demoRef = useRef(null);
  const socketRef = useRef(null);
  const rtcHostRef = useRef(null);
  const rtcViewerRef = useRef(null);
  const customMemesRef = useRef({});
  const letterMemesRef = useRef({});
  const customMusicRef = useRef(null);
  const geminiKeyRef = useRef(geminiKey);
  const hostPrefsRef = useRef(loadHostPrefs());
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const speechSeqRef = useRef(0);
  const bubbleExpireTimerRef = useRef(null);
  const botRecentHistoryRef = useRef([]);

  const saveGeminiKey = useCallback((nextKey) => {
    const clean = String(nextKey || '').trim();
    geminiKeyRef.current = clean;
    setGeminiKey(clean);
    try {
      if (clean) localStorage.setItem(GEMINI_KEY_STORAGE, clean);
      else localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch {
      // ignore
    }
    if (conn.mode === 'live' && socketRef.current?.connected && role === 'admin') {
      socketRef.current.emit('admin:ai-set-key', { apiKey: clean });
    }
  }, [conn.mode, role]);

  // Hydrate custom 12 memes, 33 letter memes, and custom BG music from IndexedDB
  useEffect(() => {
    let mounted = true;
    loadAllCustomMemes().then((map) => {
      if (!mounted) return;
      customMemesRef.current = map;
      setCustomMemes(map);
      soundEngine.setCustomMemeMap(map);
    });
    loadAllLetterMemes().then((map) => {
      if (!mounted) return;
      letterMemesRef.current = map;
      setLetterMemes(map);
      soundEngine.setCustomLetterMemesMap(map);
    });
    loadCustomMusic().then((track) => {
      if (!mounted) return;
      customMusicRef.current = track;
      setCustomMusic(track);
      musicEngine.setCustomTrack(track);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Apply saved volume sliders
  useEffect(() => {
    if (silentMirror) return;
    soundEngine.setVolume(audioPrefs.memeVolume);
    musicEngine.setVolume(audioPrefs.musicVolume);
    ttsBot.setVolume(audioPrefs.botVolume);
    rtcHostRef.current?.setVolume(audioPrefs.hostVolume);
  }, [audioPrefs, silentMirror]);

  const updateAudioPref = useCallback((key, value) => {
    const val = Math.max(0, Math.min(1, Number(value)));
    setAudioPrefs((prev) => {
      const next = { ...prev, [key]: val };
      try {
        localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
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

  // Sync background music engine preset + play state + DJ pause + host voice auto-ducking
  useEffect(() => {
    if (silentMirror) return;
    const settings = gameState?.settings;
    const djPlaying = Boolean(gameState?.activeDjTrack);
    const musicShouldPlay =
      audioUnlocked &&
      settings?.musicEnabled !== false &&
      !djPlaying &&
      (role === 'viewer' || localMusicPreview);

    if (settings?.effectiveMusicPreset) {
      musicEngine.setPreset(settings.effectiveMusicPreset);
    }
    musicEngine.setEnabled(musicShouldPlay);
  }, [
    audioUnlocked,
    gameState?.settings?.musicEnabled,
    gameState?.settings?.effectiveMusicPreset,
    gameState?.activeDjTrack,
    localMusicPreview,
    role,
    silentMirror,
  ]);

  useEffect(() => {
    if (silentMirror || role !== 'viewer') return undefined;
    ttsBot.setCallbacks({
      onLipLevel: (lvl) => {
        mascotLipLevelRef.current = lvl;
      },
      onSpeechStart: () => {
        if (bubbleExpireTimerRef.current) {
          clearTimeout(bubbleExpireTimerRef.current);
          bubbleExpireTimerRef.current = null;
        }
        setActiveMascotSpeech((prev) => (prev ? { ...prev, speaking: true } : prev));
      },
      onSpeechEnd: () => {
        mascotLipLevelRef.current = 0;
        setActiveMascotSpeech((prev) => {
          if (!prev || prev.muted) return prev;
          if (bubbleExpireTimerRef.current) clearTimeout(bubbleExpireTimerRef.current);
          bubbleExpireTimerRef.current = setTimeout(() => {
            setActiveMascotSpeech((cur) => (cur?.id === prev.id ? null : cur));
          }, 1050);
          return { ...prev, speaking: false };
        });
      },
    });
    return () => {
      ttsBot.stop();
      ttsBot.setCallbacks({});
      mascotLipLevelRef.current = 0;
      if (bubbleExpireTimerRef.current) clearTimeout(bubbleExpireTimerRef.current);
    };
  }, [silentMirror, role]);

  useEffect(() => {
    if (silentMirror) return;
    const botPreset = gameState?.settings?.botVoicePreset || 'announcer';
    const soundOn = gameState?.settings?.botSoundEnabled !== false;
    const bubbleOn = gameState?.settings?.gameRules?.mascotBubbleEnabled !== false;
    const botEnabled =
      soundOn &&
      (gameState?.settings?.aiMode === 'autopilot' || gameState?.settings?.botEnabled !== false);
    ttsBot.setPreset(botPreset);
    ttsBot.setMuted(!soundOn);
    ttsBot.setEnabled(botEnabled);
    if (!soundOn) {
      mascotLipLevelRef.current = 0;
      setActiveMascotSpeech((prev) => (prev ? { ...prev, muted: true, speaking: false } : prev));
    }
    if (!bubbleOn) {
      setActiveMascotSpeech(null);
    }
  }, [
    gameState?.settings?.botVoicePreset,
    gameState?.settings?.botEnabled,
    gameState?.settings?.botSoundEnabled,
    gameState?.settings?.aiMode,
    gameState?.settings?.gameRules?.mascotBubbleEnabled,
    silentMirror,
  ]);

  // Smooth periodic host voice level feeding into music Auto-Ducking
  useEffect(() => {
    if (silentMirror || role !== 'viewer' || !audioUnlocked) return undefined;
    const id = setInterval(() => {
      musicEngine.setHostLevel(hostVoiceLevelRef.current || 0);
    }, 90);
    return () => clearInterval(id);
  }, [silentMirror, role, audioUnlocked]);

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
          if (!silentMirror) saveCustomMeme(s, item);
        } else {
          delete next[s];
          if (!silentMirror) deleteCustomMeme(s);
        }
        customMemesRef.current = next;
        return next;
      });
    };

    const applySyncedLetterSlot = (letter, item) => {
      const up = String(letter || '').toUpperCase();
      if (!up) return;
      soundEngine.setCustomLetterMemeSlot(up, item);
      setLetterMemes((prev) => {
        const next = { ...prev };
        if (item?.dataUrl) {
          next[up] = item;
          if (!silentMirror) saveLetterMeme(up, item);
        } else {
          delete next[up];
          if (!silentMirror) deleteLetterMeme(up);
        }
        letterMemesRef.current = next;
        return next;
      });
    };

    const applySyncedMusicTrack = (track) => {
      const valid = track?.dataUrl ? track : null;
      customMusicRef.current = valid;
      setCustomMusic(valid);
      musicEngine.setCustomTrack(valid);
      if (!silentMirror) {
        if (valid) {
          saveCustomMusic(valid);
        } else {
          deleteCustomMusic();
        }
      }
    };

    const handleLetterMemePlay = (payload) => {
      const ch = typeof payload === 'string' ? payload : payload?.letter;
      if (!silentMirror && role === 'viewer' && ch) {
        soundEngine.playLetterMeme(ch);
      }
    };

    const handleBotSpeak = (payload) => {
      if (silentMirror || role !== 'viewer' || !payload?.text) return;
      const seq = ++speechSeqRef.current;

      const presentLine = (rawText, aiGenerated = false) => {
        if (seq !== speechSeqRef.current) return;
        const st = gameStateRef.current;
        const soundAllowed = !ttsBot.muted && ttsBot.enabled;
        const bubbleAllowed =
          st?.settings?.gameRules?.mascotBubbleEnabled !== false && payload.bubbleEnabled !== false;
        if (!soundAllowed && !bubbleAllowed) return;

        const cleanText = String(rawText || '').trim();
        if (!cleanText) return;
        const estMs = Math.max(
          2200,
          Math.min(
            8200,
            Number(payload.estimatedMs) || ttsBot.estimateDurationMs(cleanText, payload.preset)
          )
        );
        const speechId = `${payload.ts || Date.now()}_${seq}`;
        if (bubbleExpireTimerRef.current) {
          clearTimeout(bubbleExpireTimerRef.current);
          bubbleExpireTimerRef.current = null;
        }

        if (bubbleAllowed) {
          setActiveMascotSpeech({
            id: speechId,
            text: cleanText,
            ts: Date.now(),
            durationMs: estMs,
            muted: !soundAllowed,
            speaking: false,
            aiGenerated: Boolean(aiGenerated),
          });
        } else {
          setActiveMascotSpeech(null);
        }

        if (soundAllowed) {
          const speakRes = ttsBot.speak({ text: cleanText, preset: payload.preset });
          // Safety auto-hide if browser blocks audio or lacks TTS voices so bubble never stays stuck
          const fallbackHideMs = Math.max(4000, Math.min(5000, estMs));
          bubbleExpireTimerRef.current = setTimeout(() => {
            if (speechSeqRef.current !== seq) return;
            if (!ttsBot.isSpeaking) {
              mascotLipLevelRef.current = 0;
              setActiveMascotSpeech((cur) => (cur?.id === speechId ? null : cur));
            }
          }, speakRes?.started ? fallbackHideMs + 2200 : fallbackHideMs);
        } else {
          mascotLipLevelRef.current = 0;
          const silentHideMs = Math.max(4000, Math.min(5000, estMs));
          bubbleExpireTimerRef.current = setTimeout(() => {
            if (speechSeqRef.current !== seq) return;
            setActiveMascotSpeech((cur) => (cur?.id === speechId ? null : cur));
          }, silentHideMs);
        }
      };

      const canUseClientGemini =
        Boolean(geminiKeyRef.current) &&
        conn.mode !== 'live' &&
        Boolean(payload.eventType) &&
        payload.eventType !== 'manual' &&
        !payload.aiGenerated;

      if (canUseClientGemini) {
        generateContextualGeminiLine({
          apiKey: geminiKeyRef.current,
          eventType: payload.eventType,
          gameState: gameStateRef.current,
          extra: {
            ...(payload.extra || {}),
            _secretWord: gameStateRef.current?.round?.wordSecret || '',
          },
          recentHistory: botRecentHistoryRef.current,
          timeoutMs: 1200,
        })
          .then((line) => {
            const finalLine = String(line || payload.text || '').trim();
            presentLine(finalLine, finalLine !== payload.text);
          })
          .catch(() => {
            presentLine(payload.text, false);
          });
        return;
      }

      presentLine(payload.text, Boolean(payload.aiGenerated));
    };

    const handleBotStop = () => {
      speechSeqRef.current += 1;
      if (bubbleExpireTimerRef.current) {
        clearTimeout(bubbleExpireTimerRef.current);
        bubbleExpireTimerRef.current = null;
      }
      if (!silentMirror) {
        ttsBot.stop();
        mascotLipLevelRef.current = 0;
        setActiveMascotSpeech(null);
      }
    };

    const handleRoastTrigger = (payload) => {
      if (!payload) return;
      setActiveRoastTrigger(payload);
      if (!silentMirror && role === 'viewer') {
        soundEngine.playMeme(payload.memeSlot || 2);
      }
    };

    const handleGiftAlert = (payload) => {
      if (!payload) return;
      setActiveGiftAlert(payload);
    };

    const handleLikeExplosion = (payload) => {
      setLikeExplosionTs(payload?.ts || Date.now());
      if (!silentMirror && role === 'viewer') {
        soundEngine.playMeme(8);
      }
    };

    if (conn.mode === 'demo' || !conn.backendUrl) {
      setSocketStatus('demo');
      setSocketError(null);

      const engine = new LocalDemoEngine({
        role,
        onState: (snapshot) => setGameState(snapshot),
        onSfx: (sfxId) => {
          if (!silentMirror) soundEngine.playById(sfxId);
        },
        onMemeTrigger: (payload) => {
          if (!silentMirror && payload?.slot && role === 'viewer') {
            soundEngine.playMeme(payload.slot);
          }
          setActiveMemeTrigger(payload);
        },
        onMemeOverlay: () => {},
        onLetterMeme: handleLetterMemePlay,
        onBotSpeak: handleBotSpeak,
        onBotStop: handleBotStop,
        onRoast: handleRoastTrigger,
        onGiftAlert: handleGiftAlert,
        onLikeExplosion: handleLikeExplosion,
        onHostAction: (payload) => {
          if (payload?.action) setActiveHostAction(payload);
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
        onLetterMemeSync: (syncMsg) => {
          if (syncMsg?.requestAll && role === 'admin') {
            engine.broadcastAllLetterMemes(letterMemesRef.current);
          } else if (syncMsg?.all) {
            Object.entries(syncMsg.all).forEach(([letter, item]) => applySyncedLetterSlot(letter, item));
          } else if (syncMsg?.letter) {
            applySyncedLetterSlot(syncMsg.letter, syncMsg.item);
          }
        },
        onMusicSync: (syncMsg) => {
          if (syncMsg?.requestTrack && role === 'admin') {
            engine.broadcastMusicTrack(customMusicRef.current);
          } else if (syncMsg && 'track' in syncMsg) {
            applySyncedMusicTrack(syncMsg.track);
          }
        },
      });
      demoRef.current = engine;
      if (role === 'admin') {
        engine.updateGameRules(hostPrefsRef.current.gameRules);
        engine.updateScoringSettings(hostPrefsRef.current.scoring);
        if (Array.isArray(hostPrefsRef.current.giftTiers)) {
          engine.updateGiftTiers(hostPrefsRef.current.giftTiers);
        }
        if (typeof hostPrefsRef.current.botSoundEnabled === 'boolean') {
          engine.updateAudioSettings({ botSoundEnabled: hostPrefsRef.current.botSoundEnabled });
        }
      }
      setGameState(engine.getState());

      if (role === 'admin' && !silentMirror) {
        rtcHostRef.current = new WebRTCHostBridge({
          onLevel: (lvl) => {
            hostVoiceLevelRef.current = lvl;
          },
          onStateChange: (st) => {
            setMicState(st);
            setHostMicLive(st.transmitting);
          },
        });
      } else if (!silentMirror) {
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

    if (role === 'admin' && !silentMirror) {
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
    } else if (!silentMirror) {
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
        socket.emit('admin:set-game-rules', hostPrefsRef.current.gameRules);
        socket.emit('admin:set-scoring', hostPrefsRef.current.scoring);
        if (Array.isArray(hostPrefsRef.current.giftTiers)) {
          socket.emit('admin:set-gift-tiers', { tiers: hostPrefsRef.current.giftTiers });
        }
        if (typeof hostPrefsRef.current.botSoundEnabled === 'boolean') {
          socket.emit('admin:set-audio-settings', {
            botSoundEnabled: hostPrefsRef.current.botSoundEnabled,
          });
        }
        if (geminiKeyRef.current) {
          socket.emit('admin:ai-set-key', { apiKey: geminiKeyRef.current });
        }
        Object.values(customMemesRef.current).forEach((item) => {
          if (item?.slot && item?.dataUrl) socket.emit('meme:upload', item);
        });
        Object.values(letterMemesRef.current).forEach((item) => {
          if (item?.letter && item?.dataUrl) socket.emit('letter-meme:upload', item);
        });
        if (customMusicRef.current?.dataUrl) {
          socket.emit('music:upload', customMusicRef.current);
        }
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
      if (!silentMirror) soundEngine.playById(sfxId);
    });

    socket.on('meme:trigger', (payload) => {
      if (payload?.slot) {
        if (!silentMirror && role === 'viewer') {
          soundEngine.playMeme(payload.slot);
        }
        setActiveMemeTrigger(payload);
      }
    });

    socket.on('meme-overlay:trigger', () => {});
    socket.on('letter:meme-play', handleLetterMemePlay);
    socket.on('bot:speak', handleBotSpeak);
    socket.on('bot:stop', handleBotStop);
    socket.on('roast:trigger', handleRoastTrigger);
    socket.on('gift:alert', handleGiftAlert);
    socket.on('like:explosion', handleLikeExplosion);
    socket.on('host:action', (payload) => {
      if (payload?.action) setActiveHostAction(payload);
    });

    socket.on('meme:sync-slot', ({ slot, item }) => {
      applySyncedMemeSlot(slot, item);
    });

    socket.on('meme:sync-all', ({ items }) => {
      if (items) {
        Object.entries(items).forEach(([slot, item]) => applySyncedMemeSlot(slot, item));
      }
    });

    socket.on('letter-meme:sync-slot', ({ letter, item }) => {
      applySyncedLetterSlot(letter, item);
    });

    socket.on('letter-meme:sync-all', ({ items }) => {
      if (items) {
        Object.entries(items).forEach(([letter, item]) => applySyncedLetterSlot(letter, item));
      }
    });

    socket.on('music:sync', ({ track }) => {
      applySyncedMusicTrack(track);
    });

    return () => {
      socket.disconnect();
      rtcHostRef.current?.destroy();
      rtcViewerRef.current?.destroy();
    };
  }, [conn.mode, conn.backendUrl, role, silentMirror]);

  const unlockStudioAudio = useCallback(async () => {
    if (silentMirror) return;
    await soundEngine.unlock();
    if (soundEngine.ctx) {
      musicEngine.attachContext(soundEngine.ctx);
    }
    await rtcViewerRef.current?.unlockAudio();
    setAudioUnlocked(true);
  }, [silentMirror]);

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

  const setHostMicVolume = useCallback(
    (vol) => {
      updateAudioPref('hostVolume', vol);
    },
    [updateAudioPref]
  );

  const setStudioSfxVolume = useCallback(
    (vol) => {
      updateAudioPref('memeVolume', vol);
    },
    [updateAudioPref]
  );

  const uploadMemeFile = useCallback(
    async (slot, file) => {
      const dataUrl = await fileToDataUrl(file, MAX_MEME_FILE_BYTES);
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

  const uploadLetterMemeFile = useCallback(
    async (letter, file) => {
      const up = String(letter || '').toUpperCase();
      const dataUrl = await fileToDataUrl(file, MAX_LETTER_FILE_BYTES);
      const entry = await saveLetterMeme(up, {
        name: file.name,
        dataUrl,
        size: file.size,
      });
      soundEngine.setCustomLetterMemeSlot(up, entry);
      setLetterMemes((prev) => {
        const next = { ...prev, [up]: entry };
        letterMemesRef.current = next;
        return next;
      });
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('letter-meme:upload', entry);
      } else {
        demoRef.current?.broadcastLetterMemeSlot(up, entry);
      }
      return entry;
    },
    [conn.mode]
  );

  const removeLetterMemeFile = useCallback(
    async (letter) => {
      const up = String(letter || '').toUpperCase();
      await deleteLetterMeme(up);
      soundEngine.setCustomLetterMemeSlot(up, null);
      setLetterMemes((prev) => {
        const next = { ...prev };
        delete next[up];
        letterMemesRef.current = next;
        return next;
      });
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('letter-meme:delete', { letter: up });
      } else {
        demoRef.current?.broadcastLetterMemeSlot(up, null);
      }
    },
    [conn.mode]
  );

  const uploadBgMusicFile = useCallback(
    async (file) => {
      const dataUrl = await fileToDataUrl(file, MAX_MUSIC_FILE_BYTES);
      const entry = await saveCustomMusic({
        name: file.name,
        dataUrl,
        size: file.size,
      });
      customMusicRef.current = entry;
      setCustomMusic(entry);
      musicEngine.setCustomTrack(entry);
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('music:upload', entry);
      } else {
        demoRef.current?.broadcastMusicTrack(entry);
      }
      return entry;
    },
    [conn.mode]
  );

  const removeBgMusicFile = useCallback(async () => {
    await deleteCustomMusic();
    customMusicRef.current = null;
    setCustomMusic(null);
    musicEngine.setCustomTrack(null);
    if (conn.mode === 'live' && socketRef.current?.connected) {
      socketRef.current.emit('music:delete');
    } else {
      demoRef.current?.broadcastMusicTrack(null);
    }
  }, [conn.mode]);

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
    triggerBlitz: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:trigger-blitz');
      } else {
        demoRef.current?.triggerBlitz();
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
    setLikeTarget: (target) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:set-like-target', { target });
      } else {
        demoRef.current?.setLikeTarget(target);
      }
    },
    updateAudioSettings: (patch) => {
      if (typeof patch?.botSoundEnabled === 'boolean') {
        hostPrefsRef.current = {
          ...hostPrefsRef.current,
          botSoundEnabled: patch.botSoundEnabled,
        };
        saveHostPrefs(hostPrefsRef.current);
        ttsBot.setMuted(!patch.botSoundEnabled);
        if (!patch.botSoundEnabled) {
          ttsBot.stop();
          mascotLipLevelRef.current = 0;
        }
      }
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:set-audio-settings', patch);
      } else {
        demoRef.current?.updateAudioSettings(patch);
      }
    },
    roastComment: (payload) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:roast-comment', payload);
      } else {
        demoRef.current?.roastComment(payload);
      }
    },
    speakBotText: (text) => {
      if (!String(text || '').trim()) return;
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:bot-speak', { text });
      } else {
        demoRef.current?.speakBotText(text);
      }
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
    playLetterMeme: (letter) => {
      const up = String(letter || '').toUpperCase();
      soundEngine.unlock().then(() => soundEngine.playLetterMeme(up));
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:play-letter-meme', { letter: up });
      } else {
        demoRef.current?.playLetterMeme(up);
      }
    },
    notifyWheelLanded: (eventId) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('wheel:landed', { eventId });
      } else {
        demoRef.current?.notifyWheelLanded(eventId);
      }
    },
    setSimulator: (running, intensity, profile = null) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:sim-toggle', { running, intensity, profile });
      } else {
        demoRef.current?.setSimulator(running, intensity, false, profile);
      }
    },
    triggerTestEvent: (kind) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:test-event', { kind });
      } else {
        demoRef.current?.triggerTestEvent(kind);
      }
    },
    updateGameRules: (patch) => {
      const merged = {
        ...hostPrefsRef.current.gameRules,
        ...(patch && typeof patch === 'object' ? patch : {}),
        layoutVersion: 3,
      };
      hostPrefsRef.current = { ...hostPrefsRef.current, gameRules: merged };
      saveHostPrefs(hostPrefsRef.current);
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:set-game-rules', merged);
      } else {
        demoRef.current?.updateGameRules(merged);
      }
    },
    updateScoringSettings: (patch) => {
      const merged = {
        ...hostPrefsRef.current.scoring,
        ...(patch && typeof patch === 'object' ? patch : {}),
      };
      const baseTiers = normalizeGiftTiers(hostPrefsRef.current.giftTiers || DEFAULT_GIFT_TIERS, merged);
      const syncedTiers = baseTiers.map((t) => {
        const n = t.tier;
        const nextCoins = Number(merged[`tier${n}MinCoins`] ?? t.minCoins);
        const nextPts = Number(merged[`tier${n}BasePoints`] ?? t.points);
        const coinsChanged = nextCoins !== t.minCoins;
        const preset = coinsChanged ? resolveGiftPresetForCoins(nextCoins) : null;
        return {
          ...t,
          minCoins: nextCoins,
          points: nextPts,
          ...(preset ? { giftName: preset.giftName, giftEmoji: preset.emoji } : {}),
        };
      });
      hostPrefsRef.current = {
        ...hostPrefsRef.current,
        scoring: merged,
        giftTiers: syncedTiers,
      };
      saveHostPrefs(hostPrefsRef.current);
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:set-scoring', merged);
      } else {
        demoRef.current?.updateScoringSettings(merged);
      }
    },
    updateGiftTiers: (tiersPatch) => {
      const nextTiers = Array.isArray(tiersPatch)
        ? tiersPatch.map((t) => ({ ...t }))
        : hostPrefsRef.current.giftTiers;
      const scPatch = { ...hostPrefsRef.current.scoring };
      nextTiers.forEach((t, idx) => {
        const n = t.tier || idx + 1;
        if (t.minCoins !== undefined) scPatch[`tier${n}MinCoins`] = Number(t.minCoins);
        if (t.points !== undefined) scPatch[`tier${n}BasePoints`] = Number(t.points);
      });
      hostPrefsRef.current = {
        ...hostPrefsRef.current,
        giftTiers: nextTiers,
        scoring: scPatch,
      };
      saveHostPrefs(hostPrefsRef.current);
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:set-gift-tiers', { tiers: nextTiers });
      } else {
        demoRef.current?.updateGiftTiers(nextTiers);
      }
    },
    forceChatGuess: async ({ uniqueId, nickname, avatar, text }) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        return new Promise((resolve) => {
          socketRef.current.emit(
            'admin:force-chat-guess',
            { uniqueId, nickname, avatar, text },
            (res) => resolve(res || { ok: false })
          );
        });
      }
      return demoRef.current?.forceChatGuess({ uniqueId, nickname, avatar }, text);
    },
    triggerDonateFever: (durationSec = null) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:trigger-fever', { durationSec });
      } else {
        demoRef.current?.triggerDonateFever(durationSec);
      }
    },
    triggerMemeOverlay: (payload = {}) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:trigger-meme-overlay', payload);
      } else {
        demoRef.current?.triggerMemeOverlay(payload);
      }
    },
    unlockRound: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:unlock-round');
      } else {
        demoRef.current?.unlockRound();
      }
    },
    clearDemoBots: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:clear-demo-bots');
      } else {
        demoRef.current?.clearDemoBotsIfOnlyBots();
      }
    },
    connectTikTok: (username) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:sim-toggle', { running: false, intensity: 5 });
        socketRef.current.emit('admin:clear-demo-bots');
        socketRef.current.emit('tiktok:connect', { username });
      }
    },
    disconnectTikTok: () => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('tiktok:disconnect');
      }
    },
    reconnectTikTok: (username) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:sim-toggle', { running: false, intensity: 5 });
        socketRef.current.emit('tiktok:reconnect', { username });
      }
    },
    setAiMode: (mode) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:set-ai-mode', { mode });
      } else {
        demoRef.current?.setAiMode(mode);
      }
    },
    setAiConfig: (patch) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:set-ai-config', patch);
      } else {
        demoRef.current?.setAiConfig(patch);
      }
    },
    verifyGeminiKey: async (keyOverride = null) => {
      const key = String(keyOverride ?? geminiKeyRef.current ?? '').trim();
      if (conn.mode === 'live' && socketRef.current?.connected) {
        return new Promise((resolve) => {
          socketRef.current.emit('admin:ai-verify-key', { apiKey: key }, (res) => {
            resolve(res || { ok: false, error: 'Немає відповіді сервера' });
          });
        });
      }
      return verifyGeminiApiKey(key);
    },
    aiGenerateWord: async ({ topic = '', donorName = '', launchImmediately = true } = {}) => {
      const apiKey = geminiKeyRef.current || '';
      if (conn.mode === 'live' && socketRef.current?.connected) {
        return new Promise((resolve) => {
          socketRef.current.emit(
            'admin:ai-generate-word',
            { topic, donorName, apiKey, launchImmediately },
            (res) => resolve(res || { ok: false, error: 'Сервер не відповів' })
          );
        });
      }
      const generated = await generateMemeWord({
        apiKey,
        topic,
        donorName,
        allWords: WORDS,
      });
      if (launchImmediately && generated?.word) {
        demoRef.current?.setCustomWord(generated);
      }
      return { ok: true, result: generated };
    },
    aiRoastComment: async ({ nickname, avatar, text, speak = true } = {}) => {
      const apiKey = geminiKeyRef.current || '';
      if (conn.mode === 'live' && socketRef.current?.connected) {
        return new Promise((resolve) => {
          socketRef.current.emit(
            'admin:ai-roast',
            { nickname, avatar, text, apiKey, speak },
            (res) => resolve(res || { ok: false, error: 'Сервер не відповів' })
          );
        });
      }
      const roast = await generateAiRoast({
        apiKey,
        nickname,
        comment: text,
        currentWord: gameState?.round?.wordSecret || '',
      });
      demoRef.current?.roastComment({
        nickname,
        avatar,
        text: roast.roastText,
        stampId: roast.stampId,
        aiGenerated: true,
      });
      if (speak) {
        demoRef.current?.speakBotText(roast.roastText);
      }
      return { ok: true, roast };
    },
    playDjTrack: (trackId) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:dj-play', { trackId });
      } else {
        demoRef.current?.playDjTrack(trackId);
      }
    },
    stopDjTrack: (trackId = null) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:dj-stop', { trackId });
      } else {
        demoRef.current?.stopDjTrack(trackId);
      }
    },
    rejectDjTrack: (trackId) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:dj-reject', { trackId });
      } else {
        demoRef.current?.rejectDjTrack(trackId);
      }
    },
    editDjTrack: (trackId, title) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:dj-edit', { trackId, title });
      } else {
        demoRef.current?.editDjTrack(trackId, title);
      }
    },
    addDjTrackManual: (payload) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:dj-add', payload);
      } else {
        demoRef.current?.addDjTrackManual(payload);
      }
    },
    kickPlayer: (uniqueId) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:kick-player', { uniqueId });
      } else {
        demoRef.current?.kickPlayer(uniqueId);
      }
    },
    createVipPin: async (payload = {}) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        return new Promise((resolve) => {
          socketRef.current.emit('admin:vip-create-pin', payload, (res) => {
            resolve(res?.invite || null);
          });
        });
      }
      return demoRef.current?.createVipPin(payload) || null;
    },
    approveVipRequest: async (requestId, reqObj = null) => {
      const apiKey = geminiKeyRef.current || '';
      if (conn.mode === 'live' && socketRef.current?.connected) {
        return new Promise((resolve) => {
          socketRef.current.emit('admin:vip-approve', { requestId, apiKey }, (res) => {
            resolve(res || { ok: false });
          });
        });
      }
      if (reqObj?.mode === 'topic') {
        const generated = await generateMemeWord({
          apiKey,
          topic: reqObj.text,
          donorName: reqObj.nickname,
          allWords: WORDS,
        });
        const ok = demoRef.current?.approveVipRequest(requestId, generated);
        return { ok: Boolean(ok), result: generated };
      }
      const ok = demoRef.current?.approveVipRequest(requestId);
      return { ok: Boolean(ok) };
    },
    rejectVipRequest: (requestId) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:vip-reject', { requestId });
      } else {
        demoRef.current?.rejectVipRequest(requestId);
      }
    },
    triggerTestSector: (sectorId) => {
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:test-sector', { sectorId });
      } else {
        demoRef.current?.triggerTestSector(sectorId);
      }
    },
    triggerHostAction: (action) => {
      if (!action) return;
      const payload = { action, ts: Date.now() };
      setActiveHostAction(payload);
      if (conn.mode === 'live' && socketRef.current?.connected) {
        socketRef.current.emit('admin:host-action', { action });
      } else {
        demoRef.current?.triggerHostAction(action);
      }
    },
  };

  return {
    conn,
    updateConnection,
    geminiKey,
    saveGeminiKey,
    gameState,
    socketStatus,
    socketError,
    audioUnlocked,
    unlockStudioAudio,
    hostMicLive,
    micState,
    hostVoiceLevelRef,
    mascotLipLevelRef,
    activeMascotSpeech,
    activeHostAction,
    audioPrefs,
    updateAudioPref,
    localMusicPreview,
    setLocalMusicPreview,
    customMemes,
    letterMemes,
    customMusic,
    activeMemeTrigger,
    activeRoastTrigger,
    activeGiftAlert,
    likeExplosionTs,
    uploadMemeFile,
    removeMemeFile,
    uploadLetterMemeFile,
    removeLetterMemeFile,
    uploadBgMusicFile,
    removeBgMusicFile,
    toggleHostMic,
    setHostMicVolume,
    setStudioSfxVolume,
    actions,
  };
}
