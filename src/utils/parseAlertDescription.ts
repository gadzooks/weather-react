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
// all-caps text becomes a sentence.
function cleanSectionText(raw: string): string {
  const joined = raw
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ');

  if (!joined) return '';
  if (joined !== joined.toUpperCase()) return joined;
  const lower = joined.toLocaleLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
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
 * back in sentence case.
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
  if (text !== text.toUpperCase()) return text;
  const lower = text.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
