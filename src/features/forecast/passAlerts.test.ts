import type { ForecastResponse } from '../../interfaces/ForecastResponseInterface';
import type { PassCondition } from '../../interfaces/PassConditionInterface';
import {
  alertDayFlags,
  alertUntil,
  locationAlertIds,
} from '../../utils/alertDays';
import { injectPassAlerts, passAlert } from './passAlerts';

const now = new Date(2026, 11, 15, 19, 30);

const stevens = (text: string): PassCondition => ({
  id: 10,
  name: 'Stevens Pass US 2',
  elevationFt: 4061,
  temperatureF: 24,
  weather: 'Snowing',
  roadCondition: 'Compact snow and ice.',
  restrictions: [
    { direction: 'Eastbound', text },
    { direction: 'Westbound', text },
  ],
  travelAdvisory: true,
  updatedAt: new Date(2026, 11, 15, 19, 9).toISOString(),
});
const CHAINS = 'Chains are required on all vehicles except all wheel drive.';

function forecast(): ForecastResponse {
  const loc = (name: string, alertIds?: string[]) => ({
    name,
    region: 'central_cascades',
    description: name,
    latitude: 0,
    longitude: 0,
    alertIds,
  });
  return {
    dates: ['2026-12-15', '2026-12-16'],
    regions: {
      byId: {
        central_cascades: {
          name: 'central_cascades',
          description: 'Central Cascades',
          locations: [loc('gold bar', ['nws-1']), loc('leavenworth')],
        },
      },
      allIds: ['central_cascades'],
    },
    locations: { byId: {}, allIds: [] },
    forecasts: { byId: {} },
    alertsById: {
      'nws-1': {
        id: 'nws-1',
        event: 'Winter Storm Warning',
        headline: '',
        description: '',
        ends: '',
        endsEpoch: 1,
        link: '',
      },
    },
    allAlertIds: ['nws-1'],
  } as unknown as ForecastResponse;
}

it('makes an alert only when the report calls for one', () => {
  expect(passAlert(stevens('Traction Tires Advised.'), now)).toBeNull();
  const alert = passAlert(stevens(CHAINS), now)!;
  expect(alert.event).toBe('Stevens Pass: chains required except AWD/4WD');
  expect(passAlert(stevens('Chains required.'), now)!.event).toBe(
    'Stevens Pass: chains required',
  );
  // Both directions say the same: one line
  expect(alert.description).toBe(`Compact snow and ice.\n${CHAINS}`);
  expect(alertUntil(alert)).toBe('WSDOT report 7:09pm');
});

it('adds the alert to the locations on the pass, for today only', () => {
  const merged = injectPassAlerts(forecast(), [stevens(CHAINS)], now);
  expect(merged.allAlertIds).toEqual(['nws-1', 'wsdot:10']);
  expect(locationAlertIds(merged.regions, 'gold bar')).toEqual([
    'nws-1',
    'wsdot:10',
  ]);
  expect(locationAlertIds(merged.regions, 'leavenworth')).toEqual([]);
  expect(
    alertDayFlags(['wsdot:10'], merged.alertsById, merged.dates, now.getTime()),
  ).toEqual([true, false]);
});

it('is idempotent and removes alerts when the pass clears', () => {
  const once = injectPassAlerts(forecast(), [stevens(CHAINS)], now);
  const twice = injectPassAlerts(once, [stevens(CHAINS)], now);
  expect(twice.allAlertIds).toEqual(['nws-1', 'wsdot:10']);
  expect(locationAlertIds(twice.regions, 'gold bar')).toEqual([
    'nws-1',
    'wsdot:10',
  ]);

  const cleared = injectPassAlerts(twice, [stevens('No restrictions')], now);
  expect(cleared.allAlertIds).toEqual(['nws-1']);
  expect(cleared.alertsById['wsdot:10']).toBeUndefined();
  expect(locationAlertIds(cleared.regions, 'gold bar')).toEqual(['nws-1']);
});

it('leaves the forecast alone when there is nothing to do', () => {
  const f = forecast();
  expect(injectPassAlerts(f, null, now)).toBe(f);
  expect(injectPassAlerts(f, [stevens('No restrictions')], now)).toBe(f);
});
