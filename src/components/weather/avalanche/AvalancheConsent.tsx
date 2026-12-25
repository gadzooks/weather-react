// AvalancheConsent.tsx
// Asks the user to agree that avalanche danger is for information only
// before any shows (utils/avalancheConsent.ts keeps the answer for a week).
// 'inline' stands in for the avalanche forecast on the Trip Reports tab: one
// line, a tap opens the terms and the button. 'setting' is the Settings
// group: the terms and the button, or, once agreed, until when and Hide.

import { useState } from 'react';
import { format } from 'fecha';
import {
  CONSENT_DAYS,
  agreeToAvalanche,
  hideAvalanche,
  useAvalancheConsent,
} from '../../../utils/avalancheConsent';
import './AvalancheConsent.scss';

export const AVALANCHE_TERMS =
  'Avalanche danger in this app is for information and fun only, like its weather forecasts. It is NWAC’s forecast applied to a place or a hike by a computer, and it can be wrong, out of date or miss things. It is no substitute for NWAC’s full forecast, avalanche training and your own judgement. We accept no liability for any loss, damage or injury from using it.';

const day = (at: number) => format(new Date(at), 'ddd, MMM D');

function Terms({ expired }: { expired: boolean }) {
  return (
    <>
      {expired && (
        <p className='avy-consent__again'>
          It has been {CONSENT_DAYS} days since you agreed, so we ask again.
        </p>
      )}
      <p className='avy-consent__terms'>{AVALANCHE_TERMS}</p>
      <button
        type='button'
        className='avy-consent__agree'
        onClick={() => agreeToAvalanche()}
      >
        I agree, show avalanche danger
      </button>
      <p className='avy-consent__note'>
        We ask again every {CONSENT_DAYS} days. Hide it any time in Settings.
      </p>
    </>
  );
}

/** Settings → Avalanche danger */
export function AvalancheConsentSetting() {
  const consent = useAvalancheConsent();
  return (
    <div className='avy-consent avy-consent--setting'>
      <span className='setting-label'>Avalanche danger</span>
      {consent.shown && consent.agreedAt && consent.renewsAt ? (
        <>
          <p className='avy-consent__terms'>
            Shown. You agreed it is for information only on{' '}
            {day(consent.agreedAt)}; we ask again on {day(consent.renewsAt)}.
          </p>
          <button
            type='button'
            className='avy-consent__hide'
            onClick={hideAvalanche}
          >
            Hide avalanche danger
          </button>
        </>
      ) : (
        <Terms expired={consent.expired} />
      )}
    </div>
  );
}

/** In place of the avalanche forecast until the user agrees */
export function AvalancheConsentPrompt() {
  const { expired } = useAvalancheConsent();
  const [open, setOpen] = useState(false);
  return (
    <section className='avy avy-consent' aria-labelledby='avy-consent-title'>
      <h2 id='avy-consent-title' className='avy__title'>
        Avalanche forecast<span className='avy__day'> · hidden</span>
      </h2>
      <button
        type='button'
        className='avy-consent__summary'
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span>
          {expired
            ? 'A week has passed: agree again to see it'
            : 'Shows once you agree it is for information only'}
        </span>
        <span className='avy-consent__toggle' aria-hidden='true'>
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open && <Terms expired={false} />}
    </section>
  );
}
