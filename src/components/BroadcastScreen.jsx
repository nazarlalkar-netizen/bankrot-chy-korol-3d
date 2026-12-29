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

export default function BroadcastScreen() {
  const {
    conn,
    gameState,
    audioUnlocked,
    unlockStudioAudio,
    hostMicLive,
    hostVoiceLevelRef,
    activeMemeTrigger,
    actions,
  } = useGameBridge('viewer');

  const [reducedMotion, setReducedMotion] = useState(false);
  const [visibleOpener, setVisibleOpener] = useState(null);
  const [visibleMemeStamp, setVisibleMemeStamp] = useState(null);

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

  const round = gameState?.round;
  const leaderboard = gameState?.leaderboard || [];
  const letterWave = gameState?.letterWave;
  const activeEvent = gameState?.activeEvent;
  const isGodMode = Boolean(gameState?.kingOfStream) || activeEvent?.type === 'GOD_MODE';
  const cameraSlotEnabled = Boolean(gameState?.settings?.cameraSlotEnabled);

  const rawSpinnerAvatar =
    activeEvent?.type === 'SPIN'
      ? activeEvent.payload?.spinner?.avatar
      : activeEvent?.type === 'BLACK_BOX'
        ? activeEvent.payload?.player?.avatar
        : gameState?.currentSpinner?.avatar || leaderboard[0]?.avatar || '';

  const spinnerAvatar = resolveAvatarUrl(rawSpinnerAvatar, conn.backendUrl);

  const top3 = [leaderboard[0] || null, leaderboard[1] || null, leaderboard[2] || null];
  const waveDuration = Math.max(1, letterWave?.duration || 15);
  const waveLeft = Math.max(0, letterWave?.secondsLeft ?? 15);
  const hasOverlayModal =
    activeEvent &&
    ['BLACK_BOX', 'SNIPER', 'GOD_MODE', 'HOST_CHALLENGE', 'ROUND_WIN'].includes(activeEvent.type);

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
          spinnerNickname={gameState?.currentSpinner?.nickname || ''}
          godMode={isGodMode}
          reducedMotion={reducedMotion}
          onWheelSpinComplete={(eventId) => actions.notifyWheelLanded(eventId)}
        />

        {/* Gentle dim backdrop only during center modal events */}
        {hasOverlayModal && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-[#04060e]/50 backdrop-blur-[2px] transition-opacity duration-300"
          />
        )}

        {/* King of Stream subtle golden screen aura */}
        {isGodMode && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] border-2 border-amber-400/75 shadow-[inset_0_0_55px_rgba(255,184,0,0.3)]"
          />
        )}

        {/* =======================================================
            0% - 11%: TOP TIKTOK SAFE ZONE
           ======================================================= */}
        <header
          style={{ top: 0, height: '11%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex items-end justify-between px-3 pb-1.5"
        >
          <div className="flex items-center gap-1.5">
            <span className="font-display rounded-full border border-amber-400/35 bg-[#090d1b]/80 px-2.5 py-0.5 text-[9px] font-extrabold tracking-widest text-amber-300 shadow-sm backdrop-blur-md">
              БАНКРОТ ЧИ КОРОЛЬ
            </span>
          </div>

          <div
            className={`pointer-events-auto flex items-center gap-1.5 transition-all duration-300 ${
              cameraSlotEnabled ? 'mr-[27%]' : ''
            }`}
          >
            {hostMicLive && (
              <span className="flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-950/75 px-2 py-0.5 text-[9px] font-extrabold text-emerald-200 backdrop-blur-md">
                <Mic className="mic-pulse h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
                <span>ГОЛОС</span>
              </span>
            )}
            {!audioUnlocked && (
              <button
                type="button"
                onClick={unlockStudioAudio}
                className="flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/90 px-2.5 py-1 text-[10px] font-black text-slate-950 shadow-lg shadow-amber-500/25 transition hover:bg-amber-300 active:scale-95"
              >
                <Volume2 className="h-3 w-3" aria-hidden="true" />
                <span>Увімкнути звук</span>
              </button>
            )}
          </div>
        </header>

        {/* =======================================================
            11% - 19%: TOP-3 П'ЄДЕСТАЛ ЕФІРУ + КАТЕГОРІЯ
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
                ? 'border-amber-400/65 bg-gradient-to-b from-amber-950/65 to-[#090d1b]/90 -translate-y-0.5 shadow-[0_6px_18px_rgba(255,184,0,0.18)]'
                : isSecond
                  ? 'border-slate-300/40 bg-[#0b1022]/85'
                  : 'border-orange-500/40 bg-[#120d17]/85';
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
                        className={`font-display absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] font-black ${rankBadge}`}
                      >
                        {rank}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-0.5 truncate text-[10px] font-extrabold text-slate-100">
                      <span className="truncate">
                        {player ? truncateNick(player.nickname, 10) : 'Вільне'}
                      </span>
                      {player?.hasShield && (
                        <Shield
                          className="h-2.5 w-2.5 shrink-0 fill-emerald-400/30 text-emerald-300"
                          aria-label="Щит"
                        />
                      )}
                    </div>
                    <div
                      className={`font-display tabular-nums text-[11px] font-black ${
                        isFirst ? 'text-amber-300' : isSecond ? 'text-slate-200' : 'text-orange-300'
                      }`}
                    >
                      {player ? formatScore(player.score) : '0'}
                    </div>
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
          {/* Thin category & round badge */}
          <div className="mb-1 flex items-center gap-1.5">
            <span className="font-display rounded-full border border-amber-400/40 bg-[#0d1224]/90 px-2.5 py-0.5 text-[9px] font-extrabold tracking-wider text-amber-300">
              {round?.category || 'УКР ЖИЗА 100%'}
            </span>
            <span className="font-display tabular-nums rounded-full border border-white/10 bg-[#0d1224]/80 px-2 py-0.5 text-[9px] font-bold text-slate-300">
              #{round?.roundNumber || 1}
            </span>
            {round?.donorName && (
              <span className="rounded-full border border-amber-300/60 bg-amber-500/20 px-2 py-0.5 text-[9px] font-extrabold text-amber-200">
                👑 від @{truncateNick(round.donorName, 12)}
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
                <span className="rounded-full border border-emerald-400/45 bg-emerald-950/85 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200 shadow backdrop-blur-md">
                  💡 {round.hint1}
                </span>
              )}
              {round?.hint2Visible && round?.hint2 && (
                <span className="rounded-full border border-amber-400/50 bg-amber-950/85 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200 shadow backdrop-blur-md">
                  🔥 {round.hint2}
                </span>
              )}
            </div>
          )}

          {/* 1.8s Opener Chip floating neatly above the 3D tiles */}
          {visibleOpener && (
            <div className="event-banner-enter mt-auto mb-0.5 flex items-center gap-1.5 rounded-full border border-emerald-400/55 bg-[#071916]/90 px-2.5 py-1 shadow-lg backdrop-blur-md">
              <img
                src={resolveAvatarUrl(visibleOpener.openerAvatar, conn.backendUrl)}
                alt=""
                className="h-5 w-5 rounded-full object-cover ring-1 ring-emerald-400"
              />
              <span className="text-[11px] font-extrabold text-emerald-200">
                {truncateNick(visibleOpener.openerName, 12)} відкрив «{visibleOpener.letter}» ×
                {visibleOpener.count}{' '}
                <span className="text-amber-300">(+{visibleOpener.points})</span>
              </span>
            </div>
          )}
        </section>

        {/* =======================================================
            44% - 71%: КОЛЕСО ХАОСУ (СВІТЛА ДОРІЖКА, ЧЕРГА)
           ======================================================= */}
        <div
          style={{ top: '44%', height: '27%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex flex-col justify-between px-3 py-1"
        >
          <div className="flex items-start justify-between">
            {gameState?.currentSpinner && (
              <span className="flex items-center gap-1 rounded-full border border-amber-400/35 bg-[#090d1b]/80 px-2 py-0.5 text-[10px] font-bold text-amber-200 backdrop-blur-md">
                <span>🎡</span>
                <span className="truncate max-w-[110px]">{gameState.currentSpinner.nickname}</span>
              </span>
            )}
            {(gameState?.queueLength || 0) > 0 && (
              <span className="font-display tabular-nums ml-auto rounded-full border border-white/15 bg-[#090d1b]/80 px-2 py-0.5 text-[10px] font-extrabold text-slate-200 backdrop-blur-md">
                Черга: {gameState.queueLength}
              </span>
            )}
          </div>

          {activeEvent?.type === 'SPIN' && activeEvent.payload?.resultBanner && (
            <div className="event-banner-enter mx-auto mb-0.5 rounded-xl border border-amber-400/60 bg-[#0b1022]/95 px-3 py-1.5 text-center shadow-xl backdrop-blur-md">
              <span className="font-display text-[11px] font-black text-amber-300">
                {activeEvent.payload.resultBanner}
              </span>
            </div>
          )}
        </div>

        {/* =======================================================
            71% - 77%: КОМПАКТНА СМУГА «ХВИЛЯ ЛІТЕР»
           ======================================================= */}
        <section
          aria-label="Хвиля літер"
          style={{ top: '71%', height: '6%' }}
          className="pointer-events-none absolute inset-x-0 z-20 flex items-center px-3"
        >
          <div className="luxury-gold-card flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 backdrop-blur-md">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between text-[10px] font-extrabold">
                <span className="font-display flex items-center gap-1 tracking-wide text-amber-300">
                  {letterWave?.paused ? (
                    <>
                      <Pause className="h-3 w-3 text-rose-400" aria-hidden="true" />
                      <span className="text-rose-300">ПАУЗА</span>
                    </>
                  ) : (
                    <span>ХВИЛЯ ЛІТЕР</span>
                  )}
                </span>
                <span className="font-display tabular-nums text-emerald-300">{waveLeft}с</span>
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
                    className={`font-display tabular-nums flex items-center gap-0.5 rounded-lg border px-1.5 py-0.5 text-[10px] font-black ${
                      idx === 0
                        ? 'border-emerald-400/60 bg-emerald-950/75 text-emerald-200'
                        : 'border-amber-400/35 bg-[#121830] text-amber-200'
                    }`}
                  >
                    <span>{item.letter}</span>
                    <span className="text-[8px] opacity-75">×{item.count}</span>
                  </span>
                ))
              ) : (
                <span className="text-[10px] font-bold text-slate-400">Пиши літеру…</span>
              )}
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
          <p className="w-full truncate rounded-full border border-amber-400/20 bg-[#05070f]/80 px-3 py-1 text-center text-[10px] font-bold tracking-wide text-amber-200/90 backdrop-blur-sm">
            Пиши літеру або слово в чат • Подарунок = Крутити 3D-Барабан
          </p>
        </footer>

        {/* =======================================================
            1.5-СЕКУНДНИЙ ЦЕНТРАЛЬНИЙ МЕМ-ШТАМП
           ======================================================= */}
        {visibleMemeStamp && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-40 grid place-items-center px-4"
          >
            <div
              className="meme-stamp-enter rounded-2xl border-2 bg-[#070a16]/92 px-5 py-3 text-center shadow-2xl backdrop-blur-md"
              style={{
                borderColor: visibleMemeStamp.meme.accent,
                boxShadow: `0 0 38px ${visibleMemeStamp.meme.accent}55, inset 0 0 20px ${visibleMemeStamp.meme.accent}25`,
              }}
            >
              <div
                className="font-display text-lg font-black tracking-tight sm:text-xl"
                style={{ color: visibleMemeStamp.meme.accent }}
              >
                {visibleMemeStamp.meme.stamp}
              </div>
            </div>
          </div>
        )}

        {/* =======================================================
            ПОСЛІДОВНІ СПЕЦПОДІЇ З ЧЕРГИ (STRICT 1-AT-A-TIME)
           ======================================================= */}
        {hasOverlayModal && (
          <div className="pointer-events-none absolute inset-x-4 top-[42%] z-30 -translate-y-1/2">
            {activeEvent.type === 'BLACK_BOX' && (
              <div className="event-banner-enter luxury-gold-card rounded-3xl p-4 text-center shadow-2xl">
                <div className="mb-2 flex items-center justify-center gap-2">
                  <Package className="h-5 w-5 text-amber-300" aria-hidden="true" />
                  <span className="font-display text-xs font-black tracking-widest text-amber-300">
                    ЧОРНА СКРИНЬКА
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-14 w-14 rounded-full object-cover ring-2 ring-amber-400"
                />
                <div className="text-xs font-bold text-slate-300">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-display mt-1 text-base font-black text-amber-200">
                  {activeEvent.payload?.effectTitle}
                </div>
                <div className="mt-1 text-xs font-semibold text-slate-200">
                  {activeEvent.payload?.effectDesc}
                </div>
              </div>
            )}

            {activeEvent.type === 'SNIPER' && (
              <div className="event-banner-enter rounded-3xl border border-purple-400/70 bg-gradient-to-b from-purple-950/95 to-[#090d1b]/95 p-4 text-center shadow-[0_0_50px_rgba(123,44,191,0.5)] backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-2">
                  <Crosshair className="h-5 w-5 text-purple-300" aria-hidden="true" />
                  <span className="font-display text-xs font-black tracking-widest text-purple-200">
                    СНАЙПЕР-УДАР!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-14 w-14 rounded-full object-cover ring-2 ring-purple-400"
                />
                <div className="font-display text-sm font-black text-white">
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
                  <span className="font-display text-sm font-black tracking-wider">
                    КОРОЛЬ ЕФІРУ!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-16 w-16 rounded-full object-cover ring-4 ring-amber-300 shadow-lg"
                />
                <div className="font-display text-base font-black text-amber-200">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-display mt-1 text-xs font-extrabold text-emerald-300">
                  +{formatScore(activeEvent.payload?.points)} БАЛІВ • ЗАМОВЛЯЄ НАСТУПНЕ СЛОВО
                </div>
              </div>
            )}

            {activeEvent.type === 'HOST_CHALLENGE' && (
              <div className="event-banner-enter rounded-3xl border-2 border-rose-500/80 bg-gradient-to-b from-rose-950/95 to-[#120710]/95 p-4 text-center shadow-[0_0_50px_rgba(255,42,84,0.45)] backdrop-blur-md">
                <div className="mb-1.5 flex items-center justify-center gap-1.5 text-amber-300">
                  <Flame className="h-5 w-5 text-rose-400" aria-hidden="true" />
                  <span className="font-display text-xs font-black tracking-wider">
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
                  <span className="font-display text-xs font-black tracking-widest">
                    СЛОВО ВГАДАНО!
                  </span>
                  <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.winner?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-16 w-16 rounded-full object-cover ring-4 ring-emerald-400 shadow-lg"
                />
                <div className="font-display text-sm font-black text-white">
                  {activeEvent.payload?.winner?.nickname}
                </div>
                <div className="font-display mt-2 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-lg font-black tracking-widest text-amber-300">
                  {activeEvent.payload?.word}
                </div>
                <div className="mt-2 text-xs font-extrabold text-emerald-300">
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
