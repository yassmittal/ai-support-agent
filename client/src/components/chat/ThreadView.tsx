import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import type { Thread } from '../../chat/chat-reducer';
import { Button } from '../ui/Button';
import { TypingDots } from '../ui/TypingDots';
import { Composer } from './Composer';
import { EmptyState } from './EmptyState';
import { AssistantMessage } from './AssistantMessage';
import { AssistantNote, AssistantTyping, UserMessage } from './Messages';

interface ThreadViewProps {
  threadKey: string;
  thread: Thread;
  userName?: string;
  onSend: (text: string) => void;
  onRetry: (messageId: string) => void;
  onDiscard: (messageId: string) => void;
  onReload: () => void;
  onNewChat: () => void;
}

const NEAR_BOTTOM_PX = 120;

export function ThreadView({
  threadKey,
  thread,
  userName,
  onSend,
  onRetry,
  onDiscard,
  onReload,
  onNewChat,
}: ThreadViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const { messages, awaitingReply, notice, status } = thread;
  const lastMessage = messages.at(-1);

  useLayoutEffect(() => {
    stickToBottom.current = true;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [threadKey, status]);

  // Follow new messages only if the user hasn't scrolled up to read, unless they just sent one.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (stickToBottom.current || lastMessage?.role === 'user') {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages.length, awaitingReply, notice, lastMessage?.role]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el)
      stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };

  if (status === 'not-found') {
    return (
      <CenteredState title="This conversation doesn’t exist." eyebrow="Not found">
        <Button onClick={onNewChat}>Start a new chat</Button>
      </CenteredState>
    );
  }
  if (status === 'error') {
    return (
      <CenteredState title="Couldn’t load this conversation." eyebrow="Something went wrong">
        <Button onClick={onReload}>Try again</Button>
      </CenteredState>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]"
      >
        <div className="mx-auto w-full max-w-[1100px] px-4 py-[clamp(32px,5vw,72px)] sm:px-6 lg:px-10">
          {status === 'loading' ? (
            <div className="grid place-items-center py-24 text-fg-dim">
              <TypingDots label="Loading conversation" />
            </div>
          ) : messages.length === 0 ? (
            <EmptyState name={userName} onPick={onSend} disabled={awaitingReply} />
          ) : (
            <ol
              aria-live="polite"
              className="m-0 mx-auto flex max-w-[880px] list-none flex-col gap-3 p-0"
            >
              {messages.map((message) =>
                message.role === 'user' ? (
                  <UserMessage
                    key={message.id}
                    message={message}
                    onRetry={() => onRetry(message.id)}
                    onDiscard={() => onDiscard(message.id)}
                  />
                ) : (
                  <AssistantMessage key={message.id} message={message} />
                ),
              )}
              {awaitingReply && <AssistantTyping />}
              {notice && !awaitingReply && (
                <AssistantNote>
                  <p role="alert" className="m-0 text-fg">
                    <span className="eyebrow mb-1 block text-flame">Couldn’t reply</span>
                    {notice}
                  </p>
                </AssistantNote>
              )}
            </ol>
          )}
        </div>
      </div>
      <div className="mx-auto w-full max-w-[880px] shrink-0 px-4 pt-2 pb-4 sm:px-6 lg:box-content lg:px-10">
        <Composer
          key={threadKey}
          onSend={onSend}
          disabled={awaitingReply || status === 'loading'}
          autoFocus
        />
      </div>
    </div>
  );
}

function CenteredState({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="grid flex-1 place-items-center px-6">
      <div className="flex max-w-md flex-col items-start gap-6">
        <span className="eyebrow">{eyebrow}</span>
        <p className="m-0 font-display text-[clamp(28px,3.5vw,44px)] leading-[1.04] font-medium tracking-[-0.05em]">
          {title}
        </p>
        {children}
      </div>
    </div>
  );
}
