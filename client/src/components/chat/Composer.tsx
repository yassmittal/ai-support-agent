import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { MAX_MESSAGE_LENGTH } from '../../api/chat';

interface ComposerProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

const MAX_HEIGHT_PX = 200;
const COUNTER_FROM = MAX_MESSAGE_LENGTH - 200;

export function Composer({ onSend, disabled = false, autoFocus = false }: ComposerProps) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const trimmed = value.trim();
  const tooLong = value.length > MAX_MESSAGE_LENGTH;
  const canSend = !disabled && trimmed.length > 0 && !tooLong;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value]);

  useEffect(() => {
    if (autoFocus && !disabled) textareaRef.current?.focus();
  }, [autoFocus, disabled]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    onSend(trimmed);
    setValue('');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="field flex items-end gap-1.5 p-1.5 pl-[18px]">
        <label htmlFor="composer" className="sr-only">
          Message
        </label>
        <textarea
          id="composer"
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask Acme anything…"
          aria-invalid={tooLong}
          className="max-h-[200px] min-h-10 flex-1 resize-none bg-transparent py-[9px] text-[15px] leading-[22px] text-fg outline-none placeholder:text-fg/50"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className="grid size-10 shrink-0 cursor-pointer place-items-center bg-flame text-white transition-[opacity,scale] duration-200 hover:enabled:scale-[1.06] disabled:cursor-default disabled:opacity-40"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
            <path
              d="M5 12h13M13 6l6 6-6 6"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="square"
            />
          </svg>
        </button>
      </div>
      <div className="eyebrow flex justify-between gap-4 text-[10px]">
        <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line</span>
        {value.length >= COUNTER_FROM && (
          <span className={`ml-auto ${tooLong ? 'text-flame' : ''}`} aria-live="polite">
            {value.length} / {MAX_MESSAGE_LENGTH}
          </span>
        )}
      </div>
    </form>
  );
}
