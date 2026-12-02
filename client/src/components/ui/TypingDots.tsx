export function TypingDots({ label = 'Acme Assist is typing' }: { label?: string }) {
  return (
    <span role="status" aria-label={label} className="flex h-[1.6em] items-center gap-[3px]">
      {[0, 0.15, 0.3].map((delay) => (
        <span
          key={delay}
          className="size-[5px] animate-dot bg-current"
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  );
}
