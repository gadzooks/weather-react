// parseAlertDescription.ts
//
// Parses NWS-style alert descriptions that use the structured
// "* LABEL...content" format (WHAT, WHERE, WHEN, IMPACTS, etc.).
// Returns null for descriptions that don't match the format.

export interface ParsedAlertSection {
  label: string;
  content: string;
}

export interface ParsedAlertDescription {
  sections: ParsedAlertSection[];
}

// Matches "* LABEL..." or "* LABEL.." section headers.
// Labels are all-caps words (including slashes and spaces between words).
// Content runs until the next section header or end of string.
const SECTION_RE =
  /\*\s+([A-Z][A-Z\s/]*?)\.{2,}([\s\S]*?)(?=\n+\s*\*\s+[A-Z]|\s*$)/g;

// NWS used to write alerts in ALL CAPS; now it writes them in normal case.
// Keep normal case as written (place names, "Saturday", "I-90"); only
// all-caps text is lowered, keeping the capitals we can be sure of.
const DAY_MONTH_RE =
  /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)\b/g;
// Time zones, agencies and roads ("PST", "NWS", "I-90", "US-2", "SR-20")
const UPPER_RE =
  /\b(p[sd]t|m[sd]t|c[sd]t|e[sd]t|ak[sd]t|hst|utc|nws|noaa|wsdot|(?:i|us|sr)-\d+)\b/g;
const capitalize = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1);

/** All-caps text as sentences: "UNTIL 6 PM PST SATURDAY." → "Until 6 pm PST
 * Saturday."; text in normal case comes back as written */
export function sentenceCase(text: string): string {
  if (text !== text.toUpperCase()) return text;
  return text
    .toLocaleLowerCase()
    .replace(/(^|[.!?]\s+)([a-z])/g, (_, before, c) => before + c.toUpperCase())
    .replace(DAY_MONTH_RE, capitalize)
    .replace(UPPER_RE, (word) => word.toUpperCase());
}

// Words a place name keeps lower case ("Foothills and Valleys of Pierce")
const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
]);

/** An all-caps place name in title case: "CASCADES OF PIERCE AND LEWIS
 * COUNTIES" → "Cascades of Pierce and Lewis Counties" */
function placeCase(text: string): string {
  if (text !== text.toUpperCase()) return text;
  return text
    .toLocaleLowerCase()
    .replace(/[a-z][a-z']*/g, (word, at: number) =>
      at > 0 && SMALL_WORDS.has(word) ? word : capitalize(word),
    );
}

function cleanSectionText(raw: string): string {
  return sentenceCase(
    raw
      .trim()
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' '),
  );
}

export function toTitleCase(label: string): string {
  // Capitalize the first letter after start-of-string, a space, or a slash
  return label
    .toLowerCase()
    .replace(/(^|[\s/])([a-z])/g, (_, sep, char) => sep + char.toUpperCase());
}

export function parseAlertDescription(
  description: string,
): ParsedAlertDescription | null {
  if (!description) return null;

  const matches = [...description.matchAll(SECTION_RE)];

  if (matches.length < 2) return null;

  const sections: ParsedAlertSection[] = matches
    .map((match) => ({
      label: match[1].trim(),
      content: cleanSectionText(match[2]),
    }))
    .filter((s) => s.content.length > 0);

  if (sections.length < 2) return null;

  return { sections };
}

const AREA_MAX = 80;
const STATE_RE = /^In [A-Z][a-z]+(?: [A-Z][a-z]+)?, /;

/**
 * The alert's "* WHERE..." text, with its own capitals ("Foothills and
 * Valleys of Central King County"; no "zone", long lists cut short), or
 * null. NWS issues one alert per group of zones, so the same event can be
 * listed twice; this tells them apart. All-caps text (older alerts) comes
 * back in title case.
 */
export function alertArea(description: string | undefined): string | null {
  if (!description) return null;
  const where = [...description.matchAll(SECTION_RE)].find(
    (match) => match[1].trim() === 'WHERE',
  );
  let text = where?.[2]
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '')
    .replace(/ zones?$/i, '');
  if (!text) return null;
  // Older alerts are all caps: place names in title case
  text = placeCase(text);
  // Across a state line: "In Oregon, Northern Blue Mountains of Oregon. In
  // Washington, Northwest Blue Mountains" → the areas, without the states
  if (STATE_RE.test(text)) {
    text = text
      .split(/\.\s+(?=In )/)
      .map((part) => part.replace(STATE_RE, ''))
      .join('; ');
  }
  // A summary line, not the list: "Lowlands of …, and more" (the full list
  // is in the alert's details)
  const parts = text.split(', ');
  if (text.length > AREA_MAX && parts.length > 1) {
    text = `${parts[0]}, and more`;
  }
  return text;
}
