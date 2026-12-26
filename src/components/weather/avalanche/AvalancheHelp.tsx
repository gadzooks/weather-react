// AvalancheHelp.tsx
// /avalanche-danger: how the avalanche line on a trip report is worked out,
// in plain words. Linked from that line's reasons and from the avalanche
// forecast. Static, so it works offline and needs no forecast (App renders
// it without the main one, like Near me). Keep it in step with
// utils/avalanche.ts rateHike; this page is where the explanation lives.

import { Link } from 'react-router-dom';
import Breadcrumbs, { placesCrumb } from '../common/Breadcrumbs';
import { useGoHome } from '../../../utils/useDayNavigation';
import { usePageTitle } from '../../../utils/usePageTitle';
import DangerChip from './DangerChip';
import './AvalancheHelp.scss';

export const AVALANCHE_HELP_PATH = '/avalanche-danger';

const SCALE: [number, string][] = [
  [1, 'Generally safe. Watch for unstable snow on isolated features.'],
  [2, 'Heightened danger on specific features. Evaluate snow and terrain.'],
  [
    3,
    'Dangerous. Careful snowpack evaluation, cautious route-finding and conservative decisions.',
  ],
  [4, 'Very dangerous. Travel in avalanche terrain not recommended.'],
  [5, 'Avoid all avalanche terrain.'],
];

export function AvalancheHelp() {
  usePageTitle(['Avalanche danger on a hike']);
  const goHome = useGoHome();
  return (
    <article className='avalanche-help'>
      <Breadcrumbs compact items={[placesCrumb(goHome)]} />
      <h1>How we rate avalanche danger on a hike</h1>
      <p className='avalanche-help__lead'>
        Think of a mountain as a three-storey building. Every day the Northwest
        Avalanche Center (NWAC) gives each storey a danger number from 1 to 5.
        We work out which storeys your hike visits and show the worst number
        among them.
      </p>

      <h2>Use at your own risk</h2>
      <p>
        This is for information and fun only, not a safety tool. It is our own
        reading of NWAC’s forecast and of map data, worked out by a computer,
        and it can be wrong, out of date or miss things. It is no substitute for
        NWAC’s full forecast, avalanche training and what you see on the day.
        You decide where to go, and we accept no liability for any loss, damage
        or injury from using it.
      </p>

      <ol className='avalanche-help__steps'>
        <li>
          <h2>Which hike?</h2>
          <p>
            A trip report names the trails it covers. We read each trail’s page
            on WTA for three facts: where the trailhead is, how high the trail
            goes and how much it climbs. Each trail is looked up once and
            remembered. The reports show first; while this loads, a card says
            “Checking avalanche danger…”.
          </p>
        </li>
        <li>
          <h2>Which mountain area?</h2>
          <p>
            NWAC splits the Cascades and Olympics into zones, each a shape on a
            map, and forecasts each one on its own. We find the zone the
            trailhead sits in, say Snoqualmie Pass. “West Slopes” and “East
            Slopes” in a zone’s name mean the side of the Cascade crest: the
            west gets wetter, heavier snow, the east drier and colder. The zone
            takes care of that. No zone (a city, the coast) means no line.
          </p>
        </li>
        <li>
          <h2>How high do you go?</h2>
          <p>
            The top is the trail’s highest point. The bottom is the top minus
            the climb. Mount Si: 3,900 − 3,150 = about 750 ft at the trailhead.
            That bottom is an estimate, and the reasons say so.
          </p>
        </li>
        <li>
          <h2>Which storeys does that reach?</h2>
          <p>
            Each zone sets its own heights for the three storeys (NWAC’s
            elevation bands: below, near and above treeline). At Snoqualmie the
            lowest runs from about 2,500 to 4,500 ft, so Mount Si (750 to 3,900
            ft) reaches only that one.
          </p>
        </li>
        <li>
          <h2>The worst number on those storeys</h2>
          <p>
            That is the coloured chip on the card. If a higher storey is more
            dangerous but your hike doesn’t get there, the reasons say so (“4
            High in the upper band, out of reach”).
          </p>
        </li>
        <li>
          <h2>Which way the slopes face</h2>
          <p>
            Snow on a north slope can behave very differently from snow on a
            south slope. NWAC’s danger number covers a whole storey, whichever
            way a slope faces. The direction shows up in its avalanche problems:
            “wind slab, likely, on N–E slopes”. We keep only the problems on the
            storeys your hike reaches and list their slopes in the reasons.
          </p>
          <p>
            WTA doesn’t say which way a trail’s slopes face, so for many hikes
            we work it out from maps. We find the trail in OpenStreetMap, then
            look for slopes above it that are steep enough to slide (about 30°
            to 55°) and open (few trees), using elevation maps and the US Forest
            Service’s tree cover map. Only slopes big enough, and placed so that
            a slide could run down onto the trail, count. The reasons then say
            which way they face (“open steep E–SW slopes rise above this
            route”), and a problem on slopes facing those ways says so too.
          </p>
          <p>
            This is a map estimate. It can miss slopes: a narrow gully, thin
            trees that don’t hold snow, a slope the maps get wrong. So when it
            finds nothing it says nothing, and it never makes a hike look safer.
            It doesn’t change the danger number either. Some hikes aren’t
            matched to a trail with confidence, and get no slopes line. Look at
            the map yourself and check whether your route crosses or sits under
            slopes facing the problem’s directions.
          </p>
        </li>
        <li>
          <h2>Which day?</h2>
          <p>
            NWAC’s forecast day runs from 6 pm to 6 pm, so in the evening the
            line is about tomorrow. If the next day’s number is different, the
            reasons add it. A forecast that has run out says so.
          </p>
        </li>
      </ol>

      <h2>Slopes, not the trail</h2>
      <p>
        The number is for steep, open slopes at those heights, not the path
        itself. Mount Si’s trail is mostly in forest, so the line says “on steep
        open slopes up to 3,900 ft”, not “on the trail”. Some trails are known
        to cross or sit under avalanche paths. For those we keep a terrain class
        from a published source (Simple, Challenging or Complex, the ATES scale)
        and add it to the line. A few of them, like Big Four Ice Caves, start
        and end below every storey but sit right under slide paths: they still
        get a line, “where avalanche paths cross the trail”, using the lowest
        storey’s number.
      </p>

      <h2>When there is no line</h2>
      <ul>
        <li>Out of season: NWAC isn’t forecasting.</li>
        <li>
          The hike stays below every storey, and isn’t one of those trails.
        </li>
        <li>The trailhead is outside every zone.</li>
        <li>
          NWAC gives no rating that day (often the Olympics): the card says “No
          avalanche rating”.
        </li>
      </ul>

      <h2>Where the data comes from</h2>
      <ul className='avalanche-help__sources'>
        <li>
          Danger, problems and zones: the{' '}
          <a href='https://nwac.us/' target='_blank' rel='noopener noreferrer'>
            Northwest Avalanche Center
          </a>
          .
        </li>
        <li>Trails, heights and the hike a report names: WTA’s hike pages.</li>
        <li>
          Trail lines: map data ©{' '}
          <a
            href='https://www.openstreetmap.org/copyright'
            target='_blank'
            rel='noopener noreferrer'
          >
            OpenStreetMap contributors
          </a>
          .
        </li>
        <li>
          Tree cover: USDA Forest Service, Tree Canopy Cover (CC BY 4.0).
          Elevation: USGS, through AWS Terrain Tiles.
        </li>
      </ul>

      <h2>The danger scale</h2>
      <ul className='avalanche-help__scale'>
        {SCALE.map(([level, words]) => (
          <li key={level}>
            <DangerChip level={level} /> <span>{words}</span>
          </li>
        ))}
      </ul>

      <p className='avalanche-help__note'>
        This is a guide to where to look, not a decision. Read NWAC’s full
        forecast before you go:{' '}
        <a href='https://nwac.us/' target='_blank' rel='noopener noreferrer'>
          nwac.us ›
        </a>
      </p>
      <p className='avalanche-help__note'>
        <Link to='/'>Back to Places</Link>
      </p>
    </article>
  );
}

export default AvalancheHelp;
