import type { ReactNode } from 'react';
import { AssistantNote } from '../components/chat/Messages';
import { Logo } from '../components/ui/Logo';
import { type MarkerLine, MarkerHeading } from '../components/ui/MarkerHeading';

interface AuthLayoutProps {
  heading: MarkerLine[];
  intro: string;
  children: ReactNode;
}

export function AuthLayout({ heading, intro, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col p-2 sm:p-3.5">
      <header className="flex h-16 shrink-0 items-center px-4 shadow-[inset_0_0_0_1px_var(--line)] sm:px-5">
        <Logo />
      </header>
      <main className="px-4 py-[clamp(56px,10vw,150px)] sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1200px] gap-12 md:grid-cols-12">
          <div className="md:col-span-5 lg:col-span-4">
            <MarkerHeading lines={heading} className="md:sticky md:top-28" />
          </div>
          <div className="flex max-w-[680px] flex-col gap-6 md:col-span-7 lg:col-span-8">
            <ol className="m-0 list-none p-0">
              <AssistantNote>
                <p className="m-0">{intro}</p>
              </AssistantNote>
            </ol>
            <div className="md:pl-15">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
