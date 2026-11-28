import { LeagueTier } from '../types/game';
import { getLeagueTier } from '../utils/wordleEngine';

interface RankEmblemProps {
  elo: number;
  isUnrated?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const TIER_PALETTES: Record<
  LeagueTier,
  { fill: string; stroke: string; inner: string; crown?: string }
> = {
  Unrated: { fill: '#475569', stroke: '#94A3B8', inner: '#CBD5E1' },
  Bronze: { fill: '#7C431C', stroke: '#CD7F32', inner: '#FDBA74' },
  Silver: { fill: '#475569', stroke: '#CBD5E1', inner: '#F8FAFC' },
  Gold: { fill: '#854D0E', stroke: '#FBBF24', inner: '#FEF08A' },
  Platinum: { fill: '#115E59', stroke: '#2DD4BF', inner: '#99F6E4' },
  Diamond: { fill: '#0369A1', stroke: '#38BDF8', inner: '#E0F2FE' },
  Master: { fill: '#881337', stroke: '#F43F5E', inner: '#FECDD3' },
  Grandmaster: {
    fill: '#581C87',
    stroke: '#A855F7',
    inner: '#FDE047',
    crown: '#FACC15',
  },
};

export function RankEmblem({
  elo,
  isUnrated = false,
  size = 'sm',
}: RankEmblemProps) {
  const { tier } = getLeagueTier(elo, isUnrated);
  const p = TIER_PALETTES[tier];
  const dim = size === 'lg' ? 32 : size === 'md' ? 22 : 17;

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 24 24"
      fill="none"
      aria-label={`${tier} Rank Emblem`}
      className="shrink-0"
    >
      {/* Shield Base */}
      <path
        d="M12 2.5L4.5 5.6V11.8C4.5 16.5 7.7 20.4 12 22C16.3 20.4 19.5 16.5 19.5 11.8V5.6L12 2.5Z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Tier-specific inner heraldry */}
      {tier === 'Unrated' && (
        <path
          d="M9.5 12H14.5"
          stroke={p.inner}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}

      {(tier === 'Bronze' || tier === 'Silver') && (
        <path
          d="M12 7.5L15 12L12 16.5L9 12L12 7.5Z"
          fill={p.inner}
          fillOpacity="0.85"
        />
      )}

      {tier === 'Gold' && (
        <path
          d="M12 7L13.6 10.4L17.2 10.9L14.6 13.4L15.2 17L12 15.3L8.8 17L9.4 13.4L6.8 10.9L10.4 10.4L12 7Z"
          fill={p.inner}
        />
      )}

      {tier === 'Platinum' && (
        <>
          <path
            d="M12 6.8L16.2 12L12 17.2L7.8 12L12 6.8Z"
            stroke={p.inner}
            strokeWidth="1.5"
          />
          <circle cx="12" cy="12" r="1.8" fill={p.inner} />
        </>
      )}

      {tier === 'Diamond' && (
        <>
          <path
            d="M8.5 9.5H15.5L17 12L12 17.5L7 12L8.5 9.5Z"
            fill={p.inner}
            fillOpacity="0.9"
          />
          <path
            d="M7 12H17M10.5 9.5L12 17.5L13.5 9.5"
            stroke={p.fill}
            strokeWidth="1"
          />
        </>
      )}

      {tier === 'Master' && (
        <path
          d="M8 15.5L9.5 9L12 11.5L14.5 9L16 15.5H8Z"
          fill={p.inner}
          stroke={p.inner}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
      )}

      {tier === 'Grandmaster' && (
        <>
          <path
            d="M7.5 14.8L8.5 9.2L10.8 11.4L12 8.2L13.2 11.4L15.5 9.2L16.5 14.8H7.5Z"
            fill={p.crown}
          />
          <rect x="7.8" y="15.8" width="8.4" height="1.5" rx="0.6" fill={p.crown} />
        </>
      )}
    </svg>
  );
}
