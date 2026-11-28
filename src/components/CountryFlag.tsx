import { useState } from 'react';
import { getFlagCdnUrl, resolveCountryCode } from '../utils/countryFlags';

interface CountryFlagProps {
  code?: string | null;
  flag?: string | null;
  name?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-4 h-3',
  md: 'w-5 h-3.5',
  lg: 'w-6 h-4',
};

export function CountryFlag({
  code,
  flag,
  name,
  size = 'md',
  className,
}: CountryFlagProps) {
  const [failed, setFailed] = useState(false);
  const iso = resolveCountryCode(code, flag, name);
  const label = name ? `${name} flag` : `${iso} flag`;
  const resolvedClass = className || SIZE_CLASSES[size];

  if (failed) {
    return (
      <span
        aria-label={label}
        className="inline-flex items-center justify-center px-1 py-0.5 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono text-[9px] font-bold text-[var(--text-secondary)] leading-none shrink-0"
      >
        {iso}
      </span>
    );
  }

  return (
    <img
      src={getFlagCdnUrl(iso)}
      alt={label}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${resolvedClass} object-cover rounded-[2px] inline-block shrink-0 border border-white/10`}
    />
  );
}
