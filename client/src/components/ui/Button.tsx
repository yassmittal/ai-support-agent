import { type ButtonHTMLAttributes, useEffect, useRef } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'flame' | 'outline';
}

const FINE_POINTER =
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

export function Button({ variant = 'flame', className = '', children, ...props }: ButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const scaleRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const button = buttonRef.current;
    const wrap = wrapRef.current;
    const scaler = scaleRef.current;
    if (!button || !wrap || !scaler) return;
    const media = window.matchMedia(FINE_POINTER);

    const pointer = (event: PointerEvent) => {
      const { left, top, width, height } = button.getBoundingClientRect();
      return {
        x: clampPercent(((event.clientX - left) / width) * 100),
        y: clampPercent(((event.clientY - top) / height) * 100),
      };
    };
    const place = (x: number, y: number, transition: string) => {
      wrap.style.transition = transition;
      wrap.style.translate = `${x}% ${y}%`;
    };
    const grow = (scale: 0 | 1, duration: string) => {
      scaler.style.transition = `scale ${duration} var(--ease-settle)`;
      scaler.style.scale = String(scale);
    };

    // The circle appears where the cursor enters, follows it, and shrinks out toward where it leaves.
    const onEnter = (event: PointerEvent) => {
      if (!media.matches || button.disabled) return;
      const { x, y } = pointer(event);
      place(x, y, 'none');
      grow(1, '1.25s');
    };
    const onMove = (event: PointerEvent) => {
      if (!media.matches || button.disabled) return;
      const { x, y } = pointer(event);
      place(x, y, 'translate 0.5s var(--ease-power1-out)');
    };
    const onLeave = (event: PointerEvent) => {
      const { x, y } = pointer(event);
      const push = (v: number) => (v > 90 ? v + 25 : v < 12.5 ? v - 25 : v);
      place(push(x), push(y), 'translate 0.45s var(--ease-settle)');
      grow(0, '0.45s');
    };

    button.addEventListener('pointerenter', onEnter);
    button.addEventListener('pointermove', onMove);
    button.addEventListener('pointerleave', onLeave);
    return () => {
      button.removeEventListener('pointerenter', onEnter);
      button.removeEventListener('pointermove', onMove);
      button.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      data-variant={variant}
      className={`btn ${className}`}
      {...props}
    >
      <span className="btn__bg" />
      <span className="btn__fill">
        <span ref={wrapRef} className="btn__circle-wrap">
          <span ref={scaleRef} className="btn__circle-scale">
            <span className="btn__circle" />
          </span>
        </span>
      </span>
      <span className="btn__inner">{children}</span>
    </button>
  );
}
