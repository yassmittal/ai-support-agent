import { useAuth } from '../../auth/auth-context';
import { Button } from '../ui/Button';
import { Logo } from '../ui/Logo';

export function AppHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user, logout } = useAuth();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 bg-[color-mix(in_srgb,var(--color-base)_56%,transparent)] px-4 shadow-[inset_0_0_0_1px_var(--line)] backdrop-blur-[24px] backdrop-saturate-[1.8] sm:px-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open conversations"
          className="-ml-1 grid size-9 cursor-pointer place-items-center text-fg md:hidden"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
        <Logo />
      </div>
      <div className="flex items-center gap-4">
        {user && (
          <span className="eyebrow hidden max-w-[22ch] truncate sm:block" title={user.email}>
            {user.name}
          </span>
        )}
        <Button
          variant="outline"
          onClick={() => void logout()}
          className="text-[14px] [--btn-padding:0.75em_1.1em]"
        >
          Log out
        </Button>
      </div>
    </header>
  );
}
