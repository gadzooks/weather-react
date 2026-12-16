import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import AlertDetail from './AlertDetail';
import { jumpToAlert } from '../../../utils/alertLink';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';

const alertsById: AlertsById = {
  a1: {
    id: 'a1',
    event: 'Winter Weather Advisory',
    headline: 'Winter Weather Advisory issued',
    description: '* WHAT...Snow expected.\n\n* WHERE...Cascades.',
    ends: '',
    link: 'https://example.gov/a1',
    endsEpoch: Date.now() / 1000 + 3 * 3600,
  },
};

it('shows a one-line summary and opens the details on tap', () => {
  const { container } = render(
    <AlertDetail alertsById={alertsById} allAlertIds={['a1']} />,
  );
  const toggle = screen.getByRole('button', {
    name: /Winter Weather Advisory/,
  });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(toggle.textContent).toMatch(/until/);
  expect(container.querySelector('.alert-body')).toBeNull();

  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(container.querySelector('.alert-body')?.textContent).toMatch(
    /Snow expected/,
  );

  fireEvent.click(toggle);
  expect(container.querySelector('.alert-body')).toBeNull();
});

it('renders nothing without alerts', () => {
  const { container } = render(
    <AlertDetail alertsById={alertsById} allAlertIds={[]} />,
  );
  expect(container.firstChild).toBeNull();
});

it('opens an alert when its letter is followed', () => {
  const { container } = render(
    <AlertDetail alertsById={alertsById} allAlertIds={['a1']} />,
  );
  expect(container.querySelector('.alert-body')).toBeNull();
  act(() => jumpToAlert('a1'));
  expect(container.querySelector('.alert-body')).not.toBeNull();
  window.history.replaceState(null, '', '/');
});

it('opens a closed group when a letter points inside it', () => {
  const many: AlertsById = {
    ...alertsById,
    a2: { ...alertsById.a1, id: 'a2', event: 'Wind Advisory' },
  };
  const { container } = render(
    <AlertDetail alertsById={many} allAlertIds={['a1', 'a2']} groupAbove={1} />,
  );
  expect(screen.queryByText('Wind Advisory')).toBeNull();
  act(() => jumpToAlert('a2'));
  expect(screen.getByText('Wind Advisory')).toBeTruthy();
  // The linked one opens; the other stays a summary line
  expect(container.querySelectorAll('.alert-body')).toHaveLength(1);
  window.history.replaceState(null, '', '/');
});
