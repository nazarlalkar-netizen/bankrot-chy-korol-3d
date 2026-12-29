import { useEffect, useState } from 'react';
import {
  Crown,
  Mic,
  Volume2,
  Sparkles,
  Pause,
  Shield,
  Package,
  Crosshair,
  Flame,
  Trophy,
  Zap,
  Heart,
} from 'lucide-react';
import Studio3D from './Studio3D.jsx';
import { useGameBridge } from '../engine/useGameBridge.js';
import { resolveAvatarUrl } from '../data/gameConstants.js';

function formatScore(val) {
  return Number(val || 0).toLocaleString('uk-UA');
}

function truncateNick(nick, max = 10) {
  const s = String(nick || 'Глядач');
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function isMirrorQuery() {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('mirror') === '1';
}

export default function BroadcastScreen() {
  const [silentMirror] = useState(() => isMirrorQuery());

  const {
    conn,
    gameState,
    audioUnlocked,
    unlockStudioAudio,
    hostMicLive,
    hostVoiceLevelRef,
    activeMemeTrigger,
    activeRoastTrigger,
    likeExplosionTs,
    actions,
  } = useGameBridge('viewer', { silentMirror });

  const [reducedMotion, setReducedMotion] = useState(false);
  const [visibleOpener, setVisibleOpener] = useState(null);
  const [visibleMemeStamp, setVisibleMemeStamp] = useState(null);
  const [visibleRoast, setVisibleRoast] = useState(null);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // 1.8s opener badge when a letter wave reveals tile(s)
  const lastResultTs = gameState?.letterWave?.lastResult?.ts;
  useEffect(() => {
    const res = gameState?.letterWave?.lastResult;
    if (!res?.ts || !res?.found) return;
    setVisibleOpener(res);
    const timer = setTimeout(() => setVisibleOpener(null), 1800);
    return () => clearTimeout(timer);
  }, [lastResultTs]);

  // 1.5s center meme stamp triggered from Admin soundboard
  useEffect(() => {
    if (!activeMemeTrigger?.ts || !activeMemeTrigger?.meme) return;
    setVisibleMemeStamp(activeMemeTrigger);
    const timer = setTimeout(() => setVisibleMemeStamp(null), 1500);
    return () => clearTimeout(timer);
  }, [activeMemeTrigger?.ts]);

  // 4.0s Roast-to-Screen popup triggered from Admin chat
  const roastPayload = activeRoastTrigger || gameState?.activeRoast;
  useEffect(() => {
    if (!roastPayload?.ts) return;
    setVisibleRoast(roastPayload);
    const timer = setTimeout(() => setVisibleRoast(null), roastPayload.durationMs || 4000);
    return () => clearTimeout(timer);
  }, [roastPayload?.ts]);

  const round = gameState?.round;
  const leaderboard = gameState?.leaderboard || [];
  const letterWave = gameState?.letterWave;
  const likeMeter = gameState?.likeMeter;
  const traffic = gameState?.traffic;
  const activeEvent = gameState?.activeEvent;

  const isGodMode = Boolean(gameState?.kingOfStream) || activeEvent?.type === 'GOD_MODE';
  const isBlitz = Boolean(round?.blitzActive);
  const isHype = Boolean(traffic?.hypeActive);
  const cameraSlotEnabled = Boolean(gameState?.settings?.cameraSlotEnabled);

  const activeSpinnerObj =
    activeEvent?.type === 'SPIN'
      ? activeEvent.payload?.spinner
      : activeEvent?.type === 'BLACK_BOX'
        ? activeEvent.payload?.player
        : gameState?.currentSpinner || leaderboard[0] || null;

  const spinnerAvatar = resolveAvatarUrl(activeSpinnerObj?.avatar || '', conn.backendUrl);
  const spinnerNick = activeSpinnerObj?.nickname || 'Шоу чекає';

  const top3 = [leaderboard[0] || null, leaderboard[1] || null, leaderboard[2] || null];
  const waveDuration = Math.max(1, letterWave?.duration || 15);
  const waveLeft = Math.max(0, letterWave?.secondsLeft ?? 15);
  const likeCurrent = likeMeter?.current ?? 0;
  const likeTarget = Math.max(1, likeMeter?.target ?? 150);

  const hasOverlayModal =
    activeEvent &&
    ['BLACK_BOX', 'SNIPER', 'GOD_MODE', 'HOST_CHALLENGE', 'ROUND_WIN', 'LIKE_CHARGE'].includes(
      activeEvent.type
    );

  return (
    <main className="broadcast-viewport select-none">
      <div className="stage-9-16 relative text-slate-100">
        {/* Full-bleed 3D Luxury PBR Studio */}
        <Studio3D
          revealedLetters={round?.revealedLetters || []}
          activeEvent={activeEvent}
          activeMemeTrigger={activeMemeTrigger}
          hostVoiceLevelRef={hostVoiceLevelRef}
          spinnerAvatarUrl={spinnerAvatar}
          spinnerNickname={spinnerNick}
          godMode={isGodMode}
          blitzActive={isBlitz}
          hypeActive={isHype}
          likeExplosionTs={likeExplosionTs}
          reducedMotion={reducedMotion}
          onWheelSpinComplete={(eventId) => actions.notifyWheelLanded(eventId)}
        />

        {/* Gentle dim backdrop only during center modal events */}
        {hasOverlayModal && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-[#04060e]/52 backdrop-blur-[2px] transition-opacity duration-300"
          />
        )}

        {/* Screen Edge Auras: King > Blitz > Hype */}
        {isGodMode ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] border-2 border-amber-400/80 shadow-[inset_0_0_55px_rgba(255,184,0,0.34)]"
          />
        ) : isBlitz ? (
          <div
            aria-hidden="true"
            className="blitz-frame-pulse pointer-events-none absolute inset-0 z-10 rounded-[inherit] border-2 border-rose-500/75"
          />
        ) : isHype ? (
          <div
            aria-hidden="true"
            className="hype-frame-pulse pointer-events-none absolute inset-0 z-10 rounded-[inherit] border-2 border-amber-400/60"
          />
        ) : null}

        {/* =======================================================
            0% - 11%: TOP TIKTOK SAFE ZONE
           ======================================================= */}
        <header
          style={{ top: 0, height: '11%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex items-end justify-between gap-1.5 px-3 pb-1.5"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="font-show show-title-gold rounded-full border border-amber-400/40 bg-[#070b18]/88 px-2.5 py-0.5 text-[10px] tracking-wider shadow-md backdrop-blur-md">
              БАНКРОТ ЧИ КОРОЛЬ
            </span>
            {isBlitz && (
              <span className="font-tech tabular-nums flex items-center gap-0.5 rounded-full border border-rose-400/75 bg-rose-950/90 px-2 py-0.5 text-[9px] text-rose-200 shadow-md">
                <Zap className="h-2.5 w-2.5 text-amber-300" aria-hidden="true" />
                <span>БЛІЦ x2 · {round?.blitzSecondsLeft ?? 0}с</span>
              </span>
            )}
            {!isBlitz && isHype && (
              <span className="font-tech tabular-nums flex items-center gap-0.5 rounded-full border border-amber-400/70 bg-amber-950/85 px-2 py-0.5 text-[9px] text-amber-200 shadow-md">
                <Flame className="h-2.5 w-2.5 text-orange-400" aria-hidden="true" />
                <span>ХАЙП x2</span>
              </span>
            )}
          </div>

          <div
            className={`pointer-events-auto flex shrink-0 items-center gap-1.5 transition-all duration-300 ${
              cameraSlotEnabled ? 'mr-[27%]' : ''
            }`}
          >
            {hostMicLive && (
              <span className="flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-950/80 px-2 py-0.5 text-[9px] font-extrabold text-emerald-200 backdrop-blur-md">
                <Mic className="mic-pulse h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
                <span>ГОЛОС</span>
              </span>
            )}
            {!audioUnlocked && !silentMirror && (
              <button
                type="button"
                onClick={unlockStudioAudio}
                className="flex items-center gap-1 rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-300 to-amber-500 px-2.5 py-1 text-[10px] font-black text-slate-950 shadow-lg shadow-amber-500/30 transition hover:brightness-110 active:scale-95"
              >
                <Volume2 className="h-3 w-3" aria-hidden="true" />
                <span>Увімкнути звук</span>
              </button>
            )}
          </div>
        </header>

        {/* =======================================================
            11% - 19%: TOP-3 П'ЄДЕСТАЛ (ІЗ ВІНСТРІКАМИ ТА ТИТУЛАМИ)
           ======================================================= */}
        <section
          aria-label="Лідери ефіру"
          style={{ top: '11%', height: '8%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex flex-col justify-center px-2.5"
        >
          <div className="grid grid-cols-3 items-center gap-1.5">
            {top3.map((player, idx) => {
              const rank = idx + 1;
              const isFirst = rank === 1;
              const isSecond = rank === 2;
              const cardBorder = isFirst
                ? 'border-amber-400/75 bg-gradient-to-b from-amber-950/75 to-[#090d1b]/92 -translate-y-0.5 shadow-[0_6px_18px_rgba(255,184,0,0.22)]'
                : isSecond
                  ? 'border-slate-300/45 bg-[#0b1022]/88'
                  : 'border-orange-500/45 bg-[#120d17]/88';
              const rankBadge = isFirst
                ? 'bg-amber-400 text-slate-950'
                : isSecond
                  ? 'bg-slate-200 text-slate-950'
                  : 'bg-orange-400 text-slate-950';

              return (
                <div
                  key={rank}
                  className={`flex items-center gap-1.5 rounded-xl border px-1.5 py-1 backdrop-blur-md transition-transform ${cardBorder}`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={resolveAvatarUrl(player?.avatar, conn.backendUrl)}
                      alt=""
                      className={`h-7 w-7 rounded-full object-cover ${
                        isFirst
                          ? 'ring-2 ring-amber-400'
                          : isSecond
                            ? 'ring-1 ring-slate-300'
                            : 'ring-1 ring-orange-400'
                      }`}
                    />
                    {isFirst ? (
                      <Crown
                        className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 fill-amber-400 text-amber-200 drop-shadow"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className={`font-tech absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] ${rankBadge}`}
                      >
                        {rank}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 leading-none">
                    <div className="flex items-center gap-0.5 truncate text-[10px] font-extrabold text-slate-100">
                      <span className="truncate">
                        {player ? truncateNick(player.nickname, 9) : 'Вільне'}
                      </span>
                      {player?.hasShield && (
                        <Shield
                          className="h-2.5 w-2.5 shrink-0 fill-emerald-400/30 text-emerald-300"
                          aria-label="Щит"
                        />
                      )}
                      {(player?.streak || 0) >= 2 && (
                        <span className="shrink-0 rounded bg-orange-500/25 px-0.5 text-[8px] font-black text-orange-300">
                          🔥{player.streak}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-between gap-1">
                      <span
                        className={`font-tech tabular-nums text-[11px] ${
                          isFirst ? 'text-amber-300' : isSecond ? 'text-slate-200' : 'text-orange-300'
                        }`}
                      >
                        {player ? formatScore(player.score) : '0'}
                      </span>
                    </div>
                    {player?.title && (
                      <div className="mt-0.5 truncate text-[7.5px] font-bold tracking-tight text-slate-300/85">
                        {player.title}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* =======================================================
            19% - 44%: ЗОНА ЗАГАДКИ ТА ПІДКАЗОК (3D ТАБЛО ПІД НЕЮ)
           ======================================================= */}
        <section
          aria-label="Загадка раунду"
          style={{ top: '19%', height: '25%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center px-3 pt-0.5"
        >
          <div className="mb-1 flex flex-wrap items-center justify-center gap-1">
            <span className="font-tech rounded-full border border-amber-400/45 bg-[#0d1224]/92 px-2.5 py-0.5 text-[9px] tracking-wider text-amber-300">
              {round?.category || 'УКР ЖИЗА 100%'}
            </span>
            <span className="font-tech tabular-nums rounded-full border border-white/15 bg-[#0d1224]/85 px-2 py-0.5 text-[9px] text-slate-300">
              #{round?.roundNumber || 1}
            </span>
            {(traffic?.multiplier || 1) > 1 && (
              <span className="font-tech rounded-full border border-rose-400/70 bg-rose-950/90 px-2 py-0.5 text-[9px] text-amber-200">
                x{traffic.multiplier} БАЛИ
              </span>
            )}
            {round?.donorName && (
              <span className="rounded-full border border-amber-300/65 bg-amber-500/20 px-2 py-0.5 text-[9px] font-extrabold text-amber-200">
                👑 від @{truncateNick(round.donorName, 11)}
              </span>
            )}
          </div>

          {/* Luxury Obsidian & Gold Clue Card */}
          <div className="luxury-gold-card w-full rounded-2xl px-3.5 py-2 text-center backdrop-blur-md">
            <p className="line-clamp-3 text-[13px] font-extrabold leading-snug text-slate-50 sm:text-[14px]">
              {round?.clue || 'Готуємо нову загадку…'}
            </p>
          </div>

          {/* Hints if opened by Wheel or Host */}
          {(round?.hint1Visible || round?.hint2Visible) && (
            <div className="event-banner-enter mt-1 flex flex-wrap justify-center gap-1">
              {round?.hint1Visible && round?.hint1 && (
                <span className="rounded-full border border-emerald-400/50 bg-emerald-950/90 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200 shadow backdrop-blur-md">
                  💡 {round.hint1}
                </span>
              )}
              {round?.hint2Visible && round?.hint2 && (
                <span className="rounded-full border border-amber-400/55 bg-amber-950/90 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200 shadow backdrop-blur-md">
                  🔥 {round.hint2}
                </span>
              )}
            </div>
          )}

          {/* 1.8s Opener Chip floating neatly above the 3D tiles */}
          {visibleOpener && (
            <div className="event-banner-enter mt-auto mb-0.5 flex items-center gap-1.5 rounded-full border border-emerald-400/60 bg-[#071916]/92 px-2.5 py-1 shadow-lg backdrop-blur-md">
              <img
                src={resolveAvatarUrl(visibleOpener.openerAvatar, conn.backendUrl)}
                alt=""
                className="h-5 w-5 rounded-full object-cover ring-1 ring-emerald-400"
              />
              <span className="text-[11px] font-extrabold text-emerald-200">
                {truncateNick(visibleOpener.openerName, 12)} відкрив «{visibleOpener.letter}» ×
                {visibleOpener.count}{' '}
                <span className="font-tech text-amber-300">(+{visibleOpener.points})</span>
              </span>
            </div>
          )}
        </section>

        {/* =======================================================
            42.4% - 68.5%: КОЛЕСО ХАОСУ — СИМЕТРИЧНА ЦЕНТРОВАНА КАПСУЛА НАД СТРІЛКОЮ
           ======================================================= */}
        <div
          style={{ top: '42.4%', height: '26.1%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center justify-between px-3"
        >
          {/* Centered symmetric pill cleanly integrated right above top wheel pointer */}
          <div className="flex items-center justify-center gap-1.5 rounded-full border border-amber-400/50 bg-[#070b18]/88 px-2.5 py-0.5 shadow-[0_4px_16px_rgba(0,0,0,0.6)] backdrop-blur-md">
            <span className="font-tech text-[9px] tracking-wider text-amber-300">
              🎡 КРУТИТЬ:
            </span>
            {activeSpinnerObj && (
              <img
                src={spinnerAvatar}
                alt=""
                className="h-4 w-4 rounded-full object-cover ring-1 ring-amber-400"
              />
            )}
            <span className="max-w-[105px] truncate text-[10px] font-extrabold text-white">
              {truncateNick(spinnerNick, 12)}
            </span>
            {(gameState?.queueLength || 0) > 0 && (
              <span className="font-tech tabular-nums rounded-full bg-amber-400/20 px-1.5 py-0 text-[9px] text-amber-200">
                +{gameState.queueLength}
              </span>
            )}
          </div>

          {activeEvent?.type === 'SPIN' && activeEvent.payload?.resultBanner && (
            <div className="event-banner-enter mx-auto mb-1 rounded-xl border border-amber-400/75 bg-[#0b1022]/95 px-3.5 py-1.5 text-center shadow-2xl backdrop-blur-md">
              <span className="font-show text-[12px] tracking-wide text-amber-300">
                {activeEvent.payload.resultBanner}
              </span>
            </div>
          )}
        </div>

        {/* =======================================================
            68.5% - 77%: ШКАЛА ЛАЙКІВ + СМУГА «ХВИЛЯ ЛІТЕР»
           ======================================================= */}
        <section
          aria-label="Заряд лайків і Хвиля літер"
          style={{ top: '68.5%', height: '8.5%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex items-center px-3"
        >
          <div className="luxury-gold-card flex w-full flex-col gap-1.5 rounded-xl px-2.5 py-1.5 backdrop-blur-md">
            {/* Compact Like Charge Meter */}
            <div className="flex items-center gap-2">
              <span className="font-tech flex shrink-0 items-center gap-1 text-[8.5px] tracking-wide text-rose-300">
                <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-400" aria-hidden="true" />
                <span>ТАПАЙ ЕКРАН — ЗАРЯДЖАЙ БАРАБАН!</span>
              </span>
              <progress
                className="like-progress flex-1"
                max={likeTarget}
                value={Math.min(likeTarget, likeCurrent)}
                aria-label={`Лайки ${likeCurrent} з ${likeTarget}`}
              />
              <span className="font-tech tabular-nums shrink-0 text-[9px] text-amber-300">
                {likeCurrent}/{likeTarget}
              </span>
            </div>

            {/* Letter Wave Row */}
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center justify-between text-[9.5px] font-extrabold">
                  <span className="font-tech flex items-center gap-1 tracking-wide text-amber-300">
                    {letterWave?.paused ? (
                      <>
                        <Pause className="h-2.5 w-2.5 text-rose-400" aria-hidden="true" />
                        <span className="text-rose-300">ПАУЗА</span>
                      </>
                    ) : (
                      <span>ХВИЛЯ ЛІТЕР</span>
                    )}
                  </span>
                  <span className="font-tech tabular-nums text-emerald-300">{waveLeft}с</span>
                </div>
                <progress
                  className="wave-progress block"
                  max={waveDuration}
                  value={waveLeft}
                  aria-label={`Залишилось ${waveLeft} секунд`}
                />
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {(letterWave?.topLetters || []).length > 0 ? (
                  letterWave.topLetters.map((item, idx) => (
                    <span
                      key={item.letter}
                      className={`font-tech tabular-nums flex items-center gap-0.5 rounded-lg border px-1.5 py-0.5 text-[10px] ${
                        idx === 0
                          ? 'border-emerald-400/65 bg-emerald-950/80 text-emerald-200'
                          : 'border-amber-400/40 bg-[#121830] text-amber-200'
                      }`}
                    >
                      <span>{item.letter}</span>
                      <span className="text-[8px] opacity-75">×{item.count}</span>
                    </span>
                  ))
                ) : (
                  <span className="text-[9.5px] font-bold text-slate-400">Пиши літеру…</span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* =======================================================
            77% - 100%: НИЖНЯ SAFE ZONE ПІД КОМЕНТАРІ TIKTOK
           ======================================================= */}
        <footer
          style={{ top: '77%', height: '23%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center justify-start px-3 pt-1.5"
        >
          <p className="w-full truncate rounded-full border border-amber-400/20 bg-[#05070f]/82 px-3 py-1 text-center text-[10px] font-bold tracking-wide text-amber-200/90 backdrop-blur-sm">
            Пиши літеру або слово • Тапай лайки • Подарунок = 3D-Барабан
          </p>
        </footer>

        {/* =======================================================
            1.5-СЕКУНДНИЙ ЦЕНТРАЛЬНИЙ МЕМ-ШТАМП
           ======================================================= */}
        {visibleMemeStamp && !visibleRoast && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-40 grid place-items-center px-4"
          >
            <div
              className="meme-stamp-enter rounded-2xl border-2 bg-[#070a16]/94 px-5 py-3 text-center shadow-2xl backdrop-blur-md"
              style={{
                borderColor: visibleMemeStamp.meme.accent,
                boxShadow: `0 0 38px ${visibleMemeStamp.meme.accent}55, inset 0 0 20px ${visibleMemeStamp.meme.accent}25`,
              }}
            >
              <div
                className="font-show show-stamp-text text-xl tracking-wide sm:text-2xl"
                style={{ color: visibleMemeStamp.meme.accent }}
              >
                {visibleMemeStamp.meme.stamp}
              </div>
            </div>
          </div>
        )}

        {/* =======================================================
            4-СЕКУНДНИЙ ROAST-TO-SCREEN ПОПАП («ЗАСВІТИТИ КОМЕНТ»)
           ======================================================= */}
        {visibleRoast && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-4 top-[43%] z-40 -translate-y-1/2"
          >
            <div
              className="meme-stamp-enter rounded-3xl border-2 bg-gradient-to-b from-[#131932]/96 to-[#060914]/96 p-4 text-center shadow-2xl backdrop-blur-md"
              style={{
                borderColor: visibleRoast.accent || '#FF2A54',
                boxShadow: `0 0 48px ${visibleRoast.accent || '#FF2A54'}66`,
              }}
            >
              <div
                className="font-show show-stamp-text mb-2 text-lg tracking-wide"
                style={{ color: visibleRoast.accent || '#FF2A54' }}
              >
                {visibleRoast.label}
              </div>
              <div className="mb-2 flex items-center justify-center gap-2">
                <img
                  src={resolveAvatarUrl(visibleRoast.avatar, conn.backendUrl)}
                  alt=""
                  className="h-9 w-9 rounded-full object-cover ring-2 ring-amber-300"
                />
                <span className="font-tech text-xs text-amber-200">
                  @{truncateNick(visibleRoast.nickname, 18)}
                </span>
              </div>
              <p className="rounded-2xl border border-white/15 bg-black/45 px-3 py-2 text-sm font-black leading-snug text-white">
                «{visibleRoast.text}»
              </p>
            </div>
          </div>
        )}

        {/* =======================================================
            ПОСЛІДОВНІ СПЕЦПОДІЇ З ЧЕРГИ (STRICT 1-AT-A-TIME)
           ======================================================= */}
        {hasOverlayModal && (
          <div className="pointer-events-none absolute inset-x-4 top-[42%] z-30 -translate-y-1/2">
            {activeEvent.type === 'LIKE_CHARGE' && (
              <div className="event-banner-enter rounded-3xl border-2 border-rose-400 bg-gradient-to-b from-rose-950/95 via-amber-950/85 to-[#090d1b]/95 p-4 text-center shadow-[0_0_55px_rgba(255,42,84,0.5)] backdrop-blur-md">
                <div className="mb-1 flex items-center justify-center gap-1.5 text-amber-300">
                  <Zap className="h-5 w-5 text-rose-400" aria-hidden="true" />
                  <span className="font-show show-title-gold text-sm">
                    ЗАРЯД ЧАТУ 100%!
                  </span>
                </div>
                <div className="text-xs font-extrabold text-slate-100">
                  {activeEvent.payload?.target} лайків зібрано — БЕЗКОШТОВНИЙ СПІН для чату!
                </div>
              </div>
            )}

            {activeEvent.type === 'BLACK_BOX' && (
              <div className="event-banner-enter luxury-gold-card rounded-3xl p-4 text-center shadow-2xl">
                <div className="mb-2 flex items-center justify-center gap-2">
                  <Package className="h-5 w-5 text-amber-300" aria-hidden="true" />
                  <span className="font-show show-title-gold text-sm tracking-wider">
                    ЧОРНА СКРИНЬКА
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-14 w-14 rounded-full object-cover ring-2 ring-amber-400"
                />
                <div className="text-xs font-extrabold text-slate-300">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-tech mt-1 text-base text-amber-200">
                  {activeEvent.payload?.effectTitle}
                </div>
                <div className="mt-1 text-xs font-bold text-slate-200">
                  {activeEvent.payload?.effectDesc}
                </div>
              </div>
            )}

            {activeEvent.type === 'SNIPER' && (
              <div className="event-banner-enter rounded-3xl border border-purple-400/75 bg-gradient-to-b from-purple-950/95 to-[#090d1b]/95 p-4 text-center shadow-[0_0_50px_rgba(123,44,191,0.5)] backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-2">
                  <Crosshair className="h-5 w-5 text-purple-300" aria-hidden="true" />
                  <span className="font-show show-stamp-text text-sm text-purple-200">
                    СНАЙПЕР-УДАР!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-14 w-14 rounded-full object-cover ring-2 ring-purple-400"
                />
                <div className="font-tech text-sm text-white">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="mt-1 text-xs font-extrabold text-emerald-300">
                  +2 літери на табло та +{formatScore(activeEvent.payload?.points)} балів!
                </div>
              </div>
            )}

            {activeEvent.type === 'GOD_MODE' && (
              <div className="event-banner-enter rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-900/95 via-[#171104]/95 to-[#080a14]/95 p-5 text-center shadow-[0_0_65px_rgba(255,184,0,0.55)] backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-1.5 text-amber-300">
                  <Crown className="h-6 w-6 fill-amber-400" aria-hidden="true" />
                  <span className="font-show show-title-gold text-base tracking-wider">
                    КОРОЛЬ ЕФІРУ!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-16 w-16 rounded-full object-cover ring-4 ring-amber-300 shadow-lg"
                />
                <div className="font-tech text-base text-amber-200">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-tech mt-1 text-xs text-emerald-300">
                  +{formatScore(activeEvent.payload?.points)} БАЛІВ • ЗАМОВЛЯЄ НАСТУПНЕ СЛОВО
                </div>
              </div>
            )}

            {activeEvent.type === 'HOST_CHALLENGE' && (
              <div className="event-banner-enter rounded-3xl border-2 border-rose-500/80 bg-gradient-to-b from-rose-950/95 to-[#120710]/95 p-4 text-center shadow-[0_0_50px_rgba(255,42,84,0.45)] backdrop-blur-md">
                <div className="mb-1.5 flex items-center justify-center gap-1.5 text-amber-300">
                  <Flame className="h-5 w-5 text-rose-400" aria-hidden="true" />
                  <span className="font-show show-stamp-text text-sm text-amber-300">
                    ЧЕЛЕНДЖ ВЕДУЧОМУ
                  </span>
                </div>
                <p className="text-sm font-black leading-snug text-white">
                  {activeEvent.payload?.challengeText}
                </p>
                <div className="mt-2 text-[11px] font-bold text-rose-200">
                  Виклик від: {activeEvent.payload?.by}
                </div>
              </div>
            )}

            {activeEvent.type === 'ROUND_WIN' && (
              <div className="event-banner-enter rounded-3xl border-2 border-emerald-400/85 bg-gradient-to-b from-emerald-950/95 via-[#071815]/95 to-[#060913]/95 p-5 text-center shadow-[0_0_65px_rgba(0,245,160,0.4)] backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-1.5 text-emerald-300">
                  <Trophy className="h-5 w-5 text-amber-300" aria-hidden="true" />
                  <span className="font-show show-stamp-text text-sm text-emerald-300">
                    СЛОВО ВГАДАНО!
                  </span>
                  <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.winner?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-16 w-16 rounded-full object-cover ring-4 ring-emerald-400 shadow-lg"
                />
                <div className="font-tech flex items-center justify-center gap-1.5 text-sm text-white">
                  <span>{activeEvent.payload?.winner?.nickname}</span>
                  {(activeEvent.payload?.winner?.streak || 0) >= 2 && (
                    <span className="rounded-full bg-orange-500/30 px-1.5 py-0.5 text-[10px] text-orange-300">
                      🔥×{activeEvent.payload.winner.streak}
                    </span>
                  )}
                </div>
                <div className="font-show mt-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-lg tracking-widest text-amber-300">
                  {activeEvent.payload?.word}
                </div>
                <div className="font-tech mt-2 text-xs text-emerald-300">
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
