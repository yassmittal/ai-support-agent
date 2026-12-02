import { type ElementType, useEffect, useState } from 'react';

export interface MarkerLine {
  text: string;
  dim?: boolean;
}

interface MarkerHeadingProps {
  lines: MarkerLine[];
  as?: ElementType;
  className?: string;
}

const START_DELAY_MS = 300;
const LINE_STAGGER_MS = 90;
const SECOND_BAR_OFFSET_MS = 140;

export function MarkerHeading({ lines, as: Tag = 'h1', className = '' }: MarkerHeadingProps) {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    let frame = 0;
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) frame = requestAnimationFrame(() => setRevealed(true));
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <Tag
      data-revealed={revealed}
      className={`marker-heading m-0 font-display text-[clamp(32px,5.2vw,76px)] leading-[1.04] font-medium tracking-[-0.06em] ${className}`}
    >
      {lines.map((line, index) => {
        const delay = START_DELAY_MS + index * LINE_STAGGER_MS;
        return (
          <span key={line.text} className={`marker-line ${line.dim ? 'text-fg/40' : ''}`}>
            {line.text}
            <span
              aria-hidden="true"
              className="marker-bar bg-fg"
              style={{ transitionDelay: `${delay + SECOND_BAR_OFFSET_MS}ms` }}
            />
            <span
              aria-hidden="true"
              className="marker-bar bg-flame"
              style={{ transitionDelay: `${delay}ms` }}
            />
          </span>
        );
      })}
    </Tag>
  );
}
