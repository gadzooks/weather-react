// ShareButton.tsx
// Share the page you're on (utils/sharePage): the phone's share sheet, else
// it copies the link and says so for a moment ("Link copied", under the
// button). In the Settings drawer's header, beside ✕.

import { useEffect, useRef, useState } from 'react';
import { sharePage, type ShareResult } from '../../../utils/sharePage';
import './ShareButton.scss';

const SHARE_NOTE_MS = 3000;
const SHARE_NOTE: Partial<Record<ShareResult, string>> = {
  copied: 'Link copied',
  failed: "Couldn't copy the link",
};

function ShareIcon() {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d='M12 3v12' />
      <path d='M7.5 7.5 12 3l4.5 4.5' />
      <path d='M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2' />
    </svg>
  );
}

function ShareButton({ className = '' }: { className?: string }) {
  const [note, setNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const share = async () => {
    const result = await sharePage();
    clearTimeout(timer.current);
    setNote(SHARE_NOTE[result] ?? '');
    timer.current = setTimeout(() => setNote(''), SHARE_NOTE_MS);
  };

  return (
    <span className={`share ${className}`.trim()}>
      <button
        type='button'
        className='share__btn'
        onClick={share}
        aria-label='Share this page'
        title='Share this page'
      >
        <ShareIcon />
      </button>
      <span className='share__note' role='status'>
        {note}
      </span>
    </span>
  );
}

export default ShareButton;
