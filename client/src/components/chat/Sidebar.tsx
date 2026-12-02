import { useState } from 'react';
import { NavLink } from 'react-router';
import type { Conversation } from '../../api/types';
import type { ChatState } from '../../chat/chat-reducer';
import { formatRelativeTime } from '../../lib/format';
import { Button } from '../ui/Button';
import { TypingDots } from '../ui/TypingDots';

interface SidebarProps {
  conversations: Conversation[];
  status: ChatState['conversationsStatus'];
  onNewChat: () => void;
  onDelete: (id: string) => Promise<void>;
  onRetry: () => void;
  onNavigate?: () => void;
}

export function Sidebar({
  conversations,
  status,
  onNewChat,
  onDelete,
  onRetry,
  onNavigate,
}: SidebarProps) {
  return (
    <nav aria-label="Conversations" className="flex h-full min-h-0 flex-col gap-5 bg-surface p-4">
      <Button onClick={onNewChat} className="w-full text-[15px] [--btn-padding:0.9em_1.2em]">
        New chat
      </Button>

      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <h2 className="eyebrow px-2">History</h2>
        {status === 'loading' && conversations.length === 0 && (
          <div className="px-2 py-3 text-fg-dim">
            <TypingDots label="Loading conversations" />
          </div>
        )}
        {status === 'error' && (
          <p className="px-2 text-[14px] text-fg-dim">
            Couldn’t load your history.{' '}
            <button
              type="button"
              onClick={onRetry}
              className="cursor-pointer text-fg underline underline-offset-4"
            >
              Try again
            </button>
          </p>
        )}
        {status === 'ready' && conversations.length === 0 && (
          <p className="px-2 text-[14px] leading-[1.6] text-fg-dim">
            No conversations yet. Ask your first question to get started.
          </p>
        )}
        <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 [scrollbar-width:thin]">
          {conversations.map((conversation) => (
            <ConversationItem
              key={conversation.id}
              conversation={conversation}
              onDelete={onDelete}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      </div>
    </nav>
  );
}

function ConversationItem({
  conversation,
  onDelete,
  onNavigate,
}: {
  conversation: Conversation;
  onDelete: (id: string) => Promise<void>;
  onNavigate?: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (confirming) {
    return (
      <li className="flex items-center justify-between gap-2 bg-raise px-3 py-2.5 text-[14px]">
        <span className="text-fg/85">Delete this chat?</span>
        <span className="flex gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={() => {
              setDeleting(true);
              onDelete(conversation.id).catch(() => {
                setDeleting(false);
                setConfirming(false);
              });
            }}
            className="cursor-pointer font-bold text-flame disabled:opacity-50"
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="cursor-pointer text-fg-dim hover:text-fg"
          >
            Cancel
          </button>
        </span>
      </li>
    );
  }

  return (
    <li className="group relative">
      <NavLink
        to={`/chat/${conversation.id}`}
        onClick={onNavigate}
        className={({ isActive }) =>
          `flex flex-col gap-1 py-2.5 pr-10 pl-3 transition-colors ${isActive ? 'bg-raise text-fg' : 'text-fg/75 hover:bg-fg/7 hover:text-fg'}`
        }
      >
        {({ isActive }) => (
          <>
            <span className="flex items-center gap-2 text-[15px] leading-snug">
              {isActive && <span aria-hidden="true" className="size-2 shrink-0 bg-flame" />}
              <span className="truncate">{conversation.title}</span>
            </span>
            <span className="eyebrow text-[10px]">
              {formatRelativeTime(conversation.updatedAt)}
            </span>
          </>
        )}
      </NavLink>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Delete “${conversation.title}”`}
        className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center text-fg-dim opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 hover:text-flame focus-visible:opacity-100 max-md:opacity-100"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
            stroke="currentColor"
            strokeWidth="1.8"
          />
        </svg>
      </button>
    </li>
  );
}
