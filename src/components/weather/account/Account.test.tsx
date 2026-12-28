// Account.test.tsx: Settings → Account and the members page.

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { AccountUser } from '../../../api/session';
import { sessionManager } from '../../../api/session';
import type { Account } from '../../../utils/useAccount';
import AccountSetting from './AccountSetting';
import MembersPage from './MembersPage';

const signedIn = vi.hoisted(() => ({ user: null as AccountUser | null }));
vi.mock('../../../utils/useAccount', async (importOriginal) => {
  const real =
    await importOriginal<typeof import('../../../utils/useAccount')>();
  return {
    ...real,
    useAccount: (): Account => real.accountOf(signedIn.user),
  };
});

// A client id, so the sign-in parts show; Google's script isn't loaded
vi.mock('../../../api/googleSignIn', () => ({
  GOOGLE_CLIENT_ID: 'test-client',
  renderGoogleButton: vi.fn(() => new Promise(() => {})),
  forgetGoogleAccount: vi.fn(),
}));

const members = vi.hoisted(() => ({
  fetchMembers: vi.fn(),
  addMember: vi.fn(),
  removeMember: vi.fn(),
}));
vi.mock('../../../api/members', () => members);

afterEach(() => {
  signedIn.user = null;
  vi.clearAllMocks();
});

const inRouter = (ui: ReactElement) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

describe('AccountSetting', () => {
  it('offers Google sign-in when signed out', () => {
    inRouter(<AccountSetting />);
    expect(screen.getByText('Account')).toBeTruthy();
    expect(screen.queryByText(/trip reports/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Privacy ›' }).getAttribute('href'),
    ).toBe('/privacy');
  });

  it('shows who is signed in and what that gives them', () => {
    signedIn.user = { email: 'member@example.com', role: 'user' };
    inRouter(<AccountSetting />);
    expect(screen.getByText('member@example.com')).toBeTruthy();
    expect(screen.getByText(/^You see trip reports/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Members ›' })).toBeNull();
  });

  it('gives admins the members link, and closes Settings on it', () => {
    signedIn.user = { email: 'admin@example.com', role: 'admin' };
    const onNavigate = vi.fn();
    inRouter(<AccountSetting onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('link', { name: 'Members ›' }));
    expect(onNavigate).toHaveBeenCalled();
  });

  it('signs out', async () => {
    signedIn.user = { email: 'member@example.com', role: 'none' };
    const signOut = vi
      .spyOn(sessionManager, 'signOut')
      .mockResolvedValue(undefined);
    inRouter(<AccountSetting />);
    // Signed in without access: nothing says trip reports exist
    expect(screen.queryByText(/trip reports/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(signOut).toHaveBeenCalled());
  });
});

describe('MembersPage', () => {
  const list = {
    members: [
      {
        email: 'b@example.com',
        addedBy: 'admin@example.com',
        addedAt: '2026-12-20T10:00:00Z',
      },
    ],
    admins: ['admin@example.com'],
  };

  it('is for admins only', () => {
    signedIn.user = { email: 'member@example.com', role: 'user' };
    inRouter(<MembersPage />);
    expect(screen.getByText(/Only an admin can see this page/)).toBeTruthy();
    expect(members.fetchMembers).not.toHaveBeenCalled();
  });

  it('lists, adds and removes members', async () => {
    signedIn.user = { email: 'admin@example.com', role: 'admin' };
    members.fetchMembers.mockResolvedValue(list);
    members.addMember.mockImplementation(async (email: string) => ({
      email,
      addedBy: 'admin@example.com',
      addedAt: '2026-12-26T10:00:00Z',
    }));
    members.removeMember.mockResolvedValue(undefined);
    inRouter(<MembersPage />);

    expect(await screen.findByText('b@example.com')).toBeTruthy();
    expect(
      screen.getByText(/Added Dec 20, 2026 by admin@example.com/),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Give access/), {
      target: { value: ' New@Example.com ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('new@example.com')).toBeTruthy();
    expect(members.addMember).toHaveBeenCalledWith('new@example.com');

    // A second tap confirms
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove b@example.com' }),
    );
    expect(members.removeMember).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText('b@example.com')).toBeNull());
    expect(members.removeMember).toHaveBeenCalledWith('b@example.com');
  });

  it('says when the list can’t load, with Try again', async () => {
    signedIn.user = { email: 'admin@example.com', role: 'admin' };
    members.fetchMembers.mockRejectedValueOnce(new Error('HTTP 500'));
    members.fetchMembers.mockResolvedValueOnce(list);
    inRouter(<MembersPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('b@example.com')).toBeTruthy();
  });
});
