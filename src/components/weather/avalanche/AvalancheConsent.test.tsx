import { fireEvent, render, screen } from '@testing-library/react';
import { CONSENT_KEY } from '../../../utils/avalancheConsent';
import { AvalancheConsentSetting } from './AvalancheConsent';

afterEach(() => localStorage.removeItem(CONSENT_KEY));

it('Settings: agree shows until when, Hide asks again', () => {
  render(<AvalancheConsentSetting />);
  expect(screen.getByText(/for information and fun only/)).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'I agree, show avalanche danger' }),
  );
  expect(screen.getByText(/^Shown\. You agreed/)).toBeInTheDocument();
  expect(screen.getByText(/we ask again on/)).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Hide avalanche danger' }),
  );
  expect(
    screen.getByRole('button', { name: 'I agree, show avalanche danger' }),
  ).toBeInTheDocument();
});
