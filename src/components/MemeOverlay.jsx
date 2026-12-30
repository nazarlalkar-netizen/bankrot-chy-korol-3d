import React from 'react';
import { resolveAvatarUrl } from '../data/gameConstants.js';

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
        className="fixed inset-x-0 top-[36%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} w-full max-w-[360px] rounded-2xl border border-fuchsia-400/55 bg-[#0a0918]/92 px-3.5 py-3 luxury-glass`}
        >
          <div className="flex items-center justify-center gap-1.5 mb-2">
            <span className="font-display text-[13px] font-extrabold tracking-wide text-fuchsia-300">
              {title || '⚔️ РЕЙД-ПОМСТА'}
            </span>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex flex-col items-center min-w-0">
              <div className="relative">
                <img
                  src={pAvatar}
                  alt={pName}
                  className="w-12 h-12 rounded-full object-cover border-2 border-fuchsia-400"
                />
                <span className="absolute -bottom-1 -right-1 text-sm">🥊</span>
              </div>
              <span className="mt-1 text-[11px] font-extrabold text-white truncate max-w-[110px]">
                {pName}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="font-display text-lg font-black gold-satin-text">VS</span>
              <span className="text-[9px] font-bold text-fuchsia-300 uppercase tracking-wider">
                ГОП-СТОП
              </span>
            </div>

            <div className="flex flex-col items-center min-w-0">
              <div className="relative">
                <img
                  src={tAvatar}
                  alt={tName}
                  className="w-12 h-12 rounded-full object-cover border-2 border-rose-400/80 grayscale-[25%]"
                />
                <span className="absolute -bottom-1 -right-1 text-sm">💀</span>
              </div>
              <span className="mt-1 text-[11px] font-bold text-rose-200 truncate max-w-[110px]">
                {tName}
              </span>
            </div>
          </div>

          {subtitle && (
            <p className="mt-2 text-center text-[11px] font-semibold text-slate-200 leading-tight">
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
        className="fixed inset-x-0 top-[38%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} ${
            reducedMotion ? '' : 'meme-wasted-pulse'
          } w-full max-w-[330px] rounded-2xl border border-rose-500/60 bg-[#14060d]/92 px-4 py-3 text-center luxury-glass`}
        >
          <div className="flex items-center justify-center gap-3">
            <img
              src={pAvatar}
              alt={pName}
              className="w-12 h-12 rounded-full object-cover border-2 border-rose-500 grayscale"
            />
            <div className="text-left min-w-0">
              <div className="font-display text-[17px] font-black tracking-wide text-rose-400 drop-shadow">
                ПОТРАЧЕНО 💀
              </div>
              <div className="text-[12px] font-extrabold text-white truncate max-w-[200px]">
                {pName}
              </div>
              <div className="text-[10.5px] font-semibold text-rose-200/90 leading-tight">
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
        className="fixed inset-x-0 top-[37%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} w-full max-w-[330px] rounded-2xl border border-[#d4a959]/65 bg-[#0a0c16]/94 px-4 py-3 luxury-glass`}
        >
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src={pAvatar}
                alt={pName}
                className="w-13 h-13 rounded-full object-cover border-2 border-[#d4a959]"
              />
              {/* Thug Life Pixel Shades SVG */}
              <svg
                viewBox="0 0 64 24"
                className="absolute top-[11px] left-1/2 -translate-x-1/2 w-10 h-4 drop-shadow"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="24" height="12" fill="#05070e" />
                <rect x="38" y="4" width="24" height="12" fill="#05070e" />
                <rect x="26" y="7" width="12" height="4" fill="#05070e" />
                <rect x="6" y="7" width="5" height="3" fill="#f8fafc" opacity="0.85" />
                <rect x="42" y="7" width="5" height="3" fill="#f8fafc" opacity="0.85" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="font-display text-[14px] font-black gold-satin-text">
                {title || '😎 БАТЯ ЕФІРУ'}
              </div>
              <div className="text-[12px] font-extrabold text-white truncate max-w-[210px]">
                {pName}
              </div>
              <div className="text-[10.5px] font-semibold text-[#e6c88a] leading-tight">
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
        className="fixed inset-x-0 top-[37%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} w-full max-w-[335px] rounded-2xl border border-emerald-400/60 bg-[#051411]/92 px-4 py-3 luxury-glass`}
        >
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src={pAvatar}
                alt={pName}
                className="w-12 h-12 rounded-full object-cover border-2 border-emerald-400"
              />
              <span className="absolute -top-2 -right-2 text-lg">🧠</span>
            </div>
            <div className="min-w-0">
              <div className="font-display text-[14px] font-black text-emerald-300">
                {title || '🧠 200 IQ МОЗОК'}
              </div>
              <div className="text-[12px] font-extrabold text-white truncate max-w-[210px]">
                {pName}
              </div>
              <div className="text-[10.5px] font-semibold text-emerald-200/90 leading-tight">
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
        className="fixed inset-x-0 top-[37%] z-40 flex justify-center px-3 pointer-events-none select-none"
        role="status"
        aria-live="polite"
      >
        <div
          className={`${animCls} w-full max-w-[330px] rounded-2xl border border-sky-400/60 bg-[#081222]/92 px-4 py-3 luxury-glass`}
        >
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src={pAvatar}
                alt={pName}
                className="w-12 h-12 rounded-full object-cover border-2 border-sky-400"
              />
              <span
                className={`absolute -top-2 -right-2 text-xl ${
                  reducedMotion ? '' : 'meme-clown-bob'
                }`}
              >
                🤡
              </span>
            </div>
            <div className="min-w-0">
              <div className="font-display text-[14px] font-black text-sky-300">
                {title || '🤡 ОЧІ ВІДКРИЙ'}
              </div>
              <div className="text-[12px] font-extrabold text-white truncate max-w-[210px]">
                {pName}
              </div>
              <div className="text-[10.5px] font-semibold text-sky-200/90 leading-tight">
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
      className="fixed inset-x-0 top-[36%] z-40 flex justify-center px-3 pointer-events-none select-none"
      role="status"
      aria-live="polite"
    >
      <div
        className={`${animCls} ${
          reducedMotion ? '' : 'meme-god-aura'
        } w-full max-w-[345px] rounded-2xl border-2 border-[#f6e2b3]/75 bg-gradient-to-br from-[#201606]/95 via-[#0e0b16]/95 to-[#1b1204]/95 px-4 py-3 luxury-glass`}
      >
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <img
              src={pAvatar}
              alt={pName}
              className="w-13 h-13 rounded-full object-cover border-2 border-[#f6e2b3]"
            />
            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-lg drop-shadow">
              👑
            </span>
          </div>
          <div className="min-w-0">
            <div className="font-display text-[13.5px] font-black gold-satin-text">
              {title || '👑 КОРОНАЦІЯ GOD MODE'}
            </div>
            <div className="text-[12.5px] font-extrabold text-white truncate max-w-[220px]">
              {pName}
            </div>
            <div className="text-[10.5px] font-semibold text-amber-200 leading-tight">
              {subtitle || 'НОВИЙ ІМПЕРАТОР СТУДІЇ'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
