// AlertDetail.tsx
// Weather alerts as a list of one-line summaries (letter, event, when it
// ends, and where). NWS issues one alert per group of zones, each with its
// own details: the store makes one alert of them with `areas`
// (features/forecast/groupAlerts), shown here as "2 areas: …" and, opened,
// one short section per area (a place's page: its own area first). The same
// event with another end is listed apart, with its area. Tap a summary to
// read what, where and when; impacts and precautions (mostly stock wording)
// are one more tap. It also opens when an alert letter (#id) points at it.
// Used on every page that lists alerts.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AlertsById } from '../../../interfaces/ForecastResponseInterface';
import type {
  AlertAreaPart,
  AlertInterface,
} from '../../../interfaces/AlertInterface';
import { getAlertIconFromAllAlerts } from '../../../model/alert';
import { formatAlertExpiry } from '../../../utils/date';
import { alertUntil, isAlertExpired } from '../../../utils/alertDays';
import { isPassAlertId } from '../../../features/forecast/passAlerts';
import {
  alertAreas,
  alertHazard,
  kindRank,
} from '../../../features/forecast/groupAlerts';
import { scrollToTop } from '../../../utils/useDayNavigation';
import { hashIs, onAlertLink } from '../../../utils/alertLink';
import convertToSentence from '../../../utils/string';
import {
  alertArea,
  parseAlertDescription,
  toTitleCase,
  type ParsedAlertSection,
} from '../../../utils/parseAlertDescription';
import './AlertDetail.scss';

export interface AlertDetailProps {
  alertsById: AlertsById | undefined;
  allAlertIds: string[] | undefined;
  /**
   * Every alert id in the forecast, for the letters, so an alert has the
   * same letter here as on the grid. Defaults to allAlertIds.
   */
  letterIds?: string[];
  /** Current time (ms), for showing ended alerts; defaults to now */
  now?: number;
  /** Offer "Back to top" (the home grid, where alerts sit under the grid) */
  backToTop?: boolean;
  /** With more alerts than this, show one summary line that opens the list */
  groupAbove?: number;
  /** The place whose page this is (location name): its own area first */
  place?: string;
  /**
   * One line per hazard (the home grid): a Coastal Flood Warning, Watch and
   * Advisory are one line, named for the most serious, with the latest end
   * and how many alerts; a tap lists them.
   */
  byHazard?: boolean;
}

/**
 * Scroll to the top of the page, and drop the #alert from the address so
 * tapping the same letter again opens and scrolls to it again.
 */
function backToTop() {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', pathname + search);
  scrollToTop();
}

function BackToTop() {
  return (
    <button type='button' className='alert-back-to-top' onClick={backToTop}>
      <span aria-hidden='true'>↑</span> Back to top
    </button>
  );
}

// Stock wording on nearly every alert: behind "More"
const MORE_RE = /^(IMPACTS|PRECAUTIONARY|PREPAREDNESS)/;

// Short words: a label column as wide as "Precautionary/Preparedness
// Actions" leaves no room for the text on a phone
const LABELS: Record<string, string> = {
  'Additional Details': 'Details',
  'Precautionary/Preparedness Actions': 'What to do',
};
const sectionLabel = (label: string) => {
  const title = toTitleCase(label);
  return LABELS[title] ?? title;
};

function Sections({ sections }: { sections: ParsedAlertSection[] }) {
  return (
    <table className='alert-sections'>
      <tbody>
        {sections.map((section) => (
          <tr key={section.label}>
            <th className='section-label'>{sectionLabel(section.label)}</th>
            <td className='section-content'>{section.content}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** NWS text: what, where and when first; impacts and precautions apart */
function splitText(description: string | undefined) {
  const parsed = parseAlertDescription(description || '');
  if (!parsed) return null;
  return {
    main: parsed.sections.filter((s) => !MORE_RE.test(s.label)),
    more: parsed.sections.filter((s) => MORE_RE.test(s.label)),
  };
}

/** Text that isn't in NWS's "* WHAT..." form */
function PlainText({ description }: { description: string | undefined }) {
  return (
    <div className='details'>
      {(description || '')
        .toLocaleLowerCase()
        .split('\n')
        .map((line) => convertToSentence(line))
        .join('.')}
    </div>
  );
}

/** "More: impacts, what to do" (the hidden sections), one tap away */
function More({ labels, children }: { labels: string[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const words = [...new Set(labels.map((l) => sectionLabel(l).toLowerCase()))];
  return (
    <div className='alert-more'>
      <button
        type='button'
        className='alert-more__toggle'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        More: {words.join(', ')}
        <span className='alert-chevron' aria-hidden='true' />
      </button>
      {open && children}
    </div>
  );
}

function Actions({
  alert,
  isPass,
  showBackToTop,
}: {
  alert: AlertInterface;
  isPass: boolean;
  showBackToTop: boolean;
}) {
  return (
    <div className='alert-actions'>
      {alert.link && (
        <a
          className='alert-link'
          href={alert.link}
          target='_blank'
          rel='noreferrer'
        >
          {isPass ? 'Full report at WSDOT' : 'Full alert at weather.gov'}
        </a>
      )}
      {showBackToTop && <BackToTop />}
    </div>
  );
}

function AlertBody({
  alert,
  showBackToTop,
}: {
  alert: AlertInterface;
  showBackToTop: boolean;
}) {
  // WSDOT pass reports (features/forecast/passAlerts) are already plain
  // sentences, one per line; NWS text is ALL CAPS with * sections
  const isPass = isPassAlertId(alert.id);
  const text = isPass ? null : splitText(alert.description);
  return (
    <div className='alert-body'>
      {isPass && (
        <div className='details'>
          {(alert.description || '').split('\n').map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
      {text && <Sections sections={text.main} />}
      {text && text.more.length > 0 && (
        <More labels={text.more.map((s) => s.label)}>
          <Sections sections={text.more} />
        </More>
      )}
      {!isPass && !text && <PlainText description={alert.description} />}
      <Actions alert={alert} isPass={isPass} showBackToTop={showBackToTop} />
    </div>
  );
}

const sameSections = (a: ParsedAlertSection[], b: ParsedAlertSection[]) =>
  JSON.stringify(a) === JSON.stringify(b);

/** One alert for several areas: a short section per area, then "More" */
function AreasBody({
  areas,
  showBackToTop,
}: {
  areas: AlertAreaPart[];
  showBackToTop: boolean;
}) {
  const parts = areas.map((area, i) => {
    const name = alertArea(area.description) ?? `Area ${i + 1}`;
    return { area, name, text: splitText(area.description) };
  });
  // What every area says alike (often what and when): once, above them
  const sameEverywhere = (sec: ParsedAlertSection) =>
    sec.label !== 'WHERE' &&
    parts.every((p) =>
      p.text?.main.some(
        (o) => o.label === sec.label && o.content === sec.content,
      ),
    );
  const shared = parts[0].text?.main.filter(sameEverywhere) ?? [];
  const isShared = (sec: ParsedAlertSection) =>
    shared.some((o) => o.label === sec.label && o.content === sec.content);
  const mores = parts.filter((p) => p.text?.more.length);
  // Usually the same stock text for every area: then show it once
  const sharedMore =
    mores.length > 0 &&
    mores.every((p) => sameSections(p.text!.more, mores[0].text!.more));
  return (
    <div className='alert-body'>
      {shared.length > 0 && <Sections sections={shared} />}
      {parts.map(({ area, name, text }) => (
        <section className='alert-area-part' key={area.id}>
          <h3 className='alert-area-part__name'>{name}</h3>
          {text ? (
            <Sections
              // The name says where, unless it had to be cut short
              sections={text.main.filter(
                (sec) =>
                  !isShared(sec) &&
                  (sec.label !== 'WHERE' || name.endsWith(', and more')),
              )}
            />
          ) : (
            <PlainText description={area.description} />
          )}
          {area.link && (
            <a
              className='alert-link'
              href={area.link}
              target='_blank'
              rel='noreferrer'
              aria-label={`Full alert for ${name} at weather.gov`}
            >
              Full alert at weather.gov
            </a>
          )}
        </section>
      ))}
      {mores.length > 0 && (
        <More labels={mores.flatMap((p) => p.text!.more.map((s) => s.label))}>
          {sharedMore ? (
            <Sections sections={mores[0].text!.more} />
          ) : (
            mores.map((p) => (
              <div key={p.area.id}>
                <h3 className='alert-area-part__name'>{p.name}</h3>
                <Sections sections={p.text!.more} />
              </div>
            ))
          )}
        </More>
      )}
      {showBackToTop && (
        <div className='alert-actions'>
          <BackToTop />
        </div>
      )}
    </div>
  );
}

const AREAS_MAX = 110;

/**
 * "2 areas: Foothills and Valleys of Pierce County; Central King County"
 * (a leading "… of" both names share is said once), or the first and a count
 */
function areasLine(areas: AlertAreaPart[]): string {
  const names = areas
    .map((a) => alertArea(a.description))
    .filter((n): n is string => !!n);
  const n = areas.length;
  if (!names.length) return `${n} areas`;
  const shared = names[0].match(/^.+? of /)?.[0];
  const all = names
    .map((name, i) =>
      i > 0 && shared && name.startsWith(shared)
        ? name.slice(shared.length)
        : name,
    )
    .join('; ');
  if (names.length === n && all.length <= AREAS_MAX) {
    return `${n} areas: ${all}`;
  }
  return `${n} areas, including ${names[0].replace(/, and more$/, '')}`;
}

function AlertItem({
  alert,
  icon,
  now,
  showBackToTop,
  showArea,
  place,
  brief = false,
}: {
  alert: AlertInterface;
  icon: string | null;
  now: number;
  showBackToTop: boolean;
  /** Another alert in the list has the same event: say where this one is */
  showArea: boolean;
  place?: string;
  /** Just "· 2 areas" after the end, not their names (the home grid) */
  brief?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(() => hashIs(alert.id));

  // An alert letter elsewhere on the page links here: open when followed
  useEffect(
    () =>
      onAlertLink((id) => {
        if (id === alert.id) setOpen(true);
      }),
    [alert.id],
  );

  // Shown only now (a group just opened for this link): bring it into view
  useEffect(() => {
    if (hashIs(alert.id)) ref.current?.scrollIntoView?.({ block: 'start' });
  }, [alert.id]);

  const areas = alertAreas(alert, place);
  const own = areas && place && areas[0].locations.includes(place);
  let area: string | null = null;
  if (areas && brief) {
    area = null;
  } else if (areas) {
    // A place's page: its own area (the rest are in the details)
    area = own ? alertArea(areas[0].description) : areasLine(areas);
  } else if (showArea && !isPassAlertId(alert.id)) {
    area = alertArea(alert.description);
  }
  const isExpired = isAlertExpired(alert, now);
  // "until Thu 4pm" says when to plan around; "expired 2 hours ago" once over
  const until = isExpired
    ? formatAlertExpiry(alert.endsEpoch)
    : alertUntil(alert);
  const expiry = brief && areas ? `${until} · ${areas.length} areas` : until;

  return (
    <div
      ref={ref}
      className={`alert${isExpired ? ' expired' : ''}`}
      id={alert.id}
    >
      <button
        type='button'
        className='alert-summary'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {icon && (
          <span className='alert-icon' aria-hidden='true'>
            {icon}
          </span>
        )}
        <span className='alert-text'>
          <span className='alert-event'>{alert.event}</span>
          {expiry && <span className='till'>{expiry}</span>}
          {area && <span className='alert-area'>{area}</span>}
        </span>
        <span className='alert-chevron' aria-hidden='true' />
      </button>
      {open && areas && (
        <AreasBody areas={areas} showBackToTop={showBackToTop} />
      )}
      {open && !areas && (
        <AlertBody alert={alert} showBackToTop={showBackToTop} />
      )}
    </div>
  );
}

/** Several alerts about one hazard: one line, a tap lists them */
function HazardRow({
  alerts,
  now,
  showBackToTop,
}: {
  alerts: AlertInterface[];
  now: number;
  showBackToTop: boolean;
}) {
  const idsKey = alerts.map((a) => a.id).join('\n');
  const [open, setOpen] = useState(() => alerts.some((a) => hashIs(a.id)));

  // A letter linking to one of them opens the list (the alert then scrolls
  // itself into view)
  useEffect(() => {
    const ids = new Set(idsKey.split('\n'));
    return onAlertLink((id) => {
      if (ids.has(id)) setOpen(true);
    });
  }, [idsKey]);

  // Named for the most serious kind (a warning over a watch)
  const top = alerts.reduce((a, b) =>
    kindRank(b.event) < kindRank(a.event) ? b : a,
  );
  const active = alerts.filter((a) => !isAlertExpired(a, now));
  const last = (active.length ? active : alerts).reduce((a, b) =>
    b.endsEpoch > a.endsEpoch ? b : a,
  );
  const expired = active.length === 0;
  const until = expired ? formatAlertExpiry(last.endsEpoch) : alertUntil(last);
  const seen = new Set<string>();
  const repeated = new Set<string>();
  alerts.forEach(({ event }) => (seen.has(event) ? repeated : seen).add(event));

  return (
    <div className={`alert alert-group${expired ? ' expired' : ''}`}>
      <button
        type='button'
        className='alert-summary'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className='alert-text'>
          <span className='alert-event'>{top.event}</span>
          <span className='till'>
            {until} · {alerts.length} alerts
          </span>
        </span>
        <span className='alert-chevron' aria-hidden='true' />
      </button>
      {open && (
        <div className='alert-group__list'>
          {alerts.map((alert) => (
            <AlertItem
              key={alert.id}
              alert={alert}
              icon={null}
              now={now}
              showBackToTop={showBackToTop}
              showArea={repeated.has(alert.event)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Alerts by hazard, in list order: a Coastal Flood Warning, Watch and
 * Advisory are one */
export function byHazardOf(alerts: AlertInterface[]): AlertInterface[][] {
  const hazards = new Map<string, AlertInterface[]>();
  alerts.forEach((alert) => {
    const key = alertHazard(alert);
    hazards.set(key, [...(hazards.get(key) ?? []), alert]);
  });
  return [...hazards.values()];
}

/**
 * All the alerts as one line, "3 weather alerts · until Sat 6pm" (and, with
 * `named`, what they are: "Winter Storm Warning, High Wind Watch"); a tap
 * shows them
 */
export function AlertsBox({
  alerts,
  now,
  open,
  onToggle,
  named,
  showBackToTop,
  children,
}: {
  alerts: AlertInterface[];
  now: number;
  open: boolean;
  onToggle: () => void;
  named: boolean;
  showBackToTop: boolean;
  children: ReactNode;
}) {
  const active = alerts.filter((a) => !isAlertExpired(a, now));
  const last = (active.length ? active : alerts).reduce((a, b) =>
    b.endsEpoch > a.endsEpoch ? b : a,
  );
  // Each hazard by its most serious kind still in effect
  const names = byHazardOf(active.length ? active : alerts)
    .map(
      (group) =>
        group.reduce((a, b) => (kindRank(b.event) < kindRank(a.event) ? b : a))
          .event,
    )
    .join(', ');
  return (
    <div className='alert-details alert-warning'>
      <div className={`alert alert-group${active.length ? '' : ' expired'}`}>
        <button
          type='button'
          className='alert-summary'
          aria-expanded={open}
          onClick={onToggle}
        >
          <i className='wi wi-lightning alert-icon' aria-hidden='true' />
          <span className='alert-text'>
            <span className='alert-event'>{alerts.length} weather alerts</span>
            <span className='till'>
              {active.length
                ? alertUntil(last)
                : formatAlertExpiry(last.endsEpoch)}
            </span>
            {named && <span className='alert-area'>{names}</span>}
          </span>
          <span className='alert-chevron' aria-hidden='true' />
        </button>
        {open && <div className='alert-group__list'>{children}</div>}
      </div>
      {showBackToTop && <BackToTop />}
    </div>
  );
}

function AlertDetail({
  alertsById,
  allAlertIds,
  letterIds,
  now = Date.now(),
  backToTop: showBackToTop = false,
  groupAbove = Infinity,
  place,
  byHazard = false,
}: AlertDetailProps) {
  const alerts = (allAlertIds || [])
    .map((id) => alertsById?.[id])
    .filter((a): a is AlertInterface => !!a);
  const idsKey = alerts.map((a) => a.id).join('\n');
  const [groupOpen, setGroupOpen] = useState(() =>
    alerts.some((a) => hashIs(a.id)),
  );

  // A letter linking to an alert inside the closed group opens the group
  useEffect(() => {
    const ids = new Set(idsKey.split('\n'));
    return onAlertLink((id) => {
      if (ids.has(id)) setGroupOpen(true);
    });
  }, [idsKey]);

  if (!allAlertIds || alerts.length === 0) return null;

  if (byHazard) {
    // No letters: the grid marks a place with one bolt, not letters
    const rows = byHazardOf(alerts).map((group) =>
      group.length === 1 ? (
        <AlertItem
          key={group[0].id}
          alert={group[0]}
          icon={null}
          now={now}
          showBackToTop={showBackToTop}
          showArea={false}
          brief
        />
      ) : (
        <HazardRow
          key={group[0].id}
          alerts={group}
          now={now}
          showBackToTop={showBackToTop}
        />
      ),
    );
    if (alerts.length <= groupAbove) {
      return (
        <div className='alert-details alert-warning'>
          {rows}
          {showBackToTop && <BackToTop />}
        </div>
      );
    }
    // Only that there are alerts and until when; the rest one tap away
    return (
      <AlertsBox
        alerts={alerts}
        now={now}
        open={groupOpen}
        onToggle={() => setGroupOpen((v) => !v)}
        named={false}
        showBackToTop={showBackToTop}
      >
        {rows}
      </AlertsBox>
    );
  }

  const seen = new Set<string>();
  const repeated = new Set<string>();
  alerts.forEach(({ event }) => (seen.has(event) ? repeated : seen).add(event));
  const list = alerts.map((alert) => (
    <AlertItem
      key={alert.id}
      alert={alert}
      icon={getAlertIconFromAllAlerts(letterIds || allAlertIds, alert.id)}
      now={now}
      showBackToTop={showBackToTop}
      showArea={repeated.has(alert.event)}
      place={place}
    />
  ));
  if (alerts.length <= groupAbove) {
    return (
      <div className='alert-details alert-warning'>
        {list}
        {showBackToTop && <BackToTop />}
      </div>
    );
  }

  // Many alerts: one line that says what they are and until when
  return (
    <AlertsBox
      alerts={alerts}
      now={now}
      open={groupOpen}
      onToggle={() => setGroupOpen((v) => !v)}
      named
      showBackToTop={showBackToTop}
    >
      {list}
    </AlertsBox>
  );
}

export default AlertDetail;
// "alerts": [
//     {
//       "event": "Avalanche Warning",
//       "headline": "Avalanche Warning issued April 17 at 11:39AM PDT  by NWS Seattle",
//       "description": "...THE NORTHWEST AVALANCHE CENTER HAS ISSUED A SPECIAL AVALANCHE\nBULLETIN...\n* WHAT..UNIQUELY DANGEROUS AVALANCHE CONDITIONS ARE EXPECTED DUE TO\nPROLONGED HOT AND SUNNY WEATHER. LARGE AND DESTRUCTIVE WET\nAVALANCHES COULD OCCUR.\n* WHERE...THE OLYMPIC MOUNTAINS AND WASHINGTON CASCADES FROM THE\nCOLUMBIA RIVER TO THE CANADIAN BORDER.\n* WHEN...IN EFFECT THROUGH SUN 1830 PDT.\n* IMPACTS...MULTIPLE DAYS OF ABOVE FREEZING TEMPERATURES AND\nCONTINUED FORECASTED HOT AND SUNNY WEATHER MAY PRODUCE A NATURAL\nSPRING AVALANCHE CYCLE. THIS COULD INCLUDE WET, HEAVY, AND\nPOTENTIALLY DESTRUCTIVE SLIDES THAT CROSS COMMON ROUTES.\nADDITIONALLY, TRAVELERS MAY EASILY TRIGGER AVALANCHES ON ANY STEEP\nOPEN SLOPES.\n* PRECAUTIONARY/PREPAREDNESS ACTIONS...PAY ATTENTION TO THE SLOPES\nABOVE YOU. LIMIT ANY TIME YOU SPEND NEAR AND UNDERNEATH STEEP AND\nHANGING SNOW, ESPECIALLY DURING THE HEAT OF THE DAY.\nCONSULT WWW.NWAC.US OR WWW.AVALANCHE.ORG FOR FURTHER INFORMATION.\nADDITIONAL INFORMATION... THIS BULLETIN DOES NOT APPLY TO SKI\nAREAS WHERE AVALANCHE MITIGATION MEASURES ARE PERFORMED.\nSIMILAR AVALANCHE DANGER MAY EXIST AT LOCATIONS OUTSIDE THE\nCOVERAGE AREA OF THIS OR ANY AVALANCHE CENTER.",
//       "ends": "2021-04-18T18:30:00",
//       "endsEpoch": 1618795800,
//       "id": "NOAA-NWS-ALERTS-WA12619ABCAC9C.AvalancheWarning.12619AD89588WA.SEWSABSEW.48f14a084d383b4e2e16869bf8a0f678",
//       "language": "en",
//       "link": "https://alerts.weather.gov/cap/wwacapget.php?x=NOAA-NWS-ALERTS-WA12619ABCAC9C.AvalancheWarning.12619AD89588WA.SEWSABSEW.48f14a084d383b4e2e16869bf8a0f678"
//     }
//   ],
