import { useId } from 'react';

function useSvgIds(prefix) {
  const uid = useId().replace(/:/g, '');
  return (name) => `${prefix}-${name}-${uid}`;
}

export function BrandCrownIcon({ className = 'w-5 h-5' }) {
  const gid = useSvgIds('bc');
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('g')} x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="48%" stopColor="#D4A64A" />
          <stop offset="100%" stopColor="#8F631B" />
        </linearGradient>
        <linearGradient id={gid('r')} x1="12" y1="11" x2="12" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
      </defs>
      <path
        d="M3.2 8.2L7.4 12.2L12 5L16.6 12.2L20.8 8.2L19 18.2H5L3.2 8.2Z"
        fill={`url(#${gid('g')})`}
        stroke="#FFF4D2"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <rect x="4.6" y="18.2" width="14.8" height="2.2" rx="1.1" fill={`url(#${gid('g')})`} />
      <path d="M12 11.4L14 14.2L12 16.4L10 14.2L12 11.4Z" fill={`url(#${gid('r')})`} />
      <circle cx="3.2" cy="7.4" r="1.2" fill="#FFF0C4" />
      <circle cx="12" cy="4.2" r="1.3" fill="#FFF0C4" />
      <circle cx="20.8" cy="7.4" r="1.2" fill="#FFF0C4" />
    </svg>
  );
}

export function TierWheelIcon({ className = 'w-6 h-6' }) {
  const gid = useSvgIds('tw');
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('ring')} x1="3" y1="3" x2="25" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="50%" stopColor="#D4A64A" />
          <stop offset="100%" stopColor="#9B6E23" />
        </linearGradient>
        <radialGradient id={gid('core')} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#F5DCA0" />
          <stop offset="100%" stopColor="#7C5214" />
        </radialGradient>
      </defs>
      <circle cx="14" cy="14" r="10.5" fill="#0B1024" stroke={`url(#${gid('ring')})`} strokeWidth="2.4" />
      <path d="M14 3.5V14M14 14L23.1 19.2M14 14L4.9 19.2" stroke={`url(#${gid('ring')})`} strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      <circle cx="14" cy="14" r="3.8" fill={`url(#${gid('core')})`} stroke="#FFF4D2" strokeWidth="1" />
      <circle cx="14" cy="3.5" r="1.5" fill="#F43F5E" stroke="#FFF4D2" strokeWidth="0.7" />
    </svg>
  );
}

export function TierDjIcon({ className = 'w-6 h-6' }) {
  const gid = useSvgIds('td');
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('cyan')} x1="4" y1="4" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={gid('disc')} x1="7" y1="7" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#050712" />
        </linearGradient>
      </defs>
      <circle cx="14" cy="14" r="9.5" fill={`url(#${gid('disc')})`} stroke={`url(#${gid('cyan')})`} strokeWidth="1.8" />
      <circle cx="14" cy="14" r="6.4" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 2" />
      <circle cx="14" cy="14" r="3.1" fill={`url(#${gid('cyan')})`} />
      <circle cx="14" cy="14" r="1.1" fill="#050712" />
      <path d="M5 13.5C5 8.53 9.03 4.5 14 4.5C18.97 4.5 23 8.53 23 13.5" stroke="#F5DCA0" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function TierRaidIcon({ className = 'w-6 h-6' }) {
  const gid = useSvgIds('tr');
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('bolt')} x1="7" y1="2" x2="21" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id={gid('rim')} x1="4" y1="4" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C084FC" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#F5DCA0" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <circle cx="14" cy="14" r="10.5" fill="#0E0A24" stroke={`url(#${gid('rim')})`} strokeWidth="1.4" />
      <path
        d="M15.4 4.5L8.2 15.1H13.6L12.3 23.5L19.8 12.7H14.3L15.4 4.5Z"
        fill={`url(#${gid('bolt')})`}
        stroke="#F3E8FF"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TierRoyalIcon({ className = 'w-6 h-6' }) {
  const gid = useSvgIds('tk');
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('ruby')} x1="4" y1="5" x2="24" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="45%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
        <linearGradient id={gid('gold')} x1="4" y1="4" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="100%" stopColor="#D4A64A" />
        </linearGradient>
      </defs>
      <circle cx="14" cy="14" r="10.5" fill="#1B0814" stroke={`url(#${gid('gold')})`} strokeWidth="1.5" />
      <path
        d="M6.8 10.6L10.3 13.8L14 7.4L17.7 13.8L21.2 10.6L19.6 19.3H8.4L6.8 10.6Z"
        fill={`url(#${gid('gold')})`}
        stroke="#FFF4D2"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <path d="M14 12.6L16 15.2L14 17.6L12 15.2L14 12.6Z" fill={`url(#${gid('ruby')})`} />
    </svg>
  );
}

export function CoinIcon({ className = 'w-3.5 h-3.5' }) {
  const gid = useSvgIds('cn');
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('g')} x1="2" y1="2" x2="18" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF2CB" />
          <stop offset="50%" stopColor="#D4A64A" />
          <stop offset="100%" stopColor="#8F631B" />
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="8" fill={`url(#${gid('g')})`} stroke="#FFF6DB" strokeWidth="1.1" />
      <circle cx="10" cy="10" r="5.3" stroke="#5E3E0B" strokeOpacity="0.65" strokeWidth="1.1" />
      <path d="M10 6.8L12.1 10L10 13.2L7.9 10L10 6.8Z" fill="#FFF7DE" />
    </svg>
  );
}

export function TrophyIcon({ className = 'w-4 h-4' }) {
  const gid = useSvgIds('trp');
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('g')} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="52%" stopColor="#D4A64A" />
          <stop offset="100%" stopColor="#8F631B" />
        </linearGradient>
      </defs>
      <path
        d="M7 4H17V9.5C17 12.26 14.76 14.5 12 14.5C9.24 14.5 7 12.26 7 9.5V4Z"
        fill={`url(#${gid('g')})`}
        stroke="#FFF4D2"
        strokeWidth="0.9"
      />
      <path d="M7 5.5H4.5C4.5 8.5 5.4 10.4 7 10.7M17 5.5H19.5C19.5 8.5 18.6 10.4 17 10.7" stroke={`url(#${gid('g')})`} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 14.5V18M8.5 20H15.5" stroke={`url(#${gid('g')})`} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function HeartCrystalIcon({ className = 'w-4 h-4' }) {
  const gid = useSvgIds('hc');
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('h')} x1="4" y1="4" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="45%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
      </defs>
      <path
        d="M12 20.5L4.7 13.4C2.6 11.3 2.6 7.8 4.8 5.8C6.8 4 9.9 4.3 11.7 6.4L12 6.8L12.3 6.4C14.1 4.3 17.2 4 19.2 5.8C21.4 7.8 21.4 11.3 19.3 13.4L12 20.5Z"
        fill={`url(#${gid('h')})`}
        stroke="#FFE4E6"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d="M7.5 8.2L9.4 6.9L10.8 9.2" stroke="#FFE4E6" strokeOpacity="0.7" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function AiSparkIcon({ className = 'w-3.5 h-3.5' }) {
  const gid = useSvgIds('ai');
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('a')} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#F5DCA0" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5L14.3 9.7L21.5 12L14.3 14.3L12 21.5L9.7 14.3L2.5 12L9.7 9.7L12 2.5Z"
        fill={`url(#${gid('a')})`}
        stroke="#F8FAFC"
        strokeOpacity="0.75"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MicWaveIcon({ className = 'w-3.5 h-3.5' }) {
  const gid = useSvgIds('mw');
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('m')} x1="6" y1="3" x2="18" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="55%" stopColor="#D4A64A" />
          <stop offset="100%" stopColor="#9B6E23" />
        </linearGradient>
      </defs>
      <rect x="9" y="3.5" width="6" height="10" rx="3" fill={`url(#${gid('m')})`} stroke="#FFF4D2" strokeWidth="0.8" />
      <path d="M5.5 11.2C5.5 14.8 8.4 17.5 12 17.5C15.6 17.5 18.5 14.8 18.5 11.2M12 17.5V20.5M9 20.5H15" stroke={`url(#${gid('m')})`} strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function ClueGemIcon({ className = 'w-3.5 h-3.5' }) {
  const gid = useSvgIds('cg');
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('c')} x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="55%" stopColor="#D4A64A" />
          <stop offset="100%" stopColor="#9B6E23" />
        </linearGradient>
      </defs>
      <path d="M10 2.2L16.8 8.6L10 17.8L3.2 8.6L10 2.2Z" fill={`url(#${gid('c')})`} stroke="#FFF4D2" strokeWidth="0.9" />
      <path d="M3.6 8.6H16.4" stroke="#FFF4D2" strokeOpacity="0.65" strokeWidth="0.9" />
    </svg>
  );
}

export function ShieldGemIcon({ className = 'w-3.5 h-3.5' }) {
  const gid = useSvgIds('sg');
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('s')} x1="4" y1="2" x2="16" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <path
        d="M10 2.2L16.5 4.8V9.6C16.5 13.7 13.7 16.9 10 18.2C6.3 16.9 3.5 13.7 3.5 9.6V4.8L10 2.2Z"
        fill={`url(#${gid('s')})`}
        stroke="#E0F2FE"
        strokeWidth="0.9"
      />
    </svg>
  );
}

export function FlameHypeIcon({ className = 'w-3.5 h-3.5' }) {
  const gid = useSvgIds('fh');
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('f')} x1="5" y1="2" x2="15" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="45%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
      </defs>
      <path
        d="M10.7 2.2C11.2 5.4 14.8 7.2 14.8 11.4C14.8 14.6 12.6 17.5 10 17.8C7.1 17.5 5.2 15 5.2 11.9C5.2 9.4 6.6 7.5 8.1 6.2C8.1 8.1 9.1 8.9 9.7 9.1C9.4 6.5 9.8 4 10.7 2.2Z"
        fill={`url(#${gid('f')})`}
      />
    </svg>
  );
}

export function EmptyMedallionIcon({ rank = 1, className = 'w-5 h-5' }) {
  const gid = useSvgIds(`em${rank}`);
  const stroke = rank === 1 ? '#D4A64A' : rank === 2 ? '#CBD5E1' : '#B47E44';
  const stroke2 = rank === 1 ? '#F5DCA0' : rank === 2 ? '#F8FAFC' : '#E2BA87';
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid('g')} x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stroke2} />
          <stop offset="100%" stopColor={stroke} />
        </linearGradient>
      </defs>
      {rank === 1 ? (
        <path
          d="M4.5 9.2L8.2 12.7L12 6.5L15.8 12.7L19.5 9.2L18 17.2H6L4.5 9.2Z"
          stroke={`url(#${gid('g')})`}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      ) : rank === 2 ? (
        <path
          d="M12 4.5L14.2 9.2L19.3 9.9L15.6 13.5L16.5 18.5L12 16.1L7.5 18.5L8.4 13.5L4.7 9.9L9.8 9.2L12 4.5Z"
          stroke={`url(#${gid('g')})`}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M12 4.5L18 7.1V11.8C18 15.6 15.4 18.4 12 19.6C8.6 18.4 6 15.6 6 11.8V7.1L12 4.5Z"
          stroke={`url(#${gid('g')})`}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
