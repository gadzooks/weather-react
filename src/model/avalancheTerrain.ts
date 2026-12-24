// avalancheTerrain.ts
// Avalanche terrain on popular winter trails, by WTA hike slug (the
// /go-hiking/hikes/<slug> that trip reports link to). Neither WTA nor NWAC
// publishes this, so it is kept by hand, like model/passes.ts.
//
// Class: ATES (Avalanche Terrain Exposure Scale):
//   simple       low-angle or mostly forested; little exposure to paths
//   challenging  crosses or ends in well-defined avalanche paths
//   complex      multiple overlapping paths, or large steep open slopes
// A trail that crosses an avalanche path is at least challenging, even below
// every NWAC elevation band: utils/avalanche.ts then rates it by the lowest
// band, where those paths come from.
//
// Every entry needs a source beside it: a WTA hike page warning, an NWAC
// note, a published ATES rating, or a known avalanche path. Checked
// 2026-12-23. No source found yet (so not listed, and their reports use the
// wording for unknown terrain): mount-si, mailbox-peak, mount-pilchuck,
// gold-creek-pond, lake-serene.

export type Ates = 'simple' | 'challenging' | 'complex';

export interface AvalancheTerrain {
  ates: Ates;
  /** One short sentence, shown in the reasons */
  note: string;
}

export const ATES_LABEL: Record<Ates, string> = {
  simple: 'Simple',
  challenging: 'Challenging',
  complex: 'Complex',
};

export const AVALANCHE_TERRAIN: Record<string, AvalancheTerrain> = {
  // WTA hike page: "Before You Go: In winter the trail up Granite Mountain
  // crosses a large avalanche chute"; "in winter the way to the summit is
  // considerably more dangerous". WTA, "Avoid Avalanches: How to Know and
  // Where to Go" (/go-outside/seasonal-hikes/winter-destinations/...).
  'granite-mountain': {
    ates: 'complex',
    note: 'Crosses a large avalanche chute early on; steep open slopes to the summit',
  },
  // WTA hike page: "Before You Go: Multiple avalanche chutes cross this
  // trail"; "the steep terrain in the first part of the trail puts visitors
  // at high avalanche risk when snow is present".
  'snow-lake': {
    ates: 'complex',
    note: 'Several avalanche chutes cross the trail in its first part',
  },
  // WTA hike page: "In winter the trail to Source Lake crosses a large
  // avalanche chute early in the hike".
  'source-lake': {
    ates: 'challenging',
    note: 'Crosses a large avalanche chute early in the hike',
  },
  // WTA hike page: the caves are "snow caves under an avalanche chute";
  // people "killed here ... by avalanches in the spring". WTA "Avoid
  // Avalanches": "high risk in winter from avalanches off the mountain".
  'big-four-ice-caves': {
    ates: 'challenging',
    note: 'Ends under the avalanche chutes of Big Four Mountain',
  },
  // WTA hike page: "Franklin Falls has avalanche danger in the winter". WTA
  // "Avoid Avalanches": the falls are "at the base of an avalanche chute".
  'franklin-falls': {
    ates: 'challenging',
    note: 'The falls are at the base of an avalanche chute',
  },
  // WTA hike page: the winter route up the ridge "presents some avalanche
  // risk, as the terrain to the left is typically wind-loaded ... This area
  // has been known to slide".
  'mailbox-peak-old-trail': {
    ates: 'challenging',
    note: 'Wind-loaded slopes beside the upper ridge have slid',
  },
  // WTA "Avoid Avalanches": "it can be avalanche prone in winter". Hike page:
  // avalanches off Mount Pilchuck's north face above the lake.
  'lake-22-lake-twenty-two': {
    ates: 'challenging',
    note: "The lake sits under Mount Pilchuck's north face, which avalanches",
  },
  // WTA hike page (Heather Lake Snowshoe, same trailhead): "Avalanche
  // danger is present on this trail in winter". Modern Hiker and WTA trip
  // reports: slides off Pilchuck reach the loop around the lake.
  'heather-lake-mountain-loop': {
    ates: 'challenging',
    note: 'Slides off Mount Pilchuck reach the loop around the lake',
  },
  'heather-lake-snowshoe': {
    ates: 'challenging',
    note: 'Slides off Mount Pilchuck reach the loop around the lake',
  },
  // WTA "Avoid Avalanches": "this trail is lined with avalanche chutes".
  'iron-goat-trail': {
    ates: 'challenging',
    note: 'Lined with avalanche chutes',
  },
  // WTA trip report tripreport-1999072900: the PCT "crosses the winter
  // avalanche runout area from Kendall Peak"; trip_report.2009-12-20.5050947956
  // turned back at the first open traverse, below a recent slide.
  'kendall-katwalk': {
    ates: 'challenging',
    note: "Open traverses cross Kendall Peak's avalanche runouts",
  },
};
