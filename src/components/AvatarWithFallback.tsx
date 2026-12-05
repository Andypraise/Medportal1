import React, { useState } from 'react';
import { UserRound } from 'lucide-react';

interface AvatarWithFallbackProps {
  src?: string;
  alt: string;
  initials: string;
  className?: string;
}

export const AvatarWithFallback: React.FC<AvatarWithFallbackProps> = ({
  src,
  alt,
  initials,
  className = 'w-10 h-10 rounded-lg',
}) => {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-600 font-medium text-xs shrink-0 ${className}`}
        aria-label={alt}
      >
        {initials ? <span>{initials}</span> : <UserRound className="w-4 h-4 text-slate-500" />}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-cover object-top bg-slate-100 border border-slate-200 shrink-0 ${className}`}
    />
  );
};
