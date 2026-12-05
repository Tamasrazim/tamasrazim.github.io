// Quality presets. Every option can be overridden through createMustardFieldScene(container, options).
export const QUALITY_PRESETS = {
  ultra: {
    pixelRatio: 2, antialias: true, shadowSize: 4096, plantCount: 42000,
    lod: [3.4, 11, 54], caps: [80, 420, 2200], soilCell: 0.08, canopyRings: 160, canopyAng: 512,
    clods: 4200, stones: 1300, grass: 2600, weeds: 60, twigs: 45, litter: 90, trees: 460, cloudLayers: 3,
  },
  high: {
    pixelRatio: 1.75, antialias: true, shadowSize: 2048, plantCount: 24000,
    lod: [3.0, 9.5, 36], caps: [70, 380, 1300], soilCell: 0.1, canopyRings: 130, canopyAng: 400,
    clods: 3000, stones: 900, grass: 1800, weeds: 45, twigs: 35, litter: 70, trees: 360, cloudLayers: 3,
  },
  medium: {
    pixelRatio: 1.25, antialias: true, shadowSize: 1024, plantCount: 11000,
    lod: [2.4, 7.5, 28], caps: [50, 300, 1000], soilCell: 0.14, canopyRings: 100, canopyAng: 320,
    clods: 1800, stones: 500, grass: 1000, weeds: 30, twigs: 24, litter: 40, trees: 220, cloudLayers: 2,
  },
  low: {
    pixelRatio: 1, antialias: false, shadowSize: 0, plantCount: 4800,
    lod: [1.8, 5.5, 20], caps: [40, 220, 700], soilCell: 0.2, canopyRings: 80, canopyAng: 240,
    clods: 800, stones: 250, grass: 400, weeds: 14, twigs: 12, litter: 20, trees: 120, cloudLayers: 1,
  },
};

export const DEFAULT_OPTIONS = {
  quality: 'high',
  plantCount: undefined,
  windStrength: 1,
  cameraMode: 'cinematic',
  seed: 7,
  autoStart: true,
  cinematicDuration: 150,
  hazeColor: '#c4d3e2',
};
