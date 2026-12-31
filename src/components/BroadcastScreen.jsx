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
import MemeOverlay from './MemeOverlay.jsx';
import { useGameBridge } from '../engine/useGameBridge.js';
import {
  resolveAvatarUrl,
  getPlayerTitleBadge,
  DEFAULT_SCORING,
  DEFAULT_GAME_RULES,
  DEFAULT_GIFT_TIERS,
  normalizeGiftTiers,
  buildHudRotatingTips,
} from '../data/gameConstants.js';

const BG_MEME_STICKERS = [
  { emoji: '🍩', left: '4%', dur: '17s', delay: '-2s', rotA: '-12deg', rotB: '14deg', driftX: '14px', opacity: 0.15 },
  { emoji: '👑', left: '88%', dur: '19s', delay: '-6s', rotA: '10deg', rotB: '-10deg', driftX: '-16px', opacity: 0.16 },
  { emoji: '💀', left: '7%', dur: '21s', delay: '-11s', rotA: '-8deg', rotB: '18deg', driftX: '10px', opacity: 0.13 },
  { emoji: '🔥', left: '91%', dur: '15s', delay: '-4s', rotA: '6deg', rotB: '-14deg', driftX: '-12px', opacity: 0.17 },
  { emoji: '💸', left: '3%', dur: '18s', delay: '-8s', rotA: '-15deg', rotB: '12deg', driftX: '16px', opacity: 0.15 },
  { emoji: '🕶️', left: '85%', dur: '22s', delay: '-14s', rotA: '8deg', rotB: '-16deg', driftX: '-14px', opacity: 0.14 },
  { emoji: '⚡', left: '11%', dur: '16s', delay: '-13s', rotA: '-10deg', rotB: '10deg', driftX: '-10px', opacity: 0.14 },
  { emoji: '🗿', left: '82%', dur: '23s', delay: '-9s', rotA: '12deg', rotB: '-8deg', driftX: '12px', opacity: 0.13 },
];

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
    mascotLipLevelRef,
    activeMascotSpeech,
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
      setTipIndex((i) => i + 1);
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
  const giftTiers = normalizeGiftTiers(gameState?.giftTiers || settings?.giftTiers || DEFAULT_GIFT_TIERS, scoring);
  const activeEvent = gameState?.activeEvent;
  const aiMode = gameState?.aiMode || settings?.aiMode || 'copilot';
  const activeDjTrack = gameState?.activeDjTrack || null;
  const turboChallenge = gameState?.turboChallenge || null;
  const activeVipNotice = gameState?.activeVipNotice || null;
  const activeAutoToast = gameState?.activeAutoToast || null;
  const activeMemeOverlay = gameState?.activeMemeOverlay || null;
  const activeMemberWelcome = gameState?.activeMemberWelcome || null;

  const isGodMode = Boolean(gameState?.kingOfStream) || activeEvent?.type === 'GOD_MODE';
  const isBlitz = Boolean(round?.blitzActive);
  const isFever = Boolean(round?.feverActive);
  const isHype = Boolean(traffic?.hypeActive);
  const bombLeft = typeof round?.bombSecondsLeft === 'number' ? Math.max(0, round.bombSecondsLeft) : null;
  const cameraSlotEnabled = Boolean(settings?.cameraSlotEnabled);

  const topSafeZonePx = Math.max(
    12,
    Math.min(140, Number(gameRules.topSafeZonePx ?? 38))
  );
  const screenBrightnessPct = Math.max(
    70,
    Math.min(110, Number(gameRules.screenBrightnessPct ?? 88))
  );
  const safeTopPad =
    topSafeZonePx === 38
      ? 'calc(clamp(28px, 4.4dvh, 42px) + env(safe-area-inset-top))'
      : `calc(${topSafeZonePx}px + env(safe-area-inset-top))`;

  const mascotType = gameRules.bgMascotType || 'moai';
  const mascotBubbleEnabled = gameRules.mascotBubbleEnabled !== false;
  const mascotVoiceMuted = settings?.botSoundEnabled === false;
  const lastGiftReactionTs = Math.max(
    Number(round?.lastMascotGiftTs || 0),
    Number(giftAlertPayload?.ts || 0)
  );
  const musicPlaying = Boolean(
    audioUnlocked && (settings?.musicEnabled || activeDjTrack) && !silentMirror
  );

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

  const rotatingTips = buildHudRotatingTips(giftTiers, likeTarget);
  const activeTip = rotatingTips[tipIndex % Math.max(1, rotatingTips.length)] || '';

  const hasOverlayModal =
    activeEvent &&
    ['BLACK_BOX', 'SNIPER', 'BOSS_RAID', 'GOD_MODE', 'HOST_CHALLENGE', 'ROUND_WIN', 'LIKE_CHARGE'].includes(
      activeEvent.type
    );

  const showMascotBubble = Boolean(
    mascotType !== 'off' &&
      mascotBubbleEnabled &&
      activeMascotSpeech?.text &&
      !hasOverlayModal &&
      !visibleRoast
  );
  const mascotSpeaking = Boolean(
    activeMascotSpeech?.speaking && !mascotVoiceMuted && !activeMascotSpeech?.muted
  );

  // Triggers exact DOM slot re-projection when siblings expand/collapse
  const layoutKey = `${round?.wordLength || 0}|${Boolean(round?.hint1Visible)}|${Boolean(
    round?.hint2Visible
  )}|${Boolean(round?.donorName)}|${Boolean(visibleOpener)}|${topSafeZonePx}|${Boolean(
    activeDjTrack
  )}|${Boolean(turboChallenge)}|${Boolean(isFever)}|${Boolean(bombLeft !== null)}`;

  return (
    <main className="broadcast-viewport select-none">
      <div
        className="stage-9-16 relative flex flex-col justify-start overflow-hidden text-slate-100 transition-[filter] duration-150"
        style={{ filter: `brightness(${screenBrightnessPct / 100})` }}
      >
        {/* Full-bleed Next-Gen 3D Studio bound strictly to #slot-3d-board and #slot-3d-wheel */}
        <Studio3D
          revealedLetters={round?.revealedLetters || []}
          activeEvent={activeEvent}
          activeMemeTrigger={activeMemeTrigger}
          hostVoiceLevelRef={hostVoiceLevelRef}
          mascotLipLevelRef={mascotLipLevelRef}
          boardSlotRef={boardSlotRef}
          wheelSlotRef={wheelSlotRef}
          layoutKey={layoutKey}
          spinnerAvatarUrl={spinnerAvatar}
          spinnerNickname={spinnerNick}
          mascotType={mascotType}
          mascotSpeaking={mascotSpeaking}
          mascotSpeechActive={showMascotBubble}
          lastMissTs={round?.lastMissTs || 0}
          wrongStreak={round?.wrongStreak || 0}
          lastGiftTs={lastGiftReactionTs}
          lastBankruptTs={round?.lastMascotBankruptTs || 0}
          musicPlaying={musicPlaying}
          godMode={isGodMode}
          blitzActive={isBlitz}
          feverActive={isFever}
          hypeActive={isHype}
          likeExplosionTs={likeExplosionTs}
          reducedMotion={reducedMotion}
          onWheelSpinComplete={(eventId) => actions.notifyWheelLanded(eventId)}
        />

        {/* Living Parallax Meme Stickers Background Layer */}
        {!reducedMotion && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-[4] overflow-hidden ${
              isBlitz || isFever || activeEvent?.type === 'SPIN' ? 'meme-bg-turbo' : ''
            }`}
          >
            {BG_MEME_STICKERS.map((s, idx) => (
              <span
                key={idx}
                className="meme-bg-sticker absolute top-0 text-xl sm:text-2xl"
                style={{
                  left: s.left,
                  opacity: s.opacity,
                  '--float-dur': s.dur,
                  '--float-delay': s.delay,
                  '--rot-a': s.rotA,
                  '--rot-b': s.rotB,
                  '--drift-x': s.driftX,
                  '--sticker-opacity': String(s.opacity),
                }}
              >
                {s.emoji}
              </span>
            ))}
          </div>
        )}

        {/* Gentle dim backdrop only during center modal events */}
        {hasOverlayModal && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-[#04060d]/58 backdrop-blur-[2px] transition-opacity duration-300"
          />
        )}

        {/* Screen Edge Auras */}
        {isGodMode ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] border border-[#d8b46a]/55 shadow-[inset_0_0_38px_rgba(216,180,106,0.18)]"
          />
        ) : isFever ? (
          <div
            aria-hidden="true"
            className="hype-frame-pulse pointer-events-none absolute inset-0 z-10 rounded-[inherit] border-2 border-fuchsia-400/65 shadow-[inset_0_0_38px_rgba(236,72,153,0.22)]"
          />
        ) : isBlitz ? (
          <div
            aria-hidden="true"
            className="blitz-frame-pulse pointer-events-none absolute inset-0 z-10 rounded-[inherit] border border-rose-500/60"
          />
        ) : isHype ? (
          <div
            aria-hidden="true"
            className="hype-frame-pulse pointer-events-none absolute inset-0 z-10 rounded-[inherit] border border-[#d8b46a]/45"
          />
        ) : null}

        {/* =======================================================
            ZONE 1: TOP TIKTOK SAFE ZONE (~8.5dvh / 72px + slider 48-160px)
           ======================================================= */}
        <header
          style={{ paddingTop: safeTopPad }}
          className="pointer-events-none relative z-20 flex shrink-0 items-center justify-between gap-1 px-2.5 pb-0.5"
        >
          <div className="flex min-w-0 items-center gap-1">
            <span className="font-show gold-satin-text shrink-0 whitespace-nowrap rounded-full border border-[#d4a959]/35 bg-[#0a0d18]/88 px-2.5 py-0.5 text-[9.2px] tracking-wide luxury-glass">
              БАНКРОТ ЧИ КОРОЛЬ
            </span>
            {aiMode !== 'off' && (
              <span
                className={`font-score shrink-0 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[8px] backdrop-blur-md ${
                  aiMode === 'autopilot'
                    ? 'border-emerald-400/45 bg-emerald-950/80 text-emerald-200'
                    : 'border-purple-400/40 bg-purple-950/75 text-purple-200'
                }`}
              >
                {aiMode === 'autopilot' ? '🤖 ШІ' : '🧠 ШІ'}
              </span>
            )}
            {bombLeft !== null && (
              <span
                className={`font-score tabular-nums flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[8px] ${
                  bombLeft <= 15
                    ? 'afk-blink border-rose-500/80 bg-rose-950/95 text-rose-200'
                    : 'border-[#d4a959]/40 bg-[#0a0d18]/88 text-[#f6e2b3]'
                }`}
                aria-label={`Бомба раунду ${bombLeft} секунд`}
              >
                <span>💣</span>
                <span>{bombLeft}с</span>
              </span>
            )}
            {isFever && (
              <span className="font-score tabular-nums flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-fuchsia-400/65 bg-gradient-to-r from-amber-950/90 to-fuchsia-950/90 px-1.5 py-0.5 text-[8px] text-amber-200">
                <span>🔥x2</span>
                <span>{round?.feverSecondsLeft ?? 0}с</span>
              </span>
            )}
            {isBlitz && !isFever && (
              <span className="font-score tabular-nums flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-rose-400/55 bg-rose-950/88 px-1.5 py-0.5 text-[8px] text-rose-200">
                <Zap className="h-2.5 w-2.5 text-[#f6e2b3]" aria-hidden="true" />
                <span>{round?.blitzSecondsLeft ?? 0}с</span>
              </span>
            )}
            {!isBlitz && !isFever && isHype && (
              <span className="font-score tabular-nums flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-[#d4a959]/45 bg-[#19140c]/88 px-1.5 py-0.5 text-[8px] text-[#f6e2b3]">
                <Flame className="h-2.5 w-2.5 text-[#d4a959]" aria-hidden="true" />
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
              <span className="font-body flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-400/45 bg-emerald-950/80 px-1.5 py-0.5 text-[8.5px] font-bold text-emerald-200 backdrop-blur-md">
                <Mic className="mic-pulse h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
                <span>ГОЛОС</span>
              </span>
            )}
            {!audioUnlocked && !silentMirror && (
              <button
                type="button"
                onClick={unlockStudioAudio}
                className="font-body flex items-center gap-1 whitespace-nowrap rounded-full border border-[#f6e2b3]/65 bg-gradient-to-r from-[#f6e2b3] to-[#b68a3e] px-2 py-0.5 text-[8.5px] font-bold text-[#04060d] shadow-md transition hover:brightness-110 active:scale-95"
              >
                <Volume2 className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Звук</span>
              </button>
            )}
          </div>
        </header>

        {/* =======================================================
            ZONE 2: ДОШКА 4 ПОДАРУНКІВ (ВИЩЕ ЗА ТОП-3, ЧИТАЄ ЖИВІ ЦІНИ ЗІ STATE)
           ======================================================= */}
        <section
          aria-label="Дошка 4 подарунків"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pb-1"
        >
          <div className="font-editorial grid grid-cols-2 gap-1.5 leading-tight">
            {giftTiers.map((tier, idx) => {
              const cardTheme =
                idx === 0
                  ? 'border-[#d4a959]/45 bg-[#120f0b]/92 text-[#f6e2b3]'
                  : idx === 1
                    ? 'border-sky-400/40 bg-[#081320]/92 text-sky-200'
                    : idx === 2
                      ? 'tier3-shimmer bg-[#150a22]/92 text-fuchsia-200'
                      : 'tier4-shimmer bg-gradient-to-r from-[#220d13]/95 via-[#181209]/95 to-[#100e18]/95 text-[#f6e2b3]';
              const subColor =
                idx === 0
                  ? 'text-[#d4a959]'
                  : idx === 1
                    ? 'text-sky-200/90'
                    : idx === 2
                      ? 'text-fuchsia-200/90'
                      : 'text-[#f6e2b3]';
              const disabled = tier.enabled === false;

              return (
                <div
                  key={tier.tier}
                  className={`luxury-glass flex flex-col justify-between rounded-xl border px-2.5 py-1.5 ${cardTheme} ${
                    disabled ? 'opacity-45' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10.5px] font-extrabold text-white">
                    <span className="truncate">
                      <span className="text-[12px]">{tier.giftEmoji}</span> {tier.giftName}
                    </span>
                    <span className="font-score tabular-nums shrink-0 rounded-md bg-white/12 px-1.5 py-0.5 text-[9px] font-bold text-[#f6e2b3]">
                      {tier.minCoins}+🪙
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-1 text-[8.8px] font-bold">
                    <span className={`truncate ${subColor}`}>
                      {disabled ? '⏸ Вимкнено' : tier.shortAction}
                    </span>
                    <span className="font-score tabular-nums shrink-0 text-[9.5px] text-emerald-300">
                      +{formatScore(tier.points)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* =======================================================
            ZONE 3: ЗБІЛЬШЕНИЙ П'ЄДЕСТАЛ ТОП-3 (ПІД ДОШКОЮ ПОДАРУНКІВ)
           ======================================================= */}
        <section
          aria-label="Лідери ефіру"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pb-1"
        >
          <div className="grid grid-cols-3 items-center gap-1.5">
            {top3.map((player, idx) => {
              const rank = idx + 1;
              const isFirst = rank === 1;
              const isSecond = rank === 2;
              const cardBorder = player?.afkWarning
                ? 'border-rose-400/55 bg-rose-950/85'
                : isFirst
                  ? 'border-[#d4a959]/55 bg-[#11121f]/92'
                  : 'border-white/15 bg-[#0a0d18]/88';
              const rankBadge = isFirst
                ? 'bg-[#d4a959] text-[#04060d]'
                : isSecond
                  ? 'bg-slate-200 text-[#04060d]'
                  : 'bg-[#b68a3e] text-[#04060d]';
              const titleBadge = player?.titleBadge || getPlayerTitleBadge(player?.score || 0);

              return (
                <div
                  key={rank}
                  className={`luxury-glass flex items-center gap-1.5 rounded-xl border px-2 py-1.5 ${cardBorder}`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={resolveAvatarUrl(player?.avatar, conn.backendUrl)}
                      alt=""
                      className={`h-8 w-8 rounded-full object-cover ${
                        isFirst
                          ? 'ring-2 ring-[#d4a959]/90'
                          : isSecond
                            ? 'ring-1 ring-slate-300/75'
                            : 'ring-1 ring-[#b68a3e]/75'
                      }`}
                    />
                    {isFirst ? (
                      <Crown
                        className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 fill-[#f6e2b3] text-[#d4a959]"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className={`font-score tabular-nums absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full text-[7.5px] ${rankBadge}`}
                      >
                        {rank}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 leading-none">
                    <div className="font-editorial flex items-center gap-0.5 text-[10.5px] font-extrabold text-slate-100">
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
                          className="afk-blink shrink-0 text-[9px] font-bold text-[#f6e2b3]"
                          title="AFK попередження"
                        >
                          ⏳
                        </span>
                      )}
                      {(player?.streak || 0) >= 2 && (
                        <span className="shrink-0 text-[8.5px] font-bold text-orange-300">
                          🔥{player.streak}
                        </span>
                      )}
                    </div>
                    <div
                      className={`font-score tabular-nums mt-0.5 text-[12px] font-bold ${
                        isFirst ? 'gold-satin-text' : isSecond ? 'text-slate-100' : 'text-[#d4a959]'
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

        {/* Компактна 1-рядкова інструкція для нових глядачів */}
        <div
          aria-label="Як грати"
          className="pointer-events-none relative z-20 mx-2.5 flex h-[22px] shrink-0 items-center justify-center rounded-lg border border-[#d4a959]/30 bg-[#0a0d18]/88 px-2 text-center luxury-glass"
        >
          <span className="font-body w-full whitespace-nowrap text-[clamp(0.54rem,1.38vw+0.28rem,0.67rem)] font-semibold tracking-normal text-slate-200">
            ✍️ Пиши букву/слово в чат  •  🏆 Бийся за ТОП-1  •  🎁 Подарунки = Суперсили
          </span>
        </div>

        {/* =======================================================
            ZONE 4: ЗБІЛЬШЕНА ЧІТКА КАРТКА ЗАГАДКИ
           ======================================================= */}
        <section
          aria-label="Загадка раунду"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pt-2 pb-0.5"
        >
          <div className="luxury-gold-card luxury-glass relative w-full rounded-2xl px-3 pt-2 pb-1.5 text-center">
            <div className="absolute -top-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap">
              <span className="font-score rounded-full border border-[#d4a959]/45 bg-[#0a0d18] px-2.5 py-0.5 text-[8.8px] tracking-wide text-[#f6e2b3]">
                {round?.category || 'УКР ЖИЗА 100%'} · #{round?.roundNumber || 1}
              </span>
              {(traffic?.multiplier || 1) > 1 && (
                <span className="font-score tabular-nums rounded-full border border-rose-400/55 bg-rose-950 px-1.5 py-0.5 text-[8.8px] text-[#f6e2b3]">
                  x{traffic.multiplier}
                </span>
              )}
              {round?.donorName && (
                <span className="font-editorial rounded-full border border-[#d4a959]/50 bg-[#1b150c] px-1.5 py-0.5 text-[8.5px] font-bold text-[#f6e2b3]">
                  👑 ВІД @{truncateNick(round.donorName, 10)}
                </span>
              )}
            </div>

            <p className="font-editorial max-h-[54px] overflow-hidden text-[clamp(0.84rem,1.85vw+0.44rem,0.98rem)] font-extrabold leading-tight text-[#F8FAFC] line-clamp-3">
              {round?.clue || 'Готуємо нову загадку…'}
            </p>
          </div>

          {(round?.hint1Visible || round?.hint2Visible) && (
            <div className="event-banner-enter mt-0.5 flex flex-wrap justify-center gap-1">
              {round?.hint1Visible && round?.hint1 && (
                <span className="rounded-full border border-emerald-400/55 bg-emerald-950/92 px-2 py-0 text-[8.5px] font-extrabold text-emerald-200 shadow backdrop-blur-md">
                  💡 {round.hint1}
                </span>
              )}
              {round?.hint2Visible && round?.hint2 && (
                <span className="rounded-full border border-amber-400/55 bg-amber-950/92 px-2 py-0 text-[8.5px] font-extrabold text-amber-200 shadow backdrop-blur-md">
                  🔥 {round.hint2}
                </span>
              )}
            </div>
          )}

          {visibleOpener && (
            <div className="event-banner-enter mx-auto mt-0.5 flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/60 bg-[#071916]/94 px-2.5 py-0.5 shadow-lg backdrop-blur-md">
              <img
                src={resolveAvatarUrl(visibleOpener.openerAvatar, conn.backendUrl)}
                alt=""
                className="h-4 w-4 rounded-full object-cover ring-1 ring-emerald-400"
              />
              <span className="text-[9px] font-extrabold text-emerald-200">
                {truncateNick(visibleOpener.openerName, 11)} відкрив «{visibleOpener.letter}» ×
                {visibleOpener.count}{' '}
                <span className="font-score text-amber-300">(+{visibleOpener.points})</span>
              </span>
            </div>
          )}
        </section>

        {/* =======================================================
            ZONE 5: ЗБІЛЬШЕНИЙ FLEX-СЛОТ ДЛЯ 3D-ТАБЛА ЛІТЕР (+15–18%)
           ======================================================= */}
        <div
          id="slot-3d-board"
          ref={boardSlotRef}
          aria-hidden="true"
          className="pointer-events-none mx-auto my-0.5 min-h-[82px] w-[96%] flex-[1.08]"
        />

        {/* =======================================================
            ZONE 6: ДОМІНУЮЧИЙ FLEX-СЛОТ ДЛЯ 3D-БАРАБАНА (+18–22%)
           ======================================================= */}
        <div
          id="slot-3d-wheel"
          ref={wheelSlotRef}
          className="pointer-events-none relative min-h-[205px] w-full flex-[2.55]"
        >
          {showMascotBubble && (
            <div
              key={activeMascotSpeech.id}
              role="status"
              aria-live="polite"
              data-testid="mascot-speech-bubble"
              className="mascot-speech-bubble pointer-events-none absolute right-2 bottom-[144px] z-[25] max-w-[194px] rounded-2xl px-2.5 py-1.5"
            >
              <div className="mb-0.5 flex items-center justify-between gap-1.5 text-[8.5px]">
                <span className="font-score tracking-wide text-[#d8b46a]">
                  {mascotType === 'skull'
                    ? '💀 МЕМ-ЧЕРЕП'
                    : mascotType === 'cat'
                      ? '👾 НЕОН-КІТ'
                      : '🗿 СІГМА-МОАЇ'}
                </span>
                <span className="font-score text-[8px] text-slate-400">
                  {activeMascotSpeech.muted || mascotVoiceMuted ? '💬' : '🎙️'}
                </span>
              </div>
              <p className="font-body line-clamp-3 text-[10.5px] font-bold leading-snug text-slate-100">
                {activeMascotSpeech.text}
              </p>
            </div>
          )}
        </div>

        {/* =======================================================
            ZONE 7: СЛІМ НИЖНІЙ СТАТУС-БАР (КРУТИТЬ + ЗАРЯД ЛАЙКІВ + ХВИЛЯ + РОТАТОР)
           ======================================================= */}
        <section
          aria-label="Статус колеса, заряд лайків та хвиля"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pt-0.5 pb-0.5"
        >
          {/* Turbo Challenge Banner when active */}
          {turboChallenge && (
            <div className="event-banner-enter mb-1 flex items-center justify-between gap-2 rounded-lg border border-orange-400/80 bg-gradient-to-r from-orange-950/92 via-amber-950/90 to-rose-950/92 px-2.5 py-0.5 text-[9.5px] font-black text-amber-200 shadow-lg backdrop-blur-md">
              <span className="truncate">
                🔥 ЧЕЛЕНДЖ {turboChallenge.secondsLeft}с! Літера = +{turboChallenge.reward}!
              </span>
              <span className="font-score tabular-nums shrink-0 rounded bg-amber-400 px-1.5 py-0 text-[9px] text-slate-950">
                {turboChallenge.secondsLeft}с
              </span>
            </div>
          )}

          {/* Active DJ Track Equalizer Strip */}
          {activeDjTrack && (
            <div className="event-banner-enter mb-1 flex items-center justify-between gap-2 rounded-lg border border-emerald-400/75 bg-gradient-to-r from-[#071f20]/94 via-[#091529]/94 to-[#160b29]/94 px-2.5 py-0.5 shadow-[0_0_16px_rgba(0,245,160,0.25)] backdrop-blur-md">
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

          <div className="luxury-gold-card luxury-glass flex w-full flex-col gap-1 rounded-xl px-2.5 py-1">
            {/* Row 1: Spinner / Wheel Outcome */}
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-0.5 text-[9.5px]">
              {activeEvent?.type === 'SPIN' && activeEvent.payload?.resultBanner ? (
                <span className="font-score mx-auto truncate text-[#f6e2b3]">
                  {activeEvent.payload.resultBanner}
                </span>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-score shrink-0 text-[8px] tracking-wider text-[#d4a959]">
                      🎡 КРУТИТЬ:
                    </span>
                    {activeSpinnerObj && (
                      <img
                        src={spinnerAvatar}
                        alt=""
                        className="h-3.5 w-3.5 shrink-0 rounded-full object-cover ring-1 ring-[#d4a959]/75"
                      />
                    )}
                    <span className="font-editorial truncate font-bold text-slate-100">
                      {truncateNick(spinnerNick, 14)}
                    </span>
                  </div>
                  {(gameState?.queueLength || 0) > 0 && (
                    <span className="font-score tabular-nums shrink-0 rounded-full bg-[#d4a959]/20 px-1.5 py-0 text-[8px] text-[#f6e2b3]">
                      Черга +{gameState.queueLength}
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Row 2: Dual Slim Gauges — Like Charge + Letter Mode */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-1">
                <span className="font-score flex shrink-0 items-center gap-0.5 text-[7.8px] text-rose-300">
                  <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-400" aria-hidden="true" />
                  <span>{formatScore(likeCurrent)}</span>
                </span>
                <progress
                  className="like-progress flex-1 min-w-[36px]"
                  max={likeTarget}
                  value={Math.min(likeTarget, likeCurrent)}
                  aria-label={`Лайки ${likeCurrent} з ${likeTarget}`}
                />
                <span className="font-score tabular-nums shrink-0 text-[7.8px] text-[#f6e2b3]">
                  /{formatScore(likeTarget)}
                </span>
              </div>

              <span className="h-3 w-px shrink-0 bg-white/15" aria-hidden="true" />

              {round?.letterModeEffective === 'instant' ? (
                <div className="flex shrink-0 items-center gap-1">
                  <Zap className="h-2.5 w-2.5 text-[#d4a959]" aria-hidden="true" />
                  <span className="font-score text-[7.8px] tracking-wide text-emerald-300">
                    МИТТЄВІ ЛІТЕРИ
                  </span>
                </div>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-1">
                  <span className="font-score shrink-0 text-[7.8px] text-[#d4a959]">
                    {letterWave?.paused ? '⏸' : '🌊'} {waveLeft}с
                  </span>
                  <progress
                    className="wave-progress flex-1 min-w-[32px]"
                    max={waveDuration}
                    value={waveLeft}
                    aria-label={`Залишилось ${waveLeft} секунд`}
                  />
                  {(letterWave?.topLetters || []).slice(0, 2).map((item, idx) => (
                    <span
                      key={item.letter}
                      className={`font-score tabular-nums rounded border px-1 py-0 text-[7.8px] ${
                        idx === 0
                          ? 'border-emerald-400/50 bg-emerald-950/75 text-emerald-200'
                          : 'border-[#d4a959]/35 bg-[#0a0d18] text-[#f6e2b3]'
                      }`}
                    >
                      {item.letter}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Live Rotating Explainer synced with Gift Tiers & Likes Goal */}
          <div className="mt-0.5 flex min-h-[16px] items-center justify-center px-1 text-center">
            <p
              key={tipIndex}
              className="tip-rotator-enter font-body text-[clamp(0.50rem,1.25vw+0.25rem,0.61rem)] font-semibold leading-tight tracking-normal text-[#f6e2b3]"
            >
              {activeTip}
            </p>
          </div>
        </section>

        {/* =======================================================
            ZONE 8: ЧИСТА НИЖНЯ SAFE ZONE ПІД ЧАТ TIKTOK (~12–14% ВИСОТИ)
           ======================================================= */}
        <footer
          aria-hidden="true"
          className="pointer-events-none h-[12.5%] min-h-[96px] max-h-[120px] shrink-0 pb-[env(safe-area-inset-bottom)]"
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
              className={`event-banner-enter flex items-center gap-2 rounded-2xl border px-3 py-2 backdrop-blur-md ${
                visibleGiftAlert.tier === 4
                  ? 'border-[#d8b46a]/70 bg-gradient-to-r from-[#261b08]/95 via-[#171209]/95 to-[#0a0d18]/95 shadow-xl'
                  : visibleGiftAlert.tier === 3
                    ? 'border-purple-400/60 bg-gradient-to-r from-[#1f1035]/95 via-[#140c24]/95 to-[#0a0d18]/95 shadow-xl'
                    : visibleGiftAlert.tier === 2
                      ? 'border-cyan-400/55 bg-gradient-to-r from-[#09212e]/95 via-[#0a1622]/95 to-[#0a0d18]/95 shadow-xl'
                      : 'border-[#d8b46a]/55 bg-gradient-to-r from-[#1e170a]/95 via-[#13100b]/95 to-[#0a0d18]/95 shadow-xl'
              }`}
            >
              <img
                src={resolveAvatarUrl(visibleGiftAlert.avatar, conn.backendUrl)}
                alt=""
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-[#d8b46a]/70"
              />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="font-editorial truncate text-[11px] font-bold text-slate-100">
                  {visibleGiftAlert.bannerTitle ||
                    `🎁 ${truncateNick(visibleGiftAlert.nickname, 14)} • ${visibleGiftAlert.giftName} ×${visibleGiftAlert.count || 1}`}
                </div>
                <div className="font-score tabular-nums mt-0.5 text-[9.5px] text-emerald-300">
                  {visibleGiftAlert.bannerSubtitle ||
                    `+${formatScore(visibleGiftAlert.points)} балів у рейтинг!`}
                </div>
              </div>
              <Sparkles className="h-5 w-5 shrink-0 text-[#d8b46a]" aria-hidden="true" />
            </div>
          </div>
        )}

        {/* =======================================================
            VIP PIN ПЛАШКА ДЛЯ TIER 4 КОРОЛЯ ЕФІРУ (/vip)
           ======================================================= */}
        {activeVipNotice && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-3 bottom-[23%] z-40"
          >
            <div className="event-banner-enter luxury-glass flex items-center gap-2 rounded-2xl border border-[#d4a959]/65 bg-gradient-to-r from-[#1f1709]/95 via-[#120e1e]/95 to-[#0a0d18]/95 px-3 py-2 text-center">
              <KeyRound className="h-5 w-5 shrink-0 text-[#d4a959]" aria-hidden="true" />
              <div className="font-body min-w-0 flex-1 text-[10.5px] font-bold leading-snug text-slate-100">
                👑 <span className="text-[#f6e2b3]">{truncateNick(activeVipNotice.nickname, 14)}</span>,
                ЗАГАДАЙ СВОЄ СЛОВО! Відкрий <span className="text-emerald-300">/vip</span> (PIN:{' '}
                <span className="font-score tabular-nums rounded bg-[#d4a959] px-1.5 py-0.5 text-[#04060d]">
                  {activeVipNotice.pin}
                </span>
                ) або напиши ТЕМУ в чат!
              </div>
            </div>
          </div>
        )}

        {/* =======================================================
            АВТО-ПРИВІТАННЯ НОВОГО ГЛЯДАЧА (MEMBER JOIN)
           ======================================================= */}
        {activeMemberWelcome && !visibleGiftAlert && !hasOverlayModal && !activeMemeOverlay && (
          <div
            aria-live="polite"
            style={{ top: safeTopPad }}
            className="pointer-events-none absolute inset-x-4 z-35 mt-8 flex justify-center"
          >
            <div className="event-banner-enter luxury-glass flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-[#071816]/90 px-3 py-1">
              <img
                src={resolveAvatarUrl(activeMemberWelcome.avatar, conn.backendUrl)}
                alt=""
                className="h-4 w-4 rounded-full object-cover ring-1 ring-emerald-400"
              />
              <span className="font-body text-[10px] font-semibold text-emerald-100">
                👋 <span className="font-bold text-white">{truncateNick(activeMemberWelcome.nickname, 12)}</span>{' '}
                у грі! Пиши букву в чат!
              </span>
            </div>
          </div>
        )}

        {/* =======================================================
            ЛЕГКІ АВТО-ТОСТИ (АВТО-МЕМИ / DJ REJECT / AFK)
           ======================================================= */}
        {activeAutoToast && !visibleMemeStamp && !visibleRoast && !activeMemeOverlay && !visibleGiftAlert && (
          <div
            aria-live="polite"
            style={{ top: safeTopPad }}
            className="pointer-events-none absolute inset-x-3 z-35 flex justify-center"
          >
            <div className="event-banner-enter luxury-glass font-body rounded-full border border-[#d4a959]/55 bg-[#0a0d18]/94 px-3.5 py-1.5 text-center text-[11px] font-semibold text-[#f6e2b3] shadow-lg">
              {activeAutoToast.text}
            </div>
          </div>
        )}

        {/* =======================================================
            6 МЕМ-ОВЕРЛЕЇВ З АВАТАРКАМИ ГРАВЦІВ
           ======================================================= */}
        {activeMemeOverlay && !visibleRoast && !hasOverlayModal && (
          <MemeOverlay
            overlay={activeMemeOverlay}
            backendUrl={conn.backendUrl}
            reducedMotion={reducedMotion}
          />
        )}

        {/* =======================================================
            1.5-СЕКУНДНИЙ ЦЕНТРАЛЬНИЙ МЕМ-ШТАМП
           ======================================================= */}
        {visibleMemeStamp && !visibleRoast && !activeMemeOverlay && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-40 grid place-items-center px-4"
          >
            <div
              className="meme-stamp-enter rounded-2xl border bg-[#0a0d18]/92 px-5 py-3 text-center shadow-2xl backdrop-blur-md"
              style={{
                borderColor: visibleMemeStamp.meme.accent,
                boxShadow: `0 12px 32px rgba(0, 0, 0, 0.72), 0 0 22px ${visibleMemeStamp.meme.accent}33`,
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
              className="meme-stamp-enter rounded-3xl border bg-gradient-to-b from-[#121629]/95 to-[#060914]/95 p-4 text-center shadow-2xl backdrop-blur-md"
              style={{
                borderColor: visibleRoast.accent || '#E11D48',
                boxShadow: `0 16px 40px rgba(0, 0, 0, 0.78), 0 0 28px ${visibleRoast.accent || '#E11D48'}44`,
              }}
            >
              <div
                className="font-show show-stamp-text mb-1.5 text-lg tracking-wide"
                style={{ color: visibleRoast.accent || '#E11D48' }}
              >
                {visibleRoast.label}
              </div>
              {visibleRoast.aiGenerated && (
                <div className="font-score mb-1.5 inline-block rounded-full border border-purple-400/40 bg-purple-950/85 px-2 py-0.5 text-[8.5px] text-purple-200">
                  🤖 ШІ-ПРОЖАРКА
                </div>
              )}
              <div className="mb-2 flex items-center justify-center gap-2">
                <img
                  src={resolveAvatarUrl(visibleRoast.avatar, conn.backendUrl)}
                  alt=""
                  className="h-9 w-9 rounded-full object-cover ring-1 ring-[#d8b46a]"
                />
                <span className="font-score text-xs text-[#e8cfa0]">
                  @{truncateNick(visibleRoast.nickname, 18)}
                </span>
              </div>
              <p className="font-editorial rounded-2xl border border-white/12 bg-black/45 px-3 py-2 text-sm font-bold leading-snug text-slate-100">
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
              <div className="event-banner-enter rounded-3xl border border-rose-400/60 bg-gradient-to-b from-rose-950/92 via-[#1c1016]/92 to-[#0a0d18]/95 p-4 text-center shadow-2xl backdrop-blur-md">
                <div className="mb-1 flex items-center justify-center gap-1.5 text-[#d8b46a]">
                  <Zap className="h-5 w-5 text-rose-400" aria-hidden="true" />
                  <span className="font-show show-title-gold text-sm">
                    НАРОДНИЙ СПІН ЧАТУ!
                  </span>
                </div>
                <div className="font-editorial text-xs font-bold text-slate-200">
                  {formatScore(activeEvent.payload?.target)} лайків зібрано — БЕЗКОШТОВНИЙ СПІН для всіх!
                </div>
              </div>
            )}

            {activeEvent.type === 'BLACK_BOX' && (
              <div className="event-banner-enter luxury-gold-card rounded-3xl p-4 text-center shadow-2xl">
                <div className="mb-2 flex items-center justify-center gap-2">
                  <Package className="h-5 w-5 text-[#d8b46a]" aria-hidden="true" />
                  <span className="font-show show-title-gold text-sm tracking-wider">
                    ЧОРНА СКРИНЬКА
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-14 w-14 rounded-full object-cover ring-2 ring-[#d8b46a]/80"
                />
                <div className="font-editorial text-xs font-bold text-slate-300">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-score mt-1 text-base text-[#e8cfa0]">
                  {activeEvent.payload?.effectTitle}
                </div>
                <div className="font-body mt-1 text-xs font-semibold text-slate-200">
                  {activeEvent.payload?.effectDesc}
                </div>
              </div>
            )}

            {(activeEvent.type === 'SNIPER' || activeEvent.type === 'BOSS_RAID') && (
              <div className="event-banner-enter rounded-3xl border border-purple-400/60 bg-gradient-to-b from-[#20103a]/95 via-[#130a24]/95 to-[#0a0d18]/95 p-4 text-center shadow-2xl backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-2">
                  <Crosshair className="h-5 w-5 text-purple-300" aria-hidden="true" />
                  <span className="font-show show-stamp-text text-sm text-purple-200">
                    🕶️ РЕЙД БОСА!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-14 w-14 rounded-full object-cover ring-2 ring-purple-400/75"
                />
                <div className="font-score text-sm text-white">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-body mt-1 text-xs font-semibold text-emerald-300">
                  {activeEvent.payload?.subtitle ||
                    `+2 літери та +${formatScore(activeEvent.payload?.points)} балів + Супер-Спін x2!`}
                </div>
              </div>
            )}

            {activeEvent.type === 'GOD_MODE' && (
              <div className="event-banner-enter rounded-3xl border border-[#d8b46a]/70 bg-gradient-to-b from-[#261c0a]/95 via-[#141008]/95 to-[#080a14]/95 p-5 text-center shadow-2xl backdrop-blur-md">
                <div className="mb-2 flex items-center justify-center gap-1.5 text-[#d8b46a]">
                  <Crown className="h-6 w-6 fill-[#d8b46a]" aria-hidden="true" />
                  <span className="font-show show-title-gold text-base tracking-wider">
                    👑 КОРОЛЬ ЕФІРУ!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-16 w-16 rounded-full object-cover ring-2 ring-[#d8b46a] shadow-lg"
                />
                <div className="font-score text-base text-[#e8cfa0]">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-score tabular-nums mt-1 text-xs text-emerald-300">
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
