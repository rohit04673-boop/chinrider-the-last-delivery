export const QUALITY_PRESETS = {
  low: {
    id: 'low',
    label: 'Low',
    pixelRatio: 1,
    shadows: false,
    shadowMapSize: 512,
    bloom: false,
    rainCount: 450,
    trafficCount: 12,
    pedestrianCount: 10,
    fogDensity: 0.0052
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    pixelRatio: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    bloom: false,
    rainCount: 800,
    trafficCount: 18,
    pedestrianCount: 16,
    fogDensity: 0.0044
  },
  high: {
    id: 'high',
    label: 'High',
    pixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    bloom: true,
    rainCount: 1200,
    trafficCount: 24,
    pedestrianCount: 20,
    fogDensity: 0.0038
  }
};

export function detectDefaultQuality() {
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 820;
  if (isMobile) return 'medium';
  return 'high';
}
