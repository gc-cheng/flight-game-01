// Lantern Courier: Sky Route — shared constants, palette and the three delivery routes.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const HORIZON_Y = 452;          // screen y of the horizon line at level flight
export const FOCAL = 620;              // projection focal length in pixels
export const WORLD_FLOOR = 0;          // sea of clouds altitude
export const WORLD_CEIL = 420;         // soft ceiling of the sky route
export const GATE_RADIUS = 26;         // ring radius in world units
export const NEAR_MISS_DIST = 15;      // island proximity that counts as a near miss

export const PALETTE = {
  skyTop: '#2e1a5e', skyMid: '#7b3f8c', skyLow: '#e8765a', skyGlow: '#ffc46b',
  sunCore: '#fff3d6', cloudSea: '#f7c8a0', cloudShade: '#c97b8e',
  islandTop: '#3f7d5a', islandTopLit: '#5da46b', islandRock: '#5b4468', islandRockDark: '#3c2c4c',
  pineDark: '#1f4d3a', pineLit: '#2e6b4a', trunk: '#4a3226',
  lanternPaper: '#ffd98a', lanternGlow: '#ffb347', lanternRed: '#e2483d',
  gateGold: '#ffcf5c', gateNext: '#7df0d4', gatePassed: '#8be28b',
  hudInk: '#fff6e3', hudDim: 'rgba(255,246,227,0.72)', hudPanel: 'rgba(24,12,48,0.55)',
  hudEdge: 'rgba(255,207,92,0.55)', danger: '#ff6b5e', good: '#8be28b',
};

// Each route is one delivery run: thread every lantern gate before the lamp oil runs dry.
export const ROUTES = [
  {
    name: 'Route I — Teahouse Post',
    blurb: 'Eight gates over the harbour islands. A gentle first delivery.',
    gates: 8, spacing: 340, gateAlt: [120, 210], gateSwing: 90,
    islands: 46, fuel: 100, parTime: 75, wind: 0, dusk: 0,
  },
  {
    name: 'Route II — Canyon Lanterns',
    blurb: 'Ten gates threaded between canyon spires. Mind the crosswind.',
    gates: 10, spacing: 320, gateAlt: [90, 260], gateSwing: 140,
    islands: 64, fuel: 92, parTime: 85, wind: 6, dusk: 0.45,
  },
  {
    name: 'Route III — The Night Mail',
    blurb: 'Twelve gates in the dark. Your lamp is the only light on the route.',
    gates: 12, spacing: 300, gateAlt: [80, 300], gateSwing: 180,
    islands: 78, fuel: 86, parTime: 95, wind: 10, dusk: 1,
  },
];

export const GRADES = [
  { min: 0.92, letter: 'S', word: 'Legendary courier' },
  { min: 0.78, letter: 'A', word: 'Master of the sky route' },
  { min: 0.62, letter: 'B', word: 'Trusted lantern hand' },
  { min: 0.45, letter: 'C', word: 'Route flown, parcel delivered' },
  { min: 0, letter: 'D', word: 'The parcel arrived. Mostly.' },
];
