import { MarkerHeading } from '../ui/MarkerHeading';
import { AssistantNote } from './Messages';

const SUGGESTIONS = [
  'How long does shipping take?',
  'What is your return policy?',
  'How do I track my order?',
  'Can I talk to a human?',
];

export function EmptyState({
  name,
  onPick,
  disabled,
}: {
  name?: string;
  onPick: (text: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-12 xl:grid-cols-12">
      <div className="xl:col-span-5">
        <MarkerHeading
          lines={[{ text: 'Doubts?' }, { text: 'Ask Acme.', dim: true }]}
          className="xl:sticky xl:top-0"
        />
      </div>
      <ol className="m-0 flex list-none flex-col gap-6 p-0 xl:col-span-7">
        <AssistantNote>
          <p className="m-0">
            Hi{name ? ` ${name.split(' ')[0]}` : ''}! I’m Acme Assist. Ask me about orders,
            shipping, returns or your account. I’ll help right away, or point you to the right
            person.
          </p>
        </AssistantNote>
        <li className="flex flex-col gap-2 pl-15">
          <span className="eyebrow">Try asking</span>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onPick(suggestion)}
                  className="cursor-pointer bg-surface px-[11px] py-[7px] text-[13px] leading-[1.2] text-fg/85 shadow-[inset_0_0_0_1px_var(--line)] transition-colors duration-200 enabled:hover:bg-fg enabled:hover:text-(--color-base) disabled:cursor-default disabled:opacity-50"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        </li>
      </ol>
    </div>
  );
}
