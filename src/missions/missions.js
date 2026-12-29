import { LANDMARKS } from '../world/cityData.js';

export const MISSIONS = [
  {
    id: 'CR-101',
    title: 'Royal Biryani Express',
    description: 'Pick up a hot family handi from Royal Biryani House and deliver it to Skyline Residences.',
    timeLimit: 95,
    rewardCoins: 250,
    rewardXp: 150,
    lighting: 'sunset',
    rain: false,
    pickup: {
      name: LANDMARKS.royalBiryani.name,
      district: LANDMARKS.royalBiryani.district,
      x: LANDMARKS.royalBiryani.pickupX,
      z: LANDMARKS.royalBiryani.pickupZ
    },
    dropoff: {
      name: LANDMARKS.skylineResidences.name,
      district: LANDMARKS.skylineResidences.district,
      x: LANDMARKS.skylineResidences.pickupX,
      z: LANDMARKS.skylineResidences.pickupZ
    }
  },
  {
    id: 'CR-204',
    title: 'Monsoon Rush Masala',
    description: 'Rain is rolling in over Pink Bazaar. Collect from Jaipur Spice Kitchen and reach TechPark Tower B.',
    timeLimit: 115,
    rewardCoins: 420,
    rewardXp: 260,
    lighting: 'evening',
    rain: true,
    pickup: {
      name: LANDMARKS.jaipurSpice.name,
      district: LANDMARKS.jaipurSpice.district,
      x: LANDMARKS.jaipurSpice.pickupX,
      z: LANDMARKS.jaipurSpice.pickupZ
    },
    dropoff: {
      name: LANDMARKS.techParkB.name,
      district: LANDMARKS.techParkB.district,
      x: LANDMARKS.techParkB.pickupX,
      z: LANDMARKS.techParkB.pickupZ
    }
  },
  {
    id: 'CR-309',
    title: 'The Last Delivery',
    description: 'One final night order from Old Bazaar Tandoor to Horizon Viewpoint overlooking the city.',
    timeLimit: 130,
    rewardCoins: 750,
    rewardXp: 500,
    lighting: 'night',
    rain: false,
    isFinal: true,
    pickup: {
      name: LANDMARKS.oldBazaarTandoor.name,
      district: LANDMARKS.oldBazaarTandoor.district,
      x: LANDMARKS.oldBazaarTandoor.pickupX,
      z: LANDMARKS.oldBazaarTandoor.pickupZ
    },
    dropoff: {
      name: LANDMARKS.horizonViewpoint.name,
      district: LANDMARKS.horizonViewpoint.district,
      x: LANDMARKS.horizonViewpoint.pickupX,
      z: LANDMARKS.horizonViewpoint.pickupZ
    }
  }
];
