import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Radio,
  SkipForward,
  Unlock,
  RotateCw,
  Package,
  Pause,
  Play,
  Volume2,
  Sparkles,
  Tv,
  Wifi,
  Gift,
  MessageSquare,
  Sliders,
  Trash2,
  Send,
  RefreshCw,
} from 'lucide-react';
import { useGameBridge } from '../engine/useGameBridge.js';
import { CATEGORIES } from '../data/words.js';
import { HOST_CHEATSHEET_PHRASES, resolveAvatarUrl } from '../data/gameConstants.js';

const SOUNDBOARD_ITEMS = [
  { id: 'drumroll', label: 'Дріб', emoji: '🥁', color: 'border-cyan-500/40 bg-cyan-950/50' },
  { id: 'rimshot', label: 'Ба-дум-тсс', emoji: '😂', color: 'border-amber-500/40 bg-amber-950/50' },
  { id: 'fanfare', label: 'Фанфари', emoji: '🎺', color: 'border-emerald-500/40 bg-emerald-950/50' },
  { id: 'bankrupt', label: 'Провал', emoji: '💀', color: 'border-rose-500/40 bg-rose-950/50' },
  { id: 'siren', label: 'Сирена', emoji: '🚨', color: 'border-red-500/40 bg-red-950/50' },
  { id: 'godmode', label: 'Бас-дроп', emoji: '💥', color: 'border-purple-500/40 bg-purple-950/50' },
  { id: 'bell', label: 'Дзвінок', emoji: '🔔', color: 'border-sky-500/40 bg-sky-950/50' },
  { id: 'applause', label: 'Аплодисменти', emoji: '👏', color: 'border-pink-500/40 bg-pink-950/50' },
];

export default function AdminConsole() {
  const {
    conn,
    updateConnection,
    gameState,
    socketStatus,
    socketError,
    micState,
    hostVoiceLevelRef,
    toggleHostMic,
    setHostMicVolume,
    setStudioSfxVolume,
    actions,
  } = useGameBridge('admin');

  const [activeTab, setActiveTab] = useState('live'); // 'live' | 'show' | 'connect'
  const [micMode, setMicMode] = useState('toggle'); // 'toggle' | 'ptt'
  const [micVol, setMicVol] = useState(1.0);
  const [sfxVol, setSfxVol] = useState(0.72);
  const [vuLevel, setVuLevel] = useState(0);
  const [phraseIdx, setPhraseIdx] = useState(0);

  // Connection form
  const [modeInput, setModeInput] = useState(conn.mode);
  const [backendInput, setBackendInput] = useState(conn.backendUrl);
  const [tiktokInput, setTiktokInput] = useState(gameState?.tiktokStatus?.username || '');

  // Custom word form
  const [customWord, setCustomWord] = useState('');
  const [customCategory, setCustomCategory] = useState('ЗАМОВЛЕННЯ ЕФІРУ');
  const [customClue, setCustomClue] = useState('');
  const [customHint1, setCustomHint1] = useState('');
  const [customHint2, setCustomHint2] = useState('');
  const [customDonor, setCustomDonor] = useState('');
  const [customStatus, setCustomStatus] = useState('');

  const tabsRef = useRef([]);

  useEffect(() => {
    document.title = 'Пульт Ведучого — БАНКРОТ ЧИ КОРОЛЬ 3D';
  }, []);

  // Poll hostVoiceLevelRef smoothly for VU meter
  useEffect(() => {
    let rafId = 0;
    const update = () => {
      setVuLevel(hostVoiceLevelRef.current || 0);
      rafId = requestAnimationFrame(update);
    };
    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [hostVoiceLevelRef]);

  // Arrow-key navigation on tabs
  const handleTabKeyDown = (e, idx) => {
    const order = ['live', 'show', 'connect'];
    if (e.key === 'ArrowRight') {
      const next = (idx + 1) % order.length;
      setActiveTab(order[next]);
      tabsRef.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      const prev = (idx - 1 + order.length) % order.length;
      setActiveTab(order[prev]);
      tabsRef.current[prev]?.focus();
    }
  };

  const round = gameState?.round;
  const wave = gameState?.letterWave;
  const backendBase = conn.mode === 'live' ? conn.backendUrl : '';

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    const ok = actions.setCustomWord({
      word: customWord,
      category: customCategory,
      clue: customClue,
      hint1: customHint1,
      hint2: customHint2,
      donorName: customDonor,
    });
    if (ok) {
      setCustomWord('');
      setCustomClue('');
      setCustomHint1('');
      setCustomHint2('');
      setCustomDonor('');
      setCustomStatus('✅ Слово запущено в ефір!');
      setTimeout(() => setCustomStatus(''), 2500);
    } else {
      setCustomStatus('⚠️ Потрібно 4–14 українських літер!');
    }
  };

  const viewerShareUrl =
    conn.mode === 'live' && conn.backendUrl
      ? `${window.location.origin}/?server=${encodeURIComponent(conn.backendUrl)}`
      : `${window.location.origin}/`;

  return (
    <div className="admin-root min-h-[100dvh] bg-[#050612] text-slate-100">
      <div className="mx-auto flex min-h-[100dvh] max-w-xl flex-col px-3 pb-6 pt-3">
        {/* Compact Header */}
        <header className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-sm font-black tracking-wide text-white">
              ПУЛЬТ ВЕДУЧОГО <span className="text-cyan-400">3D</span>
            </h1>
            <p className="text-[11px] font-semibold text-slate-400">
              Раунд #{round?.roundNumber ?? 1} •{' '}
              <span
                className={
                  socketStatus === 'connected'
                    ? 'text-emerald-400'
                    : socketStatus === 'demo'
                      ? 'text-cyan-300'
                      : 'text-amber-300'
                }
              >
                {socketStatus === 'connected'
                  ? 'Render LIVE'
                  : socketStatus === 'demo'
                    ? 'Demo-режим (BroadcastChannel)'
                    : socketStatus === 'connecting'
                      ? 'Підключення…'
                      : 'Офлайн'}
              </span>
            </p>
          </div>
          <a
            href={viewerShareUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-950/50 px-3 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-900/60"
          >
            <Tv className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Екран 3D</span>
          </a>
        </header>

        {/* 3 Compact Tabs */}
        <nav aria-label="Розділи пульта" className="mb-3">
          <div
            role="tablist"
            aria-label="Вкладки пульта ведучого"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-[#0b1026] p-1"
          >
            {[
              { id: 'live', label: 'ЕФІР І СУФЛЕР' },
              { id: 'show', label: 'ШОУ ТА ЗВУКИ' },
              { id: 'connect', label: 'ПІДКЛЮЧЕННЯ' },
            ].map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabsRef.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative rounded-xl px-2 py-2.5 text-[11px] font-extrabold tracking-wide transition ${
                    selected
                      ? 'bg-cyan-500/20 text-cyan-200 shadow-inner after:absolute after:inset-x-3 after:bottom-0.5 after:h-0.5 after:rounded-full after:bg-cyan-400'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* =======================================================
            TAB 1: ЕФІР І СУФЛЕР
           ======================================================= */}
        <div
          role="tabpanel"
          aria-labelledby="tab-live"
          hidden={activeTab !== 'live'}
          className="flex flex-1 flex-col gap-3"
        >
          {/* Voice Bridge Bar */}
          <section className="rounded-2xl border border-white/10 bg-[#0a0f26] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {micMode === 'toggle' ? (
                <button
                  type="button"
                  onClick={() => toggleHostMic()}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black transition active:scale-[0.98] ${
                    micState.transmitting
                      ? 'border border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.3)]'
                      : 'border border-cyan-400/40 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25'
                  }`}
                >
                  {micState.transmitting ? (
                    <Mic className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                  ) : (
                    <MicOff className="h-5 w-5 text-cyan-300" aria-hidden="true" />
                  )}
                  <span>
                    {micState.transmitting ? 'МІКРОФОН В ЕФІРІ (ON)' : 'МІКРОФОН В ЕФІР'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onPointerDown={() => toggleHostMic(true)}
                  onPointerUp={() => toggleHostMic(false)}
                  onPointerCancel={() => toggleHostMic(false)}
                  onPointerLeave={() => {
                    if (micState.transmitting) toggleHostMic(false);
                  }}
                  className={`flex flex-1 select-none items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black transition ${
                    micState.transmitting
                      ? 'border border-emerald-400 bg-emerald-500/30 text-emerald-100'
                      : 'border border-amber-400/45 bg-amber-500/15 text-amber-100'
                  }`}
                >
                  <Mic className="h-5 w-5" aria-hidden="true" />
                  <span>{micState.transmitting ? 'ГОВОРИШ В ЕФІР…' : 'УТРИМУЙ (PTT)'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const next = micMode === 'toggle' ? 'ptt' : 'toggle';
                  setMicMode(next);
                  if (next === 'ptt' && micState.transmitting) toggleHostMic(false);
                }}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-3 text-xs font-bold text-slate-200 hover:bg-white/10"
              >
                {micMode === 'toggle' ? 'Режим: ON/OFF' : 'Режим: PTT'}
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-3">
              <div className="flex-1">
                <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-400">
                  <span>Рівень голосу WebRTC</span>
                  <span className="tabular-nums">{Math.round(micVol * 100)}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-400 transition-[width] duration-75"
                    style={{ width: `${Math.min(100, Math.round(vuLevel * 100))}%` }}
                  />
                </div>
              </div>

              <label className="flex items-center gap-1.5 text-xs text-slate-300">
                <Volume2 className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <input
                  type="range"
                  min="0"
                  max="1.5"
                  step="0.05"
                  value={micVol}
                  aria-label="Гучність мікрофона ведучого"
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setMicVol(v);
                    setHostMicVolume(v);
                  }}
                  className="w-20 accent-cyan-400"
                />
              </label>
            </div>
            {micState.error && (
              <p className="mt-1.5 text-xs font-semibold text-rose-400">⚠️ {micState.error}</p>
            )}
          </section>

          {/* Host Secret Word Card */}
          <section className="rounded-2xl border border-emerald-400/30 bg-[#081224] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                {round?.category || 'КАТЕГОРІЯ'}
              </span>
              <span className="tabular-nums text-xs font-bold text-slate-300">
                Черга подій: <strong className="text-amber-300">{gameState?.queueLength ?? 0}</strong>
              </span>
            </div>

            {/* Big Secret Word ONLY for host */}
            <div className="mt-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-3 py-2 text-center">
              <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-300/80">
                Секретне слово ведучого
              </div>
              <div className="font-display text-xl font-black tracking-wider text-emerald-300">
                {round?.wordSecret || '—'}
              </div>
            </div>

            {/* Mini Board Copy */}
            <div className="mt-2.5 flex flex-wrap justify-center gap-1">
              {(round?.revealedLetters || []).map((ch, idx) => (
                <span
                  key={idx}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-black ${
                    ch
                      ? 'border-cyan-400 bg-cyan-500/25 text-white'
                      : 'border-white/15 bg-slate-900 text-slate-500'
                  }`}
                >
                  {ch || '·'}
                </span>
              ))}
            </div>

            <p className="mt-2.5 text-xs font-semibold leading-snug text-slate-200">
              {round?.clue}
            </p>

            {/* Hint 1 & Hint 2 triggers */}
            <div className="mt-2.5 grid gap-1.5">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-2.5 py-1.5">
                <span className="min-w-0 flex-1 text-[11px] text-amber-200">
                  <strong>П1:</strong> {round?.hint1}
                </span>
                <button
                  type="button"
                  onClick={() => actions.revealHint(1)}
                  className="shrink-0 rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500/35"
                >
                  {round?.hint1Visible ? 'На екрані ✓' : 'Вивести'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-2.5 py-1.5">
                <span className="min-w-0 flex-1 text-[11px] text-amber-200">
                  <strong>П2:</strong> {round?.hint2}
                </span>
                <button
                  type="button"
                  onClick={() => actions.revealHint(2)}
                  className="shrink-0 rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500/35"
                >
                  {round?.hint2Visible ? 'На екрані ✓' : 'Вивести'}
                </button>
              </div>
            </div>
          </section>

          {/* Quick Action Controls */}
          <section className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            <button
              type="button"
              onClick={actions.nextRound}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-cyan-400/30 bg-cyan-950/40 p-2 text-[11px] font-extrabold text-cyan-100 hover:bg-cyan-900/50"
            >
              <SkipForward className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              <span>Наступне</span>
            </button>
            <button
              type="button"
              onClick={actions.revealLetter}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-950/40 p-2 text-[11px] font-extrabold text-emerald-100 hover:bg-emerald-900/50"
            >
              <Unlock className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              <span>Літера</span>
            </button>
            <button
              type="button"
              onClick={actions.manualSpin}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-amber-400/30 bg-amber-950/40 p-2 text-[11px] font-extrabold text-amber-100 hover:bg-amber-900/50"
            >
              <RotateCw className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>Спін</span>
            </button>
            <button
              type="button"
              onClick={actions.triggerBlackBox}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-purple-400/30 bg-purple-950/40 p-2 text-[11px] font-extrabold text-purple-100 hover:bg-purple-900/50"
            >
              <Package className="h-4 w-4 text-purple-300" aria-hidden="true" />
              <span>Скринька</span>
            </button>
            <button
              type="button"
              onClick={actions.togglePause}
              className="col-span-2 flex flex-col items-center justify-center gap-1 rounded-xl border border-pink-400/30 bg-pink-950/40 p-2 text-[11px] font-extrabold text-pink-100 hover:bg-pink-900/50 sm:col-span-1"
            >
              {wave?.paused ? (
                <Play className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4 text-pink-300" aria-hidden="true" />
              )}
              <span>{wave?.paused ? 'Старт' : 'Пауза'}</span>
            </button>
          </section>

          {/* Host Cheatsheet Rotator */}
          <section className="rounded-2xl border border-pink-500/25 bg-[#120b24] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-pink-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Шпаргалка ведучого
              </span>
              <button
                type="button"
                onClick={() => setPhraseIdx((p) => (p + 1) % HOST_CHEATSHEET_PHRASES.length)}
                className="inline-flex items-center gap-1 rounded-lg bg-pink-500/20 px-2.5 py-1 text-[11px] font-extrabold text-pink-200 hover:bg-pink-500/35"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Наступна</span>
              </button>
            </div>
            <p className="mt-1.5 text-xs font-bold leading-snug text-white">
              «{HOST_CHEATSHEET_PHRASES[phraseIdx]}»
            </p>
          </section>

          {/* Live TikTok Feed */}
          <section className="flex-1 rounded-2xl border border-white/10 bg-[#080c20] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-200">
                <MessageSquare className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                Жива стрічка TikTok
              </span>
              <span className="tabular-nums text-[11px] font-bold text-slate-400">
                Хвиля: {wave?.secondsLeft ?? 15}с
              </span>
            </div>

            <div className="subtle-scroll max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {(gameState?.recentEvents || []).map((ev) => (
                <div
                  key={ev.id}
                  className={`flex items-start gap-2 rounded-xl px-2.5 py-1.5 text-xs ${
                    ev.type === 'gift'
                      ? 'border border-amber-400/40 bg-amber-950/35 text-amber-100'
                      : ev.type === 'system'
                        ? 'border border-cyan-400/25 bg-cyan-950/30 text-cyan-100'
                        : 'bg-white/5 text-slate-200'
                  }`}
                >
                  {ev.avatar ? (
                    <img
                      src={resolveAvatarUrl(ev.avatar, backendBase)}
                      alt=""
                      className="mt-0.5 h-5 w-5 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <Gift className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="font-extrabold text-white">{ev.nickname}: </span>
                    <span className="break-words">{ev.text}</span>
                  </div>
                </div>
              ))}
              {(!gameState?.recentEvents || gameState.recentEvents.length === 0) && (
                <p className="py-4 text-center text-xs text-slate-500">
                  Подій поки немає. Запустіть симулятор або підключіть LIVE!
                </p>
              )}
            </div>
          </section>
        </div>

        {/* =======================================================
            TAB 2: ШОУ ТА ЗВУКИ
           ======================================================= */}
        <div
          role="tabpanel"
          aria-labelledby="tab-show"
          hidden={activeTab !== 'show'}
          className="flex flex-1 flex-col gap-3"
        >
          {/* Soundboard */}
          <section className="rounded-2xl border border-white/10 bg-[#0a0f26] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-xs font-black uppercase tracking-wider text-cyan-300">
                Саундборд ведучого
              </h2>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span>Гучність SFX</span>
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
                  className="w-24 accent-cyan-400"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SOUNDBOARD_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => actions.playSfx(item.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-extrabold text-white transition active:scale-95 ${item.color}`}
                >
                  <span aria-hidden="true">{item.emoji}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Custom Word Form */}
          <section className="rounded-2xl border border-white/10 bg-[#0a0f26] p-3">
            <h2 className="mb-2 text-xs font-black uppercase tracking-wider text-amber-300">
              Загадати своє слово (або від донатера)
            </h2>
            <form onSubmit={handleCustomSubmit} className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="cw-word" className="mb-1 block text-[11px] font-bold text-slate-300">
                    Слово (5–14 літер)
                  </label>
                  <input
                    id="cw-word"
                    type="text"
                    value={customWord}
                    onChange={(e) => setCustomWord(e.target.value)}
                    placeholder="НАПРИКЛАД"
                    required
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm font-bold uppercase text-white"
                  />
                </div>
                <div>
                  <label htmlFor="cw-donor" className="mb-1 block text-[11px] font-bold text-slate-300">
                    Замовив (нік)
                  </label>
                  <input
                    id="cw-donor"
                    type="text"
                    value={customDonor}
                    onChange={(e) => setCustomDonor(e.target.value)}
                    placeholder="@king_ua"
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cw-cat" className="mb-1 block text-[11px] font-bold text-slate-300">
                  Категорія
                </label>
                <input
                  id="cw-cat"
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                />
              </div>

              <div>
                <label htmlFor="cw-clue" className="mb-1 block text-[11px] font-bold text-slate-300">
                  Текст загадки
                </label>
                <textarea
                  id="cw-clue"
                  rows={2}
                  value={customClue}
                  onChange={(e) => setCustomClue(e.target.value)}
                  placeholder="Хитре формулювання для чату..."
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="cw-h1" className="mb-1 block text-[11px] font-bold text-slate-300">
                    Підказка 1
                  </label>
                  <input
                    id="cw-h1"
                    type="text"
                    value={customHint1}
                    onChange={(e) => setCustomHint1(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label htmlFor="cw-h2" className="mb-1 block text-[11px] font-bold text-slate-300">
                    Підказка 2
                  </label>
                  <input
                    id="cw-h2"
                    type="text"
                    value={customHint2}
                    onChange={(e) => setCustomHint2(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs font-bold text-emerald-300">{customStatus}</span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 text-xs font-black text-white shadow-lg"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Запустити раунд</span>
                </button>
              </div>
            </form>
          </section>

          {/* Show Controls: Category Filter, Camera Switch, Reset Top 3 */}
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0a0f26] p-3">
            <div>
              <label htmlFor="cat-filter" className="mb-1 block text-xs font-bold text-slate-300">
                Категорія наступних раундів
              </label>
              <select
                id="cat-filter"
                value={round?.activeCategoryFilter || 'ALL'}
                onChange={(e) => actions.setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-sm font-bold text-white"
              >
                <option value="ALL">Усі 5 категорій (мікс 160 слів)</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5">
              <label htmlFor="camera-slot-switch" className="text-sm font-bold text-slate-100">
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
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs font-black text-rose-200 hover:bg-rose-900/50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Скинути ТОП-3 ефіру</span>
            </button>
          </section>
        </div>

        {/* =======================================================
            TAB 3: ПІДКЛЮЧЕННЯ І ТЕСТ
           ======================================================= */}
        <div
          role="tabpanel"
          aria-labelledby="tab-connect"
          hidden={activeTab !== 'connect'}
          className="flex flex-1 flex-col gap-3"
        >
          {/* Mode Switch & Backend/TikTok Connect */}
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0a0f26] p-3.5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-cyan-300">
                <Wifi className="h-4 w-4" aria-hidden="true" />
                Режим роботи
              </h2>
              <div className="flex rounded-xl border border-white/10 bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setModeInput('demo');
                    updateConnection('demo', backendInput);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                    modeInput === 'demo' ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400'
                  }`}
                >
                  Demo-симулятор
                </button>
                <button
                  type="button"
                  onClick={() => setModeInput('live')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                    modeInput === 'live' ? 'bg-emerald-500/25 text-emerald-200' : 'text-slate-400'
                  }`}
                >
                  Реальний TikTok LIVE
                </button>
              </div>
            </div>

            {modeInput === 'live' && (
              <div className="space-y-2.5">
                <div>
                  <label htmlFor="render-url" className="mb-1 block text-xs font-bold text-slate-300">
                    Backend URL (Render)
                  </label>
                  <input
                    id="render-url"
                    type="url"
                    value={backendInput}
                    onChange={(e) => setBackendInput(e.target.value)}
                    placeholder="https://bankrot-korol-server.onrender.com"
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label htmlFor="tt-username" className="mb-1 block text-xs font-bold text-slate-300">
                    TikTok @username (без чи з @)
                  </label>
                  <input
                    id="tt-username"
                    type="text"
                    value={tiktokInput}
                    onChange={(e) => setTiktokInput(e.target.value)}
                    placeholder="@streamer_ua"
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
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
                    className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-black text-white hover:bg-emerald-500"
                  >
                    Підключитись
                  </button>
                  {gameState?.tiktokStatus?.state === 'connected' && (
                    <button
                      type="button"
                      onClick={actions.disconnectTikTok}
                      className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs font-bold text-rose-200"
                    >
                      Стоп ТТ
                    </button>
                  )}
                </div>
                {socketError && <p className="text-xs font-semibold text-rose-400">⚠️ {socketError}</p>}
                {gameState?.tiktokStatus?.error && (
                  <p className="text-xs font-semibold text-amber-300">
                    TikTok: {gameState.tiktokStatus.error}
                  </p>
                )}
              </div>
            )}

            {/* Status Pills */}
            <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px] font-bold">
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2">
                <div className="text-slate-400">Socket</div>
                <div className="mt-0.5 text-cyan-300">{socketStatus.toUpperCase()}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2">
                <div className="text-slate-400">TikTok LIVE</div>
                <div className="mt-0.5 text-amber-300">
                  {gameState?.tiktokStatus?.state === 'connected'
                    ? `@${gameState.tiktokStatus.username}`
                    : 'Demo / Off'}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2">
                <div className="text-slate-400">WebRTC</div>
                <div className="mt-0.5 text-emerald-300">
                  {micState.transmitting ? 'ON AIR' : 'READY'}
                </div>
              </div>
            </div>
          </section>

          {/* Rehearsal Simulator Controls */}
          <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0a0f26] p-3.5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-pink-300">
                <Sliders className="h-4 w-4" aria-hidden="true" />
                Симулятор чату для репетицій
              </h2>
              <button
                type="button"
                onClick={() =>
                  actions.setSimulator(!gameState?.simStatus?.running, gameState?.simStatus?.intensity || 5)
                }
                className={`rounded-xl px-4 py-2 text-xs font-black ${
                  gameState?.simStatus?.running
                    ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                    : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                }`}
              >
                {gameState?.simStatus?.running ? 'Стоп чат' : 'Старт живого чату'}
              </button>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-bold text-slate-300">
                <span>Інтенсивність чату</span>
                <span className="tabular-nums">{gameState?.simStatus?.intensity ?? 5} / 10</span>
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
                className="w-full accent-pink-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('rose')}
                className="rounded-xl border border-pink-400/35 bg-pink-950/40 px-3 py-2.5 text-xs font-extrabold text-pink-100 hover:bg-pink-900/50"
              >
                🌹 Тест: Троянда
              </button>
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('box')}
                className="rounded-xl border border-cyan-400/35 bg-cyan-950/40 px-3 py-2.5 text-xs font-extrabold text-cyan-100 hover:bg-cyan-900/50"
              >
                📦 Тест: Чорна скринька
              </button>
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('sniper')}
                className="rounded-xl border border-purple-400/35 bg-purple-950/40 px-3 py-2.5 text-xs font-extrabold text-purple-100 hover:bg-purple-900/50"
              >
                🎯 Тест: Снайпер
              </button>
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('galaxy')}
                className="rounded-xl border border-amber-400/45 bg-amber-950/45 px-3 py-2.5 text-xs font-extrabold text-amber-100 hover:bg-amber-900/50"
              >
                🌌 Тест: Галактика (Король)
              </button>
              <button
                type="button"
                onClick={() => actions.triggerTestEvent('win')}
                className="col-span-2 rounded-xl border border-emerald-400/45 bg-emerald-950/45 px-3 py-2.5 text-xs font-extrabold text-emerald-100 hover:bg-emerald-900/50"
              >
                🏆 Тест: Вгадали слово!
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
