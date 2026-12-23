// passStatus.ts
// The one place that reads a WSDOT pass report and decides what it means
// for a driver. WSDOT gives free text, so this goes by phrases:
//   seasonal  closed for the season / winter, or reports ended: muted, no alert
//   closed    closed now (not seasonal): an alert
//   chains    chains required for cars: an alert, red. Read clause by
//             clause: "Chains required on vehicles over 10,000 GVW" (trucks,
//             towing, oversize) doesn't count. "except all wheel drive"
//             (AWD, 4WD) adds a note: "except AWD/4WD".
//   traction  traction tires required or advised: plain text
//   clear     no restrictions: green
//   open      any other restriction text, shown as WSDOT wrote it

import type { PassCondition } from '../interfaces/PassConditionInterface';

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

/** "Stevens Pass US 2" → "Stevens Pass"; "Mt. Baker Hwy SR 542" → "Mt. Baker Hwy" */
export function passShortName(name: string): string {
  return name.replace(/\s+(I|US|SR)[- ]?\d+[A-Z]?$/i, '').trim() || name;
}
