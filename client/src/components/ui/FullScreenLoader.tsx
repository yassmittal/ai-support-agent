import { TypingDots } from './TypingDots';

export function FullScreenLoader() {
  return (
    <div className="grid h-dvh place-items-center text-fg-dim">
      <TypingDots label="Loading" />
    </div>
  );
}
