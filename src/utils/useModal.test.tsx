import { useRef, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useModal } from './useModal';
import useDragToDismiss, { DISMISS_DISTANCE } from './useDragToDismiss';

function Page() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useModal(open, ref, close);
  const drag = useDragToDismiss(ref, close);
  return (
    <>
      <main data-testid='page'>
        <button type='button' onClick={() => setOpen(true)}>
          Open
        </button>
      </main>
      <nav data-testid='bar' data-modal-keep=''>
        <button type='button'>Bar</button>
      </nav>
      <div data-testid='wrap'>
        <div ref={ref} role='dialog' tabIndex={-1} data-open={open}>
          <div data-testid='handle' {...drag} />
        </div>
      </div>
    </>
  );
}

const dialog = () => screen.getByRole('dialog');

function openSheet() {
  render(<Page />);
  const opener = screen.getByRole('button', { name: 'Open' });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

describe('useModal', () => {
  it('moves focus in and makes the rest of the page inert', () => {
    openSheet();
    expect(document.activeElement).toBe(dialog());
    expect(screen.getByTestId('page')).toHaveAttribute('inert');
    expect(screen.getByTestId('wrap')).not.toHaveAttribute('inert');
  });

  it('leaves the bottom bar usable', () => {
    openSheet();
    expect(screen.getByTestId('bar')).not.toHaveAttribute('inert');
  });

  it('closes on Escape, gives focus back and undoes inert', () => {
    const opener = openSheet();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(dialog()).toHaveAttribute('data-open', 'false');
    expect(screen.getByTestId('page')).not.toHaveAttribute('inert');
    expect(document.activeElement).toBe(opener);
  });
});

describe('useDragToDismiss', () => {
  afterEach(() => vi.restoreAllMocks());

  const drag = (dy: number, ms: number) => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    const handle = screen.getByTestId('handle');
    fireEvent.touchStart(handle, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 100 + dy }] });
    now.mockReturnValue(ms);
    fireEvent.touchEnd(handle);
  };

  it('closes when dragged far enough down', () => {
    openSheet();
    drag(DISMISS_DISTANCE + 5, 1000);
    expect(dialog()).toHaveAttribute('data-open', 'false');
  });

  it('closes on a short, fast flick', () => {
    openSheet();
    drag(30, 40);
    expect(dialog()).toHaveAttribute('data-open', 'false');
  });

  it('slides back when let go too early, and clears its own styles', () => {
    openSheet();
    drag(30, 1000);
    expect(dialog()).toHaveAttribute('data-open', 'true');
    expect(dialog().style.transform).toBe('');
  });

  it('follows the finger down, never up', () => {
    openSheet();
    const handle = screen.getByTestId('handle');
    fireEvent.touchStart(handle, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 140 }] });
    expect(dialog().style.transform).toBe('translateY(40px)');
    fireEvent.touchMove(handle, { touches: [{ clientY: 60 }] });
    expect(dialog().style.transform).toBe('translateY(0px)');
  });
});
