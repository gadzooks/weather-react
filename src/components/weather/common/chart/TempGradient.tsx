// TempGradient.tsx
// Colour by temperature for an SVG chart: blue below freezing, then teal,
// gold and orange (no red: red means an alert). A gradient fixed to the
// temperature axis (userSpaceOnUse), so 32° is the same blue on every mark.
// The colours are CSS (chartColors.scss), so the light theme has its own.

const TEMP_STOPS = [0, 32, 50, 65, 80, 95];
const COLDEST = TEMP_STOPS[0];
const HOTTEST = TEMP_STOPS[TEMP_STOPS.length - 1];

interface TempGradientProps {
  id: string;
  /** The chart's temperature → y */
  y: (temp: number) => number;
}

function TempGradient({ id, y }: TempGradientProps) {
  return (
    <linearGradient
      id={id}
      gradientUnits='userSpaceOnUse'
      x1='0'
      x2='0'
      y1={y(HOTTEST)}
      y2={y(COLDEST)}
    >
      {[...TEMP_STOPS].reverse().map((t) => (
        <stop
          key={t}
          className={`chart-temp-stop--${t}`}
          offset={(HOTTEST - t) / (HOTTEST - COLDEST)}
        />
      ))}
    </linearGradient>
  );
}

export default TempGradient;
