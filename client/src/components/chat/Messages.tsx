import type { ReactNode } from 'react';
import type { ChatMessage } from '../../chat/chat-reducer';
import { Avatar } from '../ui/Avatar';
import { Reveal } from '../ui/Reveal';
import { TypingDots } from '../ui/TypingDots';

export function UserMessage({
  message,
  onRetry,
  onDiscard,
}: {
  message: ChatMessage;
  onRetry?: () => void;
  onDiscard?: () => void;
}) {
  return (
    <Reveal as="li" className="ml-auto flex max-w-[85%] flex-col items-end not-first:mt-3">
      <span className="eyebrow mb-1.5 block text-right">You</span>
      <p
        className={`m-0 bg-fg px-5 py-3.5 font-display text-[clamp(17px,1.5vw,20px)] leading-snug font-semibold break-words whitespace-pre-wrap text-(--color-base) ${message.failed ? 'opacity-50' : ''}`}
      >
        {message.content}
      </p>
      {message.failed && (
        <span className="eyebrow mt-2 flex gap-3 text-flame">
          Not sent
          <button
            type="button"
            onClick={onRetry}
            className="text-fg underline-offset-4 hover:underline"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="text-fg-dim underline-offset-4 hover:underline"
          >
            Discard
          </button>
        </span>
      )}
    </Reveal>
  );
}

export function AssistantRow({ children, delay }: { children: ReactNode; delay?: number }) {
  return (
    <Reveal as="li" delay={delay} className="flex max-w-[92%] items-end gap-3">
      <Avatar />
      <div className="min-w-0 bg-surface px-5 py-4 leading-[1.6] text-fg/85">{children}</div>
    </Reveal>
  );
}

export function AssistantTyping() {
  return (
    <AssistantRow>
      <TypingDots />
    </AssistantRow>
  );
}

export function AssistantNote({ children }: { children: ReactNode }) {
  return <AssistantRow>{children}</AssistantRow>;
}
