import React, { useState } from 'react';
import { BRAND_LOGO_URL, BRAND_NAME } from '../lib/validation';

interface BrandLogoProps {
  className?: string;
  alt?: string;
}

export function BrandLogo({ className = 'w-11 h-11', alt = BRAND_NAME }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-label={alt}
        className={`${className} rounded-full bg-[#050507] border border-violet-500/70 flex items-center justify-center shrink-0 select-none`}
      >
        <span className="font-display font-extrabold text-violet-400 text-xs tracking-tight">
          NX
        </span>
      </div>
    );
  }

  return (
    <img
      src={BRAND_LOGO_URL}
      alt={alt}
      onError={() => setFailed(true)}
      className={`${className} rounded-full object-cover shrink-0 bg-[#050507]`}
    />
  );
}
