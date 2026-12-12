export type CarBodyStyle =
  | 'coupe'
  | 'muscle'
  | 'gt'
  | 'supercar'
  | 'hatchback'
  | 'hypercar'
  | 'interceptor'
  | 'tourer';

export interface CarSpec {
  id: string;
  fbxModelId: string;
  displayName: string;
  tagline: string;
  speed: number;
  acceleration: number;
  handling: number;
  braking: number;
  overall: number;
  classLetter: 'S' | 'A' | 'B' | 'C';
  unlockCost: number;
  bodyStyle: CarBodyStyle;
  primaryColor: string;
  accentColor: string;
  rimColor: string;
  caliperColor: string;
  spoilerStyle: 'wing' | 'lip' | 'none';
  hasRacingStripe?: boolean;
  metallicFinish?: number;
  roughnessFinish?: number;
  isCustomImport?: boolean;
  customSourceType?: 'file' | 'url';
  customSourceUrl?: string;
  customFormat?: 'glb' | 'gltf' | 'fbx';
}

export const DRIVER_NAMES = [
  'Krishna Patil',
  'Krutika Sonawne',
  'Girish Sonar',
  'Arti Shinde',
] as const;

export type CircuitWeather = 'day' | 'night' | 'overcast' | 'cyberpunk';
export type ControlScheme = 'auto' | 'touch' | 'keyboard';
export type RaceMode = 'quick' | 'trial' | 'circuit' | 'championship' | 'practice';

export interface RaceModeInfo {
  id: RaceMode;
  name: string;
  shortLabel: string;
  description: string;
  aiCount: number;
  defaultLaps: number;
}

export const RACE_MODE_LIST: RaceModeInfo[] = [
  {
    id: 'quick',
    name: 'Quick Race',
    shortLabel: 'Quick Race',
    description: '4-car grid race against competitive AI on any track.',
    aiCount: 3,
    defaultLaps: 3,
  },
  {
    id: 'circuit',
    name: 'Circuit Racing',
    shortLabel: 'Circuit',
    description: 'Official 4-lap city showdown with full championship points.',
    aiCount: 3,
    defaultLaps: 4,
  },
  {
    id: 'trial',
    name: 'Time Trial',
    shortLabel: 'Time Trial',
    description: 'Solo hot-lap attack to beat track and global lap records.',
    aiCount: 0,
    defaultLaps: 3,
  },
  {
    id: 'championship',
    name: 'AI Championship',
    shortLabel: 'Championship',
    description: '3-round series across Downtown, Cyberpunk City & Apex Speedway.',
    aiCount: 3,
    defaultLaps: 3,
  },
  {
    id: 'practice',
    name: 'Practice Mode',
    shortLabel: 'Practice',
    description: 'Free solo laps to master braking lines, corners, and nitro.',
    aiCount: 0,
    defaultLaps: 5,
  },
];

export const CHAMPIONSHIP_SERIES_MAPS = [
  'downtown_gp',
  'cyberpunk_city',
  'apex_highway',
] as const;

export const GARAGE_PAINT_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'Factory Spec', hex: '' },
  { name: 'Racing Red', hex: '#dc2626' },
  { name: 'Obsidian', hex: '#181c24' },
  { name: 'Cobalt Blue', hex: '#1d4ed8' },
  { name: 'Pearl White', hex: '#e5ecf4' },
  { name: 'Sunset Orange', hex: '#ea580c' },
  { name: 'Emerald GT', hex: '#059669' },
  { name: 'Cyber Cyan', hex: '#06b6d4' },
  { name: 'Champagne Gold', hex: '#ca8a04' },
];

export interface CustomMapSpec {
  id: string;
  name: string;
  description?: string;
  roadHalfWidth: number;
  points: Array<[number, number]>;
  defaultLaps?: number;
  hasWater?: boolean;
  isCyberpunk?: boolean;
  environmentAssetId?: string;
  environmentFormat?: 'glb' | 'gltf' | 'fbx';
  sourceType: 'json' | 'geojson' | 'gpx' | 'model3d' | 'url';
}

export interface MapSpec {
  id: string;
  name: string;
  subtitle: string;
  roadHalfWidth: number;
  points: Array<[number, number]>;
  hasWater?: boolean;
  isCyberpunk?: boolean;
  buildingDensity: number;
  defaultLaps: number;
}

export const BUILT_IN_MAPS: MapSpec[] = [
  {
    id: 'downtown_gp',
    name: 'Downtown Grand Prix',
    subtitle: 'Skyscraper avenue loop · wide hairpins & fast chicanes',
    roadHalfWidth: 9.6,
    hasWater: false,
    buildingDensity: 1.0,
    defaultLaps: 3,
    points: [
      [0, 130],
      [0, -45],
      [22, -155],
      [125, -195],
      [225, -140],
      [245, -18],
      [172, 55],
      [228, 152],
      [152, 225],
      [42, 205],
    ],
  },
  {
    id: 'cyberpunk_city',
    name: 'Cyberpunk City',
    subtitle: 'Neon megacity district · wet reflective asphalt, holo-arches & street chicanes',
    roadHalfWidth: 9.8,
    hasWater: false,
    isCyberpunk: true,
    buildingDensity: 1.0,
    defaultLaps: 4,
    points: [
      [0, 150],
      [0, -60],
      [38, -178],
      [152, -210],
      [255, -135],
      [215, -20],
      [282, 75],
      [238, 195],
      [118, 240],
      [28, 212],
    ],
  },
  {
    id: 'harbor_sprint',
    name: 'Coastal Harbor Circuit',
    subtitle: 'Oceanfront boulevard · sweeping bay curves & dockside straight',
    roadHalfWidth: 9.4,
    hasWater: true,
    buildingDensity: 0.72,
    defaultLaps: 3,
    points: [
      [-40, 140],
      [-45, -75],
      [35, -185],
      [175, -195],
      [260, -90],
      [210, 15],
      [275, 115],
      [200, 215],
      [75, 195],
      [15, 225],
    ],
  },
  {
    id: 'apex_highway',
    name: 'Apex Highway Speedway',
    subtitle: 'Twin high-speed expressway straights built for 250+ km/h runs',
    roadHalfWidth: 10.6,
    hasWater: false,
    buildingDensity: 0.85,
    defaultLaps: 4,
    points: [
      [-15, 180],
      [-15, -155],
      [55, -245],
      [195, -245],
      [265, -150],
      [265, 175],
      [195, 260],
      [55, 260],
    ],
  },
];

export function getBuiltInMap(id: string): MapSpec {
  return BUILT_IN_MAPS.find((m) => m.id === id) || BUILT_IN_MAPS[0];
}

function computeClass(overall: number): 'S' | 'A' | 'B' | 'C' {
  if (overall >= 91) return 'S';
  if (overall >= 87) return 'A';
  if (overall >= 80) return 'B';
  return 'C';
}

const RAW_CARS: Array<Omit<CarSpec, 'overall' | 'classLetter' | 'unlockCost'>> = [
  {
    id: 'Fury',
    fbxModelId: 'Fury',
    displayName: 'FURY',
    tagline: 'Balanced track coupe with crisp front-end turn-in',
    speed: 93,
    acceleration: 90,
    handling: 90,
    braking: 86,
    bodyStyle: 'coupe',
    primaryColor: '#e91515',
    accentColor: '#1a1f26',
    rimColor: '#dce3eb',
    caliperColor: '#f59e0b',
    spoilerStyle: 'wing',
  },
  {
    id: 'Diesel',
    fbxModelId: 'Diesel',
    displayName: 'DIESEL',
    tagline: 'Heavy V8 street muscle with late-braking stability',
    speed: 89,
    acceleration: 87,
    handling: 84,
    braking: 90,
    bodyStyle: 'muscle',
    primaryColor: '#353940',
    accentColor: '#e07a16',
    rimColor: '#b8c0c9',
    caliperColor: '#ef4444',
    spoilerStyle: 'lip',
  },
  {
    id: 'Lagoon',
    fbxModelId: 'Lagoon',
    displayName: 'LAGOON',
    tagline: 'Precision GT fastback built for sweeping corners',
    speed: 90,
    acceleration: 89,
    handling: 89,
    braking: 88,
    bodyStyle: 'gt',
    primaryColor: '#ff5a1f',
    accentColor: '#1e293b',
    rimColor: '#e2e8f0',
    caliperColor: '#22d3ee',
    spoilerStyle: 'lip',
  },
  {
    id: 'Zegato',
    fbxModelId: 'Zegato',
    displayName: 'ZEGATO',
    tagline: 'Mid-engine street supercar with razor-sharp apex grip',
    speed: 92,
    acceleration: 91,
    handling: 92,
    braking: 88,
    bodyStyle: 'supercar',
    primaryColor: '#d41c1c',
    accentColor: '#161a21',
    rimColor: '#242930',
    caliperColor: '#facc15',
    spoilerStyle: 'wing',
  },
  {
    id: 'Megan',
    fbxModelId: 'Megan',
    displayName: 'MEGAN',
    tagline: 'Agile city hatch with short-ratio acceleration and ABS',
    speed: 78,
    acceleration: 80,
    handling: 79,
    braking: 94,
    bodyStyle: 'hatchback',
    primaryColor: '#2d7f6e',
    accentColor: '#1f2937',
    rimColor: '#cbd5e1',
    caliperColor: '#ef4444',
    spoilerStyle: 'none',
  },
  {
    id: 'Thunder',
    fbxModelId: 'Thunder',
    displayName: 'THUNDER',
    tagline: 'High-downforce hyper coupe built for straight-line speed',
    speed: 95,
    acceleration: 94,
    handling: 88,
    braking: 86,
    bodyStyle: 'hypercar',
    primaryColor: '#454952',
    accentColor: '#eab308',
    rimColor: '#20242c',
    caliperColor: '#f59e0b',
    spoilerStyle: 'wing',
  },
  {
    id: 'Stranger',
    fbxModelId: 'Stranger',
    displayName: 'STRANGER',
    tagline: 'All-wheel street interceptor with zero weak sectors',
    speed: 90,
    acceleration: 89,
    handling: 90,
    braking: 89,
    bodyStyle: 'interceptor',
    primaryColor: '#4b5563',
    accentColor: '#f04419',
    rimColor: '#374151',
    caliperColor: '#ef4444',
    spoilerStyle: 'lip',
  },
  {
    id: 'Caravan',
    fbxModelId: 'Caravan',
    displayName: 'CARAVAN',
    tagline: 'Reinforced rally tourer with durable chassis balance',
    speed: 79,
    acceleration: 76,
    handling: 78,
    braking: 94,
    bodyStyle: 'tourer',
    primaryColor: '#d9d3c7',
    accentColor: '#b91c1c',
    rimColor: '#9ca3af',
    caliperColor: '#ef4444',
    spoilerStyle: 'none',
  },
  {
    id: 'ApexGTR',
    fbxModelId: 'Fury',
    displayName: 'APEX GT-R',
    tagline: 'Carbon widebody factory GT-R with forged gold wheels',
    speed: 96,
    acceleration: 95,
    handling: 94,
    braking: 91,
    bodyStyle: 'coupe',
    primaryColor: '#123e8a',
    accentColor: '#0f172a',
    rimColor: '#d4a338',
    caliperColor: '#ef4444',
    spoilerStyle: 'wing',
    hasRacingStripe: true,
    metallicFinish: 0.72,
    roughnessFinish: 0.16,
  },
  {
    id: 'ValkyrieRS',
    fbxModelId: 'Zegato',
    displayName: 'VALKYRIE RS',
    tagline: 'Le Mans endurance-spec aero chassis with ceramic brakes',
    speed: 97,
    acceleration: 95,
    handling: 96,
    braking: 93,
    bodyStyle: 'supercar',
    primaryColor: '#9ba5b4',
    accentColor: '#dc2626',
    rimColor: '#181c22',
    caliperColor: '#dc2626',
    spoilerStyle: 'wing',
    hasRacingStripe: true,
    metallicFinish: 0.85,
    roughnessFinish: 0.14,
  },
  {
    id: 'PhantomV12',
    fbxModelId: 'Thunder',
    displayName: 'PHANTOM V12',
    tagline: 'Twin-turbo V12 flagship hypercar in obsidian & gold',
    speed: 99,
    acceleration: 97,
    handling: 93,
    braking: 91,
    bodyStyle: 'hypercar',
    primaryColor: '#161b24',
    accentColor: '#d4a338',
    rimColor: '#d4a338',
    caliperColor: '#f59e0b',
    spoilerStyle: 'wing',
    hasRacingStripe: true,
    metallicFinish: 0.8,
    roughnessFinish: 0.12,
  },
  {
    id: 'SolarisEvo',
    fbxModelId: 'Stranger',
    displayName: 'SOLARIS EVO',
    tagline: 'Hybrid time-attack prototype with instant torque vectoring',
    speed: 96,
    acceleration: 98,
    handling: 96,
    braking: 94,
    bodyStyle: 'interceptor',
    primaryColor: '#e5ecf4',
    accentColor: '#ea580c',
    rimColor: '#1f2937',
    caliperColor: '#ea580c',
    spoilerStyle: 'wing',
    hasRacingStripe: true,
    metallicFinish: 0.55,
    roughnessFinish: 0.16,
  },
];

export const CAR_CATALOG: CarSpec[] = RAW_CARS.map((car, index) => {
  const overall = Math.round(
    (car.speed + car.acceleration + car.handling + car.braking) / 4,
  );
  return {
    ...car,
    overall,
    classLetter: computeClass(overall),
    unlockCost: index < 4 ? 0 : 400 + (index - 3) * 200,
  };
});

export function getAllCars(customCars: CarSpec[] = []): CarSpec[] {
  return [...CAR_CATALOG, ...customCars];
}

export function getCarSpec(index: number, customCars: CarSpec[] = []): CarSpec {
  const list = getAllCars(customCars);
  const clamped = Math.max(0, Math.min(list.length - 1, index));
  return list[clamped];
}

export function getEnginePowerHp(car: CarSpec, upgradeLevel = 0): number {
  const baseHp = Math.round(240 + (car.speed * 2.8 + car.acceleration * 2.1));
  return baseHp + Math.max(0, Math.min(5, upgradeLevel)) * 42;
}
