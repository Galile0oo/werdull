import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Check,
  Sparkles,
  Star,
  XOctagon,
  Zap,
} from 'lucide-react';
import { MoveRating } from '../types/game';

export interface MoveRatingMeta {
  color: string;
  bgTint: string;
  symbol: string;
  label: string;
}

export function getMoveRatingMeta(rating: MoveRating): MoveRatingMeta {
  switch (rating) {
    case 'Book':
      return {
        color: '#D97706',
        bgTint: 'rgba(180, 83, 9, 0.16)',
        symbol: 'Book',
        label: 'Book Move',
      };
    case 'Brilliant':
      return {
        color: '#2DD4BF',
        bgTint: 'rgba(45, 212, 191, 0.16)',
        symbol: '!!',
        label: 'Brilliant',
      };
    case 'Great':
      return {
        color: '#38BDF8',
        bgTint: 'rgba(56, 189, 248, 0.16)',
        symbol: '!',
        label: 'Great',
      };
    case 'Best':
      return {
        color: '#81B64C',
        bgTint: 'rgba(129, 182, 76, 0.16)',
        symbol: '★',
        label: 'Best',
      };
    case 'Good':
      return {
        color: '#A3E635',
        bgTint: 'rgba(163, 230, 53, 0.14)',
        symbol: '✓',
        label: 'Good',
      };
    case 'Inaccuracy':
      return {
        color: '#FBBF24',
        bgTint: 'rgba(251, 191, 36, 0.16)',
        symbol: '?!',
        label: 'Inaccuracy',
      };
    case 'Mistake':
      return {
        color: '#FB923C',
        bgTint: 'rgba(251, 146, 60, 0.16)',
        symbol: '?',
        label: 'Mistake',
      };
    case 'Blunder':
      return {
        color: '#F43F5E',
        bgTint: 'rgba(244, 63, 94, 0.16)',
        symbol: '??',
        label: 'Blunder',
      };
  }
}

export function MoveBadge({
  rating,
  compact = false,
}: {
  rating: MoveRating;
  compact?: boolean;
}) {
  const meta = getMoveRatingMeta(rating);

  const renderIcon = () => {
    switch (rating) {
      case 'Book':
        return <BookOpen className="w-3 h-3 shrink-0" />;
      case 'Brilliant':
        return <Sparkles className="w-3 h-3 shrink-0" />;
      case 'Great':
        return <Zap className="w-3 h-3 shrink-0" />;
      case 'Best':
        return <Star className="w-3 h-3 shrink-0" />;
      case 'Good':
        return <Check className="w-3 h-3 shrink-0" />;
      case 'Inaccuracy':
        return <AlertCircle className="w-3 h-3 shrink-0" />;
      case 'Mistake':
        return <AlertTriangle className="w-3 h-3 shrink-0" />;
      case 'Blunder':
        return <XOctagon className="w-3 h-3 shrink-0" />;
    }
  };

  return (
    <span
      style={{
        color: meta.color,
        backgroundColor: meta.bgTint,
      }}
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold text-[11px] leading-none whitespace-nowrap"
    >
      {renderIcon()}
      <span>{compact ? meta.label : `${meta.label}${meta.symbol !== 'Book' && meta.symbol !== '★' && meta.symbol !== '✓' ? ` ${meta.symbol}` : ''}`}</span>
    </span>
  );
}
