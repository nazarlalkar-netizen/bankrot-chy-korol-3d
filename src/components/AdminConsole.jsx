import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Music,
  Bot,
  Monitor,
  Maximize2,
  SkipForward,
  Unlock,
  RotateCw,
  Package,
  Pause,
  Play,
  Check,
  Lightbulb,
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
} from 'lucide-react';
import { useGameBridge } from '../engine/useGameBridge.js';
import {
  MEME_SLOTS,
  LETTER_MEMES_33,
  ROAST_STAMPS,
  MUSIC_PRESETS,
  BOT_VOICE_PRESETS,
  BOT_QUICK_PHRASES,
  HOST_CHEATSHEET_PHRASES,
  resolveAvatarUrl,
} from '../data/gameConstants.js';
import { CATEGORIES } from '../data/words.js';

const QUICK_MEME_SLOTS = [1, 2, 3, 5].map(
  (s) => MEME_SLOTS.find((m) => m.slot === s) || MEME_SLOTS[0]
);

export default function AdminConsole() {
  const {
    conn,
    updateConnection,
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

  const [activeTab, setActiveTab] = useState('live'); // 'live' | 'memes' | 'settings'
  const [memesSubTab, setMemesSubTab] = useState('soundboard'); // 'soundboard' | 'alphabet' | 'audio'
  const [showLiveMonitor, setShowLiveMonitor] = useState(true);
  const [showMirrorModal, setShowMirrorModal] = useState(false);

  const [micMode, setMicMode] = useState('toggle'); // 'toggle' | 'ptt'
  const [voiceMeter, setVoiceMeter] = useState(0);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [botInput, setBotInput] = useState('');
  const [expandedChatId, setExpandedChatId] = useState(null);
  const [selectedStampId, setSelectedStampId] = useState('base');

  const [uploadStatus, setUploadStatus] = useState(null);

  // Settings tab inputs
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

  const sheetDialogRef = useRef(null);
  const mirrorDialogRef = useRef(null);

  useEffect(() => {
    setModeInput(conn.mode);
    setBackendInput(conn.backendUrl || '');
  }, [conn.mode, conn.backendUrl]);

  // Smooth VU meter animation inside Mic pill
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
    const dlg = sheetDialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  };

  const closeMemeSheet = () => {
    const dlg = sheetDialogRef.current;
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
    if (micMode === 'ptt') {
      await toggleHostMic(true);
    }
  };

  const handleMicPressEnd = () => {
    if (micMode === 'ptt' && micState.ready && micState.transmitting) {
      toggleHostMic(false);
    }
  };

  const handleMicClick = () => {
    if (micMode === 'toggle') {
      toggleHostMic();
    } else if (!micState.ready) {
      toggleHostMic(true);
    }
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
  const leaderboard = gameState?.leaderboard || [];
  const recentEvents = gameState?.recentEvents || [];
  const queueLength = gameState?.queueLength || 0;
  const activeEvent = gameState?.activeEvent;
  const maskedChars = round?.revealedLetters || [];
  const maskedWord = maskedChars.map((ch) => ch || '_').join(' ');

  const musicEnabled = settings?.musicEnabled !== false;
  const botEnabled = settings?.botEnabled !== false;
  const letterMemesEnabled = settings?.letterMemesEnabled !== false;

  const isLiveSocket = conn.mode === 'live';
  const isConnected = isLiveSocket ? socketStatus === 'connected' : true;
  const likePct = Math.min(
    100,
    Math.round(((likeMeter?.current || 0) / Math.max(1, likeMeter?.target || 150)) * 100)
  );

  const trafficPill =
    traffic?.mode === 'crowd'
      ? { cls: 'border-amber-400/70 bg-amber-950/80 text-amber-200', label: `🔥 НАТОВП · ${traffic.cpm}/хв` }
      : traffic?.mode === 'quiet'
        ? { cls: 'border-slate-500/50 bg-slate-900/85 text-slate-300', label: `💤 Тихо · ${traffic?.cpm || 0}/хв` }
        : { cls: 'border-emerald-400/50 bg-emerald-950/75 text-emerald-200', label: `🟢 Норм · ${traffic?.cpm || 0}/хв` };

  return (
    <div className="admin-root mx-auto flex h-[100dvh] w-full max-w-lg flex-col overflow-hidden bg-[#05070f] text-slate-100 select-none">
      {/* =======================================================
          1. COMPACT 1-ROW DIRECTOR TOP BAR (50px)
         ======================================================= */}
      <header className="flex h-[50px] shrink-0 items-center justify-between gap-1 border-b border-amber-400/25 bg-[#080d1e] px-2">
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
                ? 'border-emerald-300 bg-emerald-500 text-slate-950 shadow-[0_0_14px_rgba(0,245,160,0.45)]'
                : 'border-amber-400/35 bg-[#111831] text-slate-100'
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
              <MicOff className="relative z-10 h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
            )}
            <span className="font-tech relative z-10">МІК</span>
          </button>

          <button
            type="button"
            onClick={() => setMicMode((m) => (m === 'toggle' ? 'ptt' : 'toggle'))}
            aria-label="Режим мікрофона"
            className="h-9 rounded-full border border-white/15 bg-[#0e152c] px-1.5 text-[9.5px] font-extrabold text-slate-300"
          >
            {micMode === 'ptt' ? 'PTT' : 'ON'}
          </button>

          <button
            type="button"
            onClick={() => actions.updateAudioSettings({ musicEnabled: !musicEnabled })}
            aria-label="Перемкнути фонову музику"
            className={`grid h-9 w-9 place-items-center rounded-full border transition ${
              musicEnabled
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-[#0e152c] text-slate-500'
            }`}
            title="Музика ON/OFF"
          >
            <Music className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => actions.updateAudioSettings({ botEnabled: !botEnabled })}
            aria-label="Перемкнути AI-бота"
            className={`grid h-9 w-9 place-items-center rounded-full border transition ${
              botEnabled
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/15 bg-[#0e152c] text-slate-500'
            }`}
            title="AI Бот ON/OFF"
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {activeTab === 'live' && (
            <button
              type="button"
              onClick={() => setShowLiveMonitor((v) => !v)}
              aria-label="Показати або сховати живий монітор"
              className={`grid h-9 w-9 place-items-center rounded-full border transition ${
                showLiveMonitor
                  ? 'border-purple-400/70 bg-purple-500/20 text-purple-200'
                  : 'border-white/15 bg-[#0e152c] text-slate-400'
              }`}
              title="Живий монітор"
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Right: Tabs + Socket dot */}
        <nav aria-label="Розділи пульта" className="flex shrink-0 items-center gap-1">
          {[
            { id: 'live', label: 'ЕФІР' },
            { id: 'memes', label: 'МЕМИ' },
            { id: 'settings', label: 'СЕТІНГ' },
          ].map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`font-tech h-9 rounded-lg px-2 text-[10px] tracking-wider transition ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'bg-[#10172f] text-slate-300 hover:bg-[#172144]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
          <span
            title={isLiveSocket ? `Сервер: ${socketStatus}` : 'Demo-режим'}
            className={`ml-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${
              !isLiveSocket
                ? 'bg-purple-400'
                : isConnected
                  ? 'bg-emerald-400 shadow-[0_0_8px_#00f5a0]'
                  : 'bg-rose-500'
            }`}
          />
        </nav>
      </header>

      {/* =======================================================
          TAB 1: «ЕФІР» (COCKPIT БЕЗ ЗОВНІШНЬОГО СКРОЛУ)
         ======================================================= */}
      {activeTab === 'live' && (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* A. Collapsible Live Stream Monitor */}
          {showLiveMonitor && (
            <section
              aria-label="Живий монітор трансляції"
              className="shrink-0 border-b border-amber-400/20 bg-[#070b18] px-2.5 py-1.5"
            >
              <div className="mb-1 flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1">
                  <span className={`rounded-full border px-1.5 py-0.5 text-[9px] font-extrabold ${trafficPill.cls}`}>
                    {trafficPill.label}
                  </span>
                  {round?.blitzActive && (
                    <span className="font-tech rounded-full border border-rose-400/70 bg-rose-950 px-1.5 py-0.5 text-[9px] text-rose-200">
                      ⚡ БЛІЦ {round.blitzSecondsLeft}с
                    </span>
                  )}
                  {!round?.blitzActive && traffic?.hypeActive && (
                    <span className="font-tech rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-300">
                      🔥 x2 {traffic.hypeSecondsLeft}с
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={openMirrorDialog}
                  className="flex h-7 items-center gap-1 rounded-lg border border-amber-400/45 bg-[#121933] px-2 text-[9.5px] font-extrabold text-amber-200 hover:bg-[#192347]"
                >
                  <Maximize2 className="h-3 w-3" aria-hidden="true" />
                  <span>3D-дзеркало</span>
                </button>
              </div>

              {/* Mini synced viewer state */}
              <div className="grid grid-cols-12 items-center gap-1.5 rounded-xl border border-white/10 bg-[#0b1126] px-2 py-1 text-[10px]">
                <div className="col-span-7 min-w-0">
                  <div className="flex items-center gap-1 overflow-hidden">
                    <span className="font-tech truncate tracking-[0.14em] text-[10.5px] text-emerald-300">
                      {maskedWord}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[9px] text-slate-300">
                    <span>
                      🎡 {gameState?.currentSpinner?.nickname?.slice(0, 10) || '—'}
                      {activeEvent?.payload?.sector?.shortLabel
                        ? ` (${activeEvent.payload.sector.shortLabel})`
                        : ''}
                    </span>
                    <span className="text-rose-300">♥ {likePct}%</span>
                    <span>⏳ {letterWave?.secondsLeft ?? 15}с</span>
                  </div>
                </div>

                <div className="col-span-5 flex flex-col gap-0.5 border-l border-white/10 pl-2 text-[9px]">
                  {[0, 1, 2].map((i) => {
                    const p = leaderboard[i];
                    return (
                      <div key={i} className="flex items-center justify-between gap-1 truncate">
                        <span className="truncate font-bold text-slate-200">
                          {i === 0 ? '👑' : `#${i + 1}`} {p?.nickname || '—'}
                        </span>
                        <span className="font-tech tabular-nums shrink-0 text-amber-300">
                          {p?.score ?? 0}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* B. Compact Word Sufler Card + hostJoke */}
          <section
            aria-label="Суфлер ведучого"
            className="shrink-0 border-b border-amber-400/20 bg-gradient-to-b from-[#0b1126] to-[#070b18] px-2.5 py-2"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                  {round?.category || 'ШОУ'} #{round?.roundNumber || 1}
                </span>
                <span className="font-tech text-[10px] tracking-widest text-slate-300">
                  [{round?.wordLength || 0}]
                </span>
              </div>

              <div className="flex items-center gap-1">
                <span className="font-tech tabular-nums rounded bg-[#141c38] px-1.5 py-0.5 text-[9.5px] text-amber-200">
                  Ч:{queueLength}
                </span>
                <button
                  type="button"
                  onClick={actions.togglePause}
                  aria-label={letterWave?.paused ? 'Відновити таймер' : 'Пауза таймера'}
                  className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[9.5px] font-black ${
                    letterWave?.paused
                      ? 'border-rose-400/70 bg-rose-950/80 text-rose-200'
                      : 'border-white/15 bg-[#121933] text-slate-200'
                  }`}
                >
                  {letterWave?.paused ? (
                    <Play className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3 w-3 text-amber-300" aria-hidden="true" />
                  )}
                  <span>{letterWave?.secondsLeft ?? 15}с</span>
                </button>
              </div>
            </div>

            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <div className="font-tech truncate text-lg tracking-wider text-amber-300">
                {round?.wordSecret || '—'}
              </div>
              {round?.donorName && (
                <span className="shrink-0 text-[9.5px] font-extrabold text-purple-300">
                  від @{round.donorName}
                </span>
              )}
            </div>

            <p className="mt-0.5 line-clamp-2 text-[11px] font-bold leading-snug text-slate-100">
              {round?.clue}
            </p>

            {round?.hostJoke && (
              <p className="mt-0.5 truncate text-[10px] font-bold italic text-amber-200/90">
                💬 {round.hostJoke}
              </p>
            )}

            {/* Hints + Blitz button in one horizontal strip */}
            <div className="mt-1.5 grid grid-cols-12 gap-1">
              <button
                type="button"
                onClick={() => actions.revealHint(1)}
                className={`col-span-5 flex h-8 items-center justify-between gap-1 rounded-xl border px-2 text-left text-[10px] font-bold transition active:scale-[0.98] ${
                  round?.hint1Visible
                    ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200'
                    : 'border-amber-400/30 bg-[#111936] text-slate-200'
                }`}
              >
                <span className="truncate">П1: {round?.hint1 || '—'}</span>
                {round?.hint1Visible ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => actions.revealHint(2)}
                className={`col-span-5 flex h-8 items-center justify-between gap-1 rounded-xl border px-2 text-left text-[10px] font-bold transition active:scale-[0.98] ${
                  round?.hint2Visible
                    ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200'
                    : 'border-amber-400/30 bg-[#111936] text-slate-200'
                }`}
              >
                <span className="truncate">П2: {round?.hint2 || '—'}</span>
                {round?.hint2Visible ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={actions.triggerBlitz}
                title="Запустити Бліц-раунд (45с, x2 балів)"
                className={`col-span-2 flex h-8 items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-black transition active:scale-95 ${
                  round?.blitzActive
                    ? 'border-rose-400 bg-rose-600 text-white'
                    : 'border-rose-500/45 bg-rose-950/55 text-rose-200 hover:bg-rose-900/70'
                }`}
              >
                <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Бліц</span>
              </button>
            </div>
          </section>

          {/* C. Interactive Live Chat & Donations + Bot Say */}
          <section aria-label="Живий чат і донати" className="flex min-h-0 flex-1 flex-col bg-[#05070f]">
            <div className="shrink-0 space-y-1 border-b border-white/10 bg-[#080c1b] px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => setPhraseIdx((i) => (i + 1) % HOST_CHEATSHEET_PHRASES.length)}
                className="flex h-7 w-full items-center gap-1.5 rounded-lg border border-amber-400/25 bg-[#101730] px-2 text-left text-[10.5px] font-bold text-amber-100 hover:border-amber-400/60"
              >
                <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                <span className="truncate">{HOST_CHEATSHEET_PHRASES[phraseIdx]}</span>
              </button>

              <form onSubmit={handleBotSpeakSubmit} className="flex items-center gap-1">
                <input
                  id="bot-custom-say"
                  name="botCustomSay"
                  type="text"
                  value={botInput}
                  onChange={(e) => setBotInput(e.target.value)}
                  placeholder="🤖 Бот скаже вголос…"
                  aria-label="Текст для озвучення AI-ботом"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-white/15 bg-[#05070f] px-2.5 text-[11px] font-semibold text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 text-[10px] font-black text-emerald-200 hover:bg-emerald-500/30"
                >
                  <Send className="h-3 w-3" aria-hidden="true" />
                  <span>Сказати</span>
                </button>
              </form>
            </div>

            <div className="subtle-scroll min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2.5 py-1.5">
              {recentEvents.length === 0 ? (
                <div className="py-6 text-center text-xs font-semibold text-slate-500">
                  Очікуємо коментарі та подарунки з TikTok…
                </div>
              ) : (
                recentEvents.slice(0, 50).map((ev) => {
                  const isGift = ev.type === 'gift';
                  const isSystem = ev.type === 'system';
                  const isChat = ev.type === 'chat';
                  const isExpanded = isChat && expandedChatId === ev.id;

                  return (
                    <div
                      key={ev.id}
                      className={`rounded-xl border px-2 py-1 text-[11px] transition ${
                        isGift
                          ? 'border-amber-400/55 bg-gradient-to-r from-amber-950/80 to-[#141a33]'
                          : isSystem
                            ? 'border-emerald-400/35 bg-emerald-950/40'
                            : isExpanded
                              ? 'border-purple-400/60 bg-[#121936]'
                              : 'border-white/5 bg-[#0c1124]'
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
                            {isGift && <Gift className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />}
                            {isChat && (
                              <MessageSquare className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                            )}
                            <span
                              className={`truncate font-extrabold ${
                                isGift
                                  ? 'text-amber-300'
                                  : isSystem
                                    ? 'text-emerald-300'
                                    : 'text-slate-200'
                              }`}
                            >
                              {ev.nickname}
                            </span>
                          </div>
                          <div className="truncate text-[11px] font-semibold text-slate-300">
                            {ev.text}
                          </div>
                        </div>
                      </div>

                      {/* Tap chat item -> Roast to Screen buttons */}
                      {isExpanded && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-white/10 pt-1.5">
                          <div className="flex items-center gap-1">
                            {ROAST_STAMPS.map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => setSelectedStampId(st.id)}
                                className={`h-7 rounded-lg border px-1.5 text-[11px] ${
                                  selectedStampId === st.id
                                    ? 'border-amber-400 bg-amber-400/20'
                                    : 'border-white/15 bg-[#090d1e]'
                                }`}
                                title={st.label}
                              >
                                {st.emoji}
                              </button>
                            ))}
                          </div>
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
                            className="ml-auto h-7 rounded-lg border border-amber-400/55 bg-amber-500/20 px-2 text-[10px] font-black text-amber-200"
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
                                stampId: 'cringe',
                              });
                              setExpandedChatId(null);
                            }}
                            className="h-7 rounded-lg border border-rose-400/60 bg-rose-500/25 px-2 text-[10px] font-black text-rose-200"
                          >
                            🤡 Як Крінж
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* D. Sticky Thumb Dock */}
          <footer className="shrink-0 space-y-1.5 border-t border-amber-400/25 bg-[#080d1e] px-2.5 py-2">
            <div className="grid grid-cols-5 gap-1">
              {QUICK_MEME_SLOTS.map((m) => (
                <button
                  key={m.slot}
                  type="button"
                  onClick={() => actions.playMeme(m.slot)}
                  aria-label={m.title}
                  className="flex h-9 items-center justify-center gap-0.5 rounded-xl border border-amber-400/30 bg-[#101733] px-1 text-base transition hover:border-amber-400/70 active:scale-95"
                >
                  <span>{m.emoji}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={openMemeSheet}
                className="flex h-9 items-center justify-center gap-1 rounded-xl border border-purple-400/45 bg-purple-950/60 px-1.5 text-[10px] font-black text-purple-200 hover:bg-purple-900/70 active:scale-95"
              >
                <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>12</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={actions.nextRound}
                className="flex h-11 flex-col items-center justify-center rounded-xl border border-emerald-400/50 bg-emerald-950/60 text-emerald-200 transition active:scale-95"
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-black leading-none">Далі</span>
              </button>

              <button
                type="button"
                onClick={actions.revealLetter}
                className="flex h-11 flex-col items-center justify-center rounded-xl border border-amber-400/40 bg-[#111936] text-amber-200 transition active:scale-95"
              >
                <Unlock className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-black leading-none">Літера</span>
              </button>

              <button
                type="button"
                onClick={actions.manualSpin}
                className="flex h-11 flex-col items-center justify-center rounded-xl border border-amber-300 bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 shadow-md transition active:scale-95"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-black leading-none">Спін</span>
              </button>

              <button
                type="button"
                onClick={actions.triggerBlackBox}
                className="flex h-11 flex-col items-center justify-center rounded-xl border border-purple-400/55 bg-purple-950/65 text-purple-200 transition active:scale-95"
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-black leading-none">Скринька</span>
              </button>
            </div>
          </footer>
        </main>
      )}

      {/* =======================================================
          TAB 2: «МЕМИ» (12 САУНДБОРД | 33 АЛФАВІТ | МУЗИКА І БОТ)
         ======================================================= */}
      {activeTab === 'memes' && (
        <section
          aria-label="Меми, Алфавіт 33, Музика і AI Бот"
          className="subtle-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-3 pb-6"
        >
          {/* 3 Sub-tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#080d1e] p-1">
            {[
              { id: 'soundboard', label: 'Саундборд (12)' },
              { id: 'alphabet', label: 'Алфавіт (33)' },
              { id: 'audio', label: 'Музика і Бот' },
            ].map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setMemesSubTab(sub.id)}
                className={`font-tech h-9 rounded-lg px-1.5 text-[10px] transition ${
                  memesSubTab === sub.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {uploadStatus && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                uploadStatus.type === 'ok'
                  ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
                  : 'border-rose-500/60 bg-rose-950/70 text-rose-200'
              }`}
            >
              {uploadStatus.msg}
            </div>
          )}

          {/* SUB-TAB 1: 12 MEME SLOTS */}
          {memesSubTab === 'soundboard' && (
            <div className="grid grid-cols-2 gap-2">
              {MEME_SLOTS.map((m) => {
                const custom = customMemes[m.slot];
                const inputId = `meme-upload-${m.slot}`;
                return (
                  <div
                    key={m.slot}
                    className="flex flex-col justify-between rounded-2xl border border-amber-400/25 bg-[#0b1024] p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => actions.playMeme(m.slot)}
                      className="flex w-full items-center gap-2 rounded-xl bg-[#131b38] px-2.5 py-2 text-left transition hover:bg-[#192348] active:scale-95"
                    >
                      <span className="text-xl leading-none">{m.emoji}</span>
                      <span className="min-w-0 flex-1 truncate text-xs font-black text-slate-100">
                        {m.shortTitle}
                      </span>
                    </button>

                    <div className="mt-2 flex items-center justify-between gap-1 text-[10px]">
                      <span className="truncate font-semibold text-slate-400">
                        {custom ? `MP3: ${custom.name}` : 'Синтезатор'}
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
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1 font-extrabold text-amber-200 hover:bg-amber-500/25"
                        >
                          <Upload className="h-3 w-3" aria-hidden="true" />
                          <span>{custom ? 'Зам.' : 'MP3'}</span>
                        </label>
                        {custom && (
                          <button
                            type="button"
                            onClick={() => removeMemeFile(m.slot)}
                            aria-label={`Видалити MP3 слот ${m.slot}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-950/60 text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SUB-TAB 2: 33 LETTER MEME ALPHABET */}
          {memesSubTab === 'alphabet' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-2xl border border-amber-400/35 bg-[#0a1024] px-3 py-2.5">
                <label htmlFor="letter-memes-switch" className="text-xs font-extrabold text-slate-100">
                  Мем-літери при відкритті табло
                </label>
                <input
                  id="letter-memes-switch"
                  type="checkbox"
                  role="switch"
                  switch=""
                  checked={letterMemesEnabled}
                  onChange={(e) => actions.updateAudioSettings({ letterMemesEnabled: e.target.checked })}
                  className="h-5 w-9"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {LETTER_MEMES_33.map((item) => {
                  const custom = letterMemes[item.letter];
                  const inputId = `letter-mp3-${item.letter}`;
                  return (
                    <div
                      key={item.letter}
                      className="flex flex-col justify-between rounded-xl border border-white/15 bg-[#0b1126] p-2"
                    >
                      <button
                        type="button"
                        onClick={() => actions.playLetterMeme(item.letter)}
                        className="flex items-center gap-2 rounded-lg bg-[#121a36] px-2 py-1.5 text-left hover:bg-[#1a244a] active:scale-95"
                      >
                        <span className="font-show grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-400/20 text-sm text-amber-300">
                          {item.letter}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[10.5px] font-extrabold text-slate-100">
                          {item.memeTitle}
                        </span>
                      </button>

                      <div className="mt-1.5 flex items-center justify-between gap-1 text-[9.5px]">
                        <span className="truncate font-semibold text-slate-400">
                          {custom ? `MP3: ${custom.name}` : 'Авто-синт'}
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
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-extrabold text-amber-200"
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
            </div>
          )}

          {/* SUB-TAB 3: MUSIC + BOT + 4 VOLUME SLIDERS */}
          {memesSubTab === 'audio' && (
            <div className="space-y-3">
              {/* 4 Mix Volume Sliders */}
              <div className="space-y-2.5 rounded-2xl border border-amber-400/30 bg-[#0b1024] p-3">
                <div className="font-tech text-xs text-amber-300">🎚 МІКШЕР СТУДІЇ (4 КАНАЛИ)</div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-200">
                    <span>🎵 Фонова музика</span>
                    <span className="tabular-nums text-amber-300">{Math.round(audioPrefs.musicVolume * 100)}%</span>
                  </div>
                  <input
                    id="vol-music"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={audioPrefs.musicVolume}
                    onChange={(e) => updateAudioPref('musicVolume', e.target.value)}
                    aria-label="Гучність фонової музики"
                    className="w-full accent-amber-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-200">
                    <span>🔊 Мем-звуки та 33 літери</span>
                    <span className="tabular-nums text-amber-300">{Math.round(audioPrefs.memeVolume * 100)}%</span>
                  </div>
                  <input
                    id="vol-meme"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={audioPrefs.memeVolume}
                    onChange={(e) => setStudioSfxVolume(e.target.value)}
                    aria-label="Гучність мемів і ефектів"
                    className="w-full accent-amber-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-200">
                    <span>🤖 AI-Бот диктор</span>
                    <span className="tabular-nums text-emerald-300">{Math.round(audioPrefs.botVolume * 100)}%</span>
                  </div>
                  <input
                    id="vol-bot"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={audioPrefs.botVolume}
                    onChange={(e) => updateAudioPref('botVolume', e.target.value)}
                    aria-label="Гучність AI-бота"
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-200">
                    <span>🎙️ Голос ведучого</span>
                    <span className="tabular-nums text-emerald-300">{Math.round(audioPrefs.hostVolume * 100)}%</span>
                  </div>
                  <input
                    id="vol-host"
                    type="range"
                    min="0"
                    max="1.5"
                    step="0.05"
                    value={audioPrefs.hostVolume}
                    onChange={(e) => setHostMicVolume(Number(e.target.value))}
                    aria-label="Гучність голосу ведучого"
                    className="w-full accent-emerald-400"
                  />
                </div>
              </div>

              {/* Background Music Presets & Custom Track */}
              <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0a1024] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-tech text-xs text-amber-300">🎵 ФОНОВА МУЗИКА (AUTO-DUCKING)</span>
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

                <div className="grid grid-cols-2 gap-1.5">
                  {MUSIC_PRESETS.map((p) => {
                    const active = (settings?.musicPreset || 'auto') === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => actions.updateAudioSettings({ musicPreset: p.id })}
                        className={`rounded-xl border px-2 py-2 text-[10px] font-black transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-white/15 bg-[#05070f] text-slate-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#05070f]/80 px-2.5 py-2 text-[11px]">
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
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-black text-amber-200"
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

              {/* AI Bot Announcer Controls */}
              <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0a1024] p-3">
                <div className="font-tech text-xs text-emerald-300">🤖 ХАРАКТЕР І ПОДІЇ AI-БОТА (uk-UA)</div>

                <div className="grid grid-cols-3 gap-1.5">
                  {BOT_VOICE_PRESETS.map((vp) => {
                    const active = (settings?.botVoicePreset || 'announcer') === vp.id;
                    return (
                      <button
                        key={vp.id}
                        type="button"
                        onClick={() => actions.updateAudioSettings({ botVoicePreset: vp.id })}
                        className={`rounded-xl border px-2 py-2 text-[10px] font-black transition ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/15 bg-[#05070f] text-slate-300'
                        }`}
                      >
                        {vp.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { key: 'win', label: 'Перемога раунду' },
                    { key: 'gift', label: 'Оголошення донатів' },
                    { key: 'bankrupt', label: 'Підкол за Банкрот' },
                    { key: 'provoke', label: 'Заповнювати тишу' },
                  ].map((item) => {
                    const checked = settings?.botEvents?.[item.key] !== false;
                    return (
                      <label
                        key={item.key}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#05070f]/75 px-2.5 py-2 font-bold text-slate-200"
                      >
                        <span className="truncate">{item.label}</span>
                        <input
                          type="checkbox"
                          role="switch"
                          switch=""
                          checked={checked}
                          onChange={(e) =>
                            actions.updateAudioSettings({
                              botEvents: { [item.key]: e.target.checked },
                            })
                          }
                          className="h-4 w-7"
                        />
                      </label>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {BOT_QUICK_PHRASES.map((phrase, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => actions.speakBotText(phrase.text)}
                      className="rounded-xl border border-emerald-400/35 bg-[#0e1928] px-2.5 py-2 text-left text-[10.5px] font-bold text-emerald-200 hover:bg-emerald-950/60"
                    >
                      🗣 {phrase.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* =======================================================
          TAB 3: «СЕТІНГ» (ПІДКЛЮЧЕННЯ, СИМУЛЯТОР НАТОВП/МАЛИЙ, СЛОВО ДОНЕРА)
         ======================================================= */}
      {activeTab === 'settings' && (
        <section
          aria-label="Налаштування і підключення"
          className="subtle-scroll min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 pb-6"
        >
          {/* Connection Mode & Share */}
          <div className="space-y-2.5 rounded-2xl border border-amber-400/30 bg-[#0a1024] p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-tech flex items-center gap-1.5 text-xs text-amber-300">
                <Wifi className="h-4 w-4" aria-hidden="true" />
                <span>РЕЖИМ РОБОТИ ТА RENDER</span>
              </h2>
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-[#121936] px-2.5 py-1 text-[10px] font-extrabold text-amber-200"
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
                    : 'border-white/15 bg-[#05070f] text-slate-300'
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
                    : 'border-white/15 bg-[#05070f] text-slate-300'
                }`}
              >
                Реальний TikTok LIVE
              </button>
            </div>

            {modeInput === 'live' && (
              <div className="space-y-2 pt-1">
                <label htmlFor="render-url-input" className="block text-[11px] font-bold text-slate-300">
                  Backend URL (Render)
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="render-url-input"
                    name="backendUrl"
                    type="url"
                    placeholder="https://bankrot-server.onrender.com"
                    value={backendInput}
                    onChange={(e) => setBackendInput(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
                  />
                  <button
                    type="button"
                    onClick={() => updateConnection('live', backendInput)}
                    className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
                  >
                    З’єднати
                  </button>
                </div>

                {socketError && <p className="text-[11px] font-bold text-rose-400">{socketError}</p>}

                <div className="border-t border-white/10 pt-2">
                  <label htmlFor="tiktok-username-input" className="mb-1 block text-[11px] font-bold text-slate-300">
                    TikTok @username ведучого
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="tiktok-username-input"
                      name="tiktokUsername"
                      type="text"
                      placeholder="@tviy_kanal"
                      value={tiktokInput}
                      onChange={(e) => setTiktokInput(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
                    />
                    {gameState?.tiktokStatus?.connected ? (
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
                        onClick={() => actions.connectTikTok(tiktokInput)}
                        className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
                      >
                        LIVE Старт
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Demo Simulator + Quiet/Normal/Crowd Switch + 8 Tests */}
          <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0a1024] p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-tech flex items-center gap-1.5 text-xs text-purple-300">
                <Sliders className="h-4 w-4" aria-hidden="true" />
                <span>СИМУЛЯТОР РЕЖИМІВ ЕФІРУ</span>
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
                {gameState?.simStatus?.running ? 'Зупинити чат' : 'Запустити чат'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'quiet', label: '💤 Малий онлайн', intensity: 2 },
                { id: 'normal', label: '🟢 Нормальний', intensity: 5 },
                { id: 'crowd', label: '🔥 Натовп 500+', intensity: 10 },
              ].map((prof) => {
                const active = (gameState?.simStatus?.profile || 'normal') === prof.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => actions.setSimulator(true, prof.intensity, prof.id)}
                    className={`rounded-xl border px-1.5 py-2 text-[10px] font-black transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-[#05070f] text-slate-300'
                    }`}
                  >
                    {prof.label}
                  </button>
                );
              })}
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-300">
                <span>Швидкість потоку чату</span>
                <span className="tabular-nums text-amber-300">
                  {gameState?.simStatus?.intensity ?? 5}/10
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={gameState?.simStatus?.intensity ?? 5}
                onChange={(e) =>
                  actions.setSimulator(
                    Boolean(gameState?.simStatus?.running),
                    Number(e.target.value),
                    gameState?.simStatus?.profile || 'normal'
                  )
                }
                aria-label="Інтенсивність симулятора чату"
                className="w-full accent-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {[
                { k: 'rose', label: '🌹 Тест: Троянда' },
                { k: 'combo', label: '🔥 Комбо ×5 подарунків' },
                { k: 'box', label: '📦 Тест: Чорна скринька' },
                { k: 'sniper', label: '🎯 Тест: Снайпер-удар' },
                { k: 'galaxy', label: '👑 Галактика (Король)' },
                { k: 'like100', label: '⚡ 100% Заряд Лайків' },
                { k: 'blitz', label: '🚨 Запустити Бліц x2' },
                { k: 'win', label: '🏆 Тест: Вгадали слово' },
              ].map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => actions.triggerTestEvent(t.k)}
                  className="rounded-xl border border-white/15 bg-[#121936] px-2.5 py-2 text-left text-[11px] font-extrabold text-slate-100 hover:border-amber-400/50 active:scale-95"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Word from Donor */}
          <form
            onSubmit={handleCustomWordSubmit}
            className="space-y-2 rounded-2xl border border-amber-400/25 bg-[#0a1024] p-3"
          >
            <h2 className="font-tech flex items-center gap-1.5 text-xs text-amber-300">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>ЗАГАДАТИ СЛОВО ВІД ДОНАТЕРА</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                id="cw-word"
                name="word"
                type="text"
                aria-label="Слово (4-14 літер)"
                placeholder="СЛОВО (4-14 літер)"
                value={customForm.word}
                onChange={(e) => setCustomForm((f) => ({ ...f, word: e.target.value }))}
                className="rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-black uppercase text-amber-200"
              />
              <input
                id="cw-donor"
                name="donorName"
                type="text"
                aria-label="Нік донатера"
                placeholder="@Донатер"
                value={customForm.donorName}
                onChange={(e) => setCustomForm((f) => ({ ...f, donorName: e.target.value }))}
                className="rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
              />
            </div>
            <input
              id="cw-clue"
              name="clue"
              type="text"
              aria-label="Загадка"
              placeholder="Дотепна загадка (1–2 речення)"
              value={customForm.clue}
              onChange={(e) => setCustomForm((f) => ({ ...f, clue: e.target.value }))}
              className="w-full rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                id="cw-hint1"
                name="hint1"
                type="text"
                aria-label="Підказка 1"
                placeholder="Підказка 1"
                value={customForm.hint1}
                onChange={(e) => setCustomForm((f) => ({ ...f, hint1: e.target.value }))}
                className="rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
              />
              <input
                id="cw-hint2"
                name="hint2"
                type="text"
                aria-label="Підказка 2"
                placeholder="Підказка 2"
                value={customForm.hint2}
                onChange={(e) => setCustomForm((f) => ({ ...f, hint2: e.target.value }))}
                className="rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
              />
            </div>
            <input
              id="cw-joke"
              name="hostJoke"
              type="text"
              aria-label="Жарт для ведучого"
              placeholder="💬 Жарт-підводка для ведучого (необов’язково)"
              value={customForm.hostJoke}
              onChange={(e) => setCustomForm((f) => ({ ...f, hostJoke: e.target.value }))}
              className="w-full rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-3 py-2 text-xs font-black text-slate-950 hover:from-amber-300 hover:to-amber-400"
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

          {/* Studio Preferences: Category, Like Target, Camera Slot & Reset */}
          <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0a1024] p-3">
            <div>
              <label htmlFor="cat-filter" className="mb-1 block text-xs font-bold text-slate-300">
                Категорія наступних раундів (312 слів)
              </label>
              <select
                id="cat-filter"
                value={round?.activeCategoryFilter || 'ALL'}
                onChange={(e) => actions.setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-bold text-white"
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
                Ціль Шкали Лайків (⚡ Заряд)
              </label>
              <select
                id="like-target-select"
                value={likeMeter?.customTarget || 'AUTO'}
                onChange={(e) => actions.setLikeTarget(e.target.value === 'AUTO' ? null : Number(e.target.value))}
                className="w-full rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-bold text-white"
              >
                <option value="AUTO">Адаптивна (150 тихо / 500 норм / 1000 натовп)</option>
                <option value="150">Фіксована: 150 лайків</option>
                <option value="500">Фіксована: 500 лайків</option>
                <option value="1000">Фіксована: 1000 лайків</option>
                <option value="1500">Фіксована: 1500 лайків</option>
              </select>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#05070f]/75 px-3 py-2">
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
          TOP-LAYER NATIVE DIALOG 1: ШВИДКА ШТОРКА «ВСІ 12 МЕМІВ»
         ======================================================= */}
      <dialog
        ref={sheetDialogRef}
        className="meme-sheet"
        aria-labelledby="meme-sheet-title"
        onClick={handleBackdropLightDismiss(sheetDialogRef, closeMemeSheet)}
      >
        <div className="max-h-[76dvh] overflow-y-auto overscroll-contain p-3.5 pb-5">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="meme-sheet-title"
              className="font-tech text-xs tracking-wider text-amber-300"
            >
              🔊 УСІ 12 МЕМІВ СТУДІЇ
            </h2>
            <button
              type="button"
              onClick={closeMemeSheet}
              aria-label="Закрити панель мемів"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[#121830] text-slate-200 hover:border-amber-400/50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {MEME_SLOTS.map((m) => {
              const hasCustom = Boolean(customMemes[m.slot]);
              return (
                <button
                  key={m.slot}
                  type="button"
                  onClick={() => actions.playMeme(m.slot)}
                  className="flex flex-col items-center justify-center rounded-xl border border-amber-400/25 bg-[#0e152c] px-2 py-2.5 text-center transition hover:border-amber-400/65 active:scale-95"
                >
                  <span className="text-xl leading-none">{m.emoji}</span>
                  <span className="mt-1 line-clamp-1 text-[10px] font-black text-slate-100">
                    {m.shortTitle}
                  </span>
                  {hasCustom && (
                    <span className="mt-0.5 rounded bg-emerald-500/20 px-1 text-[8px] font-extrabold text-emerald-300">
                      MP3
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </dialog>

      {/* =======================================================
          TOP-LAYER NATIVE DIALOG 2: «ЖИВЕ 3D-ДЗЕРКАЛО» (МУТОВАНИЙ IFRAME /)
         ======================================================= */}
      <dialog
        ref={mirrorDialogRef}
        className="mirror-dialog"
        aria-labelledby="mirror-dialog-title"
        onClose={() => setShowMirrorModal(false)}
        onClick={handleBackdropLightDismiss(mirrorDialogRef, closeMirrorDialog)}
      >
        <div className="flex h-full flex-col bg-[#05070f]">
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-amber-400/25 bg-[#080d1e] px-3">
            <h2
              id="mirror-dialog-title"
              className="font-tech flex items-center gap-1.5 text-xs text-amber-300"
            >
              <Monitor className="h-4 w-4" aria-hidden="true" />
              <span>ЖИВЕ 3D-ДЗЕРКАЛО ЕФІРУ (БЕЗ ЗВУКУ)</span>
            </h2>
            <button
              type="button"
              onClick={closeMirrorDialog}
              aria-label="Закрити 3D-дзеркало"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-[#121830] text-slate-200 hover:border-amber-400/50"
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
