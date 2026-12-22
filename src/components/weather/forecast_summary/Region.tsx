// Region.tsx
import './Region.scss';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { RegionInterface } from '../../../interfaces/RegionInterface';
import type { DailyForecastInterface } from '../../../interfaces/DailyForecastInterface';
import Location from './Location';
import { NearbyHeadline } from '../my_location/MyLocation';
import { POINT_REGION } from '../../../features/forecast/pointForecast';
import WtaLink from '../location_details/WtaLink';
import type { LocationInterface } from '../../../interfaces/LocationInterface';
import type { AlertProps } from '../../../interfaces/AlertProps';
import { regionWebcams } from '../../../model/webcams';
import { webcamsPath } from '../webcams/RegionWebcamsPage';
import { useFromHomeState } from '../../../utils/useDayNavigation';
import { regionSlug as toRegionSlug } from '../../../utils/region';

export interface RegionProps {
  isWeekend: boolean[];
  region: RegionInterface;
  locations: LocationInterface[];
  /** Forecasts per location name, already sliced to the displayed days */
  forecastsByLocation: Record<string, DailyForecastInterface[]>;
  alertProps: AlertProps;
  showAqi: boolean;
  /** Filter matches per location name; undefined when no filter is active */
  matchesByLocation?: Record<string, boolean[]>;
}

// Span the region name across the location column + a few date columns
const REGION_COL_SPAN = 5;

function Region({
  region,
  locations,
  isWeekend,
  forecastsByLocation,
  alertProps,
  showAqi,
  matchesByLocation,
}: RegionProps) {
  const { description, search_key: searchKey } = region;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentRegionFilter = searchParams.get('region');
  const fromHome = useFromHomeState();

  const regionSlug = toRegionSlug(region.name);
  const isFiltered = currentRegionFilter === regionSlug;

  const totalCols = 1 + isWeekend.length; // location + days (alerts column is extra)
  const nameColSpan = Math.min(REGION_COL_SPAN, totalCols);
  const fillerCols = totalCols - nameColSpan;

  const handleRegionClick = () => {
    navigate(isFiltered ? '/' : `/?region=${regionSlug}`);
  };

  return (
    <tbody>
      <tr className='region-details'>
        {alertProps.foundAlerts && <td className='region-alerts-cell' />}
        <td className='region-name-cell' colSpan={nameColSpan}>
          <WtaLink wtaRegion={searchKey} className='wta-link' />
          {regionWebcams(region.name).length > 0 && (
            <Link
              to={webcamsPath(description)}
              // The state itself, not navigate's options: Places then goes
              // back to the grid at its scroll position
              state={fromHome?.state}
              className='region-cams-link'
              aria-label={`Webcams for ${description}`}
            >
              📷
            </Link>
          )}
          <button
            type='button'
            className='region-name-button'
            onClick={handleRegionClick}
            title={isFiltered ? 'Show all regions' : `Show only ${description}`}
          >
            {description}
          </button>
          {region.name === POINT_REGION && <NearbyHeadline />}
        </td>
        {Array.from({ length: fillerCols }).map((_, i) => (
          <td
            key={`region-cell-${region.name}-${i}`}
            className='region-date-cell'
          />
        ))}
      </tr>
      {locations.map((loc) => (
        <Location
          key={loc.name}
          location={loc}
          isWeekend={isWeekend}
          forecasts={forecastsByLocation[loc.name] || []}
          alertProps={alertProps}
          showAqi={showAqi}
          matches={matchesByLocation?.[loc.name]}
        />
      ))}
    </tbody>
  );
}

export default Region;
