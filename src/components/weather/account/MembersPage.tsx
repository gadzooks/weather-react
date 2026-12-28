// MembersPage.tsx
// /members (admins): who may see trip reports and avalanche danger (anyone
// else may sign in, and sees the rest of the app). Add a Google email, or remove one (a second tap confirms). Admins themselves
// are set in the Worker (ADMIN_EMAILS) and only listed here. The Worker
// checks the role too; this page only decides what to draw.

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { format } from 'fecha';
import Breadcrumbs, { placesCrumb } from '../common/Breadcrumbs';
import { useGoHome } from '../../../utils/useDayNavigation';
import { usePageTitle } from '../../../utils/usePageTitle';
import { useAccount } from '../../../utils/useAccount';
import {
  addMember,
  fetchMembers,
  removeMember,
  type MemberList,
} from '../../../api/members';
import GoogleSignInButton from './GoogleSignInButton';
import './Account.scss';

const addedOn = (iso: string) => {
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? '' : format(at, 'MMM D, YYYY');
};

function MemberManager() {
  const [list, setList] = useState<MemberList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setList(await fetchMembers());
    } catch {
      setError('Couldn’t load the members list.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address) return;
    setBusy(true);
    setError(null);
    try {
      const member = await addMember(address);
      setList((old) =>
        old
          ? {
              ...old,
              members: [
                ...old.members.filter((m) => m.email !== member.email),
                member,
              ].sort((a, b) => a.email.localeCompare(b.email)),
            }
          : old,
      );
      setEmail('');
    } catch {
      setError(`Couldn’t add ${address}. Is it an email address?`);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (address: string) => {
    setBusy(true);
    setError(null);
    try {
      await removeMember(address);
      setList((old) =>
        old
          ? { ...old, members: old.members.filter((m) => m.email !== address) }
          : old,
      );
    } catch {
      setError(`Couldn’t remove ${address}.`);
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };

  return (
    <>
      <form className='members__add' onSubmit={add}>
        <label htmlFor='member-email' className='members__label'>
          Give access by Google email
        </label>
        <div className='members__add-row'>
          <input
            id='member-email'
            type='email'
            inputMode='email'
            autoComplete='off'
            autoCapitalize='none'
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder='name@gmail.com'
          />
          <button type='submit' className='members__primary' disabled={busy}>
            Add
          </button>
        </div>
      </form>

      {error && (
        <p className='members__error' role='alert'>
          {error}{' '}
          {!list && (
            <button
              type='button'
              className='members__text-button'
              onClick={load}
            >
              Try again
            </button>
          )}
        </p>
      )}

      {!list && !error && <p className='members__muted'>Loading members…</p>}

      {list && (
        <>
          <h2>
            Trip reports and avalanche{' '}
            <span className='members__muted'>· {list.members.length}</span>
          </h2>
          {list.members.length === 0 ? (
            <p className='members__muted'>No one yet.</p>
          ) : (
            <ul className='members__list'>
              {list.members.map((m) => (
                <li key={m.email} className='members__row'>
                  <div className='members__who'>
                    <span className='members__email'>{m.email}</span>
                    <span className='members__muted'>
                      Added {addedOn(m.addedAt)}
                      {m.addedBy && ` by ${m.addedBy}`}
                    </span>
                  </div>
                  {confirming === m.email ? (
                    <div className='members__confirm'>
                      <button
                        type='button'
                        className='members__text-button'
                        onClick={() => setConfirming(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type='button'
                        className='members__primary'
                        disabled={busy}
                        onClick={() => remove(m.email)}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <button
                      type='button'
                      className='members__text-button'
                      aria-label={`Remove ${m.email}`}
                      onClick={() => setConfirming(m.email)}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <h2>Admins</h2>
          <ul className='members__list'>
            {list.admins.map((address) => (
              <li key={address} className='members__row'>
                <span className='members__email'>{address}</span>
              </li>
            ))}
          </ul>
          <p className='members__muted'>
            Admins are set in the API’s settings, not here. Someone removed
            loses access within an hour.
          </p>
        </>
      )}
    </>
  );
}

export function MembersPage() {
  usePageTitle(['Members']);
  const goHome = useGoHome();
  const { user, isAdmin } = useAccount();
  return (
    <article className='members'>
      <Breadcrumbs compact items={[placesCrumb(goHome)]} />
      <h1>Members</h1>
      <p className='members__lead'>
        People listed here see trip reports and avalanche danger. Anyone
        can sign in; signing in alone shows neither.
      </p>
      {isAdmin && <MemberManager />}
      {!isAdmin && user && (
        <p>
          Only an admin can see this page. You’re signed in as {user.email}.
        </p>
      )}
      {!user && (
        <>
          <p>Only an admin can see this page. Sign in first.</p>
          <GoogleSignInButton />
        </>
      )}
    </article>
  );
}

export default MembersPage;
