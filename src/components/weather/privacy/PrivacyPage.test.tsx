// PrivacyPage.test.tsx: the page Google's sign-in setup links to.

import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PrivacyPage from './PrivacyPage';
import { PRIVACY_PATH } from './privacyPath';

describe('PrivacyPage', () => {
  it('keeps the path Google links to', () => {
    expect(PRIVACY_PATH).toBe('/privacy');
  });

  it('says what is kept, and names itself in the title', () => {
    render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy' }));
    for (const name of [
      'On your device',
      'Your location',
      'Signing in with Google',
      'Services that see your requests',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy();
    }
    expect(document.title).toBe('Privacy · Weather');
  });
});
