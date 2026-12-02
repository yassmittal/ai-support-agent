import { useEffect, useState } from 'react';
import { TypingDots } from './TypingDots';

const SLOW_AFTER_MS = 4000;

export function FullScreenLoader() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="grid h-dvh place-items-center px-6 text-fg-dim">
      <div className="flex flex-col items-center gap-4 text-center">
        <TypingDots label="Loading" />
        <p aria-live="polite" className="max-w-xs text-sm">
          {slow &&
            'Waking up the server. The free hosting tier sleeps when idle, so the first load can take up to a minute.'}
        </p>
      </div>
    </div>
  );
}
