import React from 'react';
import { resolveAvatarUrl } from '../data/gameConstants.js';
import {
  AiSparkIcon,
  BrandCrownIcon,
  TierRaidIcon,
  TierRoyalIcon,
  TrophyIcon,
} from './Icons.jsx';

export default function MemeOverlay({ overlay, backendUrl = '', reducedMotion = false }) {
  if (!overlay) return null;

  const { memeId, title, subtitle, player, targetPlayer } = overlay;
  const pName = player?.nickname || 'Гравець';
  const tName = targetPlayer?.nickname || 'Суперник';
  const pAvatar = resolveAvatarUrl(player?.avatar, backendUrl);
  const tAvatar = resolveAvatarUrl(targetPlayer?.avatar, backendUrl);
  const animCls = reducedMotion ? '' : 'meme-overlay-enter';

  if (memeId === 'raid_duel') {
    return (
      <div
        className="fixed inset-x-0 top-[35%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} luxury-glass specular-sheen w-full max-w-[355px] rounded-2xl border border-[#A855F7]/60 px-4 py-3`}
        >
          <div className="mb-2 flex items-center justify-center gap-1.5">
            <TierRaidIcon className="h-5 w-5" />
            <span className="font-display text-[12.5px] font-bold tracking-wide text-purple-200">
              {title || 'РЕЙД-ПОМСТА'}
            </span>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex min-w-0 flex-col items-center">
              <div className="relative">
                <img
                  src={pAvatar}
                  alt={pName}
                  className="h-12 w-12 rounded-full border-2 border-[#A855F7] object-cover"
                />
                <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border border-[#F5DCA0]/60 bg-[#050712]">
                  <TierRaidIcon className="h-3.5 w-3.5" />
                </span>
              </div>
              <span className="font-editorial mt-1 max-w-[110px] truncate text-[11px] font-bold text-[#F8FAFC]">
                {pName}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="font-display gold-satin-text text-lg font-extrabold">VS</span>
              <span className="font-body text-[8.5px] font-bold uppercase tracking-widest text-purple-300">
                ГОП-СТОП
              </span>
            </div>

            <div className="flex min-w-0 flex-col items-center">
              <div className="relative">
                <img
                  src={tAvatar}
                  alt={tName}
                  className="h-12 w-12 rounded-full border-2 border-[#F43F5E]/80 object-cover grayscale-[20%]"
                />
                <span className="font-score absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border border-[#F43F5E]/70 bg-[#050712] text-[9px] text-rose-300">
                  -30%
                </span>
              </div>
              <span className="font-editorial mt-1 max-w-[110px] truncate text-[11px] font-bold text-rose-200">
                {tName}
              </span>
            </div>
          </div>

          {subtitle && (
            <p className="font-body mt-2 text-center text-[11px] font-semibold leading-tight text-slate-200">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (memeId === 'wasted') {
    return (
      <div
        className="fixed inset-x-0 top-[37%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} ${
            reducedMotion ? '' : 'meme-wasted-pulse'
          } luxury-glass w-full max-w-[335px] rounded-2xl border border-[#F43F5E]/60 px-4 py-3`}
        >
          <div className="flex items-center justify-center gap-3">
            <img
              src={pAvatar}
              alt={pName}
              className="h-12 w-12 shrink-0 rounded-full border-2 border-[#F43F5E] object-cover grayscale"
            />
            <div className="min-w-0 text-left">
              <div className="font-display text-[15px] font-bold tracking-wide text-[#F43F5E]">
                ПОТРАЧЕНО
              </div>
              <div className="font-editorial max-w-[205px] truncate text-[12px] font-extrabold text-[#F8FAFC]">
                {pName}
              </div>
              <div className="font-body text-[10.5px] font-semibold leading-tight text-rose-200/90">
                {subtitle || 'БАНКРОТ СПАЛИВ БАЛИ'}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (memeId === 'thug_life') {
    return (
      <div
        className="fixed inset-x-0 top-[36%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} luxury-gold-card specular-sheen w-full max-w-[335px] rounded-2xl px-4 py-3`}
        >
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src={pAvatar}
                alt={pName}
                className="h-13 w-13 rounded-full border-2 border-[#D4A64A] object-cover"
              />
              <svg
                viewBox="0 0 64 24"
                className="absolute top-[11px] left-1/2 h-4 w-10 -translate-x-1/2 drop-shadow"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="24" height="12" rx="2" fill="#050712" stroke="#D4A64A" strokeWidth="1.5" />
                <rect x="38" y="4" width="24" height="12" rx="2" fill="#050712" stroke="#D4A64A" strokeWidth="1.5" />
                <rect x="26" y="7" width="12" height="4" fill="#D4A64A" />
                <rect x="6" y="7" width="5" height="3" fill="#F5DCA0" opacity="0.9" />
                <rect x="42" y="7" width="5" height="3" fill="#F5DCA0" opacity="0.9" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="font-display gold-satin-text flex items-center gap-1.5 text-[13.5px] font-bold">
                <TrophyIcon className="h-4 w-4 shrink-0" />
                <span className="truncate">{title || 'БАТЯ ЕФІРУ'}</span>
              </div>
              <div className="font-editorial max-w-[210px] truncate text-[12px] font-extrabold text-[#F8FAFC]">
                {pName}
              </div>
              <div className="font-body text-[10.5px] font-semibold leading-tight text-[#F5DCA0]/90">
                {subtitle || 'THUG LIFE РЕЖИМ'}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (memeId === 'brain_200iq') {
    return (
      <div
        className="fixed inset-x-0 top-[36%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} luxury-glass specular-sheen w-full max-w-[335px] rounded-2xl border border-[#38BDF8]/55 px-4 py-3`}
        >
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src={pAvatar}
                alt={pName}
                className="h-12 w-12 rounded-full border-2 border-[#38BDF8] object-cover"
              />
              <span className="absolute -top-1.5 -right-1.5 grid h-6 w-6 place-items-center rounded-full border border-[#38BDF8]/65 bg-[#050712]">
                <AiSparkIcon className="h-4 w-4" />
              </span>
            </div>
            <div className="min-w-0">
              <div className="font-display text-[13.5px] font-bold text-[#38BDF8]">
                {title || '200 IQ МОЗОК'}
              </div>
              <div className="font-editorial max-w-[210px] truncate text-[12px] font-extrabold text-[#F8FAFC]">
                {pName}
              </div>
              <div className="font-body text-[10.5px] font-semibold leading-tight text-sky-200/90">
                {subtitle || 'СНАЙПЕРСЬКА ВІДГАДКА'}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (memeId === 'clown_eyes') {
    return (
      <div
        className="fixed inset-x-0 top-[36%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} luxury-glass w-full max-w-[335px] rounded-2xl border border-[#A855F7]/55 px-4 py-3`}
        >
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src={pAvatar}
                alt={pName}
                className="h-12 w-12 rounded-full border-2 border-[#A855F7] object-cover"
              />
              <span
                className={`absolute -top-2 -right-2 text-lg ${
                  reducedMotion ? '' : 'meme-clown-bob'
                }`}
              >
                🤡
              </span>
            </div>
            <div className="min-w-0">
              <div className="font-display text-[13.5px] font-bold text-purple-300">
                {title || 'ОЧІ ВІДКРИЙ'}
              </div>
              <div className="font-editorial max-w-[210px] truncate text-[12px] font-extrabold text-[#F8FAFC]">
                {pName}
              </div>
              <div className="font-body text-[10.5px] font-semibold leading-tight text-purple-200/90">
                {subtitle || 'ЧАТ ЖОРСТКО КРІНЖИТЬ'}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Default: god_mode
  return (
    <div
      className="fixed inset-x-0 top-[35%] z-40 flex justify-center px-3 pointer-events-none select-none"
      role="status"
      aria-live="polite"
    >
      <div
        className={`${animCls} ${
          reducedMotion ? '' : 'meme-god-aura'
        } luxury-gold-card tier-4-shimmer specular-sheen w-full max-w-[350px] rounded-2xl px-4 py-3`}
      >
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <img
              src={pAvatar}
              alt={pName}
              className="h-13 w-13 rounded-full border-2 border-[#F5DCA0] object-cover"
            />
            <span className="absolute -top-2.5 left-1/2 grid h-6 w-6 -translate-x-1/2 place-items-center rounded-full border border-[#F5DCA0]/70 bg-[#050712]">
              <BrandCrownIcon className="h-4 w-4" />
            </span>
          </div>
          <div className="min-w-0">
            <div className="font-display gold-satin-text flex items-center gap-1.5 text-[13px] font-bold">
              <TierRoyalIcon className="h-4 w-4 shrink-0" />
              <span className="truncate">{title || 'КОРОНАЦІЯ GOD MODE'}</span>
            </div>
            <div className="font-editorial max-w-[220px] truncate text-[12.5px] font-extrabold text-[#F8FAFC]">
              {pName}
            </div>
            <div className="font-body text-[10.5px] font-semibold leading-tight text-[#F5DCA0]/90">
              {subtitle || 'НОВИЙ ІМПЕРАТОР СТУДІЇ'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
