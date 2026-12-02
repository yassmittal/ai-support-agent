import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FullScreenLoader } from './FullScreenLoader';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('explains a slow first load only after a few seconds', () => {
  render(<FullScreenLoader />);
  expect(screen.queryByText(/waking up the server/i)).not.toBeInTheDocument();

  act(() => vi.advanceTimersByTime(3999));
  expect(screen.queryByText(/waking up the server/i)).not.toBeInTheDocument();

  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByText(/waking up the server/i)).toBeInTheDocument();
});
