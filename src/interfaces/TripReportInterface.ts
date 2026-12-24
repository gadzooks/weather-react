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
}

export interface TripReportResponse {
  totalCount: number;
  page: number;
  pageSize: number;
  reports: TripReport[];
}
