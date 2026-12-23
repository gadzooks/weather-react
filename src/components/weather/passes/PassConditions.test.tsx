import { render } from '@testing-library/react';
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
  // Each line says a tap opens more
  lines.forEach((line) => expect(line.textContent).toMatch(/Details ›$/));
});
