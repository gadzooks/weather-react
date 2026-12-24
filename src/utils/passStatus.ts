// passStatus.ts
// The one place that reads a WSDOT pass report and decides what it means
// for a driver. WSDOT gives free text, so this goes by phrases:
//   seasonal  closed for the season / winter, or reports ended: muted, no alert
//   closed    closed now (not seasonal): an alert
//   chains    chains required for cars: an alert, red. Read clause by
//             clause: "Chains required on vehicles over 10,000 GVW" (trucks,
//             towing, oversize) doesn't count. "except all wheel drive"
//             (AWD, 4WD) adds a note: "except AWD/4WD".
//   traction  traction tires required or advised: red words, no alert
//   clear     no restrictions: green
//   open      any other restriction text, shown as WSDOT wrote it (red
//             words, no alert)

import { format } from 'fecha';
import type { PassCondition } from '../interfaces/PassConditionInterface';
import { PASS_USUAL_REOPENING } from '../model/passes';

export type PassLevel =
  'seasonal' | 'closed' | 'chains' | 'traction' | 'clear' | 'open';

export interface PassStatus {
  level: PassLevel;
  /** Short words for the line, e.g. "Chains required", "Closed for winter" */
  label: string;
  /** Who the label leaves out, e.g. "except AWD/4WD" (chains only) */
  note?: string;
  /** Closed or chains: shown as an alert */
  isAlert: boolean;
}

const SEASONAL =
  /closed for the (season|winter)|closed for winter|reports have ended/i;
const CLOSED = /\bclosed\b/i;
// "Chains required", "Chains are required on all vehicles except AWD",
// "Chain required"; any case or spacing
const CHAINS = /\bchains?\s+(?:are\s+)?required\b/i;
// A chains clause that only applies to trucks, trailers or oversize loads
const NOT_FOR_CARS =
  /vehicles\s+over|over\s+10,?000|\bgvw\b|gross\s+vehicle|commercial|oversize|towing|trailers?\b|trucks?\b/i;
const TRACTION = /traction tires (required|advised)/i;
// "except all wheel drive", "except AWD", "except 4WD / four-wheel drive".
// WSDOT counts a 4WD in four-wheel drive as all-wheel drive here, so either
// wording reads "except AWD/4WD".
const EXCEPT_AWD =
  /\bexcept\b.*(?:\ball[\s-]*wheel[\s-]*drive\b|\bawd\b|\bfour[\s-]*wheel[\s-]*drive\b|\b4\s*wd\b|\b4x4\b)/i;
export const EXCEPT_AWD_NOTE = 'except AWD/4WD';

/** The restriction texts, joined, without "No restrictions" */
function restrictionText(pass: PassCondition): string {
  return pass.restrictions
    .map((r) => r.text)
    .filter((t) => !/^no restrictions\.?$/i.test(t))
    .join(' ');
}

/** The clauses of one restriction text that require chains on cars
 * ("Traction tires required, chains required on vehicles over 10,000 GVW" is
 * trucks only). Splits on . ; and ", " but not the comma in "10,000"; an
 * "except …" clause right after one ("Chains required, except AWD") stays
 * with it. */
function carChainClauses(text: string): string[] {
  const clauses = text.split(/[.;]|,\s/);
  return clauses
    .map((clause, i) =>
      /^\s*except\b/i.test(clauses[i + 1] ?? '')
        ? `${clause} ${clauses[i + 1]}`
        : clause,
    )
    .filter((clause) => CHAINS.test(clause) && !NOT_FOR_CARS.test(clause));
}

/** Chains required for cars in any clause */
export function chainsForCars(text: string): boolean {
  return carChainClauses(text).length > 0;
}

/** Every chains-for-cars clause, in every direction, lets AWD/4WD through */
function chainsExceptAwd(pass: PassCondition): boolean {
  const clauses = pass.restrictions.flatMap((r) => carChainClauses(r.text));
  return clauses.length > 0 && clauses.every((c) => EXCEPT_AWD.test(c));
}

export function passStatus(pass: PassCondition): PassStatus {
  const restrictions = restrictionText(pass);
  const all = `${pass.roadCondition} ${restrictions}`;

  if (SEASONAL.test(all)) {
    const label = /reports have ended/i.test(all)
      ? 'No reports this season'
      : 'Closed for winter';
    return { level: 'seasonal', label, isAlert: false };
  }
  // Closed now, in either direction (a restriction or the road condition)
  if (CLOSED.test(all)) {
    return { level: 'closed', label: 'Closed', isAlert: true };
  }
  if (pass.restrictions.some((r) => chainsForCars(r.text))) {
    return {
      level: 'chains',
      label: 'Chains required',
      ...(chainsExceptAwd(pass) && { note: EXCEPT_AWD_NOTE }),
      isAlert: true,
    };
  }
  const traction = TRACTION.exec(restrictions);
  if (traction) {
    const required = traction[1].toLowerCase() === 'required';
    return {
      level: 'traction',
      label: required ? 'Traction tires required' : 'Traction tires advised',
      isAlert: false,
    };
  }
  if (!restrictions) {
    return { level: 'clear', label: 'No restrictions', isAlert: false };
  }
  return {
    level: 'open',
    label: restrictions.replace(/\.$/, ''),
    isAlert: false,
  };
}

/** The status in a word or two, for the summary lines above the cameras:
 * "Open", "Traction advised", "Chains" (with the note, "Chains except
 * AWD/4WD"), "Closed", "Closed for winter". Any other restriction reads
 * "Restrictions": the report below has WSDOT's words. */
export function passShortLabel(status: PassStatus): string {
  switch (status.level) {
    case 'clear':
      return 'Open';
    case 'traction':
      return status.label.replace('Traction tires', 'Traction');
    case 'chains':
      return 'Chains';
    case 'open':
      return 'Restrictions';
    case 'seasonal':
      return status.label === 'Closed for winter' ? status.label : 'No reports';
    default:
      return status.label;
  }
}

/** "Stevens Pass US 2" → "Stevens Pass"; "Mt. Baker Hwy SR 542" → "Mt. Baker Hwy" */
export function passShortName(name: string): string {
  return name.replace(/\s+(I|US|SR)[- ]?\d+[A-Z]?$/i, '').trim() || name;
}

// "reopen on Friday, May 22", "scheduled to open May 22, 2027", "reopens
// May 3rd": an opening word, then a month and a day in the same sentence
const REOPEN_DATE =
  /\b(?:re)?open(?:s|ing)?\b[^.]*?\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?/i;
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const DAY_MS = 24 * 60 * 60 * 1000;
// A date this far back is next year's ("May 22" read in December)
const NEXT_YEAR_AFTER_DAYS = 120;

export interface PassReopening {
  /** "Opens Fri, May 22 · in 150 days", "Usually reopens in May · about 5
   * months away" */
  text: string;
  /** The two halves of text, for a line that breaks between them: "Opens
   * Fri, May 22 ·" and "in 150 days" (none when there is no countdown) */
  parts: [string] | [string, string];
  /** WSDOT named the date; otherwise it's the usual time of year */
  isKnown: boolean;
}

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (from: Date, to: Date) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);

/** The reopening date WSDOT wrote in the report, if any */
export function reopeningDate(text: string, now: Date): Date | null {
  const m = REOPEN_DATE.exec(text);
  if (!m) return null;
  const month = MONTHS.indexOf(m[1].toLowerCase());
  const day = Number(m[2]);
  const year = m[3] ? Number(m[3]) : now.getFullYear();
  let date = new Date(year, month, day);
  if (date.getMonth() !== month) return null; // "Feb 30"
  const ago = daysBetween(date, now);
  if (!m[3] && ago > NEXT_YEAR_AFTER_DAYS) {
    date = new Date(year + 1, month, day);
  } else if (ago > 0) {
    return null; // A date gone by: the report is out of date
  }
  return date;
}

/** Both halves, and the whole for text */
function reopening(
  isKnown: boolean,
  when: string,
  countdown?: string,
): PassReopening {
  return countdown
    ? {
        text: `${when} · ${countdown}`,
        parts: [`${when} ·`, countdown],
        isKnown,
      }
    : { text: when, parts: [when], isKnown };
}

function knownReopening(date: Date, now: Date): PassReopening {
  const days = daysBetween(now, date);
  if (days === 0) return reopening(true, 'Opens today');
  if (days === 1) return reopening(true, 'Opens tomorrow');
  return reopening(
    true,
    `Opens ${format(date, 'ddd, MMM D')}`,
    `in ${days} days`,
  );
}

function aboutHowLong(days: number): string {
  const months = Math.round(days / 30.4);
  if (months >= 2) return `about ${months} months away`;
  if (months === 1) return 'about a month away';
  return 'in the next few weeks';
}

/**
 * When a pass closed for winter opens again: the date if WSDOT wrote one,
 * else the usual time of year (model/passes PASS_USUAL_REOPENING) and roughly
 * how long until then. Null for passes that aren't closed for the season, and
 * once the usual time has passed with the pass still closed.
 */
export function passReopening(
  pass: PassCondition,
  now: Date = new Date(),
): PassReopening | null {
  if (passStatus(pass).level !== 'seasonal') return null;
  const all = [pass.roadCondition, ...pass.restrictions.map((r) => r.text)];
  const date = reopeningDate(all.join('. '), now);
  if (date) return knownReopening(date, now);

  const usual = PASS_USUAL_REOPENING[pass.id];
  if (!usual) return null;
  const month = usual.month - 1;
  let start = new Date(now.getFullYear(), month, usual.day ?? 1);
  // Autumn: the next spring's
  if (daysBetween(start, now) > NEXT_YEAR_AFTER_DAYS) {
    start = new Date(now.getFullYear() + 1, month, usual.day ?? 1);
  }
  const days = daysBetween(now, start);
  const when = `Usually reopens ${usual.label}`;
  if (days > 0) return reopening(false, when, aboutHowLong(days));
  // In the usual window: no countdown; past it, nothing to say
  return now.getMonth() === month ? reopening(false, when) : null;
}
