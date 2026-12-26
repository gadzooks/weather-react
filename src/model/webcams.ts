// Webcams per region, keyed by region name (the key in the API's
// regions.yml: snowqualmie_region, central_cascades, ...).
//
// `image` is the camera's live JPEG: WSDOT and NPS overwrite it every few
// minutes at the same URL, so a plain <img> shows the current view. The
// WSDOT list comes from the pass pages on wsdot.com
// (travel/real-time/mountainpasses/<pass>; names, mileposts and images in
// travel/real-time/service/api/Camera); NPS from each park's
// learn/photosmultimedia/webcams.htm. If a camera goes dark, find its new URL
// there.

import { toSlug } from '../utils/slug';

export interface Webcam {
  /** What the camera shows, e.g. "Snoqualmie Pass summit" */
  label: string;
  /** Live image URL */
  image: string;
  /** Page to open on tap (full size, the operator's page) */
  link: string;
  source: 'WSDOT' | 'NPS';
  /**
   * Set for big images (over ~1 MB), e.g. "2 MB": the card shows a button
   * with this size instead of loading the image on its own, to spare mobile
   * data.
   */
  tapToLoad?: string;
  /** Where along the road, e.g. "I-90, milepost 52" */
  place?: string;
  /**
   * Cameras with the same title here show as one carousel, in list order
   * (a pass road, west to east), instead of a card each.
   */
  carousel?: string;
  /** The carousel opens at this camera */
  start?: boolean;
}

const WSDOT_PASS = 'https://wsdot.com/travel/real-time/mountainpasses';

/** One pass's road cameras, west to east: [label, milepost, image file] */
function passCarousel(
  title: string,
  road: string,
  page: string,
  summit: string,
  cams: [label: string, milepost: number, file: string][],
): Webcam[] {
  return cams.map(([label, milepost, file]) => ({
    label,
    place: `${road}, milepost ${milepost}`,
    image: `https://images.wsdot.wa.gov/${file}.jpg`,
    link: `${WSDOT_PASS}/${page}`,
    source: 'WSDOT',
    carousel: title,
    start: label === summit,
  }));
}

const snoqualmie = passCarousel(
  'Snoqualmie Pass (I-90)',
  'I-90',
  'snoqualmie',
  'Snoqualmie Pass summit',
  [
    ['Tinkham Road', 45, 'sc/090VC04526'],
    ['Denny Creek', 47, 'sc/090VC04680'],
    ['Rockdale', 49, 'sc/090VC04938'],
    ['Franklin Falls', 51, 'sc/090VC05130'],
    ['Snoqualmie Pass summit', 52, 'sc/090VC05200'],
    ['East of the summit', 53, 'sc/090VC05347'],
    ['Hyak', 55, 'sc/090VC05517'],
    ['Old Keechelus snow shed', 58, 'sc/090VC05771'],
    ['Avalanche bridge', 58, 'sc/090vc05820'],
    ['Resort Creek', 60, 'sc/090VC05990'],
    ['Price Creek', 61, 'sc/090vc06112'],
    ['Stampede Pass', 62, 'sc/090VC06173'],
    ['Easton', 71, 'sc/090VC07060'],
    ['West Nelson', 73, 'sc/090VC07319'],
    ['Bullfrog', 80, 'rweather/Medium_bullfrog'],
    ['Cle Elum', 85, 'sc/090VC08460'],
    ['Indian John Hill', 89, 'sc/090VC08940'],
    ['Elk Heights', 92, 'sc/090VC09212'],
  ],
);

const stevens = passCarousel(
  'Stevens Pass (US 2)',
  'US 2',
  'stevens',
  'Stevens Pass summit',
  [
    ['Old Faithful avalanche zone', 62, 'nc/002vc06190'],
    ['Big Windy', 63, 'nc/002vc06300'],
    ['Stevens Pass ski lodge', 64, 'nc/002vc06430'],
    ['Stevens Pass summit', 65, 'nc/002vc06458'],
    ['Coles Corner, looking west', 85, 'nc/002vc08456'],
    ['Coles Corner, looking east', 85, 'nc/002vc08457'],
  ],
);

export const WEBCAMS_BY_REGION: Record<string, Webcam[]> = {
  snowqualmie_region: snoqualmie,
  central_cascades: [
    ...stevens,
    {
      label: 'Snoqualmie Pass summit (I-90)',
      image: 'https://images.wsdot.wa.gov/sc/090VC05200.jpg',
      link: `${WSDOT_PASS}/snoqualmie`,
      source: 'WSDOT',
    },
    {
      label: 'Blewett Pass summit (US 97)',
      image: 'https://images.wsdot.wa.gov/nc/097vc16375.jpg',
      link: `${WSDOT_PASS}/blewett`,
      source: 'WSDOT',
    },
  ],
  mt_rainier: [
    {
      label: 'Mount Rainier from Paradise',
      image: 'https://www.nps.gov/webcams-mora/mountain.jpg',
      link: 'https://www.nps.gov/mora/learn/photosmultimedia/webcams.htm',
      source: 'NPS',
    },
    {
      label: 'Longmire',
      image: 'https://www.nps.gov/webcams-mora/longmire.jpg',
      link: 'https://www.nps.gov/mora/learn/photosmultimedia/webcams.htm',
      source: 'NPS',
    },
    {
      label: 'White Pass summit (US 12)',
      image: 'https://images.wsdot.wa.gov/sc/012vc15095.jpg',
      link: `${WSDOT_PASS}/white`,
      source: 'WSDOT',
    },
  ],
  olympic_np: [
    {
      label: 'Hurricane Ridge, looking south',
      image: 'https://www.nps.gov/webcams-olym/southcam.jpg',
      link: 'https://www.nps.gov/olym/learn/photosmultimedia/hurricane-ridge-webcam.htm',
      source: 'NPS',
    },
    {
      label: 'Hurricane Ridge parking lot',
      image: 'https://www.nps.gov/webcams-olym/hrparkinglot.jpg',
      link: 'https://www.nps.gov/olym/learn/photosmultimedia/hurricane-ridge-webcam.htm',
      source: 'NPS',
      tapToLoad: '1 MB',
    },
  ],
  // WSDOT has no cameras on SR 20 between Marblemount and Winthrop
  north_cascades: [
    {
      label: 'Winthrop (SR 20)',
      image: 'https://images.wsdot.wa.gov/nc/020vc19255.jpg',
      link: `${WSDOT_PASS}/north-cascade-hwy`,
      source: 'WSDOT',
    },
    {
      label: 'North Cascades National Park',
      image:
        'https://www.nps.gov/featurecontent/ard/webcams/images/nocalarge.jpg',
      link: 'https://www.nps.gov/subjects/air/webcams.htm?site=noca',
      source: 'NPS',
      tapToLoad: '2 MB',
    },
  ],
};

/** The region's webcams, or [] when it has none */
export function regionWebcams(regionName: string | undefined): Webcam[] {
  return (regionName && WEBCAMS_BY_REGION[regionName]) || [];
}

/** The page with a region's cameras (RegionWebcamsPage) */
export const webcamsPath = (regionDescription: string) =>
  `/cams/${toSlug(regionDescription)}`;
