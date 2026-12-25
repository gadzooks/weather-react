export interface AlertInterface {
  event: string;
  headline: string;
  description: string;
  ends: string;
  id: string;
  link: string;
  endsEpoch: number;
  /** When the alert takes effect; older API responses leave it out */
  onset?: string;
  onsetEpoch?: number;
  /**
   * Set when NWS issued this alert for several groups of zones, each with
   * its own text (features/forecast/groupAlerts): one entry per area. The
   * alert itself carries the first area's id, text and link.
   */
  areas?: AlertAreaPart[];
}

/** One area's copy of a grouped alert */
export interface AlertAreaPart {
  id: string;
  description: string;
  link: string;
  headline?: string;
  onset?: string;
  onsetEpoch?: number;
  /** Names of the locations this area's copy was attached to */
  locations: string[];
}

// "alerts": [
//     {
//       "event": "Avalanche Warning",
//       "headline": "Avalanche Warning issued April 17 at 11:39AM PDT  by NWS Seattle",
//       "description": "...THE NORTHWEST AVALANCHE CENTER HAS ISSUED A SPECIAL AVALANCHE\nBULLETIN...\n* WHAT..UNIQUELY DANGEROUS AVALANCHE CONDITIONS ARE EXPECTED DUE TO\nPROLONGED HOT AND SUNNY WEATHER. LARGE AND DESTRUCTIVE WET\nAVALANCHES COULD OCCUR.\n* WHERE...THE OLYMPIC MOUNTAINS AND WASHINGTON CASCADES FROM THE\nCOLUMBIA RIVER TO THE CANADIAN BORDER.\n* WHEN...IN EFFECT THROUGH SUN 1830 PDT.\n* IMPACTS...MULTIPLE DAYS OF ABOVE FREEZING TEMPERATURES AND\nCONTINUED FORECASTED HOT AND SUNNY WEATHER MAY PRODUCE A NATURAL\nSPRING AVALANCHE CYCLE. THIS COULD INCLUDE WET, HEAVY, AND\nPOTENTIALLY DESTRUCTIVE SLIDES THAT CROSS COMMON ROUTES.\nADDITIONALLY, TRAVELERS MAY EASILY TRIGGER AVALANCHES ON ANY STEEP\nOPEN SLOPES.\n* PRECAUTIONARY/PREPAREDNESS ACTIONS...PAY ATTENTION TO THE SLOPES\nABOVE YOU. LIMIT ANY TIME YOU SPEND NEAR AND UNDERNEATH STEEP AND\nHANGING SNOW, ESPECIALLY DURING THE HEAT OF THE DAY.\nCONSULT WWW.NWAC.US OR WWW.AVALANCHE.ORG FOR FURTHER INFORMATION.\nADDITIONAL INFORMATION... THIS BULLETIN DOES NOT APPLY TO SKI\nAREAS WHERE AVALANCHE MITIGATION MEASURES ARE PERFORMED.\nSIMILAR AVALANCHE DANGER MAY EXIST AT LOCATIONS OUTSIDE THE\nCOVERAGE AREA OF THIS OR ANY AVALANCHE CENTER.",
//       "ends": "2021-04-18T18:30:00",
//       "endsEpoch": 1618795800,
//       "id": "NOAA-NWS-ALERTS-WA12619ABCAC9C.AvalancheWarning.12619AD89588WA.SEWSABSEW.48f14a084d383b4e2e16869bf8a0f678",
//       "language": "en",
//       "link": "https://alerts.weather.gov/cap/wwacapget.php?x=NOAA-NWS-ALERTS-WA12619ABCAC9C.AvalancheWarning.12619AD89588WA.SEWSABSEW.48f14a084d383b4e2e16869bf8a0f678"
//     }
//   ],
