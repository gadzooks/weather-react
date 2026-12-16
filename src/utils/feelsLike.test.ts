import { daytimeFeelsLikeHigh, feelsLikeHigh } from './feelsLike';

const hour = (h: number, temp: number, feelslike: number) => ({
  datetime: `${String(h).padStart(2, '0')}:00:00`,
  temp,
  feelslike,
});

describe('feelsLike', () => {
  it('is null without hourly data', () => {
    expect(daytimeFeelsLikeHigh({ tempmax: 40 })).toBeNull();
    expect(feelsLikeHigh({ tempmax: 40, hours: [] })).toBeNull();
  });

  it('takes the warmest daytime feels-like, ignoring the night', () => {
    const hours = [hour(3, 50, 50), hour(9, 30, 22), hour(14, 36, 27)];
    expect(daytimeFeelsLikeHigh({ tempmax: 36, hours })).toBe(27);
  });

  it('uses sunrise and sunset when the hours have epochs', () => {
    const hours = [
      { datetime: '07:00:00', datetimeEpoch: 700, feelslike: 60 },
      { datetime: '12:00:00', datetimeEpoch: 1200, feelslike: 30 },
    ];
    expect(
      daytimeFeelsLikeHigh({
        tempmax: 35,
        sunriseEpoch: 800,
        sunsetEpoch: 1700,
        hours,
      }),
    ).toBe(30);
  });

  it('shows it only when it is 5° or more off the high', () => {
    expect(feelsLikeHigh({ tempmax: 36, hours: [hour(13, 36, 32)] })).toBe(
      null,
    );
    expect(feelsLikeHigh({ tempmax: 36, hours: [hour(13, 36, 31)] })).toBe(31);
    expect(feelsLikeHigh({ tempmax: 88, hours: [hour(15, 88, 97)] })).toBe(97);
  });
});
