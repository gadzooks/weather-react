// DateDetail.tsx
// One day, every location (/:date). Same header, day strip and readable
// full-width table as the location and day pages. The home grid's weather
// filter applies here too: places that don't match this day are left out.

import {
  Link,
  useNavigate,
  useParams,
  useOutletContext,
} from 'react-router-dom';
import { format, parse } from 'fecha';
import { usePageTitle } from '../../../utils/usePageTitle';
import { useAppSelector } from '../../../app/hooks';
import { selectForecast } from '../../../features/forecast/selectors';
import type { OutletContextType } from '../../../App';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import { PullToRefresh } from '../../ui/PullToRefresh';
import AlertDetail from '../alerts/AlertDetail';
import { AlertMark } from '../alerts/AlertMark';
import { placeAlertsId, type PlaceWithAlerts } from '../alerts/PlaceAlerts';
import DayNavHeader from '../common/DayNavHeader';
import DayStrip from '../common/DayStrip';
import WeatherIcon from '../common/WeatherIcon';
import { WindIndicator, AQIBadge } from './DetailedWeatherComponents';
import {
  alertDayFlags,
  alertsForDate,
  useAlertClock,
} from '../../../utils/alertDays';
import { toSlug } from '../../../utils/slug';
import { firstUpcomingIndex } from '../../../utils/date';
import { hikeScore } from '../../../utils/hikeScore';
import {
  HikeReasonsRow,
  HikeScoreButton,
  useOpenHikeRow,
} from '../common/HikeScore';
import { regionPath } from '../../../utils/region';
import {
  dayLabel,
  useDayNavigation,
  useDaySwipe,
} from '../../../utils/useDayNavigation';
import classify from '../../../utils/dayCondition';
import {
  EMPTY_CRITERIA,
  isCriteriaActive,
  matchesCriteria,
} from '../../../utils/weatherFilter';
import FilterBar from './FilterBar';
import FilterSheet from './FilterSheet';
import '../common/DayTable.scss';
import './DateDetail.scss';

/** Chance of rain worth drawing the eye to, as on the home grid */
const RAIN_HIGHLIGHT = 30;

/** "07:51:00" → "7:51a" */
function shortTime(time: string | undefined): string {
  const [h, m] = (time || '').split(':');
  const hour = Number(h);
  if (!m || Number.isNaN(hour)) return '–';
  return `${hour % 12 || 12}:${m}${hour < 12 ? 'a' : 'p'}`;
}

function moonPhaseName(phase: number | undefined): string {
  if (phase === undefined) return '';
  if (phase === 0 || phase === 1) return 'New moon';
  if (phase < 0.25) return 'Waxing crescent';
  if (phase === 0.25) return 'First quarter';
  if (phase < 0.5) return 'Waxing gibbous';
  if (phase === 0.5) return 'Full moon';
  if (phase < 0.75) return 'Waning gibbous';
  if (phase === 0.75) return 'Last quarter';
  return 'Waning crescent';
}

function DateDetail() {
  const { date } = useParams<{ date: string }>();
  const navigate = useNavigate();
  const {
    showAqi,
    refreshForecast,
    criteria,
    setCriteria,
    isFilterOpen,
    setFilterOpen,
  } = useOutletContext<OutletContextType>();
  const forecastResponse = useAppSelector(selectForecast);
  const now = useAlertClock(forecastResponse?.alertsById);

  // Only today and later; past days are hidden everywhere
  const forecastDates = forecastResponse?.dates || [];
  const allDates = forecastDates.slice(
    firstUpcomingIndex(forecastDates.map((d) => parse(d, 'YYYY-MM-DD'))),
  );

  const { prevDate, nextDate, goToDay, dir } = useDayNavigation(
    allDates,
    date,
    (day) => `/${day}`,
  );
  const { swipe, dragStyle, pageRef } = useDaySwipe(
    prevDate,
    nextDate,
    goToDay,
  );
  const hike = useOpenHikeRow();
  const titleDate = date ? parse(date, 'YYYY-MM-DD') : null;
  usePageTitle([titleDate ? format(titleDate, 'ddd, MMM D') : date]);

  if (!forecastResponse || !date || !allDates.includes(date)) {
    return (
      <div className='date-detail-error'>
        <p>No forecast for {date}</p>
        {allDates.length > 0 && (
          <p>
            Available dates: {allDates[0]} to {allDates[allDates.length - 1]}
          </p>
        )}
        <button type='button' onClick={() => navigate('/')}>
          Back to Summary
        </button>
      </div>
    );
  }

  const { alertsById, allAlertIds } = forecastResponse;
  const regions = forecastResponse.regions.allIds.map(
    (id) => forecastResponse.regions.byId[id],
  );
  const forecastFor = (loc: LocationInterface) =>
    forecastResponse.forecasts.byId[loc.name]?.find((d) => d.datetime === date);

  // Sun and moon are the same everywhere: take them from the first location
  const anyDay = regions
    .flatMap((r) => r.locations || [])
    .map(forecastFor)
    .find(Boolean);

  // Alerts in effect on each day, anywhere (ended ones don't count)
  const alertDays = alertDayFlags(allAlertIds, alertsById, allDates, now);
  const todaysAlerts = alertsForDate(allAlertIds, alertsById, date, now);
  // Each region's places with a forecast this day; with a filter on, only
  // those that match it (and only regions with one left)
  const filterActive = isCriteriaActive(criteria);
  const allRows = regions.map((region) => ({
    region,
    rows: (region.locations || []).flatMap((location) => {
      const day = forecastFor(location);
      return day ? [{ location, day }] : [];
    }),
  }));
  const placeCount = allRows.reduce((n, r) => n + r.rows.length, 0);
  const shownRegions = filterActive
    ? allRows
        .map((r) => ({
          ...r,
          rows: r.rows.filter(({ day }) => matchesCriteria(day, criteria)),
        }))
        .filter((r) => r.rows.length > 0)
    : allRows;
  const matchCount = shownRegions.reduce((n, r) => n + r.rows.length, 0);
  const countText = `${matchCount} of ${placeCount} places`;
  const clearFilter = () => setCriteria({ ...EMPTY_CRITERIA });

  // The places shown with alerts this day, each once: a bolt on each row,
  // and the bolt shows just that place's alerts
  const seenPlaces = new Set<string>();
  const placesWithAlerts: PlaceWithAlerts[] = shownRegions
    .flatMap((r) => r.rows.map(({ location }) => location))
    .filter((l) => !seenPlaces.has(l.name) && seenPlaces.add(l.name))
    .map((location) => ({
      location,
      alerts: alertsForDate(location.alertIds || [], alertsById, date, now),
    }))
    .filter((p) => p.alerts.length > 0);
  const hasAlertColumn = placesWithAlerts.length > 0;

  const parsed = parse(date, 'YYYY-MM-DD');
  const colCount = 7 + (hasAlertColumn ? 1 : 0) + (showAqi ? 1 : 0);

  return (
    <div
      ref={pageRef}
      className='date-detail-page swipe-page'
      onTouchStart={swipe.onTouchStart}
      onTouchMove={swipe.onTouchMove}
      onTouchEnd={swipe.onTouchEnd}
    >
      <PullToRefresh onRefresh={refreshForecast}>
        <DayNavHeader
          title={parsed ? format(parsed, 'dddd') : date}
          subtitle={parsed ? format(parsed, 'MMMM D') : undefined}
          prevLabel={prevDate && `Previous day: ${dayLabel(prevDate)}`}
          nextLabel={nextDate && `Next day: ${dayLabel(nextDate)}`}
          onPrev={() => goToDay(prevDate)}
          onNext={() => goToDay(nextDate)}
        />

        <DayStrip
          dates={allDates}
          current={date}
          alertDays={alertDays}
          onSelect={goToDay}
        />

        {anyDay && (
          <p className='date-sun-line'>
            <i className='wi wi-sunrise' aria-hidden='true' />
            {shortTime(anyDay.sunrise)} – {shortTime(anyDay.sunset)}
            <span aria-hidden='true'> · </span>
            {moonPhaseName(anyDay.moonphase)}
          </p>
        )}

        <div
          key={date}
          className={`day-content${dir ? ` day-content--from-${dir}` : ''}`}
          style={dragStyle}
        >
          <AlertDetail
            alerts={todaysAlerts}
            now={now}
            groupAbove={1}
            places={placesWithAlerts}
          />

          <FilterBar
            criteria={criteria}
            isActive={filterActive}
            countText={countText}
            onOpen={() => setFilterOpen(true)}
            onClear={clearFilter}
          />

          {filterActive && matchCount === 0 ? (
            <div className='filter-empty'>
              <p>
                No places match these conditions on{' '}
                {parsed ? format(parsed, 'dddd') : date}.
              </p>
              <button
                type='button'
                className='filter-btn filter-btn--secondary'
                onClick={clearFilter}
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className='day-table-wrap'>
              <table className='day-table date-table'>
                <thead>
                  <tr>
                    {hasAlertColumn && (
                      <th scope='col' className='alerts-col'>
                        <i className='wi wi-lightning' aria-label='Alerts' />
                      </th>
                    )}
                    <th scope='col'>Location</th>
                    <th scope='col'>Weather</th>
                    <th scope='col' className='num'>
                      Rain
                    </th>
                    <th scope='col' className='num'>
                      Wind
                    </th>
                    {showAqi && (
                      <th scope='col' className='num'>
                        AQI
                      </th>
                    )}
                    <th scope='col' className='num col-wide'>
                      UV
                    </th>
                    <th scope='col' className='num col-wide'>
                      Vis
                    </th>
                    <th scope='col' className='num'>
                      Hike
                    </th>
                  </tr>
                </thead>
                {shownRegions.map(({ region, rows }) => {
                  return (
                    <tbody key={region.name}>
                      <tr className='region-row'>
                        <th scope='colgroup' colSpan={colCount}>
                          <Link to={regionPath(region.name)}>
                            {region.description}
                          </Link>
                        </th>
                      </tr>
                      {rows.map(({ location: loc, day }) => (
                        <DateRow
                          key={loc.name}
                          location={loc}
                          day={day}
                          date={date}
                          alertsById={alertsById}
                          now={now}
                          hasAlertColumn={hasAlertColumn}
                          showAqi={showAqi}
                          colCount={colCount}
                          isHikeOpen={hike.isOpen(loc.name)}
                          onToggleHike={() => hike.toggle(loc.name)}
                        />
                      ))}
                    </tbody>
                  );
                })}
              </table>
            </div>
          )}
        </div>
      </PullToRefresh>
      <FilterSheet
        isOpen={isFilterOpen}
        onClose={() => setFilterOpen(false)}
        criteria={criteria}
        onChange={setCriteria}
        countText={countText}
        showText={`Show ${matchCount} ${matchCount === 1 ? 'place' : 'places'}`}
      />
    </div>
  );
}

interface DateRowProps {
  location: LocationInterface;
  day: DailyForecastInterface;
  date: string;
  alertsById: AlertsById;
  now: number;
  hasAlertColumn: boolean;
  showAqi: boolean;
  colCount: number;
  /** The hike score's reasons are open under this row */
  isHikeOpen: boolean;
  onToggleHike: () => void;
}

function DateRow({
  location,
  day,
  date,
  alertsById,
  now,
  hasAlertColumn,
  showAqi,
  colCount,
  isHikeOpen,
  onToggleHike,
}: DateRowProps) {
  const navigate = useNavigate();
  const slug = toSlug(location.description);
  // Alerts here this day: one bolt, which shows just this place's alerts
  const dayAlerts = alertsForDate(
    location.alertIds || [],
    alertsById,
    date,
    now,
  );
  const score = hikeScore(day);
  const rain = Math.round(day.precipprob);

  // The row opens this location on this day; the name opens the location
  return (
    <>
      <tr
        className='day-row day-row--link'
        onClick={() => navigate(`/location/${slug}/${date}`)}
      >
        {hasAlertColumn && (
          <td className='alerts-col'>
            <AlertMark
              alerts={dayAlerts}
              target={placeAlertsId(location.name)}
            />
          </td>
        )}
        <th scope='row' className='location-cell'>
          <Link to={`/location/${slug}`} onClick={(e) => e.stopPropagation()}>
            {/* Let "Methow/Sawtooth" wrap after the slash */}
            {location.description.split('/').map((part, i) => (
              <span key={part}>
                {i > 0 && (
                  <>
                    /<wbr />
                  </>
                )}
                {part}
              </span>
            ))}
          </Link>
        </th>
        <td title={classify(day).label}>
          <span className='weather-wrap'>
            <WeatherIcon {...day} showAqi={false} />
            <span className='stack stack--left'>
              <span className='primary'>{Math.round(day.tempmax)}°</span>
              <span className='secondary'>{Math.round(day.tempmin)}°</span>
            </span>
          </span>
        </td>
        <td className='num'>
          <span className='stack'>
            <span
              className={`primary${rain >= RAIN_HIGHLIGHT ? ' rain-likely' : ''}`}
            >
              {rain}%
            </span>
            <span className='secondary' title='Cloud cover'>
              {Math.round(day.cloudcover)}% ☁
            </span>
          </span>
        </td>
        <td
          className='num'
          title={
            day.windgust
              ? `Gusts to ${Math.round(day.windgust)} mph`
              : undefined
          }
        >
          <span className='stack'>
            <WindIndicator
              speed={Number(day.windspeed) || 0}
              direction={Number(day.winddir) || 0}
            />
            <span className='secondary'>mph</span>
          </span>
        </td>
        {showAqi && (
          <td className='num'>
            <AQIBadge aqi={day.aqius} />
          </td>
        )}
        <td className='num col-wide'>{Math.round(Number(day.uvindex) || 0)}</td>
        <td className='num col-wide'>
          {Math.round(Number(day.visibility) || 0)} mi
        </td>
        <td className='num'>
          <HikeScoreButton
            score={score}
            rowKey={location.name}
            isOpen={isHikeOpen}
            onToggle={onToggleHike}
          />
        </td>
      </tr>
      {isHikeOpen && (
        <HikeReasonsRow
          score={score}
          rowKey={location.name}
          colSpan={colCount}
        />
      )}
    </>
  );
}

export default DateDetail;
