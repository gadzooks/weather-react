import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ShareButton from './ShareButton';

describe('ShareButton', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shares the page with the share sheet', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    render(<ShareButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Share this page' }));
    await vi.waitFor(() => expect(share).toHaveBeenCalled());
    expect(share.mock.calls[0][0].url).toBe(window.location.href);
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('says so when it copied the link instead', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      clipboard: { writeText } as unknown as Navigator['clipboard'],
    });
    render(<ShareButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Share this page' }));
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(window.location.href);
  });
});
