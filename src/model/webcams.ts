// Webcams per region, keyed by region name (the key in the API's
// regions.yml: snowqualmie_region, central_cascades, ...).
//
// `image` is the camera's live JPEG: WSDOT and NPS overwrite it every few
// minutes at the same URL, so a plain <img> shows the current view. The
// WSDOT list comes from the pass pages on wsdot.com
// (travel/real-time/mountainpasses/<pass>); NPS from each park's
// learn/photosmultimedia/webcams.htm. If a camera goes dark, find its new URL
// there.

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
}

const WSDOT_PASS = 'https://wsdot.com/travel/real-time/mountainpasses';

const snoqualmie: Webcam[] = [
  {
    label: 'Snoqualmie Pass summit (I-90)',
    image: 'https://images.wsdot.wa.gov/sc/090VC05200.jpg',
    link: `${WSDOT_PASS}/snoqualmie`,
    source: 'WSDOT',
  },
  {
    label: 'Franklin Falls (I-90)',
    image: 'https://images.wsdot.wa.gov/sc/090VC05130.jpg',
    link: `${WSDOT_PASS}/snoqualmie`,
    source: 'WSDOT',
  },
  {
    label: 'Denny Creek (I-90)',
    image: 'https://images.wsdot.wa.gov/sc/090VC04680.jpg',
    link: `${WSDOT_PASS}/snoqualmie`,
    source: 'WSDOT',
  },
];

const stevens: Webcam[] = [
  {
    label: 'Stevens Pass summit (US 2)',
    image: 'https://images.wsdot.wa.gov/nc/002vc06458.jpg',
    link: `${WSDOT_PASS}/stevens`,
    source: 'WSDOT',
  },
  {
    label: 'Stevens Pass ski lodge (US 2)',
    image: 'https://images.wsdot.wa.gov/nc/002vc06430.jpg',
    link: `${WSDOT_PASS}/stevens`,
    source: 'WSDOT',
  },
];

export const WEBCAMS_BY_REGION: Record<string, Webcam[]> = {
  snowqualmie_region: snoqualmie,
  central_cascades: [
    ...stevens,
    snoqualmie[0],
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
