import forecastReducer, {
  mergeForecast,
  loadCachedForecast,
} from './forecastSlice';
import type {
  ForecastResponseStatus,
  ForecastResponse,
} from '../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../interfaces/DailyForecastInterface';

const LOC1 = {
  name: 'loc1',
  description: 'Test Location',
  region: 'region1',
  latitude: 47.0,
  longitude: -122.0,
};

const makeDay = (
  datetime: string,
  day: Partial<DailyForecastInterface> = {},
): DailyForecastInterface => ({
  datetime,
  tempmax: 60,
  tempmin: 45,
  precip: 0,
  precipprob: 0,
  cloudcover: 0,
  sunrise: '07:50:00',
  sunset: '16:45:00',
  moonphase: 0.5,
  conditions: 'Clear',
  description: '',
  pm2p5: 5,
  aqius: 20,
  icon: 'clear-day',
  ...day,
});

const createMockForecast = (): ForecastResponse => ({
  dates: ['2024-01-15', '2024-01-16'],
  regions: {
    byId: {
      region1: {
        name: 'region1',
        description: 'Test Region',
        locations: [LOC1],
      },
    },
    allIds: ['region1'],
  },
  locations: {
    byId: {
      loc1: LOC1,
    },
    allIds: ['loc1'],
  },
  forecasts: {
    byId: {
      loc1: [
        makeDay('2024-01-15', {
          conditions: 'Clear',
          icon: 'clear-day',
          precipprob: 0,
          tempmax: 60,
          tempmin: 45,
          cloudcover: 0,
          precip: 0,
        }),
      ],
    },
  },
  alertsById: {},
  allAlertIds: [],
});

describe('forecastSlice', () => {
  describe('initial state', () => {
    it('should have correct default state', () => {
      const state = forecastReducer(undefined, { type: 'unknown' });
      expect(state.isLoaded).toBe(false);
      expect(state.error).toBeNull();
      expect(state.forecast).toBeNull();
    });
  });

  describe('mergeForecast', () => {
    it('should update all forecast state properties', () => {
      const mockForecast = createMockForecast();
      const payload: ForecastResponseStatus = {
        forecast: mockForecast,
        error: null,
        isLoaded: true,
        isFromCache: false,
        cacheTimestamp: 1705363200000,
        dataSource: 'real',
      };

      const state = forecastReducer(undefined, mergeForecast(payload));

      expect(state.forecast).toEqual(mockForecast);
      expect(state.error).toBeNull();
      expect(state.isLoaded).toBe(true);
      expect(state.isFromCache).toBe(false);
      expect(state.cacheTimestamp).toBe(1705363200000);
      expect(state.dataSource).toBe('real');
    });

    it('should handle isFromCache flag', () => {
      const mockForecast = createMockForecast();
      const payload: ForecastResponseStatus = {
        forecast: mockForecast,
        error: null,
        isLoaded: true,
        isFromCache: true,
        cacheTimestamp: 1705363200000,
        dataSource: 'mock',
      };

      const state = forecastReducer(undefined, mergeForecast(payload));

      expect(state.isFromCache).toBe(true);
    });

    it('should handle error state', () => {
      const error = new Error('Network error');
      const payload: ForecastResponseStatus = {
        forecast: null,
        error,
        isLoaded: true,
        isFromCache: false,
      };

      const state = forecastReducer(undefined, mergeForecast(payload));

      expect(state.forecast).toBeNull();
      expect(state.error).toBe(error);
      expect(state.isLoaded).toBe(true);
    });
  });

  describe('loadCachedForecast', () => {
    it('should set forecast from cached data', () => {
      const mockForecast = createMockForecast();
      const payload = {
        forecast: mockForecast,
        cacheTimestamp: 1705363200000,
        dataSource: 'real',
      };

      const state = forecastReducer(undefined, loadCachedForecast(payload));

      expect(state.forecast).toEqual(mockForecast);
    });

    it('should set isLoaded to true', () => {
      const mockForecast = createMockForecast();
      const payload = {
        forecast: mockForecast,
        cacheTimestamp: 1705363200000,
        dataSource: 'mock',
      };

      const state = forecastReducer(undefined, loadCachedForecast(payload));

      expect(state.isLoaded).toBe(true);
    });

    it('should set isFromCache to true', () => {
      const mockForecast = createMockForecast();
      const payload = {
        forecast: mockForecast,
        cacheTimestamp: 1705363200000,
        dataSource: 'mock',
      };

      const state = forecastReducer(undefined, loadCachedForecast(payload));

      expect(state.isFromCache).toBe(true);
    });

    it('should set error to null', () => {
      const initialState: ForecastResponseStatus = {
        isLoaded: false,
        error: new Error('Previous error'),
        forecast: null,
      };
      const mockForecast = createMockForecast();
      const payload = {
        forecast: mockForecast,
        cacheTimestamp: 1705363200000,
        dataSource: 'mock',
      };

      const state = forecastReducer(initialState, loadCachedForecast(payload));

      expect(state.error).toBeNull();
    });

    it('should set cacheTimestamp correctly', () => {
      const mockForecast = createMockForecast();
      const timestamp = 1705400000000;
      const payload = {
        forecast: mockForecast,
        cacheTimestamp: timestamp,
        dataSource: 'mock',
      };

      const state = forecastReducer(undefined, loadCachedForecast(payload));

      expect(state.cacheTimestamp).toBe(timestamp);
    });

    it('should set dataSource correctly', () => {
      const mockForecast = createMockForecast();
      const payload = {
        forecast: mockForecast,
        cacheTimestamp: 1705363200000,
        dataSource: 'real',
      };

      const state = forecastReducer(undefined, loadCachedForecast(payload));

      expect(state.dataSource).toBe('real');
    });
  });
});
