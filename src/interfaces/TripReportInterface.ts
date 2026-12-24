// TripReport interfaces for WTA trip reports

export interface TripReportAuthor {
  name: string;
  profileUrl: string;
}

export interface TripReport {
  id: string;
  title: string;
  date: string;
  trailName: string;
  region: string;
  subregion: string;
  author: TripReportAuthor;
  photoCount: number;
  thumbnailUrl: string | null;
  conditions: string[];
  helpfulCount: number;
  body: string;
  reportUrl: string;
  /**
   * The hikes under the report's "Trails Hiked" on WTA. Missing while the
   * Worker is still looking them up; [] when the report names none.
   */
  trails?: Trail[];
}

/** A WTA hike (the Worker reads it from the hike's page) */
export interface Trail {
  /** WTA hike slug: /go-hiking/hikes/<slug> */
  slug: string;
  name: string;
  /** Trailhead */
  lat: number;
  lon: number;
  /** WTA's "Highest Point" */
  topFt: number;
  /** WTA's "Elevation Gain" */
  gainFt: number;
  /** WTA's "Length", one way (not on every hike) */
  oneWayMi?: number;
  /**
   * The hike's route in OpenStreetMap and the open steep slopes above it,
   * from the Worker's nightly terrain job; only where the route was matched
   * with confidence
   */
  terrain?: TrailTerrain;
}

/** A slope's direction, as the terrain job gives it */
type Aspect = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface TrailTerrain {
  /** The route found, one way */
  lengthMi: number;
  /** Named trails it follows, longest first (at most 3) */
  along: string[];
  /**
   * Open steep slopes (30–55°, little forest) that could send an avalanche
   * onto the route. A model: it misses some, so none found never means safe.
   */
  exposure?: {
    exposedMi: number;
    exposedShare: number;
    /** Route length across such slopes */
    crossesMi: number;
    /** Their area, hectares, and by the way they face */
    startHa: number;
    startHaByAspect: Partial<Record<Aspect, number>>;
    /** Their elevation range, feet */
    startFt?: [number, number];
  };
}

export interface TripReportResponse {
  totalCount: number;
  page: number;
  pageSize: number;
  reports: TripReport[];
}
