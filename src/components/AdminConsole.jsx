import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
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
  WifiOff,
  Sliders,
  PlusCircle,
  Copy,
  X,
  ArrowUpRight,
  Gift,
  MessageSquare,
} from 'lucide-react';
import { useGameBridge } from '../engine/useGameBridge.js';
import {
  MEME_SLOTS,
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
    hostVoiceLevelRef,
    micState,
    customMemes,
    uploadMemeFile,
    removeMemeFile,
    toggleHostMic,
    setHostMicVolume,
    setStudioSfxVolume,
    actions,
  } = useGameBridge('admin');

  const [activeTab, setActiveTab] = useState('live'); // 'live' | 'memes' | 'settings'
  const [micMode, setMicMode] = useState('toggle'); // 'toggle' | 'ptt'
  const [micVol, setMicVol] = useState(1.0);
  const [sfxVol, setSfxVol] = useState(0.78);
  const [voiceMeter, setVoiceMeter] = useState(0);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [showAllMemesSheet, setShowAllMemesSheet] = useState(false);

  // MP3 upload state
  const [uploadStatus, setUploadStatus] = useState(null); // { type: 'ok'|'err', msg }

  // Tab 3 (Settings / Connect / Custom Word)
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
  });
  const [customWordMsg, setCustomWordMsg] = useState(null);

  const sheetDialogRef = useRef(null);

  useEffect(() => {
    setModeInput(conn.mode);
    setBackendInput(conn.backendUrl || '');
  }, [conn.mode, conn.backendUrl]);

  // Smooth VU meter bar animation inside the Mic pill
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
    setShowAllMemesSheet(true);
    const dlg = sheetDialogRef.current;
    if (dlg && !dlg.open) {
      dlg.showModal();
    }
  };

  const closeMemeSheet = () => {
    const dlg = sheetDialogRef.current;
    if (dlg?.open) {
      dlg.close();
    }
    setShowAllMemesSheet(false);
  };

  const handleMicPressStart = async () => {
    if (micMode === 'ptt') {
      if (!micState.ready) {
        await toggleHostMic(true);
      } else {
        await toggleHostMic(true);
      }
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
      setUploadStatus({
        type: 'ok',
        msg: `Слот #${slot}: завантажено «${saved.name}»`,
      });
    } catch (err) {
      setUploadStatus({
        type: 'err',
        msg: err?.message || 'Не вдалося завантажити файл',
      });
    }
  };

  const handleCustomWordSubmit = (e) => {
    e.preventDefault();
    const ok = actions.setCustomWord(customForm);
    if (ok) {
      setCustomWordMsg({ type: 'ok', text: 'Власне слово запущено в ефір!' });
      setCustomForm({ word: '', donorName: '', clue: '', hint1: '', hint2: '' });
    } else {
      setCustomWordMsg({
        type: 'err',
        text: 'Введи від 4 до 14 українських літер без цифр.',
      });
    }
  };

  const shareBroadcastUrl =
    typeof window !== 'undefined'
      ? conn.mode === 'live' && conn.backendUrl
        ? `${window.location.origin}/?server=${encodeURIComponent(conn.backendUrl)}`
        : `${window.location.origin}/`
      : '/';

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard?.writeText(shareBroadcastUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const round = gameState?.round;
  const letterWave = gameState?.letterWave;
  const recentEvents = gameState?.recentEvents || [];
  const queueLength = gameState?.queueLength || 0;
  const maskedWord = (round?.revealedLetters || []).map((ch) => ch || '_').join(' ');

  const isLiveSocket = conn.mode === 'live';
  const isConnected = isLiveSocket ? socketStatus === 'connected' : true;

  return (
    <div className="admin-root mx-auto flex h-[100dvh] w-full max-w-lg flex-col overflow-hidden bg-[#05070f] text-slate-100 select-none">
      {/* =======================================================
          1. SUPER-COMPACT TOP BAR (52px)
         ======================================================= */}
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-amber-400/25 bg-[#080d1e] px-2.5">
        {/* Left: Mic Pill + ON/PTT toggle */}
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleMicClick}
            onPointerDown={handleMicPressStart}
            onPointerUp={handleMicPressEnd}
            onPointerCancel={handleMicPressEnd}
            onPointerLeave={handleMicPressEnd}
            className={`relative flex h-9 items-center gap-1.5 overflow-hidden rounded-full border px-3 text-xs font-black tracking-wide transition active:scale-95 ${
              micState.transmitting
                ? 'border-emerald-300 bg-emerald-500 text-slate-950 shadow-[0_0_16px_rgba(0,245,160,0.45)]'
                : 'border-amber-400/35 bg-[#111831] text-slate-100 hover:border-amber-400/65'
            }`}
            aria-pressed={micState.transmitting}
            title={micMode === 'ptt' ? 'Утримуй, щоб говорити' : 'Натисни ON / OFF'}
          >
            {micState.transmitting && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 bg-white/30 transition-[width] duration-75"
                style={{ width: `${Math.round(Math.min(1, voiceMeter) * 100)}%` }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1">
              {micState.transmitting ? (
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <MicOff className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              )}
              <span>МІК</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextMode = micMode === 'toggle' ? 'ptt' : 'toggle';
              setMicMode(nextMode);
              if (nextMode === 'ptt' && micState.transmitting) {
                toggleHostMic(false);
              }
            }}
            className="flex h-8 items-center rounded-lg border border-white/15 bg-[#0d1326] px-2 text-[10px] font-extrabold text-amber-300 hover:border-amber-400/45"
            aria-label="Режим мікрофона"
          >
            {micMode === 'toggle' ? 'ON/OFF' : 'PTT'}
          </button>
        </div>

        {/* Right: 3 Compact Tabs + Connection Status */}
        <div className="flex items-center gap-1.5">
          <nav
            role="tablist"
            aria-label="Розділи пульта"
            className="flex rounded-xl border border-amber-400/20 bg-[#05070f] p-0.5"
          >
            {[
              { id: 'live', label: 'ЕФІР' },
              { id: 'memes', label: 'МЕМИ' },
              { id: 'settings', label: 'СЕТІНГ' },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-black tracking-wide transition ${
                    active
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-amber-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <span
            className={`flex h-7 items-center gap-1 rounded-full border px-2 text-[9px] font-black ${
              isLiveSocket
                ? isConnected
                  ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                  : 'border-rose-400/50 bg-rose-950/60 text-rose-300'
                : 'border-amber-400/35 bg-amber-950/40 text-amber-300'
            }`}
          >
            {isLiveSocket ? (
              isConnected ? (
                <Wifi className="h-2.5 w-2.5" aria-hidden="true" />
              ) : (
                <WifiOff className="h-2.5 w-2.5" aria-hidden="true" />
              )
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
            )}
            <span>{isLiveSocket ? (isConnected ? 'LIVE' : 'ERR') : 'DEMO'}</span>
          </span>
        </div>
      </header>

      {micState.error && (
        <div className="shrink-0 border-b border-rose-500/35 bg-rose-950/70 px-3 py-1 text-[11px] font-bold text-rose-200">
          ⚠️ Мікрофон: {micState.error}
        </div>
      )}

      {/* =======================================================
          TAB 1: «ЕФІР» (ZERO PAGE SCROLL COCKPIT)
         ======================================================= */}
      {activeTab === 'live' && (
        <main
          role="tabpanel"
          aria-labelledby="tab-live"
          className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden p-2"
        >
          {/* 2. COMPACT WORD CARD (Fixed compact <=28% viewport height) */}
          <section
            aria-label="Секретне слово"
            className="luxury-gold-card shrink-0 rounded-2xl px-3 py-2"
          >
            {/* Meta row: round, category, queue, pause */}
            <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-bold">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="font-display rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                  #{round?.roundNumber || 1}
                </span>
                <span className="truncate text-slate-300">{round?.category || 'УКР ЖИЗА 100%'}</span>
                {queueLength > 0 && (
                  <span className="font-display tabular-nums shrink-0 rounded-md bg-purple-500/25 px-1.5 py-0.5 text-[9px] font-black text-purple-200">
                    Черга {queueLength}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={actions.togglePause}
                className={`flex h-6 items-center gap-1 rounded-md border px-2 text-[10px] font-black ${
                  letterWave?.paused
                    ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                    : 'border-white/15 bg-[#121933] text-slate-200'
                }`}
              >
                {letterWave?.paused ? (
                  <>
                    <Play className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>Пуск ({letterWave?.secondsLeft ?? 0}с)</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-2.5 w-2.5" aria-hidden="true" />
                    <span className="tabular-nums">{letterWave?.secondsLeft ?? 15}с</span>
                  </>
                )}
              </button>
            </div>

            {/* Big Golden Secret Word + Open Letters Mask */}
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <div className="font-display text-lg font-black tracking-wide text-amber-300 sm:text-xl">
                {round?.wordSecret || '—'}
              </div>
              <div className="font-display tabular-nums text-[11px] font-extrabold tracking-[0.14em] text-emerald-300">
                {maskedWord}
              </div>
            </div>

            {/* Compact 2-line Clue */}
            <p className="mt-0.5 line-clamp-2 text-[12px] font-semibold leading-snug text-slate-200">
              {round?.clue}
            </p>

            {/* Single Row: Direct Send Hint 1 & Hint 2 */}
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => actions.revealHint(1)}
                className={`flex h-9 items-center justify-between gap-1 rounded-xl border px-2.5 text-left text-[11px] font-extrabold transition active:scale-[0.98] ${
                  round?.hint1Visible
                    ? 'border-emerald-400/60 bg-emerald-950/75 text-emerald-200'
                    : 'border-amber-400/30 bg-[#101730] text-slate-100 hover:border-amber-400/60'
                }`}
                title={round?.hint1}
              >
                <span className="truncate">П1: {round?.hint1}</span>
                {round?.hint1Visible ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => actions.revealHint(2)}
                className={`flex h-9 items-center justify-between gap-1 rounded-xl border px-2.5 text-left text-[11px] font-extrabold transition active:scale-[0.98] ${
                  round?.hint2Visible
                    ? 'border-emerald-400/60 bg-emerald-950/75 text-emerald-200'
                    : 'border-amber-400/30 bg-[#101730] text-slate-100 hover:border-amber-400/60'
                }`}
                title={round?.hint2}
              >
                <span className="truncate">П2: {round?.hint2}</span>
                {round?.hint2Visible ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                )}
              </button>
            </div>
          </section>

          {/* 3. FLEXIBLE MIDDLE ZONE: CHEATSHEET ROTATOR + ALWAYS-VISIBLE LIVE CHAT & GIFTS */}
          <section
            aria-label="Живий чат і подарунки"
            className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-amber-400/20 bg-[#080d1e]/95"
          >
            {/* 1-Line Tap Rotator Button: «💡 Закинути фразу в ефір» */}
            <button
              type="button"
              onClick={() => setPhraseIdx((i) => (i + 1) % HOST_CHEATSHEET_PHRASES.length)}
              className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-400/15 bg-[#0f162e] px-3 py-1.5 text-left transition hover:bg-[#141d3c] active:bg-[#19244a]"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span className="truncate text-[11px] font-bold text-amber-100">
                  {HOST_CHEATSHEET_PHRASES[phraseIdx]}
                </span>
              </span>
              <span className="shrink-0 rounded-md border border-amber-400/35 bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                Ідея ↻
              </span>
            </button>

            {/* Scrolling Live Events & Chat Feed */}
            <div className="subtle-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
              {recentEvents.length === 0 ? (
                <div className="grid h-full place-items-center text-center text-xs font-semibold text-slate-400">
                  <span>Очікуємо коментарі й подарунки з TikTok LIVE…</span>
                </div>
              ) : (
                recentEvents.map((ev) => {
                  const isGift = ev.type === 'gift';
                  const isSys = ev.type === 'system';
                  return (
                    <div
                      key={ev.id}
                      className={`flex items-start gap-2 rounded-xl border px-2.5 py-1.5 text-[12px] leading-snug ${
                        isGift
                          ? 'border-amber-400/55 bg-gradient-to-r from-amber-950/75 to-[#151026] text-amber-100 shadow-sm'
                          : isSys
                            ? 'border-emerald-400/35 bg-emerald-950/45 text-emerald-100'
                            : 'border-white/10 bg-[#0d1328]/90 text-slate-200'
                      }`}
                    >
                      {ev.avatar ? (
                        <img
                          src={resolveAvatarUrl(ev.avatar, conn.backendUrl)}
                          alt=""
                          className="mt-0.5 h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-amber-400/40"
                        />
                      ) : (
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-amber-400/20 text-amber-300">
                          {isGift ? (
                            <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="mr-1.5 font-extrabold text-amber-300">
                          {ev.nickname}
                        </span>
                        <span className="font-semibold break-words">{ev.text}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* 4. STICKY BOTTOM THUMB DOCK */}
          <footer className="flex shrink-0 flex-col gap-1.5 pt-0.5">
            {/* Row 1: 4 Quick Memes + "🔊 Всі 12" drawer button */}
            <div className="grid grid-cols-5 gap-1.5">
              {QUICK_MEME_SLOTS.map((m) => (
                <button
                  key={m.slot}
                  type="button"
                  onClick={() => actions.playMeme(m.slot)}
                  className="flex h-11 flex-col items-center justify-center rounded-xl border border-amber-400/25 bg-[#0e152b] px-1 text-center transition hover:border-amber-400/60 hover:bg-[#162040] active:scale-95"
                >
                  <span className="text-sm leading-none">{m.emoji}</span>
                  <span className="mt-0.5 max-w-full truncate text-[9px] font-black text-slate-200">
                    {m.shortTitle}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={openMemeSheet}
                aria-expanded={showAllMemesSheet}
                className="flex h-11 flex-col items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-b from-amber-500/25 to-amber-900/25 px-1 text-center text-amber-200 transition hover:bg-amber-500/35 active:scale-95"
              >
                <span className="text-sm leading-none">🔊</span>
                <span className="mt-0.5 text-[9px] font-black">Всі 12</span>
              </button>
            </div>

            {/* Row 2: 4 Main Show Controls */}
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={actions.nextRound}
                className="flex h-12 flex-col items-center justify-center rounded-xl border border-emerald-400/45 bg-emerald-950/70 px-1 text-emerald-200 transition hover:bg-emerald-900/75 active:scale-95"
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-black">Далі</span>
              </button>

              <button
                type="button"
                onClick={actions.revealLetter}
                className="flex h-12 flex-col items-center justify-center rounded-xl border border-amber-400/45 bg-[#151b33] px-1 text-amber-200 transition hover:bg-[#1e2647] active:scale-95"
              >
                <Unlock className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-black">Літера</span>
              </button>

              <button
                type="button"
                onClick={actions.manualSpin}
                className="flex h-12 flex-col items-center justify-center rounded-xl border border-amber-300 bg-gradient-to-b from-amber-400 to-amber-500 px-1 text-slate-950 shadow-md shadow-amber-500/25 transition hover:from-amber-300 hover:to-amber-400 active:scale-95"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-black">Спін</span>
              </button>

              <button
                type="button"
                onClick={actions.triggerBlackBox}
                className="flex h-12 flex-col items-center justify-center rounded-xl border border-purple-400/50 bg-purple-950/70 px-1 text-purple-200 transition hover:bg-purple-900/70 active:scale-95"
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] font-black">Скринька</span>
              </button>
            </div>
          </footer>
        </main>
      )}

      {/* =======================================================
          TAB 2: «МЕМИ» (12 SLOTS + CUSTOM MP3 UPLOAD MANAGER)
         ======================================================= */}
      {activeTab === 'memes' && (
        <section
          role="tabpanel"
          aria-labelledby="tab-memes"
          className="subtle-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-2.5"
        >
          {/* Studio SFX Volume Bar */}
          <div className="luxury-gold-card rounded-2xl p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold">
              <span className="flex items-center gap-1.5 text-amber-300">
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                Гучність мемів і звуків студії
              </span>
              <span className="font-display tabular-nums text-emerald-300">
                {Math.round(sfxVol * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1.2"
              step="0.05"
              value={sfxVol}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSfxVol(v);
                setStudioSfxVolume(v);
              }}
              aria-label="Гучність звуків студії"
              className="w-full accent-amber-400"
            />
            <p className="mt-1.5 text-[11px] font-semibold text-slate-300">
              Завантажуй власні MP3/M4A/WAV/OGG (до 1.5 МБ) з телефона — вони збережуться і
              автоматично заграють на головному екрані <code className="text-amber-300">/</code>.
            </p>
          </div>

          {uploadStatus && (
            <div
              role="status"
              className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                uploadStatus.type === 'ok'
                  ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
                  : 'border-rose-400/50 bg-rose-950/60 text-rose-200'
              }`}
            >
              {uploadStatus.msg}
            </div>
          )}

          {/* 12 Meme Slots Grid */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {MEME_SLOTS.map((m) => {
              const custom = customMemes[m.slot];
              const inputId = `meme-upload-${m.slot}`;
              return (
                <div
                  key={m.slot}
                  className="flex flex-col justify-between rounded-2xl border border-amber-400/25 bg-[#0a1024] p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => actions.playMeme(m.slot)}
                    className="flex w-full flex-col items-start text-left transition active:scale-95"
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xl">{m.emoji}</span>
                      <span
                        className="font-display rounded-md px-1.5 py-0.5 text-[9px] font-black"
                        style={{
                          backgroundColor: `${m.accent}22`,
                          color: m.accent,
                        }}
                      >
                        #{m.slot}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs font-black leading-tight text-slate-100">
                      {m.title}
                    </div>
                    <div className="mt-0.5 truncate w-full text-[10px] font-semibold text-slate-400">
                      {custom ? `🎵 ${custom.name}` : 'Базовий синт / MP3'}
                    </div>
                  </button>

                  <div className="mt-2 flex items-center gap-1 border-t border-white/10 pt-2">
                    <label
                      htmlFor={inputId}
                      className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-amber-400/35 bg-[#121a35] px-2 text-[10px] font-extrabold text-amber-200 hover:border-amber-400/70"
                    >
                      <Upload className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{custom ? 'Замінити' : '+ MP3'}</span>
                    </label>
                    <input
                      id={inputId}
                      type="file"
                      accept=".mp3,.m4a,.wav,.ogg,audio/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handleMemeUpload(m.slot, file);
                      }}
                    />
                    {custom && (
                      <button
                        type="button"
                        onClick={() => removeMemeFile(m.slot)}
                        aria-label={`Видалити власний звук для слота ${m.slot}`}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-rose-500/40 bg-rose-950/50 text-rose-300 hover:bg-rose-900/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =======================================================
          TAB 3: «СЕТІНГ» (CONNECT / SIMULATOR / CUSTOM WORD / SETTINGS)
         ======================================================= */}
      {activeTab === 'settings' && (
        <section
          role="tabpanel"
          aria-labelledby="tab-settings"
          className="subtle-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-2.5"
        >
          {/* Connection & TikTok LIVE */}
          <div className="luxury-gold-card space-y-2.5 rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-1.5 text-[11px] font-black tracking-wider text-amber-300">
                <Wifi className="h-4 w-4" aria-hidden="true" />
                <span>РЕЖИМ ПІДКЛЮЧЕННЯ</span>
              </h2>
              <div className="flex rounded-xl border border-white/15 bg-[#05070f] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setModeInput('demo');
                    updateConnection('demo', backendInput);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                    modeInput === 'demo'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Demo
                </button>
                <button
                  type="button"
                  onClick={() => setModeInput('live')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                    modeInput === 'live'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  TikTok LIVE
                </button>
              </div>
            </div>

            {modeInput === 'live' && (
              <div className="space-y-2">
                <div>
                  <label htmlFor="render-url" className="mb-1 block text-[11px] font-bold text-slate-300">
                    Backend URL (Render)
                  </label>
                  <input
                    id="render-url"
                    type="url"
                    value={backendInput}
                    onChange={(e) => setBackendInput(e.target.value)}
                    placeholder="https://bankrot-korol-server.onrender.com"
                    className="w-full rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
                  />
                </div>
                <div>
                  <label htmlFor="tt-username" className="mb-1 block text-[11px] font-bold text-slate-300">
                    TikTok @username
                  </label>
                  <input
                    id="tt-username"
                    type="text"
                    value={tiktokInput}
                    onChange={(e) => setTiktokInput(e.target.value)}
                    placeholder="@streamer_ua"
                    className="w-full rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-semibold text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      updateConnection('live', backendInput);
                      setTimeout(() => {
                        if (tiktokInput.trim()) actions.connectTikTok(tiktokInput.trim());
                      }, 400);
                    }}
                    className="flex-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
                  >
                    Підключитись
                  </button>
                  {gameState?.tiktokStatus?.state === 'connected' && (
                    <button
                      type="button"
                      onClick={actions.disconnectTikTok}
                      className="rounded-xl border border-rose-500/50 bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-200"
                    >
                      Стоп ТТ
                    </button>
                  )}
                </div>
                {socketError && <p className="text-[11px] font-bold text-rose-400">⚠️ {socketError}</p>}
                {gameState?.tiktokStatus?.error && (
                  <p className="text-[11px] font-bold text-amber-300">
                    TikTok: {gameState.tiktokStatus.error}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-bold">
              <div className="rounded-xl border border-white/10 bg-[#05070f]/80 p-2">
                <div className="text-slate-400">Socket</div>
                <div className="mt-0.5 text-amber-300">{socketStatus.toUpperCase()}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#05070f]/80 p-2">
                <div className="text-slate-400">TikTok</div>
                <div className="mt-0.5 truncate text-emerald-300">
                  {gameState?.tiktokStatus?.state === 'connected'
                    ? `@${gameState.tiktokStatus.username}`
                    : 'Demo / Off'}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#05070f]/80 p-2">
                <div className="text-slate-400">Голос WebRTC</div>
                <div className="mt-0.5 text-emerald-300">
                  {micState.transmitting ? 'ON AIR' : 'READY'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#05070f]/80 px-3 py-2 text-left text-[11px] font-bold text-slate-300 hover:border-amber-400/40"
            >
              <span className="truncate">Екран для 2-го телефона: {shareBroadcastUrl}</span>
              <span className="flex shrink-0 items-center gap-1 text-amber-300">
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copiedLink ? 'Скопійовано!' : 'Копіювати'}</span>
              </span>
            </button>
          </div>

          {/* Demo Simulator & Test Triggers */}
          <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0a1024] p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display flex items-center gap-1.5 text-[11px] font-black tracking-wider text-emerald-300">
                <Sliders className="h-4 w-4" aria-hidden="true" />
                <span>СИМУЛЯТОР ДЛЯ РЕПЕТИЦІЙ</span>
              </h2>
              <button
                type="button"
                onClick={() =>
                  actions.setSimulator(!gameState?.simStatus?.running, gameState?.simStatus?.intensity || 5)
                }
                className={`rounded-xl px-3 py-1.5 text-xs font-black ${
                  gameState?.simStatus?.running
                    ? 'border border-rose-400/50 bg-rose-950/70 text-rose-200'
                    : 'bg-emerald-500 text-slate-950'
                }`}
              >
                {gameState?.simStatus?.running ? 'Стоп чат' : 'Старт живого чату'}
              </button>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-300">
                <span>Інтенсивність чату</span>
                <span className="tabular-nums text-amber-300">
                  {gameState?.simStatus?.intensity ?? 5} / 10
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={gameState?.simStatus?.intensity ?? 5}
                onChange={(e) =>
                  actions.setSimulator(Boolean(gameState?.simStatus?.running), Number(e.target.value))
                }
                aria-label="Інтенсивність симулятора чату"
                className="w-full accent-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('rose')}
                className="rounded-xl border border-amber-400/30 bg-[#121933] px-2.5 py-2 text-xs font-extrabold text-amber-200 hover:border-amber-400/60"
              >
                🌹 Тест: Троянда
              </button>
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('box')}
                className="rounded-xl border border-amber-400/30 bg-[#121933] px-2.5 py-2 text-xs font-extrabold text-amber-200 hover:border-amber-400/60"
              >
                📦 Тест: Скринька
              </button>
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('sniper')}
                className="rounded-xl border border-purple-400/40 bg-purple-950/50 px-2.5 py-2 text-xs font-extrabold text-purple-200 hover:bg-purple-900/50"
              >
                🎯 Тест: Снайпер
              </button>
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('galaxy')}
                className="rounded-xl border border-amber-300/60 bg-amber-950/60 px-2.5 py-2 text-xs font-extrabold text-amber-200 hover:bg-amber-900/50"
              >
                🌌 Тест: Король
              </button>
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('win')}
                className="col-span-2 rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-2.5 py-2 text-xs font-extrabold text-emerald-200 hover:bg-emerald-900/50"
              >
                🏆 Тест: Вгадали слово!
              </button>
            </div>
          </div>

          {/* Custom Word Form */}
          <form
            onSubmit={handleCustomWordSubmit}
            className="space-y-2 rounded-2xl border border-white/15 bg-[#0a1024] p-3"
          >
            <h2 className="font-display flex items-center gap-1.5 text-[11px] font-black tracking-wider text-amber-300">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>ЗАГАДАТИ СВОЄ СЛОВО (ВІД ДОНАТЕРА)</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                id="cw-word"
                name="customWord"
                type="text"
                aria-label="Секретне слово від 4 до 14 літер"
                placeholder="Слово (4–14 літер)"
                value={customForm.word}
                onChange={(e) => setCustomForm((f) => ({ ...f, word: e.target.value }))}
                className="rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-bold uppercase text-white"
              />
              <input
                id="cw-donor"
                name="donorName"
                type="text"
                aria-label="Нік донатера"
                placeholder="Нік донатера (@...)"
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

          {/* Studio Settings, Mic Gain & Reset */}
          <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0a1024] p-3">
            <div>
              <label htmlFor="cat-filter" className="mb-1 block text-xs font-bold text-slate-300">
                Категорія наступних раундів
              </label>
              <select
                id="cat-filter"
                value={round?.activeCategoryFilter || 'ALL'}
                onChange={(e) => actions.setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#05070f] px-3 py-2 text-xs font-bold text-white"
              >
                <option value="ALL">Усі 5 категорій (мікс 165 слів)</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-bold text-slate-300">
                <span>Підсилення голосу ведучого</span>
                <span className="tabular-nums text-emerald-300">{Math.round(micVol * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1.5"
                step="0.05"
                value={micVol}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setMicVol(v);
                  setHostMicVolume(v);
                }}
                aria-label="Гучність мікрофона ведучого"
                className="w-full accent-emerald-400"
              />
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
                checked={Boolean(gameState?.settings?.cameraSlotEnabled)}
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
          TOP-LAYER NATIVE DIALOG: ШВИДКА ШТОРКА «ВСІ 12 МЕМІВ»
         ======================================================= */}
      <dialog
        ref={sheetDialogRef}
        className="meme-sheet"
        aria-labelledby="meme-sheet-title"
        onClose={() => setShowAllMemesSheet(false)}
        onClick={(e) => {
          if (e.target === sheetDialogRef.current) closeMemeSheet();
        }}
      >
        <div className="max-h-[76dvh] overflow-y-auto overscroll-contain p-3.5 pb-5">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="meme-sheet-title"
              className="font-display text-xs font-black tracking-wider text-amber-300"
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
    </div>
  );
}
