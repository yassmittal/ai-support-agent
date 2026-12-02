import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { NEW_THREAD, type Thread } from '../chat/chat-reducer';
import { useChat } from '../chat/useChat';
import { AppHeader } from '../components/chat/AppHeader';
import { Sidebar } from '../components/chat/Sidebar';
import { ThreadView } from '../components/chat/ThreadView';

const blankThread: Thread = { status: 'ready', messages: [], awaitingReply: false };
const loadingThread: Thread = { status: 'loading', messages: [], awaitingReply: false };

export function ChatPage() {
  const { conversationId } = useParams();
  const threadKey = conversationId ?? NEW_THREAD;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { state, loadThread, send, retry, discard, remove, reloadConversations } = useChat();
  const [menuOpen, setMenuOpen] = useState(false);
  const currentKey = useRef(threadKey);

  useEffect(() => {
    currentKey.current = threadKey;
    void loadThread(threadKey);
  }, [threadKey, loadThread]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const thread =
    state.threads[threadKey] ?? (threadKey === NEW_THREAD ? blankThread : loadingThread);

  // A brand-new chat gets its URL once the server has assigned the conversation an id.
  const afterSend = useCallback(
    (sentFrom: string, conversationId: string | undefined) => {
      if (conversationId && sentFrom === NEW_THREAD && currentKey.current === NEW_THREAD) {
        void navigate(`/chat/${conversationId}`, { replace: true });
      }
    },
    [navigate],
  );

  const handleSend = (text: string) => {
    const sentFrom = threadKey;
    void send(sentFrom, text).then((id) => afterSend(sentFrom, id));
  };

  const handleRetry = (messageId: string) => {
    const sentFrom = threadKey;
    void retry(sentFrom, messageId).then((id) => afterSend(sentFrom, id));
  };

  const handleDelete = async (id: string) => {
    await remove(id);
    if (id === conversationId) void navigate('/chat', { replace: true });
  };

  const newChat = () => {
    setMenuOpen(false);
    void navigate('/chat');
  };

  const sidebar = (
    <Sidebar
      conversations={state.conversations}
      status={state.conversationsStatus}
      onNewChat={newChat}
      onDelete={handleDelete}
      onRetry={reloadConversations}
      onNavigate={() => setMenuOpen(false)}
    />
  );

  return (
    <div className="flex h-dvh flex-col gap-1.5 p-2 sm:p-3.5">
      <AppHeader onOpenMenu={() => setMenuOpen(true)} />
      <div className="flex min-h-0 flex-1 gap-1.5">
        <aside className="hidden w-72 shrink-0 md:block">{sidebar}</aside>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ThreadView
            threadKey={threadKey}
            thread={thread}
            userName={user?.name}
            onSend={handleSend}
            onRetry={handleRetry}
            onDiscard={(id) => discard(threadKey, id)}
            onReload={() => void loadThread(threadKey, true)}
            onNewChat={newChat}
          />
        </main>
      </div>

      {menuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Conversations"
        >
          <button
            type="button"
            aria-label="Close conversations"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 w-[min(320px,85vw)] animate-[drawer_0.35s_var(--ease-power3-out)] bg-surface pt-2">
            {sidebar}
          </div>
        </div>
      )}
    </div>
  );
}
