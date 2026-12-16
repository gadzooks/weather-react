// PassConditions.tsx
// WSDOT pass reports, one line each: name, temperature and what it means for
// a driver (utils/passStatus), then the road condition and the report time.
// A tap opens WSDOT's page for the pass. Chains required and closed are red
// (they are alerts too: features/forecast/passAlerts); closed for winter is
// muted. Shows nothing until reports have loaded (or when the API has none).

import { useAppSelector } from '../../../app/hooks';
import type { PassCondition } from '../../../interfaces/PassConditionInterface';
import { passPage } from '../../../model/passes';
import { passShortName, passStatus } from '../../../utils/passStatus';
import { shortTime } from '../../../utils/alertDays';
import './PassConditions.scss';

function PassLine({ pass }: { pass: PassCondition }) {
  const status = passStatus(pass);
  const seasonal = status.level === 'seasonal';
  const updated = pass.updatedAt ? new Date(pass.updatedAt) : null;
  // Closed for winter: the long closure text and report time add nothing
  const details = seasonal
    ? []
    : [pass.roadCondition.replace(/\.$/, ''), updated && shortTime(updated)];
  const detailText = details.filter(Boolean).join(' · ');

  return (
    <li>
      <a
        className={`pass pass--${status.level}`}
        href={passPage(pass.id)}
        target='_blank'
        rel='noreferrer'
      >
        <span className='pass__main'>
          <span className='pass__name'>{passShortName(pass.name)}</span>
          {!seasonal && pass.temperatureF !== null && (
            <span className='pass__temp'>{Math.round(pass.temperatureF)}°</span>
          )}
          <span className='pass__status'>{status.label}</span>
        </span>
        {detailText && <span className='pass__details'>{detailText}</span>}
      </a>
    </li>
  );
}

interface PassConditionsProps {
  /** WSDOT pass ids, in the order to show them */
  passIds: number[];
}

function PassConditions({ passIds }: PassConditionsProps) {
  const passes = useAppSelector((state) => state.forecast.passes);
  const shown = passIds
    .map((id) => passes?.find((p) => p.id === id))
    .filter((p): p is PassCondition => !!p);
  if (shown.length === 0) return null;

  return (
    <section className='passes' aria-label='Pass conditions from WSDOT'>
      <ul className='passes__list'>
        {shown.map((pass) => (
          <PassLine key={pass.id} pass={pass} />
        ))}
      </ul>
    </section>
  );
}

export default PassConditions;
