import { configureStore } from '@reduxjs/toolkit';
import forecastReducer from '../features/forecast/forecastSlice';
import nearbyReducer from '../features/nearby/nearbySlice';
import placeDetailReducer from '../features/placeDetail/placeDetailSlice';

export const store = configureStore({
  reducer: {
    forecast: forecastReducer,
    nearby: nearbyReducer,
    placeDetail: placeDetailReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
