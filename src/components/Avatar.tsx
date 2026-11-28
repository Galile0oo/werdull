import { useEffect, useState } from 'react';

interface AvatarProps {
  src?: string | null;
  alt: string;
  sizeClass?: string;
}

export function DefaultSilhouetteAvatar({
  alt,
  sizeClass = 'w-10 h-10',
}: {
  alt: string;
  sizeClass?: string;
}) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={`${sizeClass} shrink-0 rounded-lg bg-[#34332E] border border-[#47453E] flex items-end justify-center overflow-hidden select-none`}
    >
      <svg
        viewBox="0 0 40 40"
        className="w-[82%] h-[82%]"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="20" cy="14" r="7.2" fill="#9E9B91" />
        <path
          d="M6.5 38C6.5 29.8 12.6 24.5 20 24.5C27.4 24.5 33.5 29.8 33.5 38H6.5Z"
          fill="#9E9B91"
        />
      </svg>
    </div>
  );
}

export function Avatar({ src, alt, sizeClass = 'w-10 h-10' }: AvatarProps) {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  if (!src || src === 'default:silhouette' || src.startsWith('svg:') || errored) {
    return <DefaultSilhouetteAvatar alt={alt} sizeClass={sizeClass} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${sizeClass} shrink-0 rounded-lg object-cover bg-[#34332E] border border-[#47453E]`}
    />
  );
}
