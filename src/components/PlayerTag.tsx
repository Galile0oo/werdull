import {
  Award,
  Bolt,
  Compass,
  Crosshair,
  Crown,
  Diamond,
  Flame,
  Grid3X3,
  Layers,
  Shield,
  Sparkles,
  Sword,
  Trophy,
  Zap,
} from 'lucide-react';
import { AchievementId, ClubEmblemId } from '../types/game';
import { getAchievementDefinition } from '../utils/wordleEngine';

interface PlayerTagProps {
  tagId?: AchievementId | null;
}

function getFlairIcon(id: AchievementId) {
  switch (id) {
    case 'SGM':
    case 'GM':
      return Crown;
    case 'IM':
    case 'FM':
    case 'CM':
      return Award;
    case 'TOP_100':
    case 'TOP_500':
      return Trophy;
    case 'SNIPER':
      return Crosshair;
    case 'HEPTAD':
      return Layers;
    case 'BLITZ_DEMON':
      return Flame;
    case 'UNSTOPPABLE':
      return Zap;
    case 'PURIST':
      return Shield;
    case 'CLUB_500':
    case 'WINS_1000':
      return Sparkles;
    default:
      return Award;
  }
}

export function PlayerTag({ tagId }: PlayerTagProps) {
  if (!tagId) return null;
  const def = getAchievementDefinition(tagId);
  const Icon = getFlairIcon(tagId);

  return (
    <span
      title={`${def.name}: ${def.description}`}
      style={{
        backgroundColor: def.colorBg,
        color: def.colorText,
      }}
      className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[4px] font-mono font-bold text-[10px] tracking-wider leading-tight shrink-0 select-none whitespace-nowrap"
    >
      <Icon className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
      <span>{def.tag}</span>
    </span>
  );
}

export function ClubTagBadge({ tag }: { tag?: string | null }) {
  if (!tag) return null;
  return (
    <span
      title={`Member of [${tag}]`}
      className="inline-flex items-center px-1 py-[1px] rounded font-mono font-semibold text-[10px] leading-tight text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0 select-none whitespace-nowrap"
    >
      [{tag}]
    </span>
  );
}

export function ClubEmblemIcon({
  emblemId,
  colorHex,
  sizeClass = 'w-9 h-9',
}: {
  emblemId: ClubEmblemId;
  colorHex: string;
  sizeClass?: string;
}) {
  const iconMap: Record<ClubEmblemId, typeof Crown> = {
    crown: Crown,
    shield: Shield,
    sword: Sword,
    flame: Flame,
    owl: Grid3X3,
    bolt: Bolt,
    diamond: Diamond,
    compass: Compass,
  };
  const Icon = iconMap[emblemId] || Shield;

  return (
    <div
      style={{
        backgroundColor: `${colorHex}20`,
        borderColor: `${colorHex}55`,
        color: colorHex,
      }}
      className={`${sizeClass} rounded-lg border flex items-center justify-center shrink-0`}
    >
      <Icon className="w-5 h-5" aria-hidden="true" />
    </div>
  );
}
