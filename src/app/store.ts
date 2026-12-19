import { configureStore } from '@reduxjs/toolkit';
import forecastReducer from '../features/forecast/forecastSlice';
import nearbyReducer from '../features/nearby/nearbySlice';

export const store = configureStore({
  reducer: {
    forecast: forecastReducer,
    nearby: nearbyReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
