// AlertBody.tsx
// An opened alert's text: what, where and when first; impacts and
// precautions (mostly stock wording) one more tap away, behind "More". NWS
// text is ALL CAPS with "* WHAT..." sections; WSDOT pass reports are plain
// sentences. One alert for several areas (features/forecast/groupAlerts)
// says what every area says alike once, then a short section per area.

import { useState, type ReactNode } from 'react';
import type {
  AlertAreaPart,
  AlertInterface,
} from '../../../interfaces/AlertInterface';
import { isPassAlertId } from '../../../features/forecast/passAlerts';
import {
  alertArea,
  parseAlertDescription,
  sentenceCase,
  toTitleCase,
  type ParsedAlertSection,
} from '../../../utils/parseAlertDescription';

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

/** Text that isn't in NWS's "* WHAT..." form: its lines as sentences */
function PlainText({ description }: { description: string | undefined }) {
  const text = (description || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (/[.!?]$/.test(line) ? line : `${line}.`))
    .join(' ');
  return <div className='details'>{sentenceCase(text)}</div>;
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

/** One alert, one text */
export function AlertBody({ alert }: { alert: AlertInterface }) {
  // WSDOT pass reports (features/forecast/passAlerts) are already plain
  // sentences, one per line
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
      </div>
    </div>
  );
}

const sameSection = (a: ParsedAlertSection, b: ParsedAlertSection) =>
  a.label === b.label && a.content === b.content;

const sameSections = (a: ParsedAlertSection[], b: ParsedAlertSection[]) =>
  JSON.stringify(a) === JSON.stringify(b);

/** One alert for several areas: a short section per area, then "More" */
export function AreasBody({ areas }: { areas: AlertAreaPart[] }) {
  const parts = areas.map((area, i) => {
    const name = alertArea(area.description) ?? `Area ${i + 1}`;
    return { area, name, text: splitText(area.description) };
  });
  // What every area says alike (often what and when): once, above them
  const shared =
    parts[0].text?.main.filter(
      (sec) =>
        sec.label !== 'WHERE' &&
        parts.every((p) => p.text?.main.some((o) => sameSection(o, sec))),
    ) ?? [];
  const isShared = (sec: ParsedAlertSection) =>
    shared.some((o) => sameSection(o, sec));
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
    </div>
  );
}
