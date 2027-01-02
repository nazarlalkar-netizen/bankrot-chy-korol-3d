import { useEffect, useRef, useState } from 'react';
import { Volume2, Package, Crosshair, Zap, Disc3, KeyRound, Sparkles } from 'lucide-react';
import Studio3D from './Studio3D.jsx';
import MemeOverlay from './MemeOverlay.jsx';
import {
  AiSparkIcon,
  BrandCrownIcon,
  ClueGemIcon,
  CoinIcon,
  EmptyMedallionIcon,
  FlameHypeIcon,
  HeartCrystalIcon,
  MicWaveIcon,
  ShieldGemIcon,
  TierDjIcon,
  TierRaidIcon,
  TierRoyalIcon,
  TierWheelIcon,
  TrophyIcon,
} from './Icons.jsx';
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
    activeHostAction,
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

  const mascotType = gameRules.bgMascotType || 'custom_glb';
  const mascotBubbleEnabled = gameRules.mascotBubbleEnabled !== false;
  const hostScale = Number(gameRules.hostScale ?? 1.0);
  const hostYawDeg = Number(gameRules.hostYawDeg ?? 0);
  const hostOffsetY = Number(gameRules.hostOffsetY ?? 0);
  const hostMicEnabled = gameRules.hostMicEnabled !== false;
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

  // Triggers exact DOM slot re-projection when siblings expand/collapse (incl. Subtitle Dock)
  const layoutKey = `${round?.wordLength || 0}|${Boolean(round?.hint1Visible)}|${Boolean(
    round?.hint2Visible
  )}|${Boolean(round?.donorName)}|${Boolean(visibleOpener)}|${topSafeZonePx}|${Boolean(
    activeDjTrack
  )}|${Boolean(turboChallenge)}|${Boolean(isFever)}|${Boolean(bombLeft !== null)}|${Boolean(
    showMascotBubble
  )}`;

  return (
    <main className="broadcast-viewport select-none">
      <div
        className="stage-9-16 relative flex flex-col justify-start overflow-hidden text-[#F8FAFC] transition-[filter] duration-150"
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
          hostScale={hostScale}
          hostYawDeg={hostYawDeg}
          hostOffsetY={hostOffsetY}
          hostMicEnabled={hostMicEnabled}
          activeHostAction={activeHostAction}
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

        {/* Gentle dim backdrop only during center modal events */}
        {hasOverlayModal && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-[#050712]/62 backdrop-blur-[2px] transition-opacity duration-300"
          />
        )}

        {/* =======================================================
            ZONE 1: TOP TIKTOK SAFE ZONE (1-LINE BROADCAST HEADER)
           ======================================================= */}
        <header
          style={{ paddingTop: safeTopPad }}
          className="pointer-events-none relative z-20 flex shrink-0 items-center justify-between gap-1.5 px-2.5 pb-1"
        >
          <div className="flex min-w-0 items-center gap-1">
            <span className="luxury-gold-card inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5">
              <BrandCrownIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="font-show gold-satin-text text-[9px] font-bold tracking-wider">
                БАНКРОТ ЧИ КОРОЛЬ
              </span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F43F5E]/15 px-1.5 py-[1px] text-[7.5px] font-extrabold tracking-widest text-[#F43F5E]">
                <span className="mic-pulse h-1.5 w-1.5 rounded-full bg-[#F43F5E]" />
                LIVE
              </span>
            </span>

            {aiMode !== 'off' && (
              <span
                className={`font-score inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[8px] backdrop-blur-md ${
                  aiMode === 'autopilot'
                    ? 'border-[#10B981]/45 bg-[#061A15]/85 text-emerald-200'
                    : 'border-[#A855F7]/45 bg-[#120A24]/85 text-purple-200'
                }`}
              >
                <AiSparkIcon className="h-2.5 w-2.5 shrink-0" />
                <span>ШІ</span>
              </span>
            )}

            {bombLeft !== null && (
              <span
                className={`font-score tabular-nums inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[8px] ${
                  bombLeft <= 15
                    ? 'afk-blink border-[#F43F5E]/80 bg-rose-950/95 text-rose-200'
                    : 'border-[#D4A64A]/45 bg-[#080D1E]/90 text-[#F5DCA0]'
                }`}
                aria-label={`Бомба раунду ${bombLeft} секунд`}
              >
                <span>💣</span>
                <span>{bombLeft}с</span>
              </span>
            )}

            {isFever && (
              <span className="font-score tabular-nums inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-[#F5DCA0]/65 bg-gradient-to-r from-[#2D0D26]/95 to-[#1E1409]/95 px-1.5 py-0.5 text-[8px] text-[#F5DCA0]">
                <FlameHypeIcon className="h-2.5 w-2.5 shrink-0" />
                <span>x2 {round?.feverSecondsLeft ?? 0}с</span>
              </span>
            )}

            {isBlitz && !isFever && (
              <span className="font-score tabular-nums inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-[#F43F5E]/60 bg-[#260914]/90 px-1.5 py-0.5 text-[8px] text-rose-200">
                <Zap className="h-2.5 w-2.5 text-[#F5DCA0]" aria-hidden="true" />
                <span>{round?.blitzSecondsLeft ?? 0}с</span>
              </span>
            )}

            {!isBlitz && !isFever && isHype && (
              <span className="font-score tabular-nums inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-[#D4A64A]/45 bg-[#161108]/90 px-1.5 py-0.5 text-[8px] text-[#F5DCA0]">
                <FlameHypeIcon className="h-2.5 w-2.5 shrink-0" />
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
              <span className="font-body inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#10B981]/45 bg-[#051B16]/90 px-2 py-0.5 text-[8.5px] font-bold text-emerald-200 backdrop-blur-md">
                <MicWaveIcon className="mic-pulse h-3 w-3 shrink-0" />
                <span>ГОЛОС</span>
              </span>
            )}
            {!audioUnlocked && !silentMirror && (
              <button
                type="button"
                onClick={unlockStudioAudio}
                className="font-body inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#F5DCA0]/65 bg-gradient-to-r from-[#F5DCA0] to-[#B68A3E] px-2.5 py-0.5 text-[8.5px] font-extrabold text-[#050712] shadow-md transition hover:brightness-110 active:scale-95"
              >
                <Volume2 className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Звук</span>
              </button>
            )}
          </div>
        </header>

        {/* =======================================================
            ZONE 2: AAA 4-GIFT PANEL (2x2 GRID OVER TOP-3)
           ======================================================= */}
        <section
          aria-label="Дошка 4 подарунків"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pb-1"
        >
          <div className="font-editorial grid grid-cols-2 gap-1.5 leading-tight">
            {giftTiers.map((tier, idx) => {
              const disabled = tier.enabled === false;
              const TierIcon =
                idx === 0
                  ? TierWheelIcon
                  : idx === 1
                    ? TierDjIcon
                    : idx === 2
                      ? TierRaidIcon
                      : TierRoyalIcon;

              const cardStyle =
                idx === 0
                  ? 'luxury-glass border-[#D4A64A]/40'
                  : idx === 1
                    ? 'luxury-glass border-[#38BDF8]/38'
                    : idx === 2
                      ? 'luxury-glass specular-sheen border-[#A855F7]/50'
                      : 'luxury-glass tier-4-shimmer specular-sheen';

              const iconWrap =
                idx === 0
                  ? 'border-[#D4A64A]/45 bg-[#D4A64A]/12'
                  : idx === 1
                    ? 'border-[#38BDF8]/40 bg-[#38BDF8]/12'
                    : idx === 2
                      ? 'border-[#A855F7]/45 bg-[#A855F7]/15'
                      : 'border-[#F43F5E]/50 bg-[#F43F5E]/15';

              const subColor =
                idx === 0
                  ? 'text-[#F5DCA0]'
                  : idx === 1
                    ? 'text-[#38BDF8]'
                    : idx === 2
                      ? 'text-purple-200'
                      : 'text-[#F5DCA0]';

              return (
                <div
                  key={tier.tier}
                  className={`flex items-center gap-1.5 rounded-xl px-2 py-1.5 ${cardStyle} ${
                    disabled ? 'opacity-40' : ''
                  }`}
                >
                  <div
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${iconWrap}`}
                  >
                    <TierIcon className="h-4.5 w-4.5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[10.5px] font-extrabold text-[#F8FAFC]">
                        {tier.giftName}
                      </span>
                      <span className="font-score tabular-nums inline-flex shrink-0 items-center gap-0.5 rounded-md border border-[#D4A64A]/35 bg-[#050712]/75 px-1.5 py-[1px] text-[8.5px] font-bold text-[#F5DCA0]">
                        <span>{tier.minCoins}+</span>
                        <CoinIcon className="h-2.5 w-2.5" />
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-1 text-[8.5px] font-bold">
                      <span className={`truncate ${subColor}`}>
                        {disabled ? 'Вимкнено' : tier.shortAction}
                      </span>
                      <span className="font-score tabular-nums shrink-0 text-[9px] text-emerald-300">
                        +{formatScore(tier.points)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* =======================================================
            ZONE 3: STYLIZED TOP-3 PODIUM (METALLIC MEDALLIONS ON EMPTY)
           ======================================================= */}
        <section
          aria-label="Лідери ефіру"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pb-1"
        >
          <div className="grid grid-cols-3 items-stretch gap-1.5">
            {top3.map((player, idx) => {
              const rank = idx + 1;
              const isFirst = rank === 1;
              const isSecond = rank === 2;
              const cardBorder = player?.afkWarning
                ? 'border-[#F43F5E]/60 bg-[#230812]/88'
                : isFirst
                  ? 'border-[#D4A64A]/55 bg-[#101325]/92'
                  : isSecond
                    ? 'border-slate-300/30 bg-[#0B1024]/90'
                    : 'border-[#9B6E23]/40 bg-[#0B1024]/90';
              const rankBadge = isFirst
                ? 'bg-gradient-to-b from-[#F5DCA0] to-[#B68A3E] text-[#050712]'
                : isSecond
                  ? 'bg-slate-200 text-[#050712]'
                  : 'bg-[#B47E44] text-[#050712]';
              const titleBadge = player?.titleBadge || getPlayerTitleBadge(player?.score || 0);

              return (
                <div
                  key={rank}
                  className={`luxury-glass flex items-center gap-1.5 rounded-xl border px-2 py-1.5 ${cardBorder}`}
                >
                  {player ? (
                    <>
                      <div className="relative shrink-0">
                        <img
                          src={resolveAvatarUrl(player.avatar, conn.backendUrl)}
                          alt=""
                          className={`h-7.5 w-7.5 rounded-full object-cover ${
                            isFirst
                              ? 'ring-2 ring-[#D4A64A]'
                              : isSecond
                                ? 'ring-1 ring-slate-300/75'
                                : 'ring-1 ring-[#B47E44]/80'
                          }`}
                        />
                        {isFirst ? (
                          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2">
                            <BrandCrownIcon className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span
                            className={`font-score tabular-nums absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full text-[7.5px] font-bold ${rankBadge}`}
                          >
                            {rank}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 leading-none">
                        <div className="font-editorial flex items-center gap-0.5 text-[10px] font-extrabold text-[#F8FAFC]">
                          <span className="shrink-0 text-[9.5px]" aria-hidden="true">
                            {titleBadge.emoji}
                          </span>
                          <span className="truncate">{truncateNick(player.nickname, 10)}</span>
                          {player.hasShield && (
                            <ShieldGemIcon className="h-2.5 w-2.5 shrink-0" />
                          )}
                          {player.afkWarning && (
                            <span
                              className="afk-blink shrink-0 text-[8.5px] font-bold text-[#F5DCA0]"
                              title="AFK попередження"
                            >
                              ⏳
                            </span>
                          )}
                          {(player.streak || 0) >= 2 && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 text-[8px] font-bold text-[#F5DCA0]">
                              <FlameHypeIcon className="h-2.5 w-2.5" />
                              {player.streak}
                            </span>
                          )}
                        </div>
                        <div
                          className={`font-score tabular-nums mt-0.5 text-[11.5px] font-bold ${
                            isFirst
                              ? 'gold-satin-text'
                              : isSecond
                                ? 'text-[#F8FAFC]'
                                : 'text-[#D4A64A]'
                          }`}
                        >
                          {formatScore(player.score)}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        className={`relative grid h-7.5 w-7.5 shrink-0 place-items-center rounded-full border bg-[#060916] ${
                          isFirst
                            ? 'border-[#D4A64A]/45'
                            : isSecond
                              ? 'border-slate-300/25'
                              : 'border-[#B47E44]/35'
                        }`}
                      >
                        <EmptyMedallionIcon rank={rank} className="h-4 w-4 opacity-85" />
                        <span
                          className={`font-score tabular-nums absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full text-[7px] font-bold opacity-85 ${rankBadge}`}
                        >
                          {rank}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 leading-none">
                        <div className="font-body truncate text-[9.5px] font-semibold text-slate-400">
                          Вільне
                        </div>
                        <div className="font-score tabular-nums mt-0.5 text-[11px] text-[#D4A64A]/55">
                          0
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* =======================================================
            ZONE 4: UNIFIED ARCHITECTURAL CLUE + RULES + CATEGORY MODULE
           ======================================================= */}
        <section
          aria-label="Загадка раунду"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pb-0.5"
        >
          <div className="luxury-gold-card w-full rounded-2xl px-3 py-1.5 text-center">
            <div className="mb-1 flex items-center justify-between gap-1.5 border-b border-[#D4A64A]/20 pb-1">
              <div className="flex min-w-0 items-center gap-1">
                <ClueGemIcon className="h-3 w-3 shrink-0" />
                <span className="font-score truncate text-[8.5px] font-bold tracking-wider text-[#F5DCA0]">
                  {round?.category || 'УКР ЖИЗА'} · #{round?.roundNumber || 1}
                </span>
                {(traffic?.multiplier || 1) > 1 && (
                  <span className="font-score tabular-nums shrink-0 rounded-full border border-[#F43F5E]/55 bg-rose-950/90 px-1.5 py-0 text-[8px] text-[#F5DCA0]">
                    x{traffic.multiplier}
                  </span>
                )}
                {round?.donorName && (
                  <span className="font-editorial inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#D4A64A]/45 bg-[#1B1408] px-1.5 py-0 text-[8px] font-bold text-[#F5DCA0]">
                    <BrandCrownIcon className="h-2.5 w-2.5" />
                    <span>@{truncateNick(round.donorName, 9)}</span>
                  </span>
                )}
              </div>

              <span className="font-body shrink-0 whitespace-nowrap text-[8px] font-semibold tracking-wide text-slate-300/85">
                Пиши букву • Бийся за ТОП
              </span>
            </div>

            <p className="font-editorial text-[clamp(0.78rem,1.75vw+0.36rem,0.92rem)] font-extrabold leading-[1.22] text-[#F8FAFC] line-clamp-3">
              {round?.clue || 'Готуємо нову загадку…'}
            </p>

            {(round?.hint1Visible || round?.hint2Visible) && (
              <div className="event-banner-enter mt-1 flex flex-wrap justify-center gap-1 border-t border-white/10 pt-1">
                {round?.hint1Visible && round?.hint1 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/45 bg-[#061D17]/90 px-2 py-0 text-[8.5px] font-bold text-emerald-200">
                    <AiSparkIcon className="h-2.5 w-2.5 shrink-0" />
                    <span>{round.hint1}</span>
                  </span>
                )}
                {round?.hint2Visible && round?.hint2 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#D4A64A]/50 bg-[#1B1408]/90 px-2 py-0 text-[8.5px] font-bold text-[#F5DCA0]">
                    <FlameHypeIcon className="h-2.5 w-2.5 shrink-0" />
                    <span>{round.hint2}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          {visibleOpener && (
            <div className="event-banner-enter mx-auto mt-1 flex w-fit items-center gap-1.5 rounded-full border border-[#10B981]/55 bg-[#061A16]/95 px-2.5 py-0.5 shadow-lg backdrop-blur-md">
              <img
                src={resolveAvatarUrl(visibleOpener.openerAvatar, conn.backendUrl)}
                alt=""
                className="h-4 w-4 rounded-full object-cover ring-1 ring-emerald-400"
              />
              <span className="font-body text-[9px] font-bold text-emerald-200">
                {truncateNick(visibleOpener.openerName, 11)} відкрив «{visibleOpener.letter}» ×
                {visibleOpener.count}{' '}
                <span className="font-score text-[#F5DCA0]">(+{visibleOpener.points})</span>
              </span>
            </div>
          )}
        </section>

        {/* =======================================================
            ZONE 5: DEDICATED FLEX SLOT FOR 3D TILE BOARD
           ======================================================= */}
        <div
          id="slot-3d-board"
          ref={boardSlotRef}
          aria-hidden="true"
          className="pointer-events-none mx-auto my-0.5 min-h-[78px] w-[96%] flex-[1.06]"
        />

        {/* =======================================================
            ZONE 6: DOMINANT FLEX SLOT FOR 3D WHEEL + RIGHT-WING MASCOT
           ======================================================= */}
        <div
          id="slot-3d-wheel"
          ref={wheelSlotRef}
          aria-hidden="true"
          className="pointer-events-none relative min-h-[200px] w-full flex-[2.55]"
        />

        {/* =======================================================
            BROADCAST SUBTITLE DOCK (STRICTLY BELOW WHEEL — 0% WHEEL OVERLAP!)
           ======================================================= */}
        {showMascotBubble && (
          <div className="pointer-events-none relative z-25 flex shrink-0 justify-end px-2.5 pb-1">
            <div
              key={activeMascotSpeech.id}
              role="status"
              aria-live="polite"
              data-testid="mascot-speech-bubble"
              className="subtitle-dock w-full max-w-[92%] rounded-xl px-2.5 py-1"
            >
              <div className="flex items-center gap-2">
                <div className="flex shrink-0 items-center gap-1 rounded-full border border-[#D4A64A]/35 bg-[#050712]/80 px-1.5 py-0.5">
                  <AiSparkIcon className="h-2.5 w-2.5 shrink-0" />
                  <span className="font-score text-[8px] tracking-wide text-[#F5DCA0]">
                    {mascotType === 'custom_glb'
                      ? 'ВЕДУЧИЙ'
                      : mascotType === 'skull'
                        ? 'ЧЕРЕП'
                        : mascotType === 'cat'
                          ? 'КІТ DJ'
                          : 'СІГМА'}
                  </span>
                  {mascotSpeaking ? (
                    <span className="flex h-2.5 items-end gap-[2px]" aria-hidden="true">
                      <span className="wave-bar h-2" />
                      <span className="wave-bar h-2.5 [animation-delay:0.18s]" />
                      <span className="wave-bar h-1.5 [animation-delay:0.35s]" />
                    </span>
                  ) : (
                    <MicWaveIcon className="h-2.5 w-2.5 opacity-65" />
                  )}
                </div>
                <p className="font-body min-w-0 flex-1 line-clamp-2 text-[10px] font-semibold leading-snug text-[#F8FAFC]">
                  {activeMascotSpeech.text}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* =======================================================
            ZONE 7: FUTURISTIC BOTTOM STATUS DOCK
           ======================================================= */}
        <section
          aria-label="Статус колеса, заряд лайків та хвиля"
          className="pointer-events-none relative z-20 shrink-0 px-2.5 pb-0.5"
        >
          {turboChallenge && (
            <div className="event-banner-enter luxury-glass mb-1 flex items-center justify-between gap-2 rounded-lg border border-[#F43F5E]/60 bg-gradient-to-r from-[#280B18]/92 to-[#191108]/92 px-2.5 py-0.5 text-[9.5px] font-bold text-[#F5DCA0]">
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                <FlameHypeIcon className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  ЧЕЛЕНДЖ {turboChallenge.secondsLeft}с! Літера = +{turboChallenge.reward}
                </span>
              </span>
              <span className="font-score tabular-nums shrink-0 rounded bg-[#F5DCA0] px-1.5 py-0 text-[9px] font-bold text-[#050712]">
                {turboChallenge.secondsLeft}с
              </span>
            </div>
          )}

          {activeDjTrack && (
            <div className="event-banner-enter luxury-glass mb-1 flex items-center justify-between gap-2 rounded-lg border border-[#38BDF8]/55 bg-gradient-to-r from-[#071D26]/94 via-[#091229]/94 to-[#160B29]/94 px-2.5 py-0.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <Disc3 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#38BDF8]" aria-hidden="true" />
                <span className="font-body truncate text-[9.5px] font-bold text-[#F8FAFC]">
                  DJ <span className="text-[#38BDF8]">{truncateNick(activeDjTrack.nickname, 12)}</span>:{' '}
                  <span className="text-[#F5DCA0]">{activeDjTrack.trackTitle}</span>
                </span>
              </div>
              <div className="flex h-3 shrink-0 items-end gap-[2px]" aria-hidden="true">
                <span className="dj-eq-bar" />
                <span className="dj-eq-bar" />
                <span className="dj-eq-bar" />
                <span className="dj-eq-bar" />
              </div>
            </div>
          )}

          <div className="luxury-gold-card flex w-full flex-col gap-1 rounded-xl px-2.5 py-1">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-0.5 text-[9.5px]">
              {activeEvent?.type === 'SPIN' && activeEvent.payload?.resultBanner ? (
                <span className="font-score mx-auto truncate text-[#F5DCA0]">
                  {activeEvent.payload.resultBanner}
                </span>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <TierWheelIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-score shrink-0 text-[8px] tracking-wider text-[#D4A64A]">
                      КРУТИТЬ:
                    </span>
                    {activeSpinnerObj && (
                      <img
                        src={spinnerAvatar}
                        alt=""
                        className="h-3.5 w-3.5 shrink-0 rounded-full object-cover ring-1 ring-[#D4A64A]/80"
                      />
                    )}
                    <span className="font-editorial truncate font-bold text-[#F8FAFC]">
                      {truncateNick(spinnerNick, 14)}
                    </span>
                  </div>
                  {(gameState?.queueLength || 0) > 0 && (
                    <span className="font-score tabular-nums shrink-0 rounded-full border border-[#D4A64A]/35 bg-[#D4A64A]/15 px-1.5 py-0 text-[8px] text-[#F5DCA0]">
                      +{gameState.queueLength} у черзі
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-1">
                <span className="font-score tabular-nums inline-flex shrink-0 items-center gap-0.5 text-[8px] text-rose-300">
                  <HeartCrystalIcon className="h-2.5 w-2.5 shrink-0" />
                  <span>{formatScore(likeCurrent)}</span>
                </span>
                <progress
                  className="like-progress min-w-[36px] flex-1"
                  max={likeTarget}
                  value={Math.min(likeTarget, likeCurrent)}
                  aria-label={`Лайки ${likeCurrent} з ${likeTarget}`}
                />
                <span className="font-score tabular-nums shrink-0 text-[7.8px] text-[#F5DCA0]">
                  /{formatScore(likeTarget)}
                </span>
              </div>

              <span className="h-3 w-px shrink-0 bg-white/15" aria-hidden="true" />

              {round?.letterModeEffective === 'instant' ? (
                <div className="flex shrink-0 items-center gap-1">
                  <Zap className="h-2.5 w-2.5 text-[#D4A64A]" aria-hidden="true" />
                  <span className="font-score text-[7.8px] tracking-wide text-emerald-300">
                    МИТТЄВІ ЛІТЕРИ
                  </span>
                </div>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-1">
                  <span className="font-score tabular-nums inline-flex shrink-0 items-center gap-0.5 text-[7.8px] text-[#D4A64A]">
                    <AiSparkIcon className="h-2.5 w-2.5 shrink-0" />
                    <span>{letterWave?.paused ? `⏸ ${waveLeft}с` : `${waveLeft}с`}</span>
                  </span>
                  <progress
                    className="wave-progress min-w-[32px] flex-1"
                    max={waveDuration}
                    value={waveLeft}
                    aria-label={`Залишилось ${waveLeft} секунд`}
                  />
                  {(letterWave?.topLetters || []).slice(0, 2).map((item, idx) => (
                    <span
                      key={item.letter}
                      className={`font-score tabular-nums rounded border px-1 py-0 text-[7.8px] ${
                        idx === 0
                          ? 'border-[#10B981]/50 bg-[#061D17] text-emerald-200'
                          : 'border-[#D4A64A]/35 bg-[#050712] text-[#F5DCA0]'
                      }`}
                    >
                      {item.letter}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-0.5 flex min-h-[15px] items-center justify-center px-1 text-center">
            <p
              key={tipIndex}
              className="tip-rotator-enter font-body truncate text-[clamp(0.5rem,1.25vw+0.24rem,0.6rem)] font-semibold leading-tight text-[#F5DCA0]/90"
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
              <div className="event-banner-enter luxury-gold-card tier-4-shimmer specular-sheen rounded-3xl p-5 text-center">
                <div className="mb-2 flex items-center justify-center gap-1.5 text-[#F5DCA0]">
                  <BrandCrownIcon className="h-6 w-6" />
                  <span className="font-show gold-satin-text text-base tracking-wider">
                    КОРОЛЬ ЕФІРУ!
                  </span>
                </div>
                <img
                  src={resolveAvatarUrl(activeEvent.payload?.player?.avatar, conn.backendUrl)}
                  alt=""
                  className="mx-auto mb-2 h-16 w-16 rounded-full object-cover ring-2 ring-[#D4A64A] shadow-lg"
                />
                <div className="font-score text-base text-[#F5DCA0]">
                  {activeEvent.payload?.player?.nickname}
                </div>
                <div className="font-score tabular-nums mt-1 text-xs text-emerald-300">
                  +{formatScore(activeEvent.payload?.points)} БАЛІВ • БЛІЦ x3 • /vip СЛОВО
                </div>
              </div>
            )}

            {activeEvent.type === 'HOST_CHALLENGE' && (
              <div className="event-banner-enter luxury-glass rounded-3xl border border-[#F43F5E]/65 bg-gradient-to-b from-[#2A0B18]/95 to-[#0C0814]/95 p-4 text-center">
                <div className="mb-1.5 flex items-center justify-center gap-1.5 text-[#F5DCA0]">
                  <FlameHypeIcon className="h-5 w-5" />
                  <span className="font-show gold-satin-text text-sm">
                    ЧЕЛЕНДЖ ВЕДУЧОМУ
                  </span>
                </div>
                <p className="font-editorial text-sm font-extrabold leading-snug text-[#F8FAFC]">
                  {activeEvent.payload?.challengeText}
                </p>
                <div className="font-body mt-2 text-[11px] font-bold text-rose-200">
                  Виклик від: {activeEvent.payload?.by}
                </div>
              </div>
            )}

            {activeEvent.type === 'ROUND_WIN' && (
              <div className="event-banner-enter luxury-gold-card specular-sheen rounded-3xl border border-[#10B981]/60 bg-gradient-to-b from-[#071D18]/95 via-[#091224]/95 to-[#050712]/95 p-5 text-center">
                <div className="mb-2 flex items-center justify-center gap-1.5 text-emerald-300">
                  <TrophyIcon className="h-5 w-5" />
                  <span className="font-show text-sm text-emerald-300">
                    СЛОВО ВГАДАНО!
                  </span>
                  <Sparkles className="h-4 w-4 text-[#F5DCA0]" aria-hidden="true" />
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
