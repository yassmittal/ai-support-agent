import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Composer } from './Composer';

function setup(props: Partial<Parameters<typeof Composer>[0]> = {}) {
  const onSend = vi.fn();
  render(<Composer onSend={onSend} {...props} />);
  return { onSend, input: screen.getByLabelText('Message'), user: userEvent.setup() };
}

describe('Composer', () => {
  it('sends the trimmed message on Enter and clears the input', async () => {
    const { onSend, input, user } = setup();

    await user.type(input, '  Where is my order?  {Enter}');

    expect(onSend).toHaveBeenCalledWith('Where is my order?');
    expect(input).toHaveValue('');
  });

  it('inserts a newline on Shift+Enter instead of sending', async () => {
    const { onSend, input, user } = setup();

    await user.type(input, 'Line one{Shift>}{Enter}{/Shift}Line two');

    expect(onSend).not.toHaveBeenCalled();
    expect(input).toHaveValue('Line one\nLine two');
  });

  it('does not send while an IME composition is in progress', () => {
    const { onSend, input } = setup();
    fireEvent.change(input, { target: { value: 'こんにちは' } });

    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });

    expect(onSend).not.toHaveBeenCalled();
  });

  it('ignores blank messages and disables sending while waiting for a reply', async () => {
    const { onSend, input, user } = setup();
    await user.type(input, '   {Enter}');
    expect(onSend).not.toHaveBeenCalled();

    const disabled = setup({ disabled: true });
    await disabled.user.type(disabled.input, 'Hello{Enter}');
    expect(disabled.onSend).not.toHaveBeenCalled();
  });

  it('blocks messages over 2000 characters and shows the counter', () => {
    const { onSend, input } = setup();

    fireEvent.change(input, { target: { value: 'x'.repeat(2001) } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByText('2001 / 2000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
  });
});
