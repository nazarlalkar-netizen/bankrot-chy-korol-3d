import { useEffect, useRef, useState } from 'react';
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
  Disc3,
  KeyRound,
} from 'lucide-react';
import Studio3D from './Studio3D.jsx';
import { useGameBridge } from '../engine/useGameBridge.js';
import {
  resolveAvatarUrl,
  getPlayerTitleBadge,
  DEFAULT_SCORING,
  DEFAULT_GAME_RULES,
  HUD_ROTATING_TIPS,
} from '../data/gameConstants.js';

function formatScore(val) {
  return Number(val || 0).toLocaleString('uk-UA');
}

function truncateNick(nick, max = 11) {
  const s = String(nick || 'Глядач');
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function isMirrorQuery() {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('mirror') === '1';
}

export default function BroadcastScreen() {
  const [silentMirror] = useState(() => isMirrorQuery());

  const boardSlotRef = useRef(null);
  const wheelSlotRef = useRef(null);

  const {
    conn,
    gameState,
    audioUnlocked,
    unlockStudioAudio,
    hostMicLive,
    hostVoiceLevelRef,
    activeMemeTrigger,
    activeRoastTrigger,
    activeGiftAlert,
    likeExplosionTs,
    actions,
  } = useGameBridge('viewer', { silentMirror });

  const [reducedMotion, setReducedMotion] = useState(false);
  const [visibleOpener, setVisibleOpener] = useState(null);
  const [visibleMemeStamp, setVisibleMemeStamp] = useState(null);
  const [visibleRoast, setVisibleRoast] = useState(null);
  const [visibleGiftAlert, setVisibleGiftAlert] = useState(null);
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setTipIndex((i) => (i + 1) % HUD_ROTATING_TIPS.length);
    }, 5500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // 1.8s opener badge when a letter wave/instant guess reveals tile(s)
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

  // 3.5–4.5s Top Safe Zone gift notification banner
  const giftAlertPayload = activeGiftAlert || gameState?.activeGiftAlert;
  useEffect(() => {
    if (!giftAlertPayload?.ts) return;
    setVisibleGiftAlert(giftAlertPayload);
    const dur = Math.max(3000, Number(giftAlertPayload.durationMs || 3800));
    const timer = setTimeout(() => setVisibleGiftAlert(null), dur);
    return () => clearTimeout(timer);
  }, [giftAlertPayload?.id, giftAlertPayload?.ts]);

  const round = gameState?.round;
  const leaderboard = gameState?.leaderboard || [];
  const letterWave = gameState?.letterWave;
  const likeMeter = gameState?.likeMeter;
  const traffic = gameState?.traffic;
  const settings = gameState?.settings;
  const scoring = { ...DEFAULT_SCORING, ...(settings?.scoring || {}) };
  const gameRules = { ...DEFAULT_GAME_RULES, ...(settings?.gameRules || {}) };
  const activeEvent = gameState?.activeEvent;
  const aiMode = gameState?.aiMode || settings?.aiMode || 'copilot';
  const activeDjTrack = gameState?.activeDjTrack || null;
  const turboChallenge = gameState?.turboChallenge || null;
  const activeVipNotice = gameState?.activeVipNotice || null;
  const activeAutoToast = gameState?.activeAutoToast || null;

  const isGodMode = Boolean(gameState?.kingOfStream) || activeEvent?.type === 'GOD_MODE';
  const isBlitz = Boolean(round?.blitzActive);
  const isHype = Boolean(traffic?.hypeActive);
  const cameraSlotEnabled = Boolean(settings?.cameraSlotEnabled);

  const topSafeZonePx = Number(gameRules.topSafeZonePx ?? 114);
  const safeTopPad =
    topSafeZonePx === 114
      ? 'calc(max(108px, 13.5dvh) + env(safe-area-inset-top))'
      : `calc(${Math.max(80, Math.min(180, topSafeZonePx))}px + env(safe-area-inset-top))`;

  const activeSpinnerObj =
    activeEvent?.type === 'SPIN'
      ? activeEvent.payload?.spinner
      : activeEvent?.type === 'BLACK_BOX'
        ? activeEvent.payload?.player
        : gameState?.currentSpinner || leaderboard[0] || null;

  const spinnerAvatar = resolveAvatarUrl(activeSpinnerObj?.avatar || '', conn.backendUrl);
  const spinnerNick = activeSpinnerObj?.nickname || 'Шоу чекає';

  const top3 = [leaderboard[0] || null, leaderboard[1] || null, leaderboard[2] || null];
  const waveDuration = Math.max(1, letterWave?.duration || 12);
  const waveLeft = Math.max(0, letterWave?.secondsLeft ?? 12);
  const likeCurrent = likeMeter?.current ?? 0;
  const likeTarget = Math.max(1, likeMeter?.target ?? 10000);

  const hasOverlayModal =
    activeEvent &&
    ['BLACK_BOX', 'SNIPER', 'BOSS_RAID', 'GOD_MODE', 'HOST_CHALLENGE', 'ROUND_WIN', 'LIKE_CHARGE'].includes(
      activeEvent.type
    );

  // Triggers exact DOM slot re-projection when siblings expand/collapse
  const layoutKey = `${round?.wordLength || 0}|${Boolean(round?.hint1Visible)}|${Boolean(
    round?.hint2Visible
  )}|${Boolean(round?.donorName)}|${Boolean(visibleOpener)}|${topSafeZonePx}|${Boolean(
    activeDjTrack
  )}|${Boolean(turboChallenge)}`;

  const tier1Coins = scoring.tier1MinCoins ?? 30;
  const tier2Coins = scoring.tier2MinCoins ?? 99;
  const tier3Coins = scoring.tier3MinCoins ?? 199;
  const tier4Coins = scoring.tier4MinCoins ?? 500;

  return (
    <main className="broadcast-viewport select-none">
      <div className="stage-9-16 relative flex flex-col overflow-hidden text-slate-100">
        {/* Full-bleed Next-Gen 3D Studio bound strictly to #slot-3d-board and #slot-3d-wheel */}
        <Studio3D
          revealedLetters={round?.revealedLetters || []}
          activeEvent={activeEvent}
          activeMemeTrigger={activeMemeTrigger}
          hostVoiceLevelRef={hostVoiceLevelRef}
          boardSlotRef={boardSlotRef}
          wheelSlotRef={wheelSlotRef}
          layoutKey={layoutKey}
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
            className="pointer-events-none absolute inset-0 z-10 bg-[#04060e]/55 backdrop-blur-[2px] transition-opacity duration-300"
          />
        )}

        {/* Screen Edge Auras */}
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
            ZONE 1: TOP TIKTOK SAFE ZONE (min 108px / 13.5vh + adjustable 80–180px)
           ======================================================= */}
        <header
          style={{ paddingTop: safeTopPad }}
          className="pointer-events-none relative z-20 flex shrink-0 items-center justify-between gap-1 px-2.5 pb-1"
        >
          <div className="flex min-w-0 items-center gap-1">
            <span className="font-show show-title-gold shrink-0 whitespace-nowrap rounded-full border border-amber-400/40 bg-[#070b18]/88 px-2 py-0.5 text-[9.5px] tracking-wide shadow-md backdrop-blur-md">
              БАНКРОТ ЧИ КОРОЛЬ
            </span>
            {aiMode !== 'off' && (
              <span
                className={`font-score shrink-0 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[8px] backdrop-blur-md ${
                  aiMode === 'autopilot'
                    ? 'border-emerald-400/60 bg-emerald-950/85 text-emerald-200'
                    : 'border-purple-400/50 bg-purple-950/80 text-purple-200'
                }`}
              >
                {aiMode === 'autopilot' ? '🤖 ШІ' : '🧠 ШІ'}
              </span>
            )}
            {isBlitz && (
              <span className="font-score tabular-nums flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-rose-400/75 bg-rose-950/90 px-1.5 py-0.5 text-[8px] text-rose-200">
                <Zap className="h-2.5 w-2.5 text-amber-300" aria-hidden="true" />
                <span>
                  <span className="hidden min-[430px]:inline">БЛІЦ · </span>
                  {round?.blitzSecondsLeft ?? 0}с
                </span>
              </span>
            )}
            {!isBlitz && isHype && (
              <span className="font-score tabular-nums flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-amber-400/70 bg-amber-950/85 px-1.5 py-0.5 text-[8px] text-amber-200">
                <Flame className="h-2.5 w-2.5 text-orange-400" aria-hidden="true" />
                <span>x{traffic?.multiplier || 2}</span>
              </span>
            )}
          </div>

          <div
            className={`pointer-events-auto flex shrink-0 items-center gap-1 transition-all duration-300 ${
              cameraSlotEnabled ? 'mr-[25%]' : ''
            }`}
          >
            {hostMicLive && (
              <span className="flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-400/45 bg-emerald-950/80 px-1.5 py-0.5 text-[8.5px] font-extrabold text-emerald-200 backdrop-blur-md">
                <Mic className="mic-pulse h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
                <span>ГОЛОС</span>
              </span>
            )}
            {!audioUnlocked && !silentMirror && (
              <button
                type="button"
                onClick={unlockStudioAudio}
                className="flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-300 to-amber-500 px-2 py-0.5 text-[8.5px] font-black text-slate-950 shadow-lg shadow-amber-500/30 transition hover:brightness-110 active:scale-95"
              >
                <Volume2 className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Увімкнути звук</span>
              </button>
            )}
          </div>
        </header>

        {/* =======================================================
            ZONE 2: П'ЄДЕСТАЛ ТОП-3 (ПІД ВЕРХНЬОЮ SAFE ZONE TIKTOK)
           ======================================================= */}
        <section
          aria-label="Лідери ефіру"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pb-0.5"
        >
          <div className="grid grid-cols-3 items-center gap-1.5">
            {top3.map((player, idx) => {
              const rank = idx + 1;
              const isFirst = rank === 1;
              const isSecond = rank === 2;
              const cardBorder = player?.afkWarning
                ? 'border-amber-300/90 bg-rose-950/85 shadow-[0_0_14px_rgba(255,42,84,0.4)]'
                : isFirst
                  ? 'border-amber-400/75 bg-gradient-to-b from-amber-950/75 to-[#090d1b]/92 shadow-[0_4px_14px_rgba(255,184,0,0.2)]'
                  : isSecond
                    ? 'border-slate-300/45 bg-[#0b1022]/88'
                    : 'border-orange-500/45 bg-[#120d17]/88';
              const rankBadge = isFirst
                ? 'bg-amber-400 text-slate-950'
                : isSecond
                  ? 'bg-slate-200 text-slate-950'
                  : 'bg-orange-400 text-slate-950';
              const titleBadge = player?.titleBadge || getPlayerTitleBadge(player?.score || 0);

              return (
                <div
                  key={rank}
                  className={`flex items-center gap-1.5 rounded-xl border px-1.5 py-1 backdrop-blur-md ${cardBorder}`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={resolveAvatarUrl(player?.avatar, conn.backendUrl)}
                      alt=""
                      className={`h-6 w-6 rounded-full object-cover ${
                        isFirst
                          ? 'ring-2 ring-amber-400'
                          : isSecond
                            ? 'ring-1 ring-slate-300'
                            : 'ring-1 ring-orange-400'
                      }`}
                    />
                    {isFirst ? (
                      <Crown
                        className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 fill-amber-400 text-amber-200 drop-shadow"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className={`font-score absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full text-[7.5px] ${rankBadge}`}
                      >
                        {rank}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 leading-none">
                    <div className="flex items-center gap-0.5 text-[9.5px] font-extrabold text-slate-100">
                      <span className="shrink-0" aria-hidden="true">
                        {titleBadge.emoji}
                      </span>
                      <span className="truncate">
                        {player ? truncateNick(player.nickname, 10) : 'Вільне'}
                      </span>
                      {player?.hasShield && (
                        <Shield
                          className="h-2.5 w-2.5 shrink-0 fill-sky-400/35 text-sky-300"
                          aria-label="Щит"
                        />
                      )}
                      {player?.afkWarning && (
                        <span
                          className="afk-blink shrink-0 text-[9px] font-black text-amber-300"
                          title="AFK попередження"
                        >
                          ⏳
                        </span>
                      )}
                      {(player?.streak || 0) >= 2 && (
                        <span className="shrink-0 text-[8px] font-black text-orange-300">
                          🔥{player.streak}
                        </span>
                      )}
                    </div>
                    <div
                      className={`font-score tabular-nums mt-0.5 text-[10.5px] ${
                        isFirst ? 'show-score-gold' : isSecond ? 'text-slate-200' : 'text-orange-300'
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

        {/* Компактна 1-рядкова інструкція для нових глядачів (НЕ зменшує верхній Safe Zone) */}
        <div
          aria-label="Як грати"
          className="pointer-events-none relative z-20 mx-2.5 mt-0.5 flex h-[24px] shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-[#091024]/88 px-1.5 text-center shadow backdrop-blur-md"
        >
          <span className="w-full whitespace-nowrap text-[clamp(0.51rem,1.35vw+0.27rem,0.65rem)] font-black tracking-tight text-amber-100">
            ✍️ Пиши букву/слово в чат • 🏆 Бийся за ТОП-1 • 🎁 Подарунки = Суперсили
          </span>
        </div>

        {/* =======================================================
            ZONE 3: КОМПАКТНА КАРТКА ЗАГАДКИ
           ======================================================= */}
        <section
          aria-label="Загадка раунду"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pt-2 pb-0.5"
        >
          <div className="luxury-gold-card relative w-full rounded-2xl px-2.5 pt-2 pb-1.5 text-center backdrop-blur-md">
            <div className="absolute -top-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap">
              <span className="font-score rounded-full border border-amber-400/60 bg-[#080d1d] px-2.5 py-0.5 text-[8.5px] tracking-wider text-amber-300 shadow">
                {round?.category || 'УКР ЖИЗА 100%'} · #{round?.roundNumber || 1}
              </span>
              {(traffic?.multiplier || 1) > 1 && (
                <span className="font-score rounded-full border border-rose-400/75 bg-rose-950 px-1.5 py-0.5 text-[8.5px] text-amber-200">
                  x{traffic.multiplier}
                </span>
              )}
              {round?.donorName && (
                <span className="rounded-full border border-amber-300/75 bg-amber-950 px-1.5 py-0.5 text-[8px] font-black text-amber-200 shadow">
                  👑 СЛОВО ВІД @{truncateNick(round.donorName, 10)}
                </span>
              )}
            </div>

            <p className="max-h-[54px] overflow-hidden text-[clamp(0.73rem,1.7vw+0.4rem,0.85rem)] font-extrabold leading-snug text-slate-50 line-clamp-3">
              {round?.clue || 'Готуємо нову загадку…'}
            </p>
          </div>

          {(round?.hint1Visible || round?.hint2Visible) && (
            <div className="event-banner-enter mt-1 flex flex-wrap justify-center gap-1">
              {round?.hint1Visible && round?.hint1 && (
                <span className="rounded-full border border-emerald-400/50 bg-emerald-950/90 px-2 py-0.5 text-[9px] font-extrabold text-emerald-200 shadow backdrop-blur-md">
                  💡 {round.hint1}
                </span>
              )}
              {round?.hint2Visible && round?.hint2 && (
                <span className="rounded-full border border-amber-400/55 bg-amber-950/90 px-2 py-0.5 text-[9px] font-extrabold text-amber-200 shadow backdrop-blur-md">
                  🔥 {round.hint2}
                </span>
              )}
            </div>
          )}

          {visibleOpener && (
            <div className="event-banner-enter mx-auto mt-1 flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/60 bg-[#071916]/92 px-2.5 py-0.5 shadow-lg backdrop-blur-md">
              <img
                src={resolveAvatarUrl(visibleOpener.openerAvatar, conn.backendUrl)}
                alt=""
                className="h-4 w-4 rounded-full object-cover ring-1 ring-emerald-400"
              />
              <span className="text-[9.5px] font-extrabold text-emerald-200">
                {truncateNick(visibleOpener.openerName, 11)} відкрив «{visibleOpener.letter}» ×
                {visibleOpener.count}{' '}
                <span className="font-score text-amber-300">(+{visibleOpener.points})</span>
              </span>
            </div>
          )}
        </section>

        {/* =======================================================
            ZONE 4: НЕВИДИМИЙ FLEX-СЛОТ ДЛЯ 3D-ТАБЛА ЛІТЕР
           ======================================================= */}
        <div
          id="slot-3d-board"
          ref={boardSlotRef}
          aria-hidden="true"
          className="pointer-events-none mx-auto mt-0.5 mb-0.5 min-h-[70px] w-[92%] flex-[0.70]"
        />

        {/* =======================================================
            ZONE 5: ЗБІЛЬШЕНИЙ НЕВИДИМИЙ FLEX-СЛОТ ДЛЯ 3D-БАРАБАНА
           ======================================================= */}
        <div
          id="slot-3d-wheel"
          ref={wheelSlotRef}
          aria-hidden="true"
          className="pointer-events-none min-h-[225px] w-full flex-[2.15]"
        />

        {/* =======================================================
            ZONE 6: ОБ'ЄДНАНИЙ НИЖНІЙ HUD + ДОШКА 4-Х ПОДАРУНКІВ (2×2)
           ======================================================= */}
        <section
          aria-label="Статус колеса, заряд лайків, DJ та подарунки"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pt-0.5 pb-1"
        >
          {/* Turbo Challenge Banner when active */}
          {turboChallenge && (
            <div className="event-banner-enter mb-1 flex items-center justify-between gap-2 rounded-lg border border-orange-400/80 bg-gradient-to-r from-orange-950/92 via-amber-950/90 to-rose-950/92 px-2.5 py-1 text-[9.5px] font-black text-amber-200 shadow-lg backdrop-blur-md">
              <span className="truncate">
                🔥 ЧЕЛЕНДЖ {turboChallenge.secondsLeft}с! Наступна літера = +{turboChallenge.reward}!
              </span>
              <span className="font-score tabular-nums shrink-0 rounded bg-amber-400 px-1.5 py-0 text-[9px] text-slate-950">
                {turboChallenge.secondsLeft}с
              </span>
            </div>
          )}

          {/* Active DJ Track Equalizer Strip */}
          {activeDjTrack && (
            <div className="event-banner-enter mb-1 flex items-center justify-between gap-2 rounded-lg border border-emerald-400/75 bg-gradient-to-r from-[#071f20]/94 via-[#091529]/94 to-[#160b29]/94 px-2.5 py-1 shadow-[0_0_18px_rgba(0,245,160,0.28)] backdrop-blur-md">
              <div className="flex min-w-0 items-center gap-1.5">
                <Disc3 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-300" aria-hidden="true" />
                <span className="truncate text-[9.5px] font-black text-white">
                  🎵 DJ <span className="text-emerald-300">{truncateNick(activeDjTrack.nickname, 12)}</span>:{' '}
                  <span className="text-amber-200">{activeDjTrack.trackTitle}</span>
                </span>
              </div>
              <div className="flex h-3.5 shrink-0 items-end gap-[2px]" aria-hidden="true">
                <span className="dj-eq-bar" />
                <span className="dj-eq-bar" />
                <span className="dj-eq-bar" />
                <span className="dj-eq-bar" />
              </div>
            </div>
          )}

          <div className="luxury-gold-card flex w-full flex-col gap-1 rounded-xl px-2 py-1.5 backdrop-blur-md">
            {/* Compact Top Row: Spinner / Wheel Outcome */}
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-0.5 text-[9.5px]">
              {activeEvent?.type === 'SPIN' && activeEvent.payload?.resultBanner ? (
                <span className="font-score mx-auto truncate text-amber-300">
                  {activeEvent.payload.resultBanner}
                </span>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-score shrink-0 text-[8.5px] tracking-wider text-amber-300">
                      🎡 КРУТИТЬ:
                    </span>
                    {activeSpinnerObj && (
                      <img
                        src={spinnerAvatar}
                        alt=""
                        className="h-3.5 w-3.5 shrink-0 rounded-full object-cover ring-1 ring-amber-400"
                      />
                    )}
                    <span className="truncate font-extrabold text-white">
                      {truncateNick(spinnerNick, 14)}
                    </span>
                  </div>
                  {(gameState?.queueLength || 0) > 0 && (
                    <span className="font-score tabular-nums shrink-0 rounded-full bg-amber-400/20 px-1.5 py-0 text-[8px] text-amber-200">
                      Черга +{gameState.queueLength}
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Like Charge Meter Row (Strict 10,000 default target) */}
            <div className="flex items-center gap-1.5">
              <span className="font-score flex shrink-0 items-center gap-1 text-[8px] tracking-wide text-rose-300">
                <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-400" aria-hidden="true" />
                <span>ЗАРЯД ❤️</span>
              </span>
              <progress
                className="like-progress flex-1"
                max={likeTarget}
                value={Math.min(likeTarget, likeCurrent)}
                aria-label={`Лайки ${likeCurrent} з ${likeTarget}`}
              />
              <span className="font-score tabular-nums shrink-0 text-[8px] text-amber-300">
                {formatScore(likeCurrent)}/{formatScore(likeTarget)}
              </span>
            </div>

            {/* Letter Wave / Instant Mode Strip */}
            <div className="flex items-center gap-1.5">
              {round?.letterModeEffective === 'instant' ? (
                <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                  <span className="font-score flex items-center gap-1 text-[8px] tracking-wide text-emerald-300">
                    <Zap className="h-2.5 w-2.5 text-amber-300" aria-hidden="true" />
                    <span>МИТТЄВІ ЛІТЕРИ</span>
                  </span>
                  <span className="font-score tabular-nums rounded border border-emerald-400/45 bg-emerald-950/75 px-1.5 py-0 text-[8px] text-emerald-200">
                    1 літера → одразу на табло
                  </span>
                </div>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex items-center justify-between text-[8px] font-extrabold">
                      <span className="font-score flex items-center gap-1 tracking-wide text-amber-300">
                        {letterWave?.paused ? (
                          <>
                            <Pause className="h-2.5 w-2.5 text-rose-400" aria-hidden="true" />
                            <span className="text-rose-300">ПАУЗА</span>
                          </>
                        ) : (
                          <span>ХВИЛЯ ЛІТЕР</span>
                        )}
                      </span>
                      <span className="font-score tabular-nums text-emerald-300">{waveLeft}с</span>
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
                          className={`font-score tabular-nums flex items-center gap-0.5 rounded border px-1 py-0 text-[8.5px] ${
                            idx === 0
                              ? 'border-emerald-400/65 bg-emerald-950/80 text-emerald-200'
                              : 'border-amber-400/40 bg-[#121830] text-amber-200'
                          }`}
                        >
                          <span>{item.letter}</span>
                          <span className="text-[7px] opacity-75">×{item.count}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-[8.5px] font-bold text-slate-400">Пиши літеру…</span>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* TikTok Gift Catalog 2x2 Cards (NO clipping at 390px) */}
            <div
              aria-label="Дошка 4 подарунків"
              className="grid grid-cols-2 gap-1 border-t border-white/10 pt-1 leading-tight"
            >
              {/* Картка 1: Пончик 30+ */}
              <div className="flex flex-col rounded-lg border border-amber-400/45 bg-gradient-to-br from-amber-950/70 to-[#140e06]/85 px-1.5 py-0.5 text-amber-50">
                <div className="flex items-center justify-between gap-1 text-[8.5px] font-black">
                  <span className="whitespace-nowrap">🍩 Пончик · {tier1Coins}🪙</span>
                  <span className="shrink-0 rounded bg-amber-400/20 px-1 py-0 text-[7px] font-extrabold text-amber-200">
                    {tier1Coins}+
                  </span>
                </div>
                <div className="whitespace-nowrap text-[7.8px] font-extrabold text-amber-200/95">
                  🎡 Крутиш барабан · +500
                </div>
              </div>

              {/* Картка 2: Конфетті 100 / Капелюх 99+ */}
              <div className="flex flex-col rounded-lg border border-cyan-400/45 bg-gradient-to-br from-cyan-950/70 to-[#071522]/85 px-1.5 py-0.5 text-cyan-50">
                <div className="flex items-center justify-between gap-1 text-[8.5px] font-black">
                  <span className="whitespace-nowrap">🎉 Конфетті · 100🪙</span>
                  <span className="shrink-0 rounded bg-cyan-400/20 px-1 py-0 text-[7px] font-extrabold text-cyan-200">
                    🎩 {tier2Coins}+
                  </span>
                </div>
                <div className="whitespace-nowrap text-[7.8px] font-extrabold text-cyan-200/95">
                  🎵 Твоя пісня + буква · +1К
                </div>
              </div>

              {/* Картка 3: Рукавиці 299 / Сердечки 199+ */}
              <div className="flex flex-col rounded-lg border border-purple-400/50 bg-gradient-to-br from-purple-950/75 to-[#160926]/85 px-1.5 py-0.5 text-purple-50">
                <div className="flex items-center justify-between gap-1 text-[8.5px] font-black">
                  <span className="whitespace-nowrap">🥊 Рукавиці · 299🪙</span>
                  <span className="shrink-0 rounded bg-purple-400/25 px-1 py-0 text-[7px] font-extrabold text-purple-200">
                    💖 {tier3Coins}+
                  </span>
                </div>
                <div className="whitespace-nowrap text-[7.8px] font-extrabold text-purple-200/95">
                  🔫 Рейд -30% ТОП-1 + x2 · +2К
                </div>
              </div>

              {/* Картка 4: Грошовий пістолет 500+ */}
              <div className="flex flex-col rounded-lg border border-amber-300/70 bg-gradient-to-r from-rose-950/80 via-amber-950/80 to-yellow-950/75 px-1.5 py-0.5 text-amber-50 shadow-[0_0_12px_rgba(255,184,0,0.2)]">
                <div className="flex items-center justify-between gap-1 text-[8.5px] font-black">
                  <span className="whitespace-nowrap">💸 Пістолет · {tier4Coins}🪙</span>
                  <span className="shrink-0 rounded bg-amber-300/25 px-1 py-0 text-[7px] font-extrabold text-amber-200">
                    {tier4Coins}+
                  </span>
                </div>
                <div className="whitespace-nowrap text-[7.8px] font-extrabold text-amber-200">
                  👑 Своє слово + Бліц x3 · +5К
                </div>
              </div>
            </div>
          </div>

          {/* Live 5.5s Rotating Motivating Explainer */}
          <div className="mt-0.5 flex min-h-[16px] items-center justify-center overflow-hidden px-1 text-center">
            <p
              key={tipIndex}
              className="tip-rotator-enter text-[clamp(0.54rem,1.38vw+0.28rem,0.65rem)] font-extrabold leading-tight tracking-tight text-amber-200"
            >
              {HUD_ROTATING_TIPS[tipIndex]}
            </p>
          </div>
        </section>

        {/* =======================================================
            ZONE 7: НИЖНЯ SAFE ZONE ПІД КОМЕНТАРІ TIKTOK
           ======================================================= */}
        <footer
          aria-hidden="true"
          className="pointer-events-none h-[13.5%] min-h-[88px] max-h-[126px] shrink-0 pb-[env(safe-area-inset-bottom)]"
        />

        {/* =======================================================
            БАНЕР ПОДАРУНКУ (ПОЗИЦІЯ ВЗДОВЖ SAFE ZONE)
           ======================================================= */}
        {visibleGiftAlert && (
          <div
            aria-live="polite"
            style={{ top: safeTopPad }}
            className="pointer-events-none absolute inset-x-2.5 z-40"
          >
            <div
              className={`event-banner-enter flex items-center gap-2 rounded-2xl border-2 px-3 py-2 backdrop-blur-md ${
                visibleGiftAlert.tier === 4
                  ? 'border-amber-200 bg-gradient-to-r from-amber-700/96 via-[#2b1a03]/96 to-[#090e1f]/96 shadow-[0_8px_36px_rgba(255,215,0,0.6)]'
                  : visibleGiftAlert.tier === 3
                    ? 'border-purple-300 bg-gradient-to-r from-purple-900/96 via-[#1a0d2e]/96 to-[#090e1f]/96 shadow-[0_8px_32px_rgba(168,85,247,0.52)]'
                    : visibleGiftAlert.tier === 2
                      ? 'border-emerald-300 bg-gradient-to-r from-emerald-900/96 via-[#082221]/96 to-[#090e1f]/96 shadow-[0_8px_32px_rgba(0,245,160,0.45)]'
                      : 'border-amber-300/95 bg-gradient-to-r from-amber-900/96 via-[#241605]/96 to-[#090e1f]/96 shadow-[0_8px_32px_rgba(255,184,0,0.48)]'
              }`}
            >
              <img
                src={resolveAvatarUrl(visibleGiftAlert.avatar, conn.backendUrl)}
                alt=""
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-amber-300"
              />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-[11px] font-black text-white">
                  {visibleGiftAlert.bannerTitle ||
                    `🎁 ${truncateNick(visibleGiftAlert.nickname, 14)} • ${visibleGiftAlert.giftName} ×${visibleGiftAlert.count || 1}`}
                </div>
                <div className="font-score mt-0.5 text-[9.5px] text-emerald-300">
                  {visibleGiftAlert.bannerSubtitle ||
                    `+${formatScore(visibleGiftAlert.points)} балів у рейтинг!`}
                </div>
              </div>
              <Sparkles className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            </div>
          </div>
        )}

        {/* =======================================================
            VIP PIN ПЛАШКА ДЛЯ TIER 4 КОРОЛЯ ЕФІРУ (/vip)
           ======================================================= */}
        {activeVipNotice && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-3 bottom-[15%] z-40"
          >
            <div className="event-banner-enter flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-[#281903]/96 via-[#140e24]/96 to-[#070b18]/96 px-3 py-2 text-center shadow-[0_0_32px_rgba(255,184,0,0.55)] backdrop-blur-md">
              <KeyRound className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
              <div className="min-w-0 flex-1 text-[10.5px] font-black leading-snug text-white">
                👑 <span className="text-amber-300">{truncateNick(activeVipNotice.nickname, 14)}</span>,
                ЗАГАДАЙ СВОЄ СЛОВО! Відкрий <span className="text-emerald-300">/vip</span> (PIN:{' '}
                <span className="font-score rounded bg-amber-400 px-1.5 py-0.5 text-slate-950">
                  {activeVipNotice.pin}
                </span>
                ) або напиши ТЕМУ в чат!
              </div>
            </div>
          </div>
        )}

        {/* =======================================================
            ЛЕГКІ АВТО-ТОСТИ (АВТО-МЕМИ / DJ REJECT / AFK)
           ======================================================= */}
        {activeAutoToast && !visibleMemeStamp && !visibleRoast && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-4 top-[31%] z-35 flex justify-center"
          >
            <div className="event-banner-enter rounded-full border border-amber-300/75 bg-[#080d1e]/94 px-3.5 py-1.5 text-center text-[11px] font-black text-amber-200 shadow-[0_6px_26px_rgba(0,0,0,0.75)] backdrop-blur-md">
              {activeAutoToast.text}
            </div>
          </div>
        )}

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
            4-СЕКУНДНИЙ ROAST-TO-SCREEN ПОПАП
           ======================================================= */}
        {visibleRoast && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-4 top-[42%] z-40 -translate-y-1/2"
          >
            <div
              className="meme-stamp-enter rounded-3xl border-2 bg-gradient-to-b from-[#131932]/96 to-[#060914]/96 p-4 text-center shadow-2xl backdrop-blur-md"
              style={{
                borderColor: visibleRoast.accent || '#FF2A54',
                boxShadow: `0 0 48px ${visibleRoast.accent || '#FF2A54'}66`,
              }}
            >
              <div
                className="font-show show-stamp-text mb-1.5 text-lg tracking-wide"
                style={{ color: visibleRoast.accent || '#FF2A54' }}
              >
                {visibleRoast.label}
              </div>
              {visibleRoast.aiGenerated && (
                <div className="font-score mb-1.5 inline-block rounded-full border border-purple-400/50 bg-purple-950/90 px-2 py-0.5 text-[8.5px] text-purple-200">
                  🤖 ШІ-ПРОЖАРКА
                </div>
              )}
              <div className="mb-2 flex items-center justify-center gap-2">
                <img
                  src={resolveAvatarUrl(visibleRoast.avatar, conn.backendUrl)}
                  alt=""
                  className="h-9 w-9 rounded-full object-cover ring-2 ring-amber-300"
                />
                <span className="font-score text-xs text-amber-200">
                  @{truncateNick(visibleRoast.nickname, 18)}
                </span>
              </div>
              <p className="rounded-2xl border border-white/15 bg-black/45 px-3 py-2 text-sm font-extrabold leading-snug text-white">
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
                    НАРОДНИЙ СПІН ЧАТУ!
                  </span>
                </div>
                <div className="text-xs font-extrabold text-slate-100">
                  {formatScore(activeEvent.payload?.target)} лайків зібрано — БЕЗКОШТОВНИЙ СПІН для всіх!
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
                <div className="font-score mt-1 text-base text-amber-200">
                  {activeEvent.payload?.effectTitle}
                </div>
                <div className="mt-1 text-xs font-bold text-slate-200">
                  {activeEvent.payload?.effectDesc}
                </div>
              </div>
            )}

            {(activeEvent.type === 'SNIPER' || activeEvent.type === 'BOSS_RAID') && (
              <div className="event-banner-enter rounded-3xl border-2 border-purple-400/85 bg-gradient-to-b from-purple-950/95 via-[#180a2b]/95 to-[#090d1b]/95 p-4 text-center shadow-[0_0_55px_rgba(123,44,191,0.55)] backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-2">
                  <Crosshair className="h-5 w-5 text-purple-300" aria-hidden="true" />
                  <span className="font-show show-stamp-text text-sm text-purple-200">
                    🕶️ РЕЙД БОСА!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-14 w-14 rounded-full object-cover ring-2 ring-purple-400"
                />
                <div className="font-score text-sm text-white">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="mt-1 text-xs font-extrabold text-emerald-300">
                  {activeEvent.payload?.subtitle ||
                    `+2 літери та +${formatScore(activeEvent.payload?.points)} балів + Супер-Спін x2!`}
                </div>
              </div>
            )}

            {activeEvent.type === 'GOD_MODE' && (
              <div className="event-banner-enter rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-900/95 via-[#171104]/95 to-[#080a14]/95 p-5 text-center shadow-[0_0_65px_rgba(255,184,0,0.55)] backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-1.5 text-amber-300">
                  <Crown className="h-6 w-6 fill-amber-400" aria-hidden="true" />
                  <span className="font-show show-title-gold text-base tracking-wider">
                    👑 КОРОЛЬ ЕФІРУ!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-16 w-16 rounded-full object-cover ring-4 ring-amber-300 shadow-lg"
                />
                <div className="font-score text-base text-amber-200">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-score mt-1 text-xs text-emerald-300">
                  +{formatScore(activeEvent.payload?.points)} БАЛІВ • БЛІЦ x3 • /vip СЛОВО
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
                <p className="text-sm font-extrabold leading-snug text-white">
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
                <div className="font-score flex items-center justify-center gap-1.5 text-sm text-white">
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
                <div className="font-score mt-2 text-xs text-emerald-300">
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
