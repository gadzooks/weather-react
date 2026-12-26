import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import AlertDetail, { type AlertDetailProps } from './AlertDetail';
import { AlertItem } from './AlertItem';
import { jumpToAlert } from '../../../utils/alertLink';
import { alertUntil } from '../../../utils/alertDays';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';

/** The list as a page gives it: the alerts with these ids, in order */
function Alerts({
  alertsById: byId,
  allAlertIds: ids,
  ...rest
}: { alertsById: AlertsById; allAlertIds: string[] } & Omit<
  AlertDetailProps,
  'alerts' | 'now'
>) {
  return (
    <AlertDetail
      alerts={ids.map((id) => byId[id])}
      now={Date.now()}
      {...rest}
    />
  );
}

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
    <Alerts alertsById={alertsById} allAlertIds={['a1']} />,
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
    <Alerts alertsById={alertsById} allAlertIds={[]} />,
  );
  expect(container.firstChild).toBeNull();
});

it('opens an alert when its letter is followed', () => {
  const { container } = render(
    <Alerts alertsById={alertsById} allAlertIds={['a1']} />,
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
    <Alerts alertsById={many} allAlertIds={['a1', 'a2']} groupAbove={1} />,
  );
  expect(screen.queryByText('Wind Advisory')).toBeNull();
  act(() => jumpToAlert('a2'));
  expect(screen.getByText('Wind Advisory')).toBeTruthy();
  // The linked one opens; the other stays a summary line
  expect(container.querySelectorAll('.alert-body')).toHaveLength(1);
  window.history.replaceState(null, '', '/');
});

it('names the area when the list has the same event twice, ending at different times', () => {
  const ends = Date.now() / 1000 + 24 * 3600;
  const wind = (id: string, where: string, hours = 0) => ({
    id,
    event: 'High Wind Watch',
    headline: 'High Wind Watch issued',
    description: `* WHAT...East winds 20 to 35 mph.\n\n* WHERE...${where}.\n\n* WHEN...Tonight.`,
    ends: '',
    link: '',
    endsEpoch: ends + hours * 3600,
  });
  render(
    <Alerts
      alertsById={{
        ...alertsById,
        w1: wind(
          'w1',
          'Foothills and Valleys of Pierce and Southern King Counties',
        ),
        w2: wind('w2', 'Foothills and Valleys of Central King County', 5),
      }}
      allAlertIds={['a1', 'w1', 'w2']}
    />,
  );
  const [pierce, central] = screen.getAllByRole('button', {
    name: /High Wind Watch/,
  });
  expect(pierce.textContent).toMatch(/Pierce and Southern King Counties$/);
  expect(central.textContent).toMatch(/Central King County$/);
  // Only one Winter Weather Advisory: no area
  expect(
    screen.getByRole('button', { name: /Winter Weather Advisory/ }).textContent,
  ).not.toMatch(/Cascades/);
});

const STOCK =
  '\n\n* IMPACTS...Fallen trees and power outages.\n\n* PRECAUTIONARY/PREPAREDNESS ACTIONS...Secure outdoor objects.';
const wind = (where: string, what: string) =>
  `* WHAT...${what}\n\n* WHERE...${where}.\n\n* WHEN...From Friday evening through Saturday morning.${STOCK}`;
const PIERCE = wind(
  'Foothills and Valleys of Pierce and Southern King Counties',
  'Strongest near Enumclaw.',
);
const KING = wind(
  'Foothills and Valleys of Central King County',
  'Strongest near North Bend.',
);
const grouped: AlertsById = {
  w1: {
    id: 'w1',
    event: 'High Wind Watch',
    headline: 'High Wind Watch issued',
    description: PIERCE,
    ends: '',
    link: 'https://example.gov/w1',
    endsEpoch: Date.now() / 1000 + 24 * 3600,
    areas: [
      {
        id: 'w1',
        description: PIERCE,
        link: 'https://example.gov/w1',
        locations: ['enumclaw'],
      },
      {
        id: 'w2',
        description: KING,
        link: 'https://example.gov/w2',
        locations: ['north_bend'],
      },
    ],
  },
};

it('shows one alert for several areas: their names, then a section for each', () => {
  const { container } = render(
    <Alerts alertsById={grouped} allAlertIds={['w1']} />,
  );
  const toggle = screen.getByRole('button', { name: /High Wind Watch/ });
  expect(toggle.textContent).toMatch(
    /2 areas: Foothills and Valleys of Pierce and Southern King Counties; Central King County$/,
  );
  fireEvent.click(toggle);
  const names = [...container.querySelectorAll('h3')].map((h) => h.textContent);
  expect(names).toEqual([
    'Foothills and Valleys of Pierce and Southern King Counties',
    'Foothills and Valleys of Central King County',
  ]);
  const body = container.querySelector('.alert-body')!.textContent;
  expect(body).toMatch(/Strongest near enumclaw.*Strongest near north bend/i);
  // When is the same for both: said once, before the areas
  expect(body?.match(/Friday evening/g)).toHaveLength(1);
  expect(body?.indexOf('Friday evening')).toBeLessThan(
    body!.indexOf('Foothills'),
  );
  // The heading says where; the stock text waits behind one tap, once
  expect(body).not.toMatch(/Where/);
  expect(body).not.toMatch(/Fallen trees/);
  expect(
    screen.getAllByRole('link', { name: /Full alert for .* at weather.gov/ }),
  ).toHaveLength(2);
  const more = screen.getByRole('button', {
    name: 'More: impacts, what to do',
  });
  expect(more.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(more);
  expect(more.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getAllByText('Fallen trees and power outages.')).toHaveLength(
    1,
  );
});

it("on a place's page, names the place's own area and opens with it", () => {
  const { container } = render(
    <Alerts alertsById={grouped} allAlertIds={['w1']} place='north_bend' />,
  );
  const toggle = screen.getByRole('button', { name: /High Wind Watch/ });
  expect(toggle.textContent).toMatch(/Watch.*until .*Central King County$/);
  expect(toggle.textContent).not.toMatch(/Pierce/);
  fireEvent.click(toggle);
  expect(container.querySelector('h3')?.textContent).toBe(
    'Foothills and Valleys of Central King County',
  );
});

it("on the home grid's one place, opens with only that place's own area", () => {
  const { container } = render(
    <AlertItem
      alert={grouped.w1}
      icon={null}
      showArea={false}
      place='north_bend'
      startOpen
      ownAreaOnly
    />,
  );
  const body = container.querySelector('.alert-body')!.textContent;
  expect(body).toMatch(/Strongest near north bend/i);
  expect(body).not.toMatch(/enumclaw/i);
  expect(container.querySelectorAll('h3')).toHaveLength(0);
  expect(
    screen.getByRole('link', { name: /weather.gov/ }).getAttribute('href'),
  ).toBe('https://example.gov/w2');
});

it('puts impacts and precautions behind "More" on a single alert', () => {
  const { container } = render(
    <Alerts
      alertsById={{
        k: { ...grouped.w1, id: 'k', description: KING, areas: undefined },
      }}
      allAlertIds={['k']}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /High Wind Watch/ }));
  const labels = () =>
    [...container.querySelectorAll('th')].map((th) => th.textContent);
  expect(labels()).toEqual(['What', 'Where', 'When']);
  fireEvent.click(
    screen.getByRole('button', { name: 'More: impacts, what to do' }),
  );
  expect(labels()).toEqual(['What', 'Where', 'When', 'Impacts', 'What to do']);
});

it("on a place's page, puts its alerts in one box that says what and until when", () => {
  const end = Date.now() / 1000 + 3600;
  const a = (id: string, event: string, hours: number) => ({
    ...alertsById.a1,
    id,
    event,
    endsEpoch: end + hours * 3600,
  });
  const { container } = render(
    <Alerts
      alertsById={{
        s: a('s', 'Winter Storm Warning', 1),
        f: a('f', 'Coastal Flood Watch', 4),
        g: a('g', 'Coastal Flood Warning', 2),
      }}
      allAlertIds={['s', 'f', 'g']}
      letterIds={['s', 'f', 'g']}
      groupAbove={1}
      place='north_bend'
    />,
  );
  const box = screen.getByRole('button', { name: /3 weather alerts/ });
  expect(box.getAttribute('aria-expanded')).toBe('false');
  // The latest end, and each hazard once by its most serious kind
  expect(box.textContent).toBe(
    `3 weather alerts${alertUntil(a('f', 'Coastal Flood Watch', 4))}Winter Storm Warning, Coastal Flood Warning`,
  );
  expect(container.querySelectorAll('.alert-summary')).toHaveLength(1);
  fireEvent.click(box);
  // Each alert with its letter, a tap away from its full text
  const letters = [
    ...container.querySelectorAll('.alert-group__list .alert-icon'),
  ];
  expect(letters.map((l) => l.textContent)).toEqual(['A', 'B', 'C']);
});

it('hides alerts that have ended', () => {
  const ended = {
    ...alertsById.a1,
    id: 'old',
    event: 'Freezing Fog Advisory',
    endsEpoch: Date.now() / 1000 - 60,
  };
  render(
    <Alerts
      alertsById={{ ...alertsById, old: ended }}
      allAlertIds={['old', 'a1']}
      groupAbove={1}
    />,
  );
  // One alert left: shown as itself, not "2 weather alerts"
  expect(
    screen.getByRole('button', { name: /Winter Weather Advisory/ }),
  ).toBeTruthy();
  expect(screen.queryByText(/Freezing Fog/)).toBeNull();
  expect(screen.queryByText(/weather alerts/)).toBeNull();
});

it('renders nothing when every alert has ended', () => {
  const { container } = render(
    <Alerts
      alertsById={{
        a1: { ...alertsById.a1, endsEpoch: Date.now() / 1000 - 60 },
      }}
      allAlertIds={['a1']}
    />,
  );
  expect(container.innerHTML).toBe('');
});

it('shows text without NWS sections as sentences, keeping its capitals', () => {
  const { container } = render(
    <Alerts
      alertsById={{
        p: {
          ...alertsById.a1,
          id: 'p',
          description: 'Rivers may rise near Enumclaw\nStay off flooded roads.',
        },
      }}
      allAlertIds={['p']}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /Winter Weather/ }));
  expect(container.querySelector('.details')?.textContent).toBe(
    'Rivers may rise near Enumclaw. Stay off flooded roads.',
  );
});

it("shows a place's own alerts when its bolt points at it, and goes back to all", () => {
  const place = (name: string) =>
    ({ name, description: name, region: 'r' }) as never;
  const wind = { ...alertsById.a1, id: 'w', event: 'Wind Advisory' };
  render(
    <AlertDetail
      alerts={[alertsById.a1, wind]}
      now={Date.now()}
      groupAbove={1}
      places={[
        { location: place('Enumclaw'), alerts: [wind] },
        { location: place('Seattle'), alerts: [alertsById.a1, wind] },
      ]}
    />,
  );
  expect(screen.getByText('2 weather alerts')).toBeTruthy();
  act(() => jumpToAlert('alerts-for-enumclaw'));
  // Just Enumclaw's one alert, open, and no letters
  expect(screen.getByRole('button', { name: /Enumclaw/ })).toBeTruthy();
  expect(screen.queryByText('Winter Weather Advisory')).toBeNull();
  expect(document.querySelector('.alert-body')).not.toBeNull();
  expect(
    document.querySelector('.alert-summary .alert-icon:not(.wi)'),
  ).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'All 2 weather alerts' }));
  expect(screen.getByText('Winter Weather Advisory')).toBeTruthy();
  window.history.replaceState(null, '', '/');
});
