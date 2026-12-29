import { useEffect, useState } from 'react';
import { Crown, Mic, Shield, Sparkles, Volume2, ExternalLink } from 'lucide-react';
import Studio3D from './Studio3D.jsx';
import { useGameBridge } from '../engine/useGameBridge.js';
import { resolveAvatarUrl, getDiceBearAvatar } from '../data/gameConstants.js';

function truncateNick(name, max = 10) {
  const s = String(name || 'Гість').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function formatScore(num) {
  return new Intl.NumberFormat('uk-UA').format(Math.max(0, Math.round(num || 0)));
}

export default function BroadcastScreen() {
  const {
    conn,
    gameState,
    audioUnlocked,
    unlockStudioAudio,
    hostMicLive,
    hostVoiceLevelRef,
    actions,
  } = useGameBridge('viewer');

  const [reducedMotion, setReducedMotion] = useState(false);
  const [letterOpenerToast, setLetterOpenerToast] = useState(null);
  const [challengeRemaining, setChallengeRemaining] = useState(12);

  useEffect(() => {
    document.title = 'БАНКРОТ ЧИ КОРОЛЬ 3D — Прямий Ефір';
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq) {
      setReducedMotion(mq.matches);
      const onChange = (e) => setReducedMotion(e.matches);
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    }
    return undefined;
  }, []);

  // Show 1.8s opener badge when a letter wave hits or misses
  const lastWaveTs = gameState?.letterWave?.lastResult?.ts;
  useEffect(() => {
    const res = gameState?.letterWave?.lastResult;
    if (!res) return undefined;
    setLetterOpenerToast(res);
    const t = setTimeout(() => setLetterOpenerToast(null), 1850);
    return () => clearTimeout(t);
  }, [lastWaveTs, gameState?.letterWave?.lastResult]);

  // Challenge countdown tick
  const activeEvent = gameState?.activeEvent || null;
  useEffect(() => {
    if (!activeEvent || activeEvent.type !== 'HOST_CHALLENGE') return undefined;
    const update = () => {
      const rem = Math.max(0, Math.ceil((activeEvent.endsAt - Date.now()) / 1000));
      setChallengeRemaining(rem);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [activeEvent]);

  const backendBase = conn.mode === 'live' ? conn.backendUrl : '';
  const round = gameState?.round;
  const leaderboard = gameState?.leaderboard || [];
  const top3 = [leaderboard[0] || null, leaderboard[1] || null, leaderboard[2] || null];
  const wave = gameState?.letterWave;
  const isGodMode = Boolean(gameState?.kingOfStream) || activeEvent?.type === 'GOD_MODE';
  const cameraSlot = Boolean(gameState?.settings?.cameraSlotEnabled);

  const spinnerAvatar = resolveAvatarUrl(
    gameState?.currentSpinner?.avatar || getDiceBearAvatar('wheel_star'),
    backendBase
  );

  const hasBigDimEvent =
    activeEvent &&
    ['BLACK_BOX', 'SNIPER', 'GOD_MODE', 'ROUND_WIN', 'HOST_CHALLENGE'].includes(activeEvent.type);

  return (
    <main className="broadcast-viewport">
      {/* Desktop helper bar strictly outside the 9:16 TikTok frame */}
      <div className="hidden lg:flex fixed right-6 top-6 z-40 items-center gap-2">
        <a
          href="/admin"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-[#0a0f26]/90 px-4 py-2 text-xs font-bold text-cyan-200 backdrop-blur-md transition hover:border-cyan-300 hover:bg-cyan-950/60"
        >
          <span>Пульт ведучого (/admin)</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* 9:16 Broadcast Stage */}
      <div className="stage-9-16">
        {/* Three.js 3D Studio Layer */}
        <Studio3D
          revealedLetters={round?.revealedLetters || []}
          activeEvent={activeEvent}
          hostVoiceLevelRef={hostVoiceLevelRef}
          spinnerAvatarUrl={spinnerAvatar}
          spinnerNickname={gameState?.currentSpinner?.nickname || ''}
          godMode={isGodMode}
          reducedMotion={reducedMotion}
          onWheelSpinComplete={(eventId) => actions.notifyWheelLanded(eventId)}
        />

        {/* Soft Dimming Layer during major 3D events */}
        <div
          className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-300 ${
            hasBigDimEvent ? 'bg-[#03040c]/55 opacity-100' : 'opacity-0'
          }`}
          aria-hidden="true"
        />

        {/* =======================================================
            ZONE 1: 0% - 11% TOP SAFE ZONE (TikTok Top Bar Safe)
           ======================================================= */}
        <header
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[11%] items-end justify-between px-3.5 pb-1.5"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          <div
            className={`flex items-center gap-2 transition-transform duration-300 ${
              cameraSlot ? 'translate-x-0' : ''
            }`}
          >
            <div className="flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-[#070b1e]/75 px-2.5 py-1 backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-amber-400" aria-hidden="true" />
              <span className="font-display text-[10px] font-black tracking-wider text-white">
                БАНКРОТ ЧИ КОРОЛЬ <span className="text-cyan-300">3D</span>
              </span>
            </div>
          </div>

          {/* Host Mic Indicator — shifts smoothly left when TikTok Camera PiP slot is active */}
          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 backdrop-blur-md transition-all duration-300 ${
              cameraSlot ? '-translate-x-24' : 'translate-x-0'
            } ${
              hostMicLive
                ? 'border-emerald-400/50 bg-emerald-950/75 text-emerald-200'
                : 'border-white/10 bg-[#070b1e]/65 text-slate-400'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                hostMicLive ? 'bg-emerald-400 mic-pulse' : 'bg-slate-500'
              }`}
            />
            <Mic className="h-3 w-3" aria-hidden="true" />
            <span className="text-[10px] font-bold tracking-wide">
              {hostMicLive ? 'ВЕДУЧИЙ LIVE' : 'ЕФІР'}
            </span>
          </div>
        </header>

        {/* =======================================================
            ZONE 2: 11% - 19% TOP-3 PEDESTAL + CATEGORY
           ======================================================= */}
        <section
          aria-label="Рейтинг ТОП-3 ефіру"
          className="pointer-events-none absolute inset-x-0 top-[11%] z-20 flex h-[8%] flex-col justify-between px-3"
        >
          <div className="grid grid-cols-3 gap-1.5">
            {top3.map((player, idx) => {
              const rank = idx + 1;
              const borderClass =
                rank === 1
                  ? 'border-amber-400/65 bg-amber-950/35 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                  : rank === 2
                    ? 'border-cyan-400/45 bg-[#0a132e]/75'
                    : 'border-pink-500/40 bg-[#1a0b26]/75';
              const badgeColor =
                rank === 1 ? 'text-amber-300' : rank === 2 ? 'text-cyan-300' : 'text-pink-300';

              return (
                <div
                  key={rank}
                  className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 backdrop-blur-md ${borderClass}`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={
                        player
                          ? resolveAvatarUrl(player.avatar, backendBase)
                          : getDiceBearAvatar(`top_${rank}`)
                      }
                      alt=""
                      className="h-6 w-6 rounded-full border border-white/25 object-cover bg-slate-900"
                    />
                    {rank === 1 && (
                      <Crown
                        className="absolute -top-2 -right-1 h-3.5 w-3.5 text-amber-400 drop-shadow"
                        aria-hidden="true"
                      />
                    )}
                    {player?.hasShield && (
                      <Shield
                        className="absolute -bottom-1 -right-1 h-3 w-3 text-cyan-300"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className={`truncate text-[10px] font-extrabold ${badgeColor}`}>
                      {player ? truncateNick(player.nickname, 10) : `Місце #${rank}`}
                    </div>
                    <div className="tabular-nums text-[10px] font-bold text-white/90">
                      {player ? formatScore(player.score) : '0'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-1.5">
            <span className="rounded-full border border-cyan-400/30 bg-[#080d22]/85 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-widest text-cyan-300">
              {round?.category || 'УКР ПОБУТ І ЖИЗА'}
            </span>
            {round?.donorName ? (
              <span className="rounded-full border border-amber-400/45 bg-amber-950/75 px-2 py-0.5 text-[9.5px] font-extrabold text-amber-300">
                👑 Від {truncateNick(round.donorName, 12)}
              </span>
            ) : null}
          </div>
        </section>

        {/* =======================================================
            ZONE 3: 19% - 44% CLUE CARD (Top half; 3D Board sits in bottom half)
           ======================================================= */}
        <section
          aria-label="Загадка раунду"
          className="pointer-events-none absolute inset-x-0 top-[20.2%] z-20 flex h-[23.8%] flex-col items-center justify-between px-3.5"
        >
          <div className="w-full rounded-2xl border border-cyan-400/30 bg-[#070b1e]/82 px-3.5 py-2 text-center shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-md">
            <p className="line-clamp-3 text-[13px] font-bold leading-snug text-white sm:text-[14px]">
              {round?.clue || 'Завантаження загадки...'}
            </p>
            {(round?.hint1Visible || round?.hint2Visible) && (
              <p className="mt-1 truncate text-[11px] font-semibold text-amber-300">
                💡 {round?.hint2Visible ? round.hint2 : round?.hint1}
              </p>
            )}
          </div>

          {/* 1.8s Letter Opener Toast floating cleanly above 3D tiles */}
          {letterOpenerToast && (
            <div className="event-banner-enter flex items-center gap-2 rounded-full border border-white/20 bg-[#080d24]/92 px-3 py-1 shadow-lg backdrop-blur-md">
              <img
                src={resolveAvatarUrl(letterOpenerToast.openerAvatar, backendBase)}
                alt=""
                className="h-5 w-5 rounded-full object-cover"
              />
              <span className="text-[11px] font-bold text-white">
                {truncateNick(letterOpenerToast.openerName, 12)}
              </span>
              {letterOpenerToast.found ? (
                <span className="text-[11px] font-black text-emerald-300">
                  «{letterOpenerToast.letter}» +{letterOpenerToast.points}
                </span>
              ) : (
                <span className="text-[11px] font-black text-rose-400">
                  Немає «{letterOpenerToast.letter}»
                </span>
              )}
            </div>
          )}
        </section>

        {/* =======================================================
            ZONE 4: 44% - 71% 3D WHEEL ZONE (Wheel renders in WebGL; subtle status toast)
           ======================================================= */}
        <section
          aria-label="Колесо Хаосу"
          className="pointer-events-none absolute inset-x-0 top-[44%] z-20 flex h-[27%] flex-col items-center justify-end pb-1 px-4"
        >
          {activeEvent?.type === 'SPIN' && (
            <div className="event-banner-enter flex items-center gap-2 rounded-full border border-amber-400/50 bg-[#090e26]/90 px-3 py-1 shadow-[0_0_24px_rgba(251,191,36,0.25)] backdrop-blur-md">
              <img
                src={spinnerAvatar}
                alt=""
                className="h-5 w-5 rounded-full border border-amber-300 object-cover"
              />
              <span className="text-[11px] font-extrabold text-amber-200">
                {activeEvent.payload?.resultBanner
                  ? activeEvent.payload.resultBanner
                  : `${truncateNick(activeEvent.payload?.spinner?.nickname, 12)} крутить Колесо!`}
              </span>
            </div>
          )}
        </section>

        {/* =======================================================
            ZONE 5: 71% - 77% COMPACT LETTER WAVE BAR
           ======================================================= */}
        <section
          aria-label="Хвиля літер"
          className="pointer-events-none absolute inset-x-0 top-[71%] z-20 flex h-[6%] items-center px-3"
        >
          <div className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-white/12 bg-[#070b1e]/82 px-3 py-1.5 backdrop-blur-md">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] font-extrabold tracking-wider">
                <span className="text-cyan-300">ХВИЛЯ ЛІТЕР</span>
                <span className="tabular-nums text-white/90">
                  {wave?.paused ? 'ПАУЗА' : `${wave?.secondsLeft ?? 15}с`}
                </span>
              </div>
              <progress
                className="wave-progress"
                value={wave?.secondsLeft ?? 15}
                max={wave?.duration ?? 15}
                aria-label="Таймер хвилі літер"
              />
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {(wave?.topLetters || []).length > 0 ? (
                wave.topLetters.map((item) => (
                  <span
                    key={item.letter}
                    className="inline-flex items-center gap-0.5 rounded-lg border border-cyan-400/35 bg-cyan-950/60 px-2 py-0.5 text-[11px] font-black text-white"
                  >
                    {item.letter}
                    <span className="text-[9px] font-bold text-cyan-300">×{item.count}</span>
                  </span>
                ))
              ) : (
                <span className="text-[10px] font-semibold text-slate-400">Чекаємо літери…</span>
              )}
            </div>
          </div>
        </section>

        {/* =======================================================
            ZONE 6: 77% - 100% BOTTOM SAFE ZONE (TikTok Comments)
           ======================================================= */}
        <footer
          className="absolute inset-x-0 top-[77%] bottom-0 z-20 flex flex-col items-center justify-between px-4 pt-2"
          style={{ paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom, 0px))' }}
        >
          <p className="pointer-events-none text-center text-[10.5px] font-bold tracking-wide text-cyan-200/80">
            Пиши літеру або слово в чат • Подарунок = Крутити 3D-Барабан
          </p>

          {!audioUnlocked && (
            <button
              type="button"
              onClick={unlockStudioAudio}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-cyan-400/60 bg-[#0b1332]/90 px-4 py-2 text-xs font-extrabold text-cyan-100 shadow-[0_0_25px_rgba(0,240,255,0.28)] backdrop-blur-md transition hover:bg-cyan-950 active:scale-95"
            >
              <Volume2 className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              <span>Увімкнути звук студії</span>
            </button>
          )}
        </footer>

        {/* =======================================================
            SEQUENTIAL BIG EVENT OVERLAYS (STRICTLY 1 AT A TIME)
           ======================================================= */}
        {activeEvent && activeEvent.type !== 'SPIN' && (
          <div className="pointer-events-none absolute inset-x-4 top-[48%] z-30 flex -translate-y-1/2 justify-center">
            {activeEvent.type === 'BLACK_BOX' && (
              <div className="event-banner-enter w-full max-w-[300px] rounded-2xl border border-cyan-400/60 bg-[#060c24]/92 p-3.5 text-center shadow-[0_0_40px_rgba(0,240,255,0.35)] backdrop-blur-xl">
                <div className="text-[11px] font-black uppercase tracking-widest text-cyan-300">
                  📦 ЧОРНА СКРИНЬКА
                </div>
                <div className="mt-1 font-display text-sm font-black text-white">
                  {activeEvent.payload?.effectTitle}
                </div>
                <div className="mt-1 text-xs font-semibold text-slate-200">
                  {activeEvent.payload?.effectDesc}
                </div>
              </div>
            )}

            {activeEvent.type === 'SNIPER' && (
              <div className="event-banner-enter w-full max-w-[300px] rounded-2xl border border-purple-400/70 bg-[#1a0836]/92 p-3.5 text-center shadow-[0_0_45px_rgba(192,132,252,0.45)] backdrop-blur-xl">
                <div className="flex items-center justify-center gap-2">
                  <img
                    src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, backendBase)}
                    alt=""
                    className="h-8 w-8 rounded-full border-2 border-purple-300 object-cover"
                  />
                  <span className="font-display text-xs font-black text-purple-200">
                    🎯 СНАЙПЕР-УДАР!
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-extrabold text-white">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="text-xs font-bold text-purple-200">
                  Відкрито 2 літери • +2 000 балів!
                </div>
              </div>
            )}

            {activeEvent.type === 'GOD_MODE' && (
              <div className="event-banner-enter w-full max-w-[310px] rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#332004]/95 to-[#140c02]/95 p-4 text-center shadow-[0_0_55px_rgba(251,191,36,0.5)] backdrop-blur-xl">
                <Crown className="mx-auto h-7 w-7 text-amber-300" aria-hidden="true" />
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, backendBase)}
                  alt=""
                  className="mx-auto mt-1.5 h-14 w-14 rounded-full border-2 border-amber-300 object-cover shadow-lg"
                />
                <div className="mt-2 font-display text-sm font-black tracking-wide text-amber-300">
                  КОРОЛЬ ЕФІРУ! +5 000
                </div>
                <div className="mt-0.5 text-sm font-extrabold text-white">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="mt-1.5 inline-block rounded-full bg-amber-400/20 px-3 py-0.5 text-[11px] font-black text-amber-200">
                  ЗАМОВЛЯЄ НАСТУПНЕ СЛОВО
                </div>
              </div>
            )}

            {activeEvent.type === 'HOST_CHALLENGE' && (
              <div className="event-banner-enter w-full max-w-[310px] rounded-2xl border border-orange-400/75 bg-[#260e05]/92 p-4 text-center shadow-[0_0_40px_rgba(251,146,60,0.4)] backdrop-blur-xl">
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-orange-300">
                  <span>🔥 ЧЕЛЕНДЖ ВЕДУЧОМУ</span>
                  <span className="tabular-nums">{challengeRemaining}с</span>
                </div>
                <p className="mt-2 text-sm font-extrabold leading-snug text-white">
                  {activeEvent.payload?.challengeText}
                </p>
              </div>
            )}

            {activeEvent.type === 'ROUND_WIN' && (
              <div className="event-banner-enter w-full max-w-[310px] rounded-2xl border-2 border-emerald-400/80 bg-[#041f1c]/92 p-4 text-center shadow-[0_0_55px_rgba(16,185,129,0.45)] backdrop-blur-xl">
                <div className="font-display text-xs font-black uppercase tracking-widest text-emerald-300">
                  🏆 СЛОВО ВГАДАНО!
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.winner?.avatar, backendBase)}
                  alt=""
                  className="mx-auto mt-2 h-16 w-16 rounded-full border-2 border-emerald-300 object-cover"
                />
                <div className="mt-1.5 text-base font-black text-white">
                  {activeEvent.payload?.winner?.nickname}
                </div>
                <div className="mt-1 font-display text-lg font-black tracking-wider text-amber-300">
                  {activeEvent.payload?.word}
                </div>
                <div className="mt-1 text-xs font-extrabold text-emerald-200">
                  +{formatScore(activeEvent.payload?.points)} балів у рейтинг!
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
