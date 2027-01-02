import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Music,
  Monitor,
  Settings,
  Maximize2,
  SkipForward,
  Unlock,
  RotateCw,
  Package,
  Pause,
  Play,
  Check,
  Sparkles,
  Upload,
  Trash2,
  Volume2,
  Wifi,
  Sliders,
  PlusCircle,
  Copy,
  X,
  ArrowUpRight,
  Gift,
  MessageSquare,
  Zap,
  Send,
  Headphones,
  KeyRound,
  Bot,
  Activity,
  Gamepad2,
  Coins,
  RefreshCw,
  Crown,
  Search,
  Square,
  Shield,
  UserX,
  Pencil,
} from 'lucide-react';
import { useGameBridge } from '../engine/useGameBridge.js';
import {
  WHEEL_SECTORS,
  MEME_SLOTS,
  LETTER_MEMES_33,
  ROAST_STAMPS,
  AI_MODES,
  MUSIC_PRESETS,
  BOT_VOICE_PRESETS,
  BOT_QUICK_PHRASES,
  HOST_CHEATSHEET_PHRASES,
  DEFAULT_GAME_RULES,
  BG_MASCOT_OPTIONS,
  DEFAULT_SCORING,
  DEFAULT_GIFT_TIERS,
  normalizeGiftTiers,
  TIKTOK_GIFT_PRESETS,
  resolveGiftPresetForCoins,
  MEME_OVERLAY_TYPES,
  resolveAvatarUrl,
} from '../data/gameConstants.js';
import { CATEGORIES } from '../data/words.js';
import {
  AiSparkIcon,
  BrandCrownIcon,
  HeartCrystalIcon,
  ShieldGemIcon,
  TierWheelIcon,
} from './Icons.jsx';
import { getCoPilotSuggestions } from '../ai/aiDirector.js';

const QUICK_MEME_SLOTS = [1, 2, 3, 5].map(
  (s) => MEME_SLOTS.find((m) => m.slot === s) || MEME_SLOTS[0]
);

export default function AdminConsole() {
  const {
    conn,
    updateConnection,
    geminiKey,
    saveGeminiKey,
    gameState,
    socketStatus,
    socketError,
    audioUnlocked,
    unlockStudioAudio,
    hostVoiceLevelRef,
    micState,
    audioPrefs,
    updateAudioPref,
    localMusicPreview,
    setLocalMusicPreview,
    customMemes,
    letterMemes,
    customMusic,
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
  } = useGameBridge('admin');

  const [viewMode, setViewMode] = useState('live'); // 'live' | 'settings'
  const [memeSheetTab, setMemeSheetTab] = useState('soundboard'); // 'soundboard' | 'alphabet'
  const [chatFilter, setChatFilter] = useState('all'); // 'all' | 'gift' | 'ai' | 'top'
  const [showMirrorModal, setShowMirrorModal] = useState(false);

  const [micMode, setMicMode] = useState('toggle'); // 'toggle' | 'ptt'
  const [voiceMeter, setVoiceMeter] = useState(0);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [botInput, setBotInput] = useState('');
  const [expandedChatId, setExpandedChatId] = useState(null);
  const [selectedStampId, setSelectedStampId] = useState('clown');
  const [roastBusyId, setRoastBusyId] = useState(null);
  const [topicBusyId, setTopicBusyId] = useState(null);
  const [vipBusyId, setVipBusyId] = useState(null);
  const [editingDjId, setEditingDjId] = useState(null);
  const [editingDjTitle, setEditingDjTitle] = useState('');
  const [testSectorId, setTestSectorId] = useState(WHEEL_SECTORS[0]?.id || 'bankrupt');
  const [copiedVipPin, setCopiedVipPin] = useState('');

  const [uploadStatus, setUploadStatus] = useState(null);

  // AI Word Generator Dialog
  const [aiTopic, setAiTopic] = useState('');
  const [aiDonor, setAiDonor] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiPreview, setAiPreview] = useState(null);
  const [aiGenError, setAiGenError] = useState('');

  // Gemini Key settings
  const [geminiInput, setGeminiInput] = useState(geminiKey || '');
  const [keyVerifyStatus, setKeyVerifyStatus] = useState(null); // { ok, msg }

  // Connection & Custom word inputs
  const [modeInput, setModeInput] = useState(conn.mode);
  const [backendInput, setBackendInput] = useState(conn.backendUrl || '');
  const [tiktokInput, setTiktokInput] = useState(gameState?.tiktokStatus?.username || '');
  const [copiedLink, setCopiedLink] = useState(false);

  const [customForm, setCustomForm] = useState({
    word: '',
    donorName: '',
    clue: '',
    hint1: '',
    hint2: '',
    hostJoke: '',
  });
  const [customWordMsg, setCustomWordMsg] = useState(null);

  const memeSheetRef = useRef(null);
  const aiDialogRef = useRef(null);
  const mirrorDialogRef = useRef(null);

  const [nowSecTick, setNowSecTick] = useState(() => Date.now());

  useEffect(() => {
    if (viewMode !== 'settings') return undefined;
    const id = setInterval(() => setNowSecTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [viewMode]);

  useEffect(() => {
    if (gameState?.tiktokStatus?.username && !tiktokInput) {
      setTiktokInput(gameState.tiktokStatus.username);
    }
  }, [gameState?.tiktokStatus?.username, tiktokInput]);

  useEffect(() => {
    setModeInput(conn.mode);
    setBackendInput(conn.backendUrl || '');
  }, [conn.mode, conn.backendUrl]);

  useEffect(() => {
    setGeminiInput(geminiKey || '');
  }, [geminiKey]);

  // Smooth VU meter bar animation inside Mic pill
  useEffect(() => {
    let raf = 0;
    let lastUpdate = 0;
    const loop = (ts) => {
      raf = requestAnimationFrame(loop);
      if (ts - lastUpdate > 65) {
        lastUpdate = ts;
        const lvl = hostVoiceLevelRef?.current || 0;
        setVoiceMeter((prev) => (Math.abs(prev - lvl) < 0.02 && lvl === 0 ? prev : lvl));
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [hostVoiceLevelRef]);

  const openMemeSheet = () => {
    const dlg = memeSheetRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  };

  const closeMemeSheet = () => {
    const dlg = memeSheetRef.current;
    if (dlg?.open) dlg.close();
  };

  const openAiWordDialog = () => {
    setAiGenError('');
    setAiPreview(null);
    const dlg = aiDialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  };

  const closeAiWordDialog = () => {
    const dlg = aiDialogRef.current;
    if (dlg?.open) dlg.close();
  };

  const openMirrorDialog = () => {
    setShowMirrorModal(true);
    const dlg = mirrorDialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  };

  const closeMirrorDialog = () => {
    const dlg = mirrorDialogRef.current;
    if (dlg?.open) dlg.close();
    setShowMirrorModal(false);
  };

  const handleBackdropLightDismiss = (dlgRef, closeFn) => (e) => {
    const dlg = dlgRef.current;
    if (!dlg || e.target !== dlg) return;
    const rect = dlg.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside || e.target === dlg) {
      closeFn();
    }
  };

  const handleMicPressStart = async () => {
    if (micMode === 'ptt') await toggleHostMic(true);
  };

  const handleMicPressEnd = () => {
    if (micMode === 'ptt' && micState.ready && micState.transmitting) toggleHostMic(false);
  };

  const handleMicClick = () => {
    if (micMode === 'toggle') toggleHostMic();
    else if (!micState.ready) toggleHostMic(true);
  };

  const handleMemeUpload = async (slot, file) => {
    if (!file) return;
    setUploadStatus(null);
    try {
      const saved = await uploadMemeFile(slot, file);
      setUploadStatus({ type: 'ok', msg: `Слот #${slot}: завантажено «${saved.name}»` });
    } catch (err) {
      setUploadStatus({ type: 'err', msg: err?.message || 'Помилка завантаження' });
    }
  };

  const handleLetterMemeUpload = async (letter, file) => {
    if (!file) return;
    setUploadStatus(null);
    try {
      const saved = await uploadLetterMemeFile(letter, file);
      setUploadStatus({ type: 'ok', msg: `Літера «${letter}»: завантажено «${saved.name}»` });
    } catch (err) {
      setUploadStatus({ type: 'err', msg: err?.message || 'Помилка завантаження MP3' });
    }
  };

  const handleMusicUpload = async (file) => {
    if (!file) return;
    setUploadStatus(null);
    try {
      const saved = await uploadBgMusicFile(file);
      setUploadStatus({ type: 'ok', msg: `Фоновий трек: завантажено «${saved.name}»` });
    } catch (err) {
      setUploadStatus({ type: 'err', msg: err?.message || 'Помилка завантаження треку' });
    }
  };

  const handleBotSpeakSubmit = (e) => {
    e.preventDefault();
    const clean = botInput.trim();
    if (!clean) return;
    actions.speakBotText(clean);
    setBotInput('');
  };

  const handleAiGenerateSubmit = async (e, launchImmediately = false) => {
    e?.preventDefault?.();
    setAiGenerating(true);
    setAiGenError('');
    try {
      const res = await actions.aiGenerateWord({
        topic: aiTopic,
        donorName: aiDonor,
        launchImmediately,
      });
      if (res?.ok && res.result) {
        if (launchImmediately) {
          closeAiWordDialog();
        } else {
          setAiPreview(res.result);
        }
      } else {
        setAiGenError(res?.error || 'Не вдалося згенерувати слово');
      }
    } catch (err) {
      setAiGenError(err?.message || 'Помилка генерації');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleLaunchAiPreview = () => {
    if (!aiPreview) return;
    actions.setCustomWord(aiPreview);
    closeAiWordDialog();
  };

  const handleVerifyGeminiKey = async () => {
    saveGeminiKey(geminiInput);
    setKeyVerifyStatus({ ok: null, msg: 'Перевіряємо ключ (gemini-helium)…' });
    const res = await actions.verifyGeminiKey(geminiInput);
    if (res?.ok) {
      setKeyVerifyStatus({ ok: true, msg: `✅ Ключ активний (${res.model || 'gemini-helium'})` });
    } else {
      setKeyVerifyStatus({ ok: false, msg: `❌ ${res?.error || 'Невірний ключ'}` });
    }
  };

  const handleAiRoast = async (ev) => {
    setRoastBusyId(ev.id);
    try {
      await actions.aiRoastComment({
        nickname: ev.nickname,
        avatar: ev.avatar,
        text: ev.text,
        speak: true,
      });
      setExpandedChatId(null);
    } finally {
      setRoastBusyId(null);
    }
  };

  const handleCustomWordSubmit = (e) => {
    e.preventDefault();
    const ok = actions.setCustomWord(customForm);
    if (ok) {
      setCustomWordMsg({ type: 'ok', text: 'Власне слово запущено в ефір!' });
      setCustomForm({ word: '', donorName: '', clue: '', hint1: '', hint2: '', hostJoke: '' });
    } else {
      setCustomWordMsg({ type: 'err', text: 'Введи 4–14 українських літер без цифр.' });
    }
  };

  const shareBroadcastUrl =
    typeof window !== 'undefined'
      ? conn.mode === 'live' && conn.backendUrl
        ? `${window.location.origin}/?server=${encodeURIComponent(conn.backendUrl)}`
        : `${window.location.origin}/`
      : '/';

  const mirrorIframeUrl =
    typeof window !== 'undefined'
      ? conn.mode === 'live' && conn.backendUrl
        ? `/?mirror=1&server=${encodeURIComponent(conn.backendUrl)}`
        : '/?mirror=1'
      : '/?mirror=1';

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard?.writeText(shareBroadcastUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const round = gameState?.round;
  const letterWave = gameState?.letterWave;
  const likeMeter = gameState?.likeMeter;
  const traffic = gameState?.traffic;
  const settings = gameState?.settings;
  const gameRules = { ...DEFAULT_GAME_RULES, ...(settings?.gameRules || {}) };
  const scoring = { ...DEFAULT_SCORING, ...(settings?.scoring || {}) };
  const giftTiers = normalizeGiftTiers(gameState?.giftTiers || settings?.giftTiers || DEFAULT_GIFT_TIERS, scoring);
  const firstTier = giftTiers[0] || DEFAULT_GIFT_TIERS[0];
  const handleGiftTierChange = (tierIndex, patch) => {
    const next = giftTiers.map((t, i) => {
      if (i !== tierIndex) return t;
      const updated = { ...t, ...patch };
      if (patch.minCoins !== undefined && patch.giftName === undefined && patch.giftEmoji === undefined) {
        const preset = resolveGiftPresetForCoins(patch.minCoins);
        updated.giftName = preset.giftName;
        updated.giftEmoji = preset.emoji;
      }
      return updated;
    });
    actions.updateGiftTiers(next);
  };
  const tiktok = gameState?.tiktokStatus || {};
  const isTikTokActive = ['connected', 'connecting', 'reconnecting'].includes(tiktok.state);
  const lastEventAgoLabel = tiktok.lastTikTokEventAt
    ? `${Math.max(0, Math.floor((nowSecTick - tiktok.lastTikTokEventAt) / 1000))}с тому`
    : 'ще не було';

  const tier1PreviewPoints =
    Number(firstTier.points ?? 500) +
    Number(firstTier.minCoins ?? 30) * Number(scoring.pointsPerDiamond ?? 5);

  const aiMode = gameState?.aiMode || settings?.aiMode || 'copilot';
  const aiConfig = gameState?.aiConfig || settings?.aiConfig || {};
  const recentEvents = gameState?.recentEvents || [];
  const activeEvent = gameState?.activeEvent;
  const maskedWord = (round?.revealedLetters || []).map((ch) => ch || '_').join(' ');

  const musicEnabled = Boolean(settings?.musicEnabled ?? true);
  const botSoundEnabled = settings?.botSoundEnabled !== false;
  const letterMemesEnabled = Boolean(settings?.letterMemesEnabled ?? true);

  const djQueue = gameState?.djQueue || [];
  const activeDjTrack = gameState?.activeDjTrack || null;
  const vipInvites = gameState?.vipInvites || [];
  const pendingVipRequests = gameState?.pendingVipRequests || [];
  const leaderboard = gameState?.leaderboard || [];

  const isLiveSocket = conn.mode === 'live';
  const isConnected = isLiveSocket ? socketStatus === 'connected' : true;
  const likePct = Math.min(
    100,
    Math.round(((likeMeter?.current || 0) / Math.max(1, likeMeter?.target || 10000)) * 100)
  );

  const cycleAiMode = () => {
    const order = ['off', 'copilot', 'autopilot'];
    const next = order[(order.indexOf(aiMode) + 1) % order.length];
    actions.setAiMode(next);
  };

  const handleFindDjTrack = (track) => {
    try {
      navigator.clipboard?.writeText(track.trackTitle);
    } catch {
      // ignore clipboard errors
    }
    const q = encodeURIComponent(track.trackTitle);
    window.open(`https://www.youtube.com/results?search_query=${q}`, '_blank', 'noopener,noreferrer');
  };

  const handleChatTopicWord = async (ev) => {
    if (!ev?.text) return;
    setTopicBusyId(ev.id);
    try {
      await actions.aiGenerateWord({
        topic: ev.text,
        donorName: ev.nickname,
        launchImmediately: true,
      });
      setExpandedChatId(null);
    } finally {
      setTopicBusyId(null);
    }
  };

  const handleApproveVip = async (req) => {
    setVipBusyId(req.id);
    try {
      await actions.approveVipRequest(req.id, req);
    } finally {
      setVipBusyId(null);
    }
  };

  const handleCopyVipLink = async (pin) => {
    if (typeof window === 'undefined') return;
    const base = `${window.location.origin}/vip?pin=${encodeURIComponent(pin)}`;
    const full =
      conn.mode === 'live' && conn.backendUrl
        ? `${base}&server=${encodeURIComponent(conn.backendUrl)}`
        : base;
    try {
      await navigator.clipboard?.writeText(full);
      setCopiedVipPin(pin);
      setTimeout(() => setCopiedVipPin(''), 2000);
    } catch {
      // ignore
    }
  };

  const activeAiMeta = AI_MODES.find((m) => m.id === aiMode) || AI_MODES[1];
  const coPilotSuggestions = useMemo(() => {
    if (aiMode === 'off') return [];
    return getCoPilotSuggestions(gameState);
  }, [aiMode, gameState]);

  const filteredEvents = useMemo(() => {
    const list = recentEvents.slice(0, 50);
    if (chatFilter === 'gift') {
      return list.filter((e) => e.type === 'gift' || e.type === 'gift_ignored');
    }
    if (chatFilter === 'ai') return list.filter((e) => e.aiPick);
    return list;
  }, [recentEvents, chatFilter]);

  const wheelStatusLabel =
    activeEvent?.type === 'SPIN'
      ? `🎡 Спін: ${activeEvent.payload?.spinner?.nickname?.slice(0, 10) || '…'}`
      : activeEvent?.type
        ? `⚡ ${activeEvent.type}`
        : '✅ Готово';

  return (
    <div className="admin-root mx-auto flex h-[100dvh] w-full max-w-lg flex-col overflow-hidden text-[#F8FAFC] select-none">
      {/* =======================================================
          1. ВЕРХНЯ ПАНЕЛЬ (48px, ВСЕ ПІД РУКОЮ)
         ======================================================= */}
      <header className="flex h-[50px] shrink-0 items-center justify-between gap-1 border-b border-[#D4A64A]/25 bg-[#080D1E]/95 px-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={handleMicClick}
            onPointerDown={handleMicPressStart}
            onPointerUp={handleMicPressEnd}
            onPointerCancel={handleMicPressEnd}
            onPointerLeave={handleMicPressEnd}
            aria-label={micState.transmitting ? 'Мікрофон в ефірі' : 'Увімкнути мікрофон'}
            className={`relative flex h-9 items-center gap-1 overflow-hidden rounded-full border px-2.5 text-[11px] font-black transition active:scale-95 ${
              micState.transmitting
                ? 'border-[#10B981] bg-[#10B981] text-[#050712] shadow-[0_0_16px_rgba(16,185,129,0.45)]'
                : 'border-[#D4A64A]/35 bg-[#0D132B] text-[#F5DCA0] hover:border-[#D4A64A]/65'
            }`}
          >
            {micState.transmitting && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 bg-white/30 transition-[width] duration-75"
                style={{ width: `${Math.min(100, Math.round(voiceMeter * 150))}%` }}
              />
            )}
            {micState.transmitting ? (
              <Mic className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <MicOff className="relative z-10 h-3.5 w-3.5 shrink-0 text-[#D4A64A]" aria-hidden="true" />
            )}
            <span className="font-score relative z-10">МІК</span>
          </button>

          <button
            type="button"
            onClick={() => setMicMode((m) => (m === 'toggle' ? 'ptt' : 'toggle'))}
            aria-label="Режим мікрофона ON або PTT"
            className="font-body h-9 rounded-full border border-white/12 bg-[#0B1024] px-2 text-[9.5px] font-bold text-slate-300 hover:border-[#D4A64A]/45"
          >
            {micMode === 'ptt' ? 'PTT' : 'ON'}
          </button>

          <button
            type="button"
            onClick={cycleAiMode}
            title={`ШІ-Режисер: ${activeAiMeta.label}`}
            className={`font-score flex h-9 items-center gap-1 rounded-full border px-2 text-[9.5px] transition active:scale-95 ${
              aiMode === 'autopilot'
                ? 'border-[#10B981]/75 bg-[#061D17] text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                : aiMode === 'copilot'
                  ? 'border-[#A855F7]/65 bg-[#150A26] text-purple-100'
                  : 'border-white/12 bg-[#0B1024] text-slate-400'
            }`}
          >
            <AiSparkIcon className="h-3 w-3 shrink-0" />
            <span>{activeAiMeta.short}</span>
          </button>

          <button
            type="button"
            onClick={() => actions.updateAudioSettings({ botSoundEnabled: !botSoundEnabled })}
            aria-label={botSoundEnabled ? 'Вимкнути озвучку AI-бота' : 'Увімкнути озвучку AI-бота'}
            title={botSoundEnabled ? 'AI-Бот: Звук УВІМК' : 'AI-Бот: MUTE'}
            className={`flex h-9 items-center justify-center rounded-full border px-2 text-[11px] font-black transition active:scale-95 ${
              botSoundEnabled
                ? 'border-[#10B981]/55 bg-[#061D17] text-emerald-200'
                : 'border-[#F43F5E]/65 bg-[#2A0B18] text-rose-200'
            }`}
          >
            <span>{botSoundEnabled ? '🤖🔊' : '🤖🔇'}</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => actions.updateAudioSettings({ musicEnabled: !musicEnabled })}
            aria-label="Музика ON/OFF"
            className={`grid h-9 w-9 place-items-center rounded-full border transition ${
              musicEnabled
                ? 'border-[#D4A64A]/65 bg-[#1A1307] text-[#F5DCA0]'
                : 'border-white/12 bg-[#0B1024] text-slate-500'
            }`}
          >
            <Music className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={openMirrorDialog}
            aria-label="Відкрити 3D-Дзеркало"
            className="font-body flex h-9 items-center gap-1 rounded-full border border-[#D4A64A]/40 bg-[#0D132B] px-2.5 text-[9.5px] font-bold text-[#F5DCA0] transition hover:border-[#D4A64A]/75"
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xs:inline">Дзерк.</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'live' ? 'settings' : 'live'))}
            aria-label={viewMode === 'settings' ? 'Назад в ефір' : 'Налаштування'}
            className={`grid h-9 w-9 place-items-center rounded-full border transition ${
              viewMode === 'settings'
                ? 'border-[#F5DCA0] bg-gradient-to-b from-[#F5DCA0] to-[#B68A3E] text-[#050712]'
                : 'border-white/14 bg-[#0D132B] text-slate-200 hover:border-[#D4A64A]/50'
            }`}
          >
            {viewMode === 'settings' ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Settings className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <span
            title={isLiveSocket ? `Сервер: ${socketStatus}` : 'Demo-режим'}
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              !isLiveSocket
                ? 'bg-[#A855F7]'
                : isConnected
                  ? 'bg-[#10B981] shadow-[0_0_8px_#10B981]'
                  : 'bg-[#F43F5E]'
            }`}
          />
        </div>
      </header>

      {/* =======================================================
          VIEW 1: COCKPIT ЕФІРУ (БЕЗ ЗОВНІШНЬОГО СКРОЛУ)
         ======================================================= */}
      {viewMode === 'live' && (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* 2. Компактний 1-рядковий Статус-Бар Ефіру */}
          <section
            aria-label="Живий статус ефіру"
            className="flex shrink-0 items-center justify-between gap-1.5 border-b border-[#D4A64A]/20 bg-[#060916] px-2.5 py-1 text-[10px]"
          >
            <span className="font-score min-w-0 flex-1 truncate tracking-[0.14em] text-emerald-300">
              {maskedWord || '—'}
            </span>
            <div className="font-score tabular-nums flex shrink-0 items-center gap-1.5 text-[9.5px] font-bold">
              <span className="max-w-[96px] truncate text-slate-200">{wheelStatusLabel}</span>
              <span className="inline-flex items-center gap-0.5 text-rose-300">
                <HeartCrystalIcon className="h-2.5 w-2.5" />
                {likePct}%
              </span>
              <span className={traffic?.hypeActive ? 'text-[#F5DCA0]' : 'text-slate-300'}>
                🔥{traffic?.cpm ?? 0}
              </span>
              <button
                type="button"
                onClick={openMirrorDialog}
                aria-label="Розкрити 3D-Дзеркало"
                className="grid h-7 w-7 place-items-center rounded-lg border border-[#D4A64A]/40 bg-[#0D132B] text-[#F5DCA0]"
              >
                <Maximize2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* 3. Компактна Картка Суфлера */}
          <section
            aria-label="Суфлер ведучого"
            className="shrink-0 border-b border-[#D4A64A]/22 bg-gradient-to-b from-[#0B1024] to-[#060916] px-2.5 py-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="font-score truncate rounded border border-[#D4A64A]/30 bg-[#1B1408] px-1.5 py-0.5 text-[9px] text-[#F5DCA0]">
                  {round?.category || 'ШОУ'} · #{round?.roundNumber || 1}
                </span>
                <span className="font-body tabular-nums shrink-0 text-[9.5px] font-bold text-slate-400">
                  [{round?.wordLength || 0} літ.]
                </span>
              </div>

              <button
                type="button"
                onClick={actions.togglePause}
                aria-label={letterWave?.paused ? 'Відновити таймер' : 'Пауза таймера'}
                className={`font-score tabular-nums flex h-6 shrink-0 items-center gap-1 rounded-lg border px-2 text-[9.5px] ${
                  letterWave?.paused
                    ? 'border-[#F43F5E]/65 bg-[#2A0B18] text-rose-200'
                    : 'border-white/14 bg-[#0D132B] text-slate-200'
                }`}
              >
                {letterWave?.paused ? (
                  <Play className="h-3 w-3 text-[#10B981]" aria-hidden="true" />
                ) : (
                  <Pause className="h-3 w-3 text-[#D4A64A]" aria-hidden="true" />
                )}
                <span>{letterWave?.secondsLeft ?? 15}с</span>
              </button>
            </div>

            <div className="font-score gold-satin-text mt-0.5 break-all text-[clamp(0.84rem,3.6vw,1.02rem)] leading-tight tracking-wider">
              {round?.wordSecret || '—'}
            </div>

            <p className="font-editorial mt-0.5 line-clamp-2 text-[11px] font-bold leading-snug text-[#F8FAFC]">
              {round?.clue}
            </p>

            {round?.hostJoke && (
              <button
                type="button"
                onClick={() => actions.speakBotText(round.hostJoke)}
                title="Натисни, щоб AI-бот озвучив жарт в ефір"
                className="font-body mt-0.5 flex w-full items-center gap-1 text-left text-[10px] font-semibold italic text-[#F5DCA0]/90 hover:text-[#F5DCA0]"
              >
                <span className="truncate">💬 {round.hostJoke}</span>
                <span className="shrink-0 rounded border border-[#D4A64A]/30 bg-[#1B1408] px-1 text-[8px] not-italic text-[#F5DCA0]">
                  🔊
                </span>
              </button>
            )}

            <div className="mt-1.5 grid grid-cols-12 gap-1">
              <button
                type="button"
                onClick={() => actions.revealHint(1)}
                className={`font-editorial col-span-3 flex h-8 items-center justify-between gap-0.5 rounded-xl border px-2 text-[9.5px] font-extrabold transition active:scale-95 ${
                  round?.hint1Visible
                    ? 'border-[#10B981]/60 bg-[#061D17] text-emerald-200'
                    : 'border-[#D4A64A]/30 bg-[#0D132B] text-slate-200 hover:border-[#D4A64A]/60'
                }`}
              >
                <span className="truncate">П1</span>
                {round?.hint1Visible ? (
                  <Check className="h-3 w-3 shrink-0 text-[#10B981]" aria-hidden="true" />
                ) : (
                  <ArrowUpRight className="h-3 w-3 shrink-0 text-[#D4A64A]" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => actions.revealHint(2)}
                className={`font-editorial col-span-3 flex h-8 items-center justify-between gap-0.5 rounded-xl border px-2 text-[9.5px] font-extrabold transition active:scale-95 ${
                  round?.hint2Visible
                    ? 'border-[#10B981]/60 bg-[#061D17] text-emerald-200'
                    : 'border-[#D4A64A]/30 bg-[#0D132B] text-slate-200 hover:border-[#D4A64A]/60'
                }`}
              >
                <span className="truncate">П2</span>
                {round?.hint2Visible ? (
                  <Check className="h-3 w-3 shrink-0 text-[#10B981]" aria-hidden="true" />
                ) : (
                  <ArrowUpRight className="h-3 w-3 shrink-0 text-[#D4A64A]" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={actions.triggerBlitz}
                className={`font-editorial col-span-3 flex h-8 items-center justify-center gap-0.5 rounded-xl border px-1 text-[9.5px] font-extrabold transition active:scale-95 ${
                  round?.blitzActive
                    ? 'border-[#F43F5E] bg-[#F43F5E] text-white'
                    : 'border-[#F43F5E]/45 bg-[#2A0B18] text-rose-200'
                }`}
              >
                <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Бліц</span>
              </button>

              <button
                type="button"
                onClick={openAiWordDialog}
                className="font-editorial col-span-3 flex h-8 items-center justify-center gap-0.5 rounded-xl border border-[#A855F7]/50 bg-[#180B2B] px-1 text-[9.5px] font-extrabold text-purple-200 transition hover:border-[#A855F7] active:scale-95"
              >
                <AiSparkIcon className="h-3 w-3 shrink-0" />
                <span>ШІ-Слово</span>
              </button>
            </div>
          </section>

          {/* 3.5 VIP-ЗАЯВКИ (/vip) ТА DJ-ЧЕРГА ПІСЕНЬ (ПОКАЗУЮТЬСЯ ТІЛЬКИ КОЛИ Є АКТИВНІ) */}
          {(vipInvites.length > 0 || pendingVipRequests.length > 0 || djQueue.length > 0 || activeDjTrack) && (
            <section
              aria-label="VIP заявки та DJ черга"
              className="subtle-scroll max-h-[145px] shrink-0 space-y-1.5 overflow-y-auto border-b border-[#D4A64A]/20 bg-[#060A17] px-2.5 py-1.5"
            >
              {vipInvites.slice(0, 2).map((inv) => (
                <div
                  key={inv.pin}
                  className="aaa-panel flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[10px]"
                >
                  <div className="font-body min-w-0 truncate font-bold text-[#F5DCA0]">
                    🔑 VIP PIN <span className="font-score text-[#F8FAFC]">{inv.pin}</span> для{' '}
                    <span className="text-[#D4A64A]">{inv.nickname}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyVipLink(inv.pin)}
                    className="font-score shrink-0 rounded-lg border border-[#D4A64A]/45 bg-[#1B1408] px-2 py-0.5 text-[9.5px] font-bold text-[#F5DCA0]"
                  >
                    {copiedVipPin === inv.pin ? '✓ Скопійовано' : 'Лінк /vip'}
                  </button>
                </div>
              ))}

              {pendingVipRequests.map((req) => (
                <div
                  key={req.id}
                  className="luxury-gold-card rounded-xl p-2 text-[10.5px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-editorial flex items-center gap-1 font-extrabold text-[#F5DCA0]">
                      <BrandCrownIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>ЗАЯВКА ВІД КОРОЛЯ: {req.nickname}</span>
                    </span>
                    <span className="font-score rounded border border-[#D4A64A]/35 bg-[#050712]/70 px-1.5 py-0.5 text-[8.5px] text-slate-200">
                      {req.mode === 'word' ? 'СЛОВО' : 'ТЕМА'}
                    </span>
                  </div>
                  <div className="font-body mt-0.5 font-bold text-[#F8FAFC]">
                    {req.mode === 'word' ? (
                      <>
                        Слово: <span className="font-score text-emerald-300">{req.wordSecret}</span>
                        {req.clue && <span className="ml-1.5 font-medium text-slate-300">— {req.clue}</span>}
                      </>
                    ) : (
                      <>Тема: «{req.text}»</>
                    )}
                  </div>
                  <div className="mt-1.5 flex gap-1.5">
                    <button
                      type="button"
                      disabled={vipBusyId === req.id}
                      onClick={() => handleApproveVip(req)}
                      className="font-editorial flex h-7 flex-1 items-center justify-center gap-1 rounded-lg bg-[#10B981] text-[10px] font-extrabold text-[#050712] disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      <span>{vipBusyId === req.id ? 'Генерація…' : 'Поставити в ефір'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => actions.rejectVipRequest(req.id)}
                      className="font-editorial flex h-7 items-center justify-center gap-1 rounded-lg border border-[#F43F5E]/50 bg-[#2A0B18] px-2.5 text-[10px] font-extrabold text-rose-200"
                    >
                      <X className="h-3 w-3" />
                      <span>Відхилити</span>
                    </button>
                  </div>
                </div>
              ))}

              {(djQueue.length > 0 || activeDjTrack) && (
                <div className="space-y-1">
                  <div className="font-score flex items-center justify-between text-[9.5px] text-[#38BDF8]">
                    <span>🎵 DJ-ЧЕРГА ПІСЕНЬ ({djQueue.length})</span>
                    {activeDjTrack && (
                      <span className="animate-pulse text-[#F5DCA0]">▶ Грає (фон на паузі)</span>
                    )}
                  </div>
                  {djQueue.map((tr) => {
                    const isPlaying = activeDjTrack?.id === tr.id || tr.status === 'playing';
                    const isEditing = editingDjId === tr.id;
                    return (
                      <div
                        key={tr.id}
                        className={`rounded-xl border p-1.5 text-[10px] ${
                          isPlaying
                            ? 'border-[#38BDF8]/65 bg-[#071D26]'
                            : 'border-white/12 bg-[#0B1024]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="font-body min-w-0 flex-1">
                            <span className="font-extrabold text-[#38BDF8]">{tr.nickname}: </span>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editingDjTitle}
                                onChange={(e) => setEditingDjTitle(e.target.value)}
                                className="aaa-input mt-0.5 w-full rounded px-1.5 py-0.5 text-[10.5px] font-semibold"
                              />
                            ) : (
                              <span className="font-semibold text-[#F8FAFC]">{tr.trackTitle}</span>
                            )}
                          </div>
                          {isEditing ? (
                            <button
                              type="button"
                              onClick={() => {
                                actions.editDjTrack(tr.id, editingDjTitle);
                                setEditingDjId(null);
                              }}
                              className="h-6 rounded bg-[#10B981] px-2 text-[9px] font-black text-[#050712]"
                            >
                              OK
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDjId(tr.id);
                                setEditingDjTitle(tr.trackTitle);
                              }}
                              title="Редагувати назву"
                              className="grid h-6 w-6 shrink-0 place-items-center rounded border border-white/12 bg-[#050712]/60 text-slate-300"
                            >
                              <Pencil className="h-2.5 w-2.5" />
                            </button>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => handleFindDjTrack(tr)}
                            className="font-editorial flex h-6 items-center gap-1 rounded-lg border border-[#38BDF8]/45 bg-[#071D26] px-2 text-[9px] font-extrabold text-sky-200"
                          >
                            <Search className="h-2.5 w-2.5" />
                            <span>Знайти</span>
                          </button>
                          {!isPlaying ? (
                            <button
                              type="button"
                              onClick={() => actions.playDjTrack(tr.id)}
                              className="font-editorial flex h-6 flex-1 items-center justify-center gap-1 rounded-lg bg-[#10B981] px-2 text-[9px] font-extrabold text-[#050712]"
                            >
                              <Play className="h-2.5 w-2.5" />
                              <span>Грає в ефірі</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => actions.stopDjTrack(tr.id)}
                              className="font-editorial flex h-6 flex-1 items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-[#F5DCA0] to-[#D4A64A] px-2 text-[9px] font-extrabold text-[#050712]"
                            >
                              <Square className="h-2.5 w-2.5" />
                              <span>Завершити трек</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => actions.rejectDjTrack(tr.id)}
                            className="font-editorial flex h-6 items-center gap-1 rounded-lg border border-[#F43F5E]/45 bg-[#2A0B18] px-2 text-[9px] font-extrabold text-rose-200"
                          >
                            <X className="h-2.5 w-2.5" />
                            <span>Відхилити</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 4. Розумна стрічка чату + ТОП-3 кік + ШІ Копілот репліки + Фільтри */}
          <section aria-label="Розумна стрічка чату" className="flex min-h-0 flex-1 flex-col bg-[#050712]">
            <div className="shrink-0 space-y-1 border-b border-white/10 bg-[#080D1E] px-2.5 py-1.5">
              {coPilotSuggestions.length > 0 ? (
                <div className="grid grid-cols-2 gap-1">
                  {coPilotSuggestions.map((sg) => (
                    <button
                      key={sg.id}
                      type="button"
                      onClick={() => actions.speakBotText(sg.sayText)}
                      className="font-body flex h-7 items-center gap-1 rounded-lg border border-[#A855F7]/35 bg-[#150A26]/70 px-2 text-left text-[9.5px] font-semibold text-purple-100 hover:border-[#A855F7]/70"
                      title="Натисни, щоб озвучити AI-ботом або прочитай сам"
                    >
                      <span className="truncate">{sg.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setPhraseIdx((i) => (i + 1) % HOST_CHEATSHEET_PHRASES.length)}
                  className="font-body flex h-7 w-full items-center gap-1.5 rounded-lg border border-[#D4A64A]/25 bg-[#0D132B] px-2 text-left text-[10px] font-semibold text-[#F5DCA0]"
                >
                  <span className="truncate">💡 {HOST_CHEATSHEET_PHRASES[phraseIdx]}</span>
                </button>
              )}

              {/* Chat Filters (Всі | 🎁 | ✨ШІ | 🏆 ТОП) + Quick Bot Input */}
              <div className="flex items-center gap-1">
                <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-white/10 bg-[#050712] p-0.5">
                  {[
                    { id: 'all', label: 'Всі' },
                    { id: 'gift', label: '🎁' },
                    { id: 'ai', label: '✨ШІ' },
                    { id: 'top', label: `🏆${leaderboard.length ? leaderboard.length : ''}` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setChatFilter(f.id)}
                      className={`font-editorial h-6 rounded-md px-1.5 text-[9.5px] font-extrabold transition ${
                        chatFilter === f.id
                          ? 'bg-gradient-to-r from-[#F5DCA0] to-[#D4A64A] text-[#050712]'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleBotSpeakSubmit} className="flex min-w-0 flex-1 items-center gap-1">
                  <input
                    id="bot-custom-say"
                    name="botCustomSay"
                    type="text"
                    value={botInput}
                    onChange={(e) => setBotInput(e.target.value)}
                    placeholder="🤖 Бот скаже…"
                    aria-label="Текст для озвучення AI-ботом"
                    className="aaa-input font-body h-7 min-w-0 flex-1 rounded-lg px-2 text-[10.5px] font-semibold placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    aria-label="Озвучити ботом"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#10B981]/50 bg-[#061D17] text-emerald-200 hover:border-[#10B981]"
                  >
                    <Send className="h-3 w-3" aria-hidden="true" />
                  </button>
                </form>
              </div>
            </div>

            <div className="subtle-scroll min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2.5 py-1.5">
              {chatFilter === 'top' ? (
                leaderboard.length === 0 ? (
                  <div className="font-body py-5 text-center text-xs font-semibold text-slate-500">
                    Рейтинг поки порожній…
                  </div>
                ) : (
                  leaderboard.map((p, idx) => (
                    <div
                      key={p.uniqueId}
                      className="aaa-panel flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-score tabular-nums w-5 shrink-0 text-center text-xs text-[#F5DCA0]">
                        #{idx + 1}
                      </span>
                      <img
                        src={resolveAvatarUrl(p.avatar, conn.backendUrl)}
                        alt=""
                        className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-[#D4A64A]/45"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="font-editorial truncate font-extrabold text-[#F8FAFC]">
                            {p.nickname}
                          </span>
                          {p.isKing && <BrandCrownIcon className="h-3.5 w-3.5 shrink-0" />}
                          {p.hasShield && (
                            <span title="Щит Анти-Банкроту" className="inline-flex items-center">
                              <ShieldGemIcon className="h-3 w-3" />
                            </span>
                          )}
                          {p.afkWarning && (
                            <span
                              title="Попередження AFK (виліт за 30с)"
                              className="afk-blink rounded bg-[#D4A64A]/20 px-1 text-[9px] font-black text-[#F5DCA0]"
                            >
                              ⏳ AFK
                            </span>
                          )}
                        </div>
                        <div className="font-body text-[9.5px] font-semibold text-slate-400">
                          {p.title}
                        </div>
                      </div>
                      <span className="font-score tabular-nums shrink-0 text-xs text-emerald-300">
                        {p.score}
                      </span>
                      <button
                        type="button"
                        onClick={() => actions.kickPlayer(p.uniqueId)}
                        title="Вилучити гравця з ТОПу"
                        aria-label={`Вилучити ${p.nickname}`}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#F43F5E]/40 bg-[#2A0B18] text-rose-300 hover:border-[#F43F5E]"
                      >
                        <UserX className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )
              ) : filteredEvents.length === 0 ? (
                <div className="font-body py-5 text-center text-xs font-semibold text-slate-500">
                  {chatFilter === 'ai'
                    ? 'ШІ-Радар чекає смішні коментарі…'
                    : chatFilter === 'gift'
                      ? 'Поки немає донатів у стрічці…'
                      : 'Очікуємо коментарі та подарунки з TikTok…'}
                </div>
              ) : (
                filteredEvents.map((ev) => {
                  const isGift = ev.type === 'gift';
                  const isIgnoredGift = ev.type === 'gift_ignored';
                  const isSystem = ev.type === 'system';
                  const isChat = ev.type === 'chat';
                  const isExpanded = isChat && expandedChatId === ev.id;

                  return (
                    <div
                      key={ev.id}
                      className={`rounded-xl border px-2 py-1 text-[11px] transition ${
                        isGift
                          ? 'border-[#D4A64A]/55 bg-gradient-to-r from-[#221808] to-[#0E1328]'
                          : isIgnoredGift
                            ? 'border-white/5 bg-[#070A16] opacity-60'
                            : isSystem
                              ? 'border-[#10B981]/35 bg-[#061A15]/70'
                              : ev.aiPick
                                ? 'border-[#A855F7]/60 bg-gradient-to-r from-[#1A0D2E] to-[#0B1024]'
                                : isExpanded
                                  ? 'border-[#D4A64A]/55 bg-[#0E142D]'
                                  : 'border-white/6 bg-[#0B1024]/85'
                      }`}
                    >
                      <div
                        onClick={() => {
                          if (isChat) setExpandedChatId((cur) => (cur === ev.id ? null : ev.id));
                        }}
                        className={`flex items-center gap-2 ${isChat ? 'cursor-pointer' : ''}`}
                      >
                        <img
                          src={resolveAvatarUrl(ev.avatar, conn.backendUrl)}
                          alt=""
                          className="h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-white/20"
                        />
                        <div className="min-w-0 flex-1 leading-tight">
                          <div className="flex items-center gap-1">
                            {isGift && <Gift className="h-3 w-3 shrink-0 text-[#F5DCA0]" aria-hidden="true" />}
                            {isChat && (
                              <MessageSquare className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                            )}
                            <span
                              className={`font-editorial truncate font-extrabold ${
                                isGift
                                  ? 'text-[#F5DCA0]'
                                  : isIgnoredGift
                                    ? 'text-slate-400'
                                    : isSystem
                                      ? 'text-emerald-300'
                                      : 'text-slate-200'
                              }`}
                            >
                              {ev.nickname}
                            </span>
                            {ev.aiPick && (
                              <span className="font-score shrink-0 rounded-full bg-[#A855F7]/25 px-1.5 py-0 text-[8px] text-purple-200">
                                {ev.aiBadge || '✨ ШІ-ПІДБІР'}
                              </span>
                            )}
                            {ev.chatBadge && (
                              <span className="font-score shrink-0 rounded-full bg-[#F43F5E]/25 px-1.5 py-0 text-[8px] text-rose-200">
                                {ev.chatBadge}
                              </span>
                            )}
                          </div>
                          <div className="font-body truncate text-[11px] font-medium text-slate-300">
                            {ev.text}
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-white/10 pt-1.5">
                          {ROAST_STAMPS.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setSelectedStampId(st.id)}
                              className={`h-7 rounded-lg border px-1.5 text-[11px] ${
                                selectedStampId === st.id
                                  ? 'border-[#D4A64A] bg-[#D4A64A]/20'
                                  : 'border-white/12 bg-[#080D1E]'
                              }`}
                              title={st.label}
                            >
                              {st.emoji}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              actions.roastComment({
                                nickname: ev.nickname,
                                avatar: ev.avatar,
                                text: ev.text,
                                stampId: selectedStampId,
                              });
                              setExpandedChatId(null);
                            }}
                            className="font-editorial h-7 rounded-lg border border-[#D4A64A]/50 bg-[#1B1408] px-2 text-[9.5px] font-extrabold text-[#F5DCA0]"
                          >
                            📺 На екран
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              actions.roastComment({
                                nickname: ev.nickname,
                                avatar: ev.avatar,
                                text: ev.text,
                                stampId: 'clown',
                              });
                              setExpandedChatId(null);
                            }}
                            className="font-editorial h-7 rounded-lg border border-[#F43F5E]/55 bg-[#2A0B18] px-2 text-[9.5px] font-extrabold text-rose-200"
                          >
                            🤡 Крінж
                          </button>
                          <button
                            type="button"
                            disabled={roastBusyId === ev.id}
                            onClick={() => handleAiRoast(ev)}
                            className="font-editorial h-7 rounded-lg border border-[#A855F7]/65 bg-[#1B0B32] px-2 text-[9.5px] font-extrabold text-purple-100 disabled:opacity-50"
                          >
                            {roastBusyId === ev.id ? '⏳…' : '🤖 Прожарити'}
                          </button>
                          <button
                            type="button"
                            disabled={topicBusyId === ev.id}
                            onClick={() => handleChatTopicWord(ev)}
                            className="font-editorial h-7 rounded-lg border border-[#D4A64A]/55 bg-[#1D1508] px-2 text-[9.5px] font-extrabold text-[#F5DCA0] disabled:opacity-50"
                          >
                            {topicBusyId === ev.id ? '⏳…' : '👑 Слово по темі'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              actions.addDjTrackManual({
                                uniqueId: ev.uniqueId,
                                nickname: ev.nickname,
                                avatar: ev.avatar,
                                trackTitle: ev.text,
                              });
                              setExpandedChatId(null);
                            }}
                            className="font-editorial h-7 rounded-lg border border-[#38BDF8]/50 bg-[#071D26] px-2 text-[9.5px] font-extrabold text-sky-200"
                          >
                            🎵 В трек
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              actions.forceChatGuess({
                                uniqueId: ev.uniqueId,
                                nickname: ev.nickname,
                                avatar: ev.avatar,
                                text: ev.text,
                              });
                              setExpandedChatId(null);
                            }}
                            className="font-editorial h-7 rounded-lg border border-[#10B981]/50 bg-[#061D17] px-2 text-[9.5px] font-extrabold text-emerald-200"
                          >
                            ✅ Зарахувати як літеру/слово
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* 5. Sticky Bottom Thumb Dock */}
          <footer className="shrink-0 space-y-1.5 border-t border-[#D4A64A]/25 bg-[#080D1E] px-2.5 py-2 pb-[max(8px,env(safe-area-inset-bottom))]">
            <div className="grid grid-cols-5 gap-1">
              {QUICK_MEME_SLOTS.map((m) => (
                <button
                  key={m.slot}
                  type="button"
                  onClick={() => actions.playMeme(m.slot)}
                  aria-label={m.title}
                  className="flex h-9 items-center justify-center rounded-xl border border-[#D4A64A]/25 bg-[#0D132B] text-base transition hover:border-[#D4A64A]/65 active:scale-95"
                >
                  <span>{m.emoji}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={openMemeSheet}
                className="font-editorial flex h-9 items-center justify-center gap-1 rounded-xl border border-[#A855F7]/45 bg-[#150A26] px-1 text-[9.5px] font-extrabold text-purple-100 active:scale-95"
              >
                <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Меми/33</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={actions.nextRound}
                className="font-editorial flex h-11 flex-col items-center justify-center rounded-xl border border-[#10B981]/50 bg-[#061D17] text-emerald-200 transition active:scale-95"
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-extrabold leading-none">Далі</span>
              </button>

              <button
                type="button"
                onClick={actions.revealLetter}
                className="font-editorial flex h-11 flex-col items-center justify-center rounded-xl border border-[#D4A64A]/35 bg-[#0D132B] text-[#F5DCA0] transition active:scale-95"
              >
                <Unlock className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-extrabold leading-none">Літера</span>
              </button>

              <button
                type="button"
                onClick={actions.manualSpin}
                className="font-editorial flex h-11 flex-col items-center justify-center rounded-xl border border-[#F5DCA0]/60 bg-gradient-to-b from-[#F5DCA0] via-[#D4A64A] to-[#B68A3E] text-[#050712] shadow-md transition active:scale-95"
              >
                <TierWheelIcon className="h-4.5 w-4.5" />
                <span className="mt-0.5 text-[10px] font-black leading-none">Спін</span>
              </button>

              <button
                type="button"
                onClick={actions.triggerBlackBox}
                className="font-editorial flex h-11 flex-col items-center justify-center rounded-xl border border-[#A855F7]/50 bg-[#180B2B] text-purple-200 transition active:scale-95"
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-extrabold leading-none">Скринька</span>
              </button>
            </div>
          </footer>
        </main>
      )}

      {/* =======================================================
          VIEW 2: ⚙️ НАЛАШТУВАННЯ (GEMINI AI, ШІ-АВТОПІЛОТ, АУДІО-МІКШЕР, RENDER, СИМУЛЯТОР)
         ======================================================= */}
      {viewMode === 'settings' && (
        <section
          aria-label="Налаштування шоу і ШІ"
          className="subtle-scroll min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 pb-6"
        >
          {/* =======================================================
              🩺 СТАТУС І ФІКС (ДІАГНОСТИКА ТА АВАРІЙНИЙ ПОРЯТУНОК ЕФІРУ)
             ======================================================= */}
          <div className="space-y-2.5 rounded-2xl border border-emerald-400/40 bg-[#0a1224] p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-score flex items-center gap-1.5 text-xs text-emerald-300">
                <Activity className="h-4 w-4" aria-hidden="true" />
                <span>🩺 СТАТУС І ФІКС</span>
              </h2>
              <span
                className={`rounded-full border px-2 py-0.5 text-[9.5px] font-black ${
                  tiktok.state === 'connected'
                    ? 'border-emerald-400/60 bg-emerald-950/80 text-emerald-200'
                    : tiktok.state === 'reconnecting' || tiktok.state === 'connecting'
                      ? 'border-[#D4A64A]/60 bg-amber-950/80 text-amber-200'
                      : tiktok.state === 'error'
                        ? 'border-rose-400/60 bg-rose-950/80 text-rose-200'
                        : 'border-white/15 bg-[#060916] text-slate-300'
                }`}
              >
                {tiktok.state === 'connected'
                  ? `🟢 TikTok LIVE (@${tiktok.username || '—'})`
                  : tiktok.state === 'reconnecting'
                    ? `🟡 Реконект #${tiktok.reconnectAttempt || 1}/10`
                    : tiktok.state === 'connecting'
                      ? '🟡 Підключення…'
                      : tiktok.state === 'error'
                        ? '🔴 Обрив LIVE'
                        : isLiveSocket
                          ? '⚪ Офлайн (LIVE)'
                          : '🟣 Demo-режим'}
              </span>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#050812] px-2.5 py-2 text-[10.5px] font-bold text-slate-200">
              <div>
                Коментів: <span className="text-emerald-300">{tiktok.commentsCount || 0}</span> • Подарунків:{' '}
                <span className="text-[#F5DCA0]">{tiktok.giftsCount || 0}</span> • Лайків:{' '}
                <span className="text-rose-300">{tiktok.likesCount || 0}</span> • Остання подія:{' '}
                <span className="text-sky-300">{lastEventAgoLabel}</span>
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                Режим літер:{' '}
                <span className="text-emerald-200">
                  {round?.letterModeEffective === 'instant' ? '⚡ Миттєвий' : '🌊 Хвиля'}
                </span>{' '}
                • Спін:{' '}
                <span className={gameState?.isSpinning ? 'text-[#F5DCA0]' : 'text-slate-300'}>
                  {gameState?.isSpinning ? '🎡 Крутиться' : '✅ Вільний'}
                </span>
                {tiktok.error ? ` • ${tiktok.error}` : ''}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={actions.unlockRound}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-emerald-400/50 bg-emerald-950/65 px-1.5 py-2 text-center text-[10px] font-black text-emerald-100 transition active:scale-95"
              >
                <Unlock className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span>Розблокувати раунд</span>
              </button>

              <button
                type="button"
                onClick={() => actions.reconnectTikTok(tiktokInput || tiktok.username)}
                disabled={!isLiveSocket || !(tiktokInput || tiktok.username)}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#D4A64A]/45 bg-amber-950/60 px-1.5 py-2 text-center text-[10px] font-black text-amber-100 transition active:scale-95 disabled:opacity-45"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#F5DCA0]" aria-hidden="true" />
                <span>Перепідключити TikTok</span>
              </button>

              <button
                type="button"
                onClick={() => actions.triggerTestEvent('tier1')}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#D4A64A]/55 bg-amber-950/65 px-1.5 py-2 text-center text-[10px] font-black text-amber-100 transition active:scale-95"
              >
                <span className="text-sm leading-none" aria-hidden="true">🍩</span>
                <span>Тест Пончик (30🪙)</span>
              </button>
            </div>
          </div>

          {/* =======================================================
              🎮 ПРАВИЛА ГРИ + SAFE ZONE + AFK
             ======================================================= */}
          <div className="space-y-2.5 rounded-2xl border border-sky-400/40 bg-[#0B1024]/92 p-3">
            <h2 className="font-score flex items-center gap-1.5 text-xs text-sky-300">
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              <span>🎮 ПРАВИЛА ГРИ ТА ЕКРАН</span>
            </h2>

            <div>
              <div className="flex justify-between text-[11px] font-bold text-slate-200">
                <label htmlFor="safe-zone-range">Відступ зверху (Safe Zone TikTok)</label>
                <span className="tabular-nums text-[#d8b46a]">{gameRules.topSafeZonePx ?? 38}px</span>
              </div>
              <input
                id="safe-zone-range"
                type="range"
                min="12"
                max="140"
                step="2"
                value={gameRules.topSafeZonePx ?? 38}
                onChange={(e) =>
                  actions.updateGameRules({ topSafeZonePx: Number(e.target.value), layoutVersion: 2 })
                }
                className="w-full accent-[#d8b46a]"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-bold text-slate-200">
                <label htmlFor="brightness-range">Яскравість екрана</label>
                <span className="tabular-nums text-[#d8b46a]">
                  {gameRules.screenBrightnessPct ?? 88}%
                </span>
              </div>
              <input
                id="brightness-range"
                type="range"
                min="70"
                max="110"
                step="1"
                value={gameRules.screenBrightnessPct ?? 88}
                onChange={(e) =>
                  actions.updateGameRules({ screenBrightnessPct: Number(e.target.value) })
                }
                className="w-full accent-[#d8b46a]"
              />
            </div>

            <div className="space-y-2 rounded-xl border border-[#D4A64A]/35 bg-[#070B1A] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-extrabold text-[#F5DCA0]">
                  🎬 3D-Ведучий (Avaturn GLB + Резерв)
                </div>
                <button
                  type="button"
                  onClick={() =>
                    actions.updateGameRules({
                      bgMascotType: 'custom_glb',
                      hostScale: 1.0,
                      hostYawDeg: 0,
                      hostOffsetY: 0,
                      hostMicEnabled: true,
                      layoutVersion: 3,
                    })
                  }
                  className="rounded-lg border border-white/15 bg-[#0B1024] px-2 py-0.5 text-[9.5px] font-bold text-slate-300 transition hover:border-[#D4A64A]/60 hover:text-[#F5DCA0]"
                >
                  ↺ Скинути
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {BG_MASCOT_OPTIONS.map((opt) => {
                  const active = (gameRules.bgMascotType || 'custom_glb') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        actions.updateGameRules({ bgMascotType: opt.id, layoutVersion: 3 })
                      }
                      className={`rounded-xl border px-2 py-1.5 text-[10px] font-black transition ${
                        active
                          ? 'border-[#d8b46a] bg-[#d8b46a]/20 text-[#f6e2b3]'
                          : 'border-white/10 bg-[#0d152c] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    actions.updateGameRules({
                      mascotBubbleEnabled: !(gameRules.mascotBubbleEnabled !== false),
                      layoutVersion: 3,
                    })
                  }
                  className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-[10.5px] font-extrabold transition ${
                    gameRules.mascotBubbleEnabled !== false
                      ? 'border-[#d8b46a]/70 bg-[#d8b46a]/15 text-[#f6e2b3]'
                      : 'border-white/10 bg-[#0a0f1f] text-slate-400'
                  }`}
                >
                  <span>💬 Хмаринка</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                      gameRules.mascotBubbleEnabled !== false
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-slate-700/50 text-slate-300'
                    }`}
                  >
                    {gameRules.mascotBubbleEnabled !== false ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    actions.updateGameRules({
                      hostMicEnabled: !(gameRules.hostMicEnabled !== false),
                      layoutVersion: 3,
                    })
                  }
                  className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-[10.5px] font-extrabold transition ${
                    gameRules.hostMicEnabled !== false
                      ? 'border-[#d8b46a]/70 bg-[#d8b46a]/15 text-[#f6e2b3]'
                      : 'border-white/10 bg-[#0a0f1f] text-slate-400'
                  }`}
                >
                  <span>🎤 3D-мікрофон</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                      gameRules.hostMicEnabled !== false
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-slate-700/50 text-slate-300'
                    }`}
                  >
                    {gameRules.hostMicEnabled !== false ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-0.5 sm:grid-cols-3">
                <div>
                  <div className="flex justify-between text-[10px] font-bold text-slate-200">
                    <label htmlFor="host-scale-range">Масштаб</label>
                    <span className="tabular-nums text-[#d8b46a]">
                      {Number(gameRules.hostScale ?? 1.0).toFixed(2)}x
                    </span>
                  </div>
                  <input
                    id="host-scale-range"
                    type="range"
                    min="0.6"
                    max="1.8"
                    step="0.05"
                    value={gameRules.hostScale ?? 1.0}
                    onChange={(e) =>
                      actions.updateGameRules({ hostScale: Number(e.target.value) })
                    }
                    className="w-full accent-[#d8b46a]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] font-bold text-slate-200">
                    <label htmlFor="host-yaw-range">Поворот</label>
                    <span className="tabular-nums text-[#d8b46a]">
                      {gameRules.hostYawDeg ?? 0}°
                    </span>
                  </div>
                  <input
                    id="host-yaw-range"
                    type="range"
                    min="-60"
                    max="60"
                    step="2"
                    value={gameRules.hostYawDeg ?? 0}
                    onChange={(e) =>
                      actions.updateGameRules({ hostYawDeg: Number(e.target.value) })
                    }
                    className="w-full accent-[#d8b46a]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] font-bold text-slate-200">
                    <label htmlFor="host-offsety-range">Зсув Y</label>
                    <span className="tabular-nums text-[#d8b46a]">
                      {Number(gameRules.hostOffsetY ?? 0).toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="host-offsety-range"
                    type="range"
                    min="-0.5"
                    max="0.5"
                    step="0.02"
                    value={gameRules.hostOffsetY ?? 0}
                    onChange={(e) =>
                      actions.updateGameRules({ hostOffsetY: Number(e.target.value) })
                    }
                    className="w-full accent-[#d8b46a]"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold text-slate-400">
                  Швидкий тест анімацій ведучого на ефірі:
                </div>
                <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
                  {[
                    { id: 'talk', label: '🎤 Говорити' },
                    { id: 'dance', label: '🕺 Танець' },
                    { id: 'king', label: '👑 Король' },
                    { id: 'shock', label: '😱 Шок' },
                    { id: 'sceptic', label: '🤨 Брова' },
                    { id: 'walk', label: '🚶 Пройтись' },
                  ].map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => actions.triggerHostAction(btn.id)}
                      className="rounded-lg border border-[#D4A64A]/40 bg-[#0D1429] px-1.5 py-1.5 text-[10px] font-black text-[#F5DCA0] transition hover:border-[#F5DCA0] active:scale-95"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-bold text-slate-300">
                Режим зарахування літер
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'instant', label: '⚡ Миттєвий' },
                  { id: 'wave', label: '🌊 Хвиля' },
                  { id: 'auto', label: '🤖 Авто (<15 CPM)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => actions.updateGameRules({ letterScoringMode: opt.id })}
                    className={`rounded-xl border px-1.5 py-2 text-[10px] font-black transition ${
                      gameRules.letterScoringMode === opt.id
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                        : 'border-white/15 bg-[#050712] text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <label htmlFor="word-attempts-limit" className="mb-1 block font-bold text-slate-300">
                  Спроби слова / гравець
                </label>
                <select
                  id="word-attempts-limit"
                  value={gameRules.wordAttemptsLimit ?? 0}
                  onChange={(e) =>
                    actions.updateGameRules({ wordAttemptsLimit: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white"
                >
                  <option value="0">Безліміт</option>
                  <option value="1">1 спроба</option>
                  <option value="2">2 спроби</option>
                  <option value="3">3 спроби</option>
                  <option value="5">5 спроб</option>
                </select>
              </div>

              <div>
                <label htmlFor="letter-attempts-limit" className="mb-1 block font-bold text-slate-300">
                  Ліміт літер / раунд
                </label>
                <select
                  id="letter-attempts-limit"
                  value={gameRules.letterAttemptsLimit ?? 0}
                  onChange={(e) =>
                    actions.updateGameRules({ letterAttemptsLimit: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white"
                >
                  <option value="0">Безліміт</option>
                  <option value="3">3 літери</option>
                  <option value="5">5 літер</option>
                  <option value="10">10 літер</option>
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-bold text-slate-300">
                Кулдаун між літерами одного гравця
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 2, 5, 10].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => actions.updateGameRules({ letterCooldownSec: sec })}
                    className={`rounded-xl border px-2 py-1.5 text-[10.5px] font-black transition ${
                      Number(gameRules.letterCooldownSec ?? 2) === sec
                        ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                        : 'border-white/15 bg-[#050712] text-slate-300'
                    }`}
                  >
                    {sec}с
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-bold text-slate-200">
                <label htmlFor="wave-duration-range">Таймер хвилі літер (5с – 25с)</label>
                <span className="tabular-nums text-[#F5DCA0]">{gameRules.waveDurationSec ?? 12}с</span>
              </div>
              <input
                id="wave-duration-range"
                type="range"
                min="5"
                max="25"
                step="1"
                value={gameRules.waveDurationSec ?? 12}
                onChange={(e) => actions.updateGameRules({ waveDurationSec: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-bold text-slate-200">
                <label htmlFor="like-goal-range">Ціль Лайків для Народного Спіну</label>
                <span className="tabular-nums text-rose-300">
                  ❤️ {Number(gameRules.likeGoal ?? 10000).toLocaleString('uk-UA')}
                </span>
              </div>
              <input
                id="like-goal-range"
                type="range"
                min="1000"
                max="50000"
                step="500"
                value={gameRules.likeGoal ?? 10000}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  actions.updateGameRules({ likeGoal: val });
                }}
                className="w-full accent-rose-400"
              />
              <div className="mt-1 grid grid-cols-4 gap-1">
                {[1000, 5000, 10000, 25000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => actions.updateGameRules({ likeGoal: v })}
                    className={`rounded-lg border py-1 text-[9.5px] font-black ${
                      Number(gameRules.likeGoal ?? 10000) === v
                        ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                        : 'border-white/10 bg-[#050712] text-slate-400'
                    }`}
                  >
                    {v / 1000}k
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <label htmlFor="afk-timeout-select" className="mb-1 block font-bold text-slate-300">
                  AFK-виліт із рейтингу
                </label>
                <select
                  id="afk-timeout-select"
                  value={gameRules.afkTimeoutMinutes ?? 5}
                  onChange={(e) =>
                    actions.updateGameRules({ afkTimeoutMinutes: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white"
                >
                  <option value="2">Через 2 хв</option>
                  <option value="3">Через 3 хв</option>
                  <option value="5">Через 5 хв (стандарт)</option>
                  <option value="10">Через 10 хв</option>
                  <option value="0">Вимкнено</option>
                </select>
              </div>

              <label className="flex cursor-pointer items-center justify-between self-end rounded-xl border border-white/10 bg-[#050712]/75 px-2.5 py-2 font-bold text-slate-200">
                <span>Авто-меми</span>
                <input
                  type="checkbox"
                  role="switch"
                  switch=""
                  checked={gameRules.autoMemesEnabled !== false}
                  onChange={(e) =>
                    actions.updateGameRules({ autoMemesEnabled: e.target.checked })
                  }
                  className="h-4 w-7"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <label htmlFor="bomb-sec-select" className="mb-1 block font-bold text-slate-300">
                  💣 Бомба раунду
                </label>
                <select
                  id="bomb-sec-select"
                  value={gameRules.bombSeconds ?? 75}
                  onChange={(e) => actions.updateGameRules({ bombSeconds: Number(e.target.value) })}
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white"
                >
                  <option value="60">60 сек</option>
                  <option value="75">75 сек (стандарт)</option>
                  <option value="90">90 сек</option>
                  <option value="120">120 сек</option>
                  <option value="0">Вимкнено</option>
                </select>
              </div>

              <div>
                <label htmlFor="antisilence-select" className="mb-1 block font-bold text-slate-300">
                  ⏳ Анти-тиша (авто-літера)
                </label>
                <select
                  id="antisilence-select"
                  value={gameRules.antiSilenceSec ?? 18}
                  onChange={(e) => actions.updateGameRules({ antiSilenceSec: Number(e.target.value) })}
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white"
                >
                  <option value="12">12 сек</option>
                  <option value="18">18 сек (стандарт)</option>
                  <option value="25">25 сек</option>
                  <option value="0">Вимкнено</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10px]">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#050712]/75 px-2 py-2 font-bold text-slate-200">
                <span>🔥 Лихоманка</span>
                <input
                  type="checkbox"
                  role="switch"
                  switch=""
                  checked={gameRules.autoFeverEnabled !== false}
                  onChange={(e) =>
                    actions.updateGameRules({ autoFeverEnabled: e.target.checked })
                  }
                  className="h-4 w-7"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#050712]/75 px-2 py-2 font-bold text-slate-200">
                <span>🎬 6 Мемів</span>
                <input
                  type="checkbox"
                  role="switch"
                  switch=""
                  checked={gameRules.memeOverlaysEnabled !== false}
                  onChange={(e) =>
                    actions.updateGameRules({ memeOverlaysEnabled: e.target.checked })
                  }
                  className="h-4 w-7"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#050712]/75 px-2 py-2 font-bold text-slate-200">
                <span>👋 Вхід</span>
                <input
                  type="checkbox"
                  role="switch"
                  switch=""
                  checked={gameRules.memberWelcomeEnabled !== false}
                  onChange={(e) =>
                    actions.updateGameRules({ memberWelcomeEnabled: e.target.checked })
                  }
                  className="h-4 w-7"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#050712]/75 px-2.5 py-2 font-bold text-slate-200">
                <span>Авто-перехід раунду</span>
                <input
                  type="checkbox"
                  role="switch"
                  switch=""
                  checked={gameRules.autoNextRound !== false}
                  onChange={(e) => actions.updateGameRules({ autoNextRound: e.target.checked })}
                  className="h-4 w-7"
                />
              </label>

              <div>
                <select
                  aria-label="Затримка авто-переходу"
                  value={gameRules.autoNextDelaySec ?? 5}
                  onChange={(e) =>
                    actions.updateGameRules({ autoNextDelaySec: Number(e.target.value) })
                  }
                  disabled={gameRules.autoNextRound === false}
                  className="h-full w-full rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white disabled:opacity-45"
                >
                  <option value="3">Через 3 сек</option>
                  <option value="5">Через 5 сек</option>
                  <option value="8">Через 8 сек</option>
                </select>
              </div>
            </div>
          </div>

          {/* =======================================================
              🎁 4-TIER ПОДАРУНКИ, ОЧКИ ТА /vip КОД
             ======================================================= */}
          <div className="space-y-2.5 rounded-2xl border border-[#D4A64A]/45 bg-[#0B1024]/92 p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-score flex items-center gap-1.5 text-xs text-[#F5DCA0]">
                <Coins className="h-4 w-4" aria-hidden="true" />
                <span>🎁 ОЧКИ, 4-TIER ТА /vip</span>
              </h2>
              <button
                type="button"
                onClick={async () => {
                  const inv = await actions.createVipPin({
                    nickname: 'Король Чату',
                    giftName: 'Ручний VIP PIN',
                  });
                  if (inv?.pin) handleCopyVipLink(inv.pin);
                }}
                className="flex items-center gap-1 rounded-xl border border-[#D4A64A]/60 bg-amber-500/20 px-2.5 py-1 text-[10px] font-black text-amber-200 hover:bg-amber-500/30"
              >
                <KeyRound className="h-3 w-3" />
                <span>Створити VIP-код</span>
              </button>
            </div>

            {vipInvites.length > 0 && (
              <div className="space-y-1">
                {vipInvites.slice(0, 3).map((inv) => (
                  <div
                    key={inv.pin}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#D4A64A]/35 bg-amber-950/35 px-2.5 py-1.5 text-[10.5px]"
                  >
                    <span className="font-bold text-amber-200">
                      🔑 PIN: <strong className="font-score text-white">{inv.pin}</strong> ({inv.nickname})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyVipLink(inv.pin)}
                      className="rounded-lg bg-amber-400 px-2 py-0.5 text-[9.5px] font-black text-black"
                    >
                      {copiedVipPin === inv.pin ? 'Скопійовано ✓' : 'Копіювати /vip'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <label htmlFor="pts-per-letter" className="mb-1 block font-bold text-slate-300">
                  За літеру
                </label>
                <input
                  id="pts-per-letter"
                  type="number"
                  min="0"
                  max="5000"
                  step="5"
                  value={scoring.pointsPerLetter ?? 40}
                  onChange={(e) =>
                    actions.updateScoringSettings({ pointsPerLetter: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2 py-1.5 text-xs font-extrabold text-white"
                />
              </div>
              <div>
                <label htmlFor="pts-per-word" className="mb-1 block font-bold text-slate-300">
                  За слово
                </label>
                <input
                  id="pts-per-word"
                  type="number"
                  min="0"
                  max="25000"
                  step="25"
                  value={scoring.pointsPerWord ?? 250}
                  onChange={(e) =>
                    actions.updateScoringSettings({ pointsPerWord: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2 py-1.5 text-xs font-extrabold text-white"
                />
              </div>
              <div>
                <label htmlFor="pts-per-diamond" className="mb-1 block font-bold text-slate-300">
                  За 1🪙 бонус
                </label>
                <input
                  id="pts-per-diamond"
                  type="number"
                  min="0"
                  max="5000"
                  step="1"
                  value={scoring.pointsPerDiamond ?? 5}
                  onChange={(e) =>
                    actions.updateScoringSettings({ pointsPerDiamond: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2 py-1.5 text-xs font-extrabold text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[10.5px]">
              {giftTiers.map((tier, idx) => (
                <div
                  key={tier.tier}
                  className={`rounded-xl border p-2 space-y-1.5 ${
                    tier.enabled === false
                      ? 'border-white/10 bg-[#050712]/55 opacity-60'
                      : 'border-[#D4A64A]/25 bg-[#050712]/90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-black text-amber-200">
                      {tier.giftEmoji} Tier {tier.tier} · {tier.shortAction}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleGiftTierChange(idx, { enabled: tier.enabled === false })}
                      className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                        tier.enabled === false
                          ? 'border border-white/15 bg-white/5 text-slate-400'
                          : 'border border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                      }`}
                    >
                      {tier.enabled === false ? 'ВИМК' : 'УВІМК'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <select
                      aria-label={`Подарунок для Tier ${tier.tier}`}
                      value={
                        TIKTOK_GIFT_PRESETS.some(
                          (p) => p.giftName === tier.giftName && p.coins === tier.minCoins
                        )
                          ? `${tier.giftName}|${tier.minCoins}`
                          : '__custom__'
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__custom__') return;
                        const found = TIKTOK_GIFT_PRESETS.find(
                          (p) => `${p.giftName}|${p.coins}` === val
                        );
                        if (found) {
                          handleGiftTierChange(idx, {
                            minCoins: found.coins,
                            giftName: found.giftName,
                            giftEmoji: found.emoji,
                          });
                        }
                      }}
                      className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0b1124] px-1.5 py-1 text-[10px] font-bold text-white"
                    >
                      <option value="__custom__">
                        {tier.giftEmoji} {tier.giftName} (свій)
                      </option>
                      {TIKTOK_GIFT_PRESETS.map((p) => (
                        <option key={`${p.giftName}_${p.coins}`} value={`${p.giftName}|${p.coins}`}>
                          {p.emoji} {p.giftName} ({p.coins}🪙)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-slate-400">від</span>
                    <input
                      type="number"
                      min="1"
                      max="50000"
                      value={tier.minCoins}
                      onChange={(e) =>
                        handleGiftTierChange(idx, { minCoins: Number(e.target.value) })
                      }
                      aria-label={`Tier ${tier.tier} мін монет`}
                      className="w-16 rounded border border-white/15 bg-[#0b1124] px-1.5 py-0.5 text-[11px] font-black text-white"
                    />
                    <span className="text-slate-400">🪙</span>
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      step="50"
                      value={tier.points}
                      onChange={(e) =>
                        handleGiftTierChange(idx, { points: Number(e.target.value) })
                      }
                      aria-label={`Tier ${tier.tier} бали`}
                      className="w-20 rounded border border-white/15 bg-[#0b1124] px-1.5 py-0.5 text-[11px] font-black text-emerald-300"
                    />
                    <span className="text-[9.5px] font-bold text-emerald-300">б.</span>
                  </div>
                </div>
              ))}
            </div>

            <p className="rounded-lg border border-[#D4A64A]/20 bg-amber-950/30 px-2.5 py-1.5 text-[10.5px] font-bold text-amber-200">
              🚫 Подарунки &lt; {firstTier.minCoins}🪙 ігноруються. {firstTier.giftEmoji}{' '}
              {firstTier.giftName} ({firstTier.minCoins}🪙) дає одразу +{tier1PreviewPoints} б. і
              крутить барабан!
            </p>

            <div>
              <div className="mb-1 text-[11px] font-bold text-slate-300">Реакція на подарунок</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    actions.updateScoringSettings({ giftActionMode: 'points_banner_spin' })
                  }
                  className={`rounded-xl border px-2 py-2 text-[10px] font-black transition ${
                    (scoring.giftActionMode || 'points_banner_spin') === 'points_banner_spin'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                      : 'border-white/15 bg-[#050712] text-slate-300'
                  }`}
                >
                  🎡 Очки + Сповіщення + Спін
                </button>
                <button
                  type="button"
                  onClick={() =>
                    actions.updateScoringSettings({ giftActionMode: 'points_banner_only' })
                  }
                  className={`rounded-xl border px-2 py-2 text-[10px] font-black transition ${
                    scoring.giftActionMode === 'points_banner_only'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                      : 'border-white/15 bg-[#050712] text-slate-300'
                  }`}
                >
                  🎁 Тільки Очки + Сповіщення
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#050712]/75 px-3 py-2 text-[11px] font-bold text-slate-200">
              <span>Сповіщення про подарунки на екрані (/)</span>
              <input
                type="checkbox"
                role="switch"
                switch=""
                checked={scoring.giftAlertsEnabled !== false}
                onChange={(e) =>
                  actions.updateScoringSettings({ giftAlertsEnabled: e.target.checked })
                }
                className="h-4 w-7"
              />
            </label>
          </div>

          {/* Gemini API Key Card */}
          <div className="space-y-2 rounded-2xl border border-purple-400/45 bg-[#0B1024]/92 p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-score flex items-center gap-1.5 text-xs text-purple-300">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>GEMINI API KEY (ДЛЯ ШІ-СЛІВ І ПРОЖАРКИ)</span>
              </h2>
            </div>
            <p className="text-[10.5px] font-semibold text-slate-400">
              Модель: <span className="text-purple-200">gemini-helium</span>. Без ключа працює
              розумний локальний генератор із бази 312 слів.
            </p>
            <div className="flex gap-1.5">
              <input
                id="gemini-key-input"
                type="password"
                value={geminiInput}
                onChange={(e) => setGeminiInput(e.target.value)}
                placeholder="AIza..."
                aria-label="Gemini API Key"
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-semibold text-white"
              />
              <button
                type="button"
                onClick={handleVerifyGeminiKey}
                className="shrink-0 rounded-xl bg-purple-500 px-3 py-2 text-xs font-black text-white hover:bg-purple-400"
              >
                Перевірити ключ
              </button>
            </div>
            {keyVerifyStatus && (
              <p
                className={`text-[11px] font-bold ${
                  keyVerifyStatus.ok === true
                    ? 'text-emerald-300'
                    : keyVerifyStatus.ok === false
                      ? 'text-rose-400'
                      : 'text-[#F5DCA0]'
                }`}
              >
                {keyVerifyStatus.msg}
              </p>
            )}
          </div>

          {/* AI Director & Autopilot Configuration */}
          <div className="space-y-2.5 rounded-2xl border border-emerald-400/35 bg-[#0B1024]/92 p-3">
            <div className="font-score flex items-center gap-1.5 text-xs text-emerald-300">
              <Bot className="h-4 w-4" aria-hidden="true" />
              <span>ШІ-РЕЖИСЕР ТА АВТОПІЛОТ</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {AI_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => actions.setAiMode(m.id)}
                  className={`rounded-xl border px-2 py-2 text-[10px] font-black transition ${
                    aiMode === m.id
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-[#050712] text-slate-300'
                  }`}
                >
                  {m.icon} {m.short}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <label htmlFor="ai-h1-sec" className="mb-1 block font-bold text-slate-300">
                  П1 в Автопілоті через
                </label>
                <select
                  id="ai-h1-sec"
                  value={aiConfig.hint1AfterSec || 35}
                  onChange={(e) => actions.setAiConfig({ hint1AfterSec: Number(e.target.value) })}
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white"
                >
                  <option value="25">25 сек</option>
                  <option value="35">35 сек</option>
                  <option value="45">45 сек</option>
                </select>
              </div>
              <div>
                <label htmlFor="ai-h2-sec" className="mb-1 block font-bold text-slate-300">
                  П2 в Автопілоті через
                </label>
                <select
                  id="ai-h2-sec"
                  value={aiConfig.hint2AfterSec || 65}
                  onChange={(e) => actions.setAiConfig({ hint2AfterSec: Number(e.target.value) })}
                  className="w-full rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white"
                >
                  <option value="50">50 сек</option>
                  <option value="65">65 сек</option>
                  <option value="80">80 сек</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#050712]/75 px-2.5 py-2 font-bold text-slate-200">
                <span>Бліц кожен 5-й</span>
                <input
                  type="checkbox"
                  role="switch"
                  switch=""
                  checked={aiConfig.autoBlitzEvery5 !== false}
                  onChange={(e) => actions.setAiConfig({ autoBlitzEvery5: e.target.checked })}
                  className="h-4 w-7"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#050712]/75 px-2.5 py-2 font-bold text-slate-200">
                <span>Мем-літери (33)</span>
                <input
                  type="checkbox"
                  role="switch"
                  switch=""
                  checked={letterMemesEnabled}
                  onChange={(e) =>
                    actions.updateAudioSettings({ letterMemesEnabled: e.target.checked })
                  }
                  className="h-4 w-7"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {BOT_VOICE_PRESETS.map((vp) => (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => actions.updateAudioSettings({ botVoicePreset: vp.id })}
                  className={`rounded-xl border px-1.5 py-2 text-[9.5px] font-black transition ${
                    (settings?.botVoicePreset || 'announcer') === vp.id
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-[#050712] text-slate-300'
                  }`}
                >
                  {vp.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {BOT_QUICK_PHRASES.map((phrase, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => actions.speakBotText(phrase.text)}
                  className="rounded-xl border border-emerald-400/35 bg-[#0e1928] px-2.5 py-1.5 text-left text-[10px] font-bold text-emerald-200"
                >
                  🗣 {phrase.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4-Channel Audio Mixer + Music Presets */}
          <div className="space-y-2.5 rounded-2xl border border-[#D4A64A]/30 bg-[#0b1024] p-3">
            <div className="flex items-center justify-between">
              <span className="font-score text-xs text-[#F5DCA0]">🎚 МІКШЕР І МУЗИКА</span>
              <button
                type="button"
                onClick={async () => {
                  if (!audioUnlocked) await unlockStudioAudio();
                  setLocalMusicPreview((v) => !v);
                }}
                className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[10px] font-black ${
                  localMusicPreview
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/15 bg-[#121936] text-slate-300'
                }`}
              >
                <Headphones className="h-3 w-3" aria-hidden="true" />
                <span>{localMusicPreview ? 'Прев’ю: ON' : 'Слухати тут'}</span>
              </button>
            </div>

            {[
              { label: '🎵 Фонова музика', val: audioPrefs.musicVolume, fn: (v) => updateAudioPref('musicVolume', v) },
              { label: '🔊 Меми та 33 літери', val: audioPrefs.memeVolume, fn: (v) => setStudioSfxVolume(v) },
              { label: '🤖 AI-Бот диктор', val: audioPrefs.botVolume, fn: (v) => updateAudioPref('botVolume', v) },
              { label: '🎙️ Голос ведучого', val: audioPrefs.hostVolume, max: 1.5, fn: (v) => setHostMicVolume(Number(v)) },
            ].map((ch, idx) => (
              <div key={idx}>
                <div className="flex justify-between text-[11px] font-bold text-slate-200">
                  <span>{ch.label}</span>
                  <span className="tabular-nums text-[#F5DCA0]">{Math.round(ch.val * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={ch.max || 1}
                  step="0.05"
                  value={ch.val}
                  onChange={(e) => ch.fn(e.target.value)}
                  aria-label={ch.label}
                  className="w-full accent-amber-400"
                />
              </div>
            ))}

            <div className="grid grid-cols-2 gap-1.5">
              {MUSIC_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => actions.updateAudioSettings({ musicPreset: p.id })}
                  className={`rounded-xl border px-2 py-2 text-[10px] font-black transition ${
                    (settings?.musicPreset || 'auto') === p.id
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-[#050712] text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050712]/80 px-2.5 py-2 text-[11px]">
              <span className="truncate font-semibold text-slate-300">
                {customMusic ? `Свій трек: ${customMusic.name}` : 'Процедурний синтезатор (без АП)'}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <input
                  id="music-upload-input"
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    handleMusicUpload(f);
                  }}
                />
                <label
                  htmlFor="music-upload-input"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D4A64A]/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-black text-amber-200"
                >
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  <span>{customMusic ? 'Замінити MP3' : 'Свій MP3'}</span>
                </label>
                {customMusic && (
                  <button
                    type="button"
                    onClick={removeBgMusicFile}
                    aria-label="Видалити фоновий MP3"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-950/60 text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Connection Mode & TikTok LIVE */}
          <div className="space-y-2.5 rounded-2xl border border-[#D4A64A]/30 bg-[#0B1024]/92 p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-score flex items-center gap-1.5 text-xs text-[#F5DCA0]">
                <Wifi className="h-4 w-4" aria-hidden="true" />
                <span>RENDER І TIKTOK LIVE</span>
              </h2>
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="flex items-center gap-1 rounded-lg border border-[#D4A64A]/40 bg-[#121936] px-2.5 py-1 text-[10px] font-extrabold text-amber-200"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>{copiedLink ? 'Скопійовано!' : 'Лінк на /'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setModeInput('demo');
                  updateConnection('demo', backendInput);
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-black transition ${
                  modeInput === 'demo'
                    ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                    : 'border-white/15 bg-[#050712] text-slate-300'
                }`}
              >
                Demo-симулятор
              </button>
              <button
                type="button"
                onClick={() => setModeInput('live')}
                className={`rounded-xl border px-3 py-2 text-xs font-black transition ${
                  modeInput === 'live'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                    : 'border-white/15 bg-[#050712] text-slate-300'
                }`}
              >
                Реальний TikTok LIVE
              </button>
            </div>

            {modeInput === 'live' && (
              <div className="space-y-2 pt-1">
                <div className="flex gap-1.5">
                  <input
                    id="render-url-input"
                    type="url"
                    placeholder="https://bankrot-server.onrender.com"
                    value={backendInput}
                    onChange={(e) => setBackendInput(e.target.value)}
                    aria-label="Backend URL Render"
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-semibold text-white"
                  />
                  <button
                    type="button"
                    onClick={() => updateConnection('live', backendInput)}
                    className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black text-slate-950"
                  >
                    З’єднати
                  </button>
                </div>
                {socketError && <p className="text-[11px] font-bold text-rose-400">{socketError}</p>}

                <div className="flex gap-1.5 border-t border-white/10 pt-2">
                  <input
                    id="tiktok-username-input"
                    type="text"
                    placeholder="@tviy_kanal"
                    value={tiktokInput}
                    onChange={(e) => setTiktokInput(e.target.value)}
                    aria-label="TikTok username"
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-semibold text-white"
                  />
                  {isTikTokActive ? (
                    <button
                      type="button"
                      onClick={actions.disconnectTikTok}
                      className="rounded-xl border border-rose-500/60 bg-rose-950 px-3 py-2 text-xs font-black text-rose-200"
                    >
                      Стоп
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        actions.setSimulator(false, 5, 'normal');
                        actions.connectTikTok(tiktokInput);
                      }}
                      className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950"
                    >
                      LIVE Старт
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Demo Simulator Profiles & Test Buttons */}
          <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0B1024]/92 p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-score flex items-center gap-1.5 text-xs text-purple-300">
                <Sliders className="h-4 w-4" aria-hidden="true" />
                <span>ДЕМО-СИМУЛЯТОР РЕЖИМІВ</span>
              </h2>
              <button
                type="button"
                onClick={() =>
                  actions.setSimulator(
                    !gameState?.simStatus?.running,
                    gameState?.simStatus?.intensity || 5,
                    gameState?.simStatus?.profile || 'normal'
                  )
                }
                className={`rounded-xl border px-3 py-1 text-xs font-black ${
                  gameState?.simStatus?.running
                    ? 'border-rose-400/60 bg-rose-950/70 text-rose-200'
                    : 'border-emerald-400/60 bg-emerald-950/70 text-emerald-200'
                }`}
              >
                {gameState?.simStatus?.running ? 'Зупинити' : 'Запустити'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'quiet', label: '💤 Малий', intensity: 2 },
                { id: 'normal', label: '🟢 Норма', intensity: 5 },
                { id: 'crowd', label: '🔥 Натовп 500+', intensity: 10 },
              ].map((prof) => (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => actions.setSimulator(true, prof.intensity, prof.id)}
                  className={`rounded-xl border px-1.5 py-2 text-[10px] font-black transition ${
                    (gameState?.simStatus?.profile || 'normal') === prof.id
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-[#050712] text-slate-300'
                  }`}
                >
                  {prof.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {[
                { k: 'ignored1', label: `🚫 Дешевше ${firstTier.minCoins}🪙 (ігнор)` },
                ...giftTiers.map((t, idx) => ({
                  k: `tier${idx + 1}`,
                  label: `${t.giftEmoji} ${t.giftName} ${t.minCoins}🪙`,
                })),
                { k: 'like100', label: `⚡ 100% Лайків (${Number(gameRules.likeGoal ?? 10000).toLocaleString('uk-UA')})` },
                { k: 'blitz', label: '🚨 Бліц x2' },
                { k: 'win', label: '🏆 Вгадали слово' },
              ].map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => actions.triggerTestEvent(t.k)}
                  className="rounded-xl border border-white/15 bg-[#121936] px-2 py-2 text-left text-[10.5px] font-extrabold text-slate-100 hover:border-[#D4A64A]/50 active:scale-95"
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => actions.triggerDonateFever(45)}
                className="rounded-xl border border-fuchsia-400/60 bg-gradient-to-r from-amber-500/25 to-fuchsia-600/25 px-2 py-2 text-left text-[10.5px] font-black text-amber-100 hover:border-fuchsia-300 active:scale-95"
              >
                🔥 Донат-Лихоманка x2 (45с)
              </button>
            </div>

            <div className="space-y-1.5 border-t border-white/10 pt-2">
              <div className="text-[10.5px] font-bold text-slate-300">
                🎬 Мем-оверлей на гравця (ТОП-1 / Спінер)
              </div>
              <div className="grid grid-cols-3 gap-1">
                {MEME_OVERLAY_TYPES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => actions.triggerMemeOverlay({ memeId: m.id, force: true })}
                    className="rounded-xl border border-white/15 bg-[#121936] px-1.5 py-1.5 text-center text-[9.5px] font-black text-slate-100 hover:border-[#D4A64A]/55 active:scale-95"
                    title={m.subtitle}
                  >
                    {m.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-1.5 border-t border-white/10 pt-2">
              <select
                id="wheel-sector-test-select"
                aria-label="Сектор колеса для тесту"
                value={testSectorId}
                onChange={(e) => setTestSectorId(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#050712] px-2.5 py-2 text-xs font-bold text-white"
              >
                {WHEEL_SECTORS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => actions.triggerTestSector(testSectorId)}
                className="shrink-0 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 active:scale-95"
              >
                🎡 Тест сектора
              </button>
            </div>
          </div>

          {/* Custom Word from Donor & Studio Preferences */}
          <form
            onSubmit={handleCustomWordSubmit}
            className="space-y-2 rounded-2xl border border-[#D4A64A]/25 bg-[#0B1024]/92 p-3"
          >
            <h2 className="font-score flex items-center gap-1.5 text-xs text-[#F5DCA0]">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>ЗАГАДАТИ СЛОВО ВІД ДОНАТЕРА</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="СЛОВО (4-14 літер)"
                value={customForm.word}
                onChange={(e) => setCustomForm((f) => ({ ...f, word: e.target.value }))}
                aria-label="Власне слово"
                className="rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-black uppercase text-amber-200"
              />
              <input
                type="text"
                placeholder="@Донатер"
                value={customForm.donorName}
                onChange={(e) => setCustomForm((f) => ({ ...f, donorName: e.target.value }))}
                aria-label="Нік донатера"
                className="rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-semibold text-white"
              />
            </div>
            <input
              type="text"
              placeholder="Дотепна загадка"
              value={customForm.clue}
              onChange={(e) => setCustomForm((f) => ({ ...f, clue: e.target.value }))}
              aria-label="Текст загадки"
              className="w-full rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-semibold text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Підказка 1"
                value={customForm.hint1}
                onChange={(e) => setCustomForm((f) => ({ ...f, hint1: e.target.value }))}
                aria-label="Підказка 1"
                className="rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-semibold text-white"
              />
              <input
                type="text"
                placeholder="Підказка 2"
                value={customForm.hint2}
                onChange={(e) => setCustomForm((f) => ({ ...f, hint2: e.target.value }))}
                aria-label="Підказка 2"
                className="rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-semibold text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-[#F5DCA0] via-[#D4A64A] to-[#B68A3E] text-[#050712] px-3 py-2 text-xs font-black text-slate-950"
            >
              Запустити слово в ефір
            </button>
            {customWordMsg && (
              <p
                className={`text-[11px] font-bold ${
                  customWordMsg.type === 'ok' ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {customWordMsg.text}
              </p>
            )}
          </form>

          <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0B1024]/92 p-3">
            <div>
              <label htmlFor="cat-filter" className="mb-1 block text-xs font-bold text-slate-300">
                Категорія наступних раундів (312 слів)
              </label>
              <select
                id="cat-filter"
                value={round?.activeCategoryFilter || 'ALL'}
                onChange={(e) => actions.setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-bold text-white"
              >
                <option value="ALL">Усі 6 категорій (мікс 312 слів)</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="like-target-select" className="mb-1 block text-xs font-bold text-slate-300">
                Швидкий вибір Цілі Лайків
              </label>
              <select
                id="like-target-select"
                value={likeMeter?.target || 10000}
                onChange={(e) => actions.updateGameRules({ likeGoal: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/15 bg-[#050712] px-3 py-2 text-xs font-bold text-white"
              >
                <option value="1000">1 000 лайків</option>
                <option value="3000">3 000 лайків</option>
                <option value="5000">5 000 лайків</option>
                <option value="10000">10 000 лайків (стандарт)</option>
                <option value="25000">25 000 лайків</option>
                <option value="50000">50 000 лайків</option>
              </select>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#050712]/75 px-3 py-2">
              <label htmlFor="camera-slot-switch" className="text-xs font-bold text-slate-100">
                Місце під камеру ТТ (зсув верху)
              </label>
              <input
                id="camera-slot-switch"
                type="checkbox"
                role="switch"
                switch=""
                checked={Boolean(settings?.cameraSlotEnabled)}
                onChange={(e) => actions.setCameraSlot(e.target.checked)}
                className="h-5 w-9"
              />
            </div>

            <button
              type="button"
              onClick={actions.resetLeaderboard}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/45 bg-rose-950/50 px-3 py-2 text-xs font-black text-rose-200 hover:bg-rose-900/60"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Скинути ТОП-3 ефіру</span>
            </button>
          </div>
        </section>
      )}

      {/* =======================================================
          DIALOG 1: ШТОРКА МЕМ-САУНДБОРДУ (12 МЕМІВ + АЛФАВІТ 33)
         ======================================================= */}
      <dialog
        ref={memeSheetRef}
        className="meme-sheet"
        aria-labelledby="meme-sheet-title"
        onClick={handleBackdropLightDismiss(memeSheetRef, closeMemeSheet)}
      >
        <div className="flex max-h-[82dvh] flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3.5 py-2.5">
            <h2 id="meme-sheet-title" className="font-score text-xs tracking-wider text-[#F5DCA0]">
              🔊 МЕМ-СТУДІЯ ТА АЛФАВІТ 33
            </h2>
            <button
              type="button"
              onClick={closeMemeSheet}
              aria-label="Закрити меми"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[#121830] text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-1.5 px-3.5 pt-2.5">
            <button
              type="button"
              onClick={() => setMemeSheetTab('soundboard')}
              className={`font-score h-9 rounded-xl text-[10px] transition ${
                memeSheetTab === 'soundboard'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#0e152c] text-slate-300'
              }`}
            >
              Саундборд (12)
            </button>
            <button
              type="button"
              onClick={() => setMemeSheetTab('alphabet')}
              className={`font-score h-9 rounded-xl text-[10px] transition ${
                memeSheetTab === 'alphabet'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#0e152c] text-slate-300'
              }`}
            >
              Мем-алфавіт (33)
            </button>
          </div>

          {uploadStatus && (
            <div
              className={`mx-3.5 mt-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                uploadStatus.type === 'ok'
                  ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
                  : 'border-rose-500/60 bg-rose-950/70 text-rose-200'
              }`}
            >
              {uploadStatus.msg}
            </div>
          )}

          <div className="subtle-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5">
            {memeSheetTab === 'soundboard' ? (
              <div className="grid grid-cols-2 gap-2">
                {MEME_SLOTS.map((m) => {
                  const custom = customMemes[m.slot];
                  const inputId = `sheet-meme-upload-${m.slot}`;
                  return (
                    <div
                      key={m.slot}
                      className="flex flex-col justify-between rounded-2xl border border-[#D4A64A]/25 bg-[#0e152c] p-2"
                    >
                      <button
                        type="button"
                        onClick={() => actions.playMeme(m.slot)}
                        className="flex w-full items-center gap-2 rounded-xl bg-[#151e3e] px-2 py-2 text-left active:scale-95"
                      >
                        <span className="text-xl leading-none">{m.emoji}</span>
                        <span className="min-w-0 flex-1 truncate text-[11px] font-black text-slate-100">
                          {m.shortTitle}
                        </span>
                      </button>
                      <div className="mt-1.5 flex items-center justify-between gap-1 text-[9.5px]">
                        <span className="truncate font-semibold text-slate-400">
                          {custom ? custom.name : 'Синтезатор'}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <input
                            id={inputId}
                            type="file"
                            accept="audio/*,.mp3,.m4a,.wav,.ogg"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              handleMemeUpload(m.slot, f);
                            }}
                          />
                          <label
                            htmlFor={inputId}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#D4A64A]/40 bg-amber-500/15 px-1.5 py-0.5 font-extrabold text-amber-200"
                          >
                            <Upload className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>{custom ? 'Зам.' : 'MP3'}</span>
                          </label>
                          {custom && (
                            <button
                              type="button"
                              onClick={() => removeMemeFile(m.slot)}
                              aria-label={`Видалити MP3 слот ${m.slot}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded border border-rose-500/40 bg-rose-950/60 text-rose-300"
                            >
                              <Trash2 className="h-2.5 w-2.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {LETTER_MEMES_33.map((item) => {
                  const custom = letterMemes[item.letter];
                  const inputId = `sheet-letter-mp3-${item.letter}`;
                  return (
                    <div
                      key={item.letter}
                      className="flex flex-col justify-between rounded-xl border border-white/15 bg-[#0e152c] p-2"
                    >
                      <button
                        type="button"
                        onClick={() => actions.playLetterMeme(item.letter)}
                        className="flex items-center gap-1.5 rounded-lg bg-[#151e3e] px-2 py-1.5 text-left active:scale-95"
                      >
                        <span className="font-show grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-400/20 text-sm text-[#F5DCA0]">
                          {item.letter}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[10px] font-extrabold text-slate-100">
                          {item.memeTitle}
                        </span>
                      </button>
                      <div className="mt-1.5 flex items-center justify-between gap-1 text-[9.5px]">
                        <span className="truncate font-semibold text-slate-400">
                          {custom ? custom.name : 'Авто-синт'}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <input
                            id={inputId}
                            type="file"
                            accept="audio/*,.mp3,.m4a,.wav,.ogg"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              handleLetterMemeUpload(item.letter, f);
                            }}
                          />
                          <label
                            htmlFor={inputId}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#D4A64A]/40 bg-amber-500/15 px-1.5 py-0.5 font-extrabold text-amber-200"
                          >
                            <Upload className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>{custom ? 'Зам.' : 'MP3'}</span>
                          </label>
                          {custom && (
                            <button
                              type="button"
                              onClick={() => removeLetterMemeFile(item.letter)}
                              aria-label={`Видалити MP3 літери ${item.letter}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded border border-rose-500/40 bg-rose-950/60 text-rose-300"
                            >
                              <Trash2 className="h-2.5 w-2.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </dialog>

      {/* =======================================================
          DIALOG 2: ✨ ШІ-ГЕНЕРАТОР МЕМНИХ СЛІВ НА ЛЬОТУ
         ======================================================= */}
      <dialog
        ref={aiDialogRef}
        className="studio-dialog"
        aria-labelledby="ai-gen-title"
        onClick={handleBackdropLightDismiss(aiDialogRef, closeAiWordDialog)}
      >
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 id="ai-gen-title" className="font-score flex items-center gap-1.5 text-xs text-purple-300">
              <Sparkles className="h-4 w-4 text-[#F5DCA0]" aria-hidden="true" />
              <span>ШІ-ГЕНЕРАТОР СЛОВА (GEMINI / ЛОКАЛЬНО)</span>
            </h2>
            <button
              type="button"
              onClick={closeAiWordDialog}
              aria-label="Закрити генератор слів"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[#121830] text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={(e) => handleAiGenerateSubmit(e, false)} className="space-y-2">
            <div>
              <label htmlFor="ai-topic-input" className="mb-1 block text-[11px] font-bold text-slate-300">
                Тема від чату або донатера
              </label>
              <input
                id="ai-topic-input"
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="Напр.: Львівські трамваї, Brawl Stars, Поїздка до тещі…"
                className="w-full rounded-xl border border-white/15 bg-[#0B1024]/92 px-3 py-2 text-xs font-semibold text-white"
              />
            </div>
            <div>
              <label htmlFor="ai-donor-input" className="mb-1 block text-[11px] font-bold text-slate-300">
                Нік замовника (необов’язково)
              </label>
              <input
                id="ai-donor-input"
                type="text"
                value={aiDonor}
                onChange={(e) => setAiDonor(e.target.value)}
                placeholder="@Oleh_Top"
                className="w-full rounded-xl border border-white/15 bg-[#0B1024]/92 px-3 py-2 text-xs font-semibold text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="submit"
                disabled={aiGenerating}
                className="rounded-xl border border-purple-400/65 bg-purple-600/35 px-3 py-2 text-xs font-black text-purple-100 disabled:opacity-50"
              >
                {aiGenerating ? '⏳ Генерація…' : '✨ Згенерувати прев’ю'}
              </button>
              <button
                type="button"
                disabled={aiGenerating}
                onClick={(e) => handleAiGenerateSubmit(e, true)}
                className="rounded-xl bg-gradient-to-r from-[#F5DCA0] via-[#D4A64A] to-[#B68A3E] text-[#050712] px-3 py-2 text-xs font-black text-slate-950 disabled:opacity-50"
              >
                ⚡ Одразу в ефір!
              </button>
            </div>
          </form>

          {aiGenError && <p className="text-xs font-bold text-rose-400">{aiGenError}</p>}

          {aiPreview && (
            <div className="space-y-1.5 rounded-2xl border border-[#D4A64A]/45 bg-[#0b1228] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-score text-base text-[#F5DCA0]">{aiPreview.word}</span>
                <span className="rounded-full bg-purple-500/25 px-2 py-0.5 text-[9px] font-black text-purple-200">
                  {aiPreview.source === 'gemini' ? 'Gemini AI' : 'Smart DB'}
                </span>
              </div>
              <p className="font-bold text-slate-100">{aiPreview.clue}</p>
              <div className="text-[10.5px] text-emerald-300">💡 П1: {aiPreview.hint1}</div>
              <div className="text-[10.5px] text-amber-200">🔥 П2: {aiPreview.hint2}</div>
              {aiPreview.hostJoke && (
                <div className="text-[10.5px] italic text-slate-300">💬 {aiPreview.hostJoke}</div>
              )}
              <button
                type="button"
                onClick={handleLaunchAiPreview}
                className="mt-2 w-full rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
              >
                🚀 Поставити це слово в раунд
              </button>
            </div>
          )}
        </div>
      </dialog>

      {/* =======================================================
          DIALOG 3: ЖИВЕ 3D-ДЗЕРКАЛО ЕФІРУ (/?mirror=1 БЕЗ ЗВУКУ)
         ======================================================= */}
      <dialog
        ref={mirrorDialogRef}
        className="mirror-dialog"
        aria-labelledby="mirror-dialog-title"
        onClose={() => setShowMirrorModal(false)}
        onClick={handleBackdropLightDismiss(mirrorDialogRef, closeMirrorDialog)}
      >
        <div className="flex h-full flex-col bg-[#050712]">
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#D4A64A]/25 bg-[#080d1e] px-3">
            <h2
              id="mirror-dialog-title"
              className="font-score flex items-center gap-1.5 text-xs text-[#F5DCA0]"
            >
              <Monitor className="h-4 w-4" aria-hidden="true" />
              <span>ЖИВЕ 3D-ДЗЕРКАЛО (БЕЗ ЗВУКУ)</span>
            </h2>
            <button
              type="button"
              onClick={closeMirrorDialog}
              aria-label="Закрити 3D-дзеркало"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[#121830] text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="min-h-0 flex-1 bg-black">
            {showMirrorModal && (
              <iframe
                src={mirrorIframeUrl}
                title="Живе 3D-дзеркало трансляції без звуку"
                className="h-full w-full border-0"
              />
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
