import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import forecastReducer, {
  setPasses,
} from '../../../features/forecast/forecastSlice';
import type { PassCondition } from '../../../interfaces/PassConditionInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import PassConditions, { passTemp } from './PassConditions';

const report = (
  id: number,
  temperatureF: number | null,
  ...texts: string[]
): PassCondition => ({
  id,
  name: id === 10 ? 'Stevens Pass US 2' : 'Snoqualmie Pass I-90',
  elevationFt: 3022,
  temperatureF,
  weather: '',
  roadCondition: 'Bare and wet',
  restrictions: texts.map((text) => ({ direction: 'Eastbound', text })),
  travelAdvisory: false,
  updatedAt: null,
});

const now = new Date('2026-12-16T18:30:00Z');
const hourStart = Date.parse('2026-12-16T18:00:00Z') / 1000;
const forecasts = {
  snowqualmie_pass: [
    { hours: [{ datetimeEpoch: hourStart, temp: 28.4 }] },
  ] as unknown as DailyForecastInterface[],
};

it("uses WSDOT's temperature, else this hour's forecast at the pass", () => {
  expect(passTemp(report(11, 33.2), forecasts, now)).toEqual({
    value: 33,
    isForecast: false,
  });
  expect(passTemp(report(11, null), forecasts, now)).toEqual({
    value: 28,
    isForecast: true,
  });
  // Stevens has no forecast location near the summit
  expect(passTemp(report(10, null), forecasts, now)).toBeNull();
});

it('shows no restrictions in green and chains required as chains', () => {
  const store = configureStore({ reducer: { forecast: forecastReducer } });
  store.dispatch(
    setPasses([
      report(11, 33, 'No restrictions'),
      report(10, 24, 'Chains are required on all vehicles except AWD.'),
    ]),
  );
  const { container } = render(
    <Provider store={store}>
      <PassConditions passIds={[11, 10]} />
    </Provider>,
  );
  const lines = container.querySelectorAll('.pass');
  expect(lines[0].className).toContain('pass--clear');
  expect(lines[0].textContent).toContain('33°');
  expect(lines[0].textContent).toContain('No restrictions');
  expect(lines[1].className).toContain('pass--chains');
  expect(lines[1].querySelector('.pass__label')?.textContent).toBe(
    'Chains required',
  );
  // Who it leaves out, in plain text after the red label
  expect(lines[1].querySelector('.pass__note')?.textContent).toBe(
    'except AWD/4WD',
  );
  // Each report says a tap opens WSDOT's
  lines.forEach((line) => expect(line.textContent).toMatch(/WSDOT ›$/));
  expect(lines[0].closest('li')?.id).toBe('pass-11');
});

it('summary lines are short and jump to the report further down', () => {
  const store = configureStore({ reducer: { forecast: forecastReducer } });
  store.dispatch(
    setPasses([
      report(11, 33, 'No restrictions'),
      report(10, 24, 'Chains are required on all vehicles except AWD.'),
    ]),
  );
  const { container } = render(
    <Provider store={store}>
      <PassConditions passIds={[11, 10]} variant='summary' />
      <PassConditions passIds={[11, 10]} title='Pass reports' />
    </Provider>,
  );
  const summary = container.querySelectorAll('.pass--summary');
  expect(summary).toHaveLength(2);
  // Name without "Pass" and a short status: no temperature or road
  // condition
  expect(summary[0].textContent).toBe('SnoqualmieOpenDetails ↓Report');
  expect(summary[1].textContent).toBe(
    'StevensChains except AWD/4WDDetails ↓Report',
  );
  expect(summary[1].getAttribute('href')).toBe('#pass-10');
  const scroll = vi.fn();
  container.querySelector<HTMLElement>('#pass-10')!.scrollIntoView = scroll;
  fireEvent.click(summary[1]);
  expect(scroll).toHaveBeenCalled();
  expect(window.location.hash).toBe('#pass-10');
  expect(screen.getByRole('heading', { name: 'Pass reports' })).toBeTruthy();
});

it('puts passes closed for winter on one summary line', () => {
  const store = configureStore({ reducer: { forecast: forecastReducer } });
  const winter = (id: number, name: string) => ({
    ...report(id, null, 'The pass is closed for the season.'),
    name,
  });
  store.dispatch(
    setPasses([
      winter(2, 'Cayuse Pass SR 123'),
      winter(3, 'Chinook Pass SR 410'),
      report(16, 30, 'Traction tires advised'),
    ]),
  );
  const { container } = render(
    <Provider store={store}>
      <PassConditions passIds={[3, 2, 16]} variant='summary' />
    </Provider>,
  );
  const lines = [...container.querySelectorAll('.pass--summary')];
  expect(lines.map((l) => l.querySelector('.pass__name')?.textContent)).toEqual(
    [expect.any(String), 'Chinook, Cayuse'],
  );
  expect(lines[1].getAttribute('href')).toBe('#pass-3');
});
