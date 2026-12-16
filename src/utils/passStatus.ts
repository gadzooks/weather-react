// passStatus.ts
// The one place that reads a WSDOT pass report and decides what it means
// for a driver. WSDOT gives free text, so this goes by phrases:
//   seasonal  closed for the season / winter, or reports ended: muted, no alert
//   closed    closed now (not seasonal): an alert
//   chains    chains required for cars: an alert. "Chains required on
//             vehicles over 10,000 GVW" is for trucks only and doesn't count.
//   traction  traction tires required or advised: plain text
//   open      anything else

import type { PassCondition } from '../interfaces/PassConditionInterface';

export type PassLevel = 'seasonal' | 'closed' | 'chains' | 'traction' | 'open';

export interface PassStatus {
  level: PassLevel;
  /** Short words for the line, e.g. "Chains required", "Closed for winter" */
  label: string;
  /** Closed or chains: shown as an alert */
  isAlert: boolean;
}

const SEASONAL =
  /closed for the (season|winter)|closed for winter|reports have ended/i;
const CLOSED = /\bclosed\b/i;
// "Chains required" / "Chains are required on all vehicles", but not
// "Chains required on vehicles over 10,000 gross vehicle weight"
const CHAINS = /chains (?:are )?required(?! on vehicles over)/i;
const TRACTION = /traction tires (required|advised)/i;

/** The restriction texts, joined, without "No restrictions" */
function restrictionText(pass: PassCondition): string {
  return pass.restrictions
    .map((r) => r.text)
    .filter((t) => !/^no restrictions\.?$/i.test(t))
    .join(' ');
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
  if (CHAINS.test(restrictions)) {
    return { level: 'chains', label: 'Chains required', isAlert: true };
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
  return {
    level: 'open',
    label: restrictions ? restrictions.replace(/\.$/, '') : 'No restrictions',
    isAlert: false,
  };
}

/** "Stevens Pass US 2" → "Stevens Pass"; "Mt. Baker Hwy SR 542" → "Mt. Baker Hwy" */
export function passShortName(name: string): string {
  return name.replace(/\s+(I|US|SR)[- ]?\d+[A-Z]?$/i, '').trim() || name;
}
