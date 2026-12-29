// Shared city coordinate system (Gurugram + Jaipur inspired grid)
// Road centers sit at -160, -80, 0, +80, +160 on both X and Z axes.
// Playable boundary is roughly -205 to +205.

export const ROAD_COORDS = [-160, -80, 0, 80, 160];
export const ROAD_WIDTH = 16; // 2 lanes each direction + shoulder markings
export const SIDEWALK_WIDTH = 4.2;
export const WORLD_LIMIT = 192;

export const LANDMARKS = {
  hub: {
    id: 'hub',
    name: 'ChinRider Dispatch Hub',
    district: 'Cyber Plaza',
    x: 0,
    z: 148,
    heading: 0 // facing -Z
  },
  royalBiryani: {
    id: 'royalBiryani',
    name: 'Royal Biryani House',
    district: 'MG Road',
    x: 8,
    z: 36,
    pickupX: 4.5,
    pickupZ: 36,
    facing: -1
  },
  skylineResidences: {
    id: 'skylineResidences',
    name: 'Skyline Residences',
    district: 'Sector 28',
    x: 80,
    z: -42,
    pickupX: 84.5,
    pickupZ: -42,
    facing: 1
  },
  jaipurSpice: {
    id: 'jaipurSpice',
    name: 'Jaipur Spice Kitchen',
    district: 'Pink Bazaar',
    x: -80,
    z: -38,
    pickupX: -75.5,
    pickupZ: -38,
    facing: -1
  },
  techParkB: {
    id: 'techParkB',
    name: 'TechPark Tower B',
    district: 'Cyber City',
    x: 0,
    z: -116,
    pickupX: 4.5,
    pickupZ: -116,
    facing: 1
  },
  oldBazaarTandoor: {
    id: 'oldBazaarTandoor',
    name: 'Old Bazaar Tandoor',
    district: 'Hawa Chowk',
    x: -80,
    z: 42,
    pickupX: -84.5,
    pickupZ: 42,
    facing: 1
  },
  horizonViewpoint: {
    id: 'horizonViewpoint',
    name: 'Horizon Viewpoint',
    district: 'Skyline Ridge',
    x: 0,
    z: -160,
    pickupX: 0,
    pickupZ: -162,
    facing: 0
  }
};

export function isOnRoad(x, z) {
  const half = ROAD_WIDTH * 0.5 + 0.6;
  for (let i = 0; i < ROAD_COORDS.length; i++) {
    if (Math.abs(x - ROAD_COORDS[i]) <= half) return true;
    if (Math.abs(z - ROAD_COORDS[i]) <= half) return true;
  }
  return false;
}
