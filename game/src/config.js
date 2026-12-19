// Sky Courier tuning: one place for every number the flight model, the
// missions and the renderer share, so a balance pass touches only this file.

export const WORLD = {
  seaLevel: 0,            // metres; the cloud-sea surface
  ceiling: 420,           // soft ceiling where the little engine gives up
  islandCount: 14,
  worldRadius: 2600,      // islands live inside this disc
};

export const PLANE = {
  maxSpeed: 88,           // m/s at full throttle, level
  cruiseSpeed: 46,
  stallSpeed: 21,         // below this the nose drops and lift fades
  rotateSpeed: 27,        // lift-off speed on the runway
  turnRate: 0.85,         // rad/s at full bank, scaled by speed
  maxBank: 1.05,          // radians of visual roll
  pitchRate: 0.62,        // rad/s of climb/dive command
  maxPitch: 0.52,
  climbRate: 26,          // m/s vertical at full pitch and speed
  gravitySink: 9.5,       // m/s sink when stalled or engine-off
  boostMult: 1.45,
  fuelSeconds: 150,       // a full tank at cruise throttle
  boostFuelMult: 2.6,
  hull: 100,
};

export const MISSIONS = [
  { name: 'Route 1 · First Post', rings: 4, drops: 1, par: 95 },
  { name: 'Route 2 · Lantern Run', rings: 5, drops: 2, par: 120 },
  { name: 'Route 3 · The Long Dusk', rings: 6, drops: 2, par: 150 },
];

export const SCORE = {
  ring: 300,
  ringCenterBonus: 200,
  dropBullseye: 600,
  dropHit: 350,
  landing: 500,
  smoothLanding: 300,
  comboStep: 0.25,        // each chained success adds 25% up to x3
  comboMax: 3,
};

export const COLORS = {
  skyTop: '#2b1b4d',
  skyMid: '#7a3b69',
  skyLow: '#e8763f',
  sun: '#ffd98a',
  sea: '#3d2a5e',
  seaLight: '#6b4a8f',
  islandTop: '#4e9a5f',
  islandTopLit: '#7cc46a',
  islandRock: '#6e4a3a',
  islandRockDark: '#4a2f28',
  ring: '#ffcf4d',
  ringNext: '#ffe98a',
  pad: '#4dd8ff',
  hud: '#ffe9b8',
  hudDim: 'rgba(255,233,184,0.55)',
  panel: 'rgba(24,14,44,0.62)',
  danger: '#ff6b5e',
  good: '#8dff9a',
};
