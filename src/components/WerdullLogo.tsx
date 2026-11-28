interface WerdullLogoProps {
  size?: number;
}

export function WerdullLogo({ size = 34 }: WerdullLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* 2x2 rounded Wordle-inspired tile grid */}
      <rect x="2" y="2" width="15" height="15" rx="4" fill="#538D4E" />
      <rect x="19" y="2" width="15" height="15" rx="4" fill="#B59F3B" />
      <rect x="2" y="19" width="15" height="15" rx="4" fill="#2D2B26" stroke="#47443B" strokeWidth="1" />
      <rect x="19" y="19" width="15" height="15" rx="4" fill="#538D4E" />

      {/* Subtle dark badge backdrop for crisp geometric W monogram */}
      <rect
        x="7.5"
        y="7.5"
        width="21"
        height="21"
        rx="5.5"
        fill="#161512"
        fillOpacity="0.88"
        stroke="#F3F2EE"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
      <path
        d="M11.4 13.2L14.3 23.2L18 15.6L21.7 23.2L24.6 13.2"
        stroke="#F3F2EE"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
