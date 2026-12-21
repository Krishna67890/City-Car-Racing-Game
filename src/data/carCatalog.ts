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

export type TrackEnvironment =
  | 'downtown_city'
  | 'coastal_highway'
  | 'mountain_racing'
  | 'desert_racing'
  | 'forest_racing'
  | 'night_city'
  | 'airport_circuit'
  | 'industrial_zone'
  | 'bridge_racing'
  | 'extreme_street'
  // 15 New Major Expansion Environments
  | 'mega_city'
  | 'sky_highway'
  | 'extreme_stunt_city'
  | 'tropical_island'
  | 'snow_mountain'
  | 'volcano_island'
  | 'desert_adventure'
  | 'forest_adventure'
  | 'futuristic_neon_city'
  | 'airport_racing'
  | 'industrial_racing'
  | 'ocean_bridge'
  | 'mega_stunt_arena'
  | 'night_highway'
  | 'grand_championship';

export type TrackDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Extreme' | 'Pro' | 'Championship';

export interface TrackFeatureConfig {
  ramps?: number;
  doubleRamps?: number;
  loops?: number;
  turboPads?: number;
  nitroPickups?: number;
  movingBarriers?: number;
  rotatingArms?: number;
  swingingHammers?: number;
  breakableCrates?: number;
  tunnels?: number;
  bumpyStrips?: boolean;
  waterCrossings?: boolean;
  skyRoad?: boolean;
  trafficObstacles?: number;
  zigZagZones?: number;
}

export interface TrackUnlockRule {
  type: 'free' | 'races' | 'stuntScore' | 'coins';
  value: number;
}

export interface EnvironmentMeta {
  id: TrackEnvironment;
  name: string;
  shortName: string;
  accentHex: string;
  defaultWeather: CircuitWeather;
  isExpansion?: boolean;
  isStuntFocus?: boolean;
}

export const ENVIRONMENT_LIST: EnvironmentMeta[] = [
  // Original 10 Environments (30 tracks preserved)
  { id: 'downtown_city', name: 'Downtown City', shortName: 'Downtown', accentHex: '#ef4444', defaultWeather: 'day' },
  { id: 'coastal_highway', name: 'Coastal Highway', shortName: 'Coastal', accentHex: '#0ea5e9', defaultWeather: 'day' },
  { id: 'mountain_racing', name: 'Mountain Racing', shortName: 'Mountain', accentHex: '#94a3b8', defaultWeather: 'overcast' },
  { id: 'desert_racing', name: 'Desert Racing', shortName: 'Desert', accentHex: '#f59e0b', defaultWeather: 'day' },
  { id: 'forest_racing', name: 'Forest Racing', shortName: 'Forest', accentHex: '#22c55e', defaultWeather: 'day' },
  { id: 'night_city', name: 'Night City', shortName: 'Night City', accentHex: '#06b6d4', defaultWeather: 'cyberpunk' },
  { id: 'airport_circuit', name: 'Airport Circuit', shortName: 'Airport', accentHex: '#cbd5e1', defaultWeather: 'day' },
  { id: 'industrial_zone', name: 'Industrial Zone', shortName: 'Industrial', accentHex: '#f97316', defaultWeather: 'overcast' },
  { id: 'bridge_racing', name: 'Bridge Racing', shortName: 'Bridge', accentHex: '#38bdf8', defaultWeather: 'day' },
  { id: 'extreme_street', name: 'Extreme Street Racing', shortName: 'Extreme', accentHex: '#e11d48', defaultWeather: 'night' },
  // 15 New Expansion Environments (30 new stunt & racing tracks)
  { id: 'mega_city', name: 'Mega City Racing', shortName: 'Mega City', accentHex: '#f43f5e', defaultWeather: 'day', isExpansion: true },
  { id: 'sky_highway', name: 'Sky Highway', shortName: 'Sky Hwy', accentHex: '#38bdf8', defaultWeather: 'day', isExpansion: true, isStuntFocus: true },
  { id: 'extreme_stunt_city', name: 'Extreme Stunt City', shortName: 'Stunt City', accentHex: '#f97316', defaultWeather: 'day', isExpansion: true, isStuntFocus: true },
  { id: 'tropical_island', name: 'Tropical Island', shortName: 'Tropical', accentHex: '#14b8a6', defaultWeather: 'day', isExpansion: true },
  { id: 'snow_mountain', name: 'Snow Mountain', shortName: 'Snow Mtn', accentHex: '#bae6fd', defaultWeather: 'overcast', isExpansion: true },
  { id: 'volcano_island', name: 'Volcano Island', shortName: 'Volcano', accentHex: '#ef4444', defaultWeather: 'night', isExpansion: true, isStuntFocus: true },
  { id: 'desert_adventure', name: 'Desert Adventure', shortName: 'Desert Adv', accentHex: '#fbbf24', defaultWeather: 'day', isExpansion: true, isStuntFocus: true },
  { id: 'forest_adventure', name: 'Forest Adventure', shortName: 'Forest Adv', accentHex: '#4ade80', defaultWeather: 'day', isExpansion: true },
  { id: 'futuristic_neon_city', name: 'Futuristic Neon City', shortName: 'Neon City', accentHex: '#22d3ee', defaultWeather: 'cyberpunk', isExpansion: true, isStuntFocus: true },
  { id: 'airport_racing', name: 'Airport Racing', shortName: 'Airfield', accentHex: '#e2e8f0', defaultWeather: 'day', isExpansion: true },
  { id: 'industrial_racing', name: 'Industrial Racing', shortName: 'Factory', accentHex: '#fb923c', defaultWeather: 'overcast', isExpansion: true },
  { id: 'ocean_bridge', name: 'Ocean Bridge Challenge', shortName: 'Ocean Brg', accentHex: '#0284c7', defaultWeather: 'day', isExpansion: true },
  { id: 'mega_stunt_arena', name: 'Mega Stunt Arena', shortName: 'Stunt Arena', accentHex: '#a855f7', defaultWeather: 'cyberpunk', isExpansion: true, isStuntFocus: true },
  { id: 'night_highway', name: 'Night Highway', shortName: 'Night Hwy', accentHex: '#818cf8', defaultWeather: 'night', isExpansion: true },
  { id: 'grand_championship', name: 'Grand Championship Circuit', shortName: 'Grand Prix', accentHex: '#eab308', defaultWeather: 'day', isExpansion: true },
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
  environment?: TrackEnvironment;
  environmentAssetId?: string;
  environmentFormat?: 'glb' | 'gltf' | 'fbx';
  features?: TrackFeatureConfig;
  sourceType: 'json' | 'geojson' | 'gpx' | 'model3d' | 'url';
}

export interface MapSpec {
  id: string;
  name: string;
  subtitle: string;
  environment: TrackEnvironment;
  difficulty: TrackDifficulty;
  roadHalfWidth: number;
  points: Array<[number, number]>;
  hasWater?: boolean;
  isCyberpunk?: boolean;
  defaultWeather?: CircuitWeather;
  buildingDensity: number;
  defaultLaps: number;
  features?: TrackFeatureConfig;
  unlockRule?: TrackUnlockRule;
  coinCost?: number;
}

const RAW_BUILT_IN_MAPS: MapSpec[] = [
  // 1. Downtown City (3 tracks)
  {
    id: 'downtown_gp',
    name: 'Downtown Grand Prix',
    subtitle: 'Skyscraper avenue loop · wide hairpins & fast chicanes',
    environment: 'downtown_city',
    difficulty: 'Easy',
    roadHalfWidth: 9.6,
    hasWater: false,
    buildingDensity: 1.0,
    defaultLaps: 3,
    points: [
      [0, 130], [0, -45], [22, -155], [125, -195], [225, -140],
      [245, -18], [172, 55], [228, 152], [152, 225], [42, 205],
    ],
  },
  {
    id: 'downtown_plaza',
    name: 'Metro Plaza Sprint',
    subtitle: 'Technical inner-city ring through financial towers',
    environment: 'downtown_city',
    difficulty: 'Medium',
    roadHalfWidth: 9.2,
    buildingDensity: 1.0,
    defaultLaps: 3,
    points: [
      [-10, 165], [-10, 10], [-65, -75], [-20, -185], [115, -205],
      [205, -135], [190, -25], [250, 70], [195, 195], [85, 225],
    ],
  },
  {
    id: 'apex_highway',
    name: 'Apex Highway Speedway',
    subtitle: 'Twin high-speed expressway straights built for 250+ km/h runs',
    environment: 'downtown_city',
    difficulty: 'Easy',
    roadHalfWidth: 10.6,
    hasWater: false,
    buildingDensity: 0.85,
    defaultLaps: 4,
    points: [
      [-15, 180], [-15, -155], [55, -245], [195, -245],
      [265, -150], [265, 175], [195, 260], [55, 260],
    ],
  },

  // 2. Coastal Highway (3 tracks)
  {
    id: 'harbor_sprint',
    name: 'Coastal Harbor Circuit',
    subtitle: 'Oceanfront boulevard · sweeping bay curves & dockside straight',
    environment: 'coastal_highway',
    difficulty: 'Easy',
    roadHalfWidth: 9.4,
    hasWater: true,
    buildingDensity: 0.55,
    defaultLaps: 3,
    points: [
      [-40, 140], [-45, -75], [35, -185], [175, -195], [260, -90],
      [210, 15], [275, 115], [200, 215], [75, 195], [15, 225],
    ],
  },
  {
    id: 'coastal_cliffs',
    name: 'Pacific Cliff Run',
    subtitle: 'Long shoreline sweepers along deep sea waters',
    environment: 'coastal_highway',
    difficulty: 'Medium',
    roadHalfWidth: 9.8,
    hasWater: true,
    buildingDensity: 0.4,
    defaultLaps: 3,
    points: [
      [0, 210], [-75, 115], [-95, -25], [-40, -155], [85, -230],
      [225, -180], [295, -60], [245, 70], [285, 175], [170, 260],
    ],
  },
  {
    id: 'coastal_marina',
    name: 'Sunset Marina Loop',
    subtitle: 'Fast boardwalk chicane and yacht bay hairpin',
    environment: 'coastal_highway',
    difficulty: 'Hard',
    roadHalfWidth: 9.2,
    hasWater: true,
    buildingDensity: 0.6,
    defaultLaps: 4,
    points: [
      [-30, 160], [-30, -25], [25, -120], [-25, -225], [95, -265],
      [215, -210], [235, -80], [165, 15], [250, 110], [190, 215], [65, 225],
    ],
  },

  // 3. Mountain Racing (3 tracks)
  {
    id: 'mountain_pass',
    name: 'Alpine Ridge Pass',
    subtitle: 'High-altitude switchbacks flanked by granite cliffs',
    environment: 'mountain_racing',
    difficulty: 'Hard',
    roadHalfWidth: 9.0,
    defaultWeather: 'overcast',
    buildingDensity: 0.35,
    defaultLaps: 3,
    points: [
      [0, 180], [-45, 65], [30, -40], [-65, -155], [25, -255],
      [155, -235], [225, -125], [150, -10], [235, 105], [165, 225],
    ],
  },
  {
    id: 'mountain_peak',
    name: 'Summit Hairpin GP',
    subtitle: 'Technical rock-cut corners demanding crisp braking',
    environment: 'mountain_racing',
    difficulty: 'Pro',
    roadHalfWidth: 8.8,
    defaultWeather: 'overcast',
    buildingDensity: 0.3,
    defaultLaps: 3,
    points: [
      [-20, 160], [-85, 55], [-20, -60], [-105, -165], [15, -265],
      [135, -200], [195, -255], [285, -145], [225, -20], [255, 125], [130, 215],
    ],
  },
  {
    id: 'mountain_valley',
    name: 'Glacier Valley Circuit',
    subtitle: 'Flowing hillside bends and misty back-straight',
    environment: 'mountain_racing',
    difficulty: 'Medium',
    roadHalfWidth: 9.6,
    defaultWeather: 'overcast',
    buildingDensity: 0.35,
    defaultLaps: 4,
    points: [
      [0, 220], [-60, 100], [-30, -80], [50, -210], [190, -240],
      [290, -140], [270, 30], [200, 150], [110, 240],
    ],
  },

  // 4. Desert Racing (3 tracks)
  {
    id: 'desert_dunes',
    name: 'Red Canyon Highway',
    subtitle: 'Sun-baked mesa sweepers and roaring desert straights',
    environment: 'desert_racing',
    difficulty: 'Easy',
    roadHalfWidth: 10.4,
    defaultWeather: 'day',
    buildingDensity: 0.3,
    defaultLaps: 3,
    points: [
      [0, 190], [-10, -110], [65, -235], [220, -235], [305, -135],
      [295, 55], [215, 185], [110, 245],
    ],
  },
  {
    id: 'desert_mirage',
    name: 'Mirage Salt Flats',
    subtitle: 'Ultra-wide flat-out oval with double braking chicane',
    environment: 'desert_racing',
    difficulty: 'Medium',
    roadHalfWidth: 11.0,
    defaultWeather: 'day',
    buildingDensity: 0.25,
    defaultLaps: 4,
    points: [
      [-45, 190], [-45, -140], [25, -255], [185, -270], [295, -165],
      [230, -15], [315, 125], [235, 250], [65, 255],
    ],
  },
  {
    id: 'desert_oasis',
    name: 'Oasis Dust Ring',
    subtitle: 'Fast sandy curve complexes built for drift exits',
    environment: 'desert_racing',
    difficulty: 'Hard',
    roadHalfWidth: 9.8,
    defaultWeather: 'day',
    buildingDensity: 0.35,
    defaultLaps: 3,
    points: [
      [15, 185], [-55, 85], [-10, -40], [-70, -150], [45, -245],
      [185, -215], [260, -100], [195, 10], [265, 145], [150, 235],
    ],
  },

  // 5. Forest Racing (3 tracks)
  {
    id: 'forest_pines',
    name: 'Emerald Pine Loop',
    subtitle: 'Dense evergreen corridor with rhythmic S-bends',
    environment: 'forest_racing',
    difficulty: 'Medium',
    roadHalfWidth: 9.2,
    defaultWeather: 'day',
    buildingDensity: 0.3,
    defaultLaps: 3,
    points: [
      [0, 175], [-35, 50], [20, -65], [-30, -175], [85, -245],
      [215, -195], [255, -70], [185, 35], [240, 155], [125, 235],
    ],
  },
  {
    id: 'forest_timber',
    name: 'Timberline Sprint',
    subtitle: 'Fast shaded canopy straight into tight woodland hairpin',
    environment: 'forest_racing',
    difficulty: 'Easy',
    roadHalfWidth: 9.6,
    defaultWeather: 'day',
    buildingDensity: 0.25,
    defaultLaps: 3,
    points: [
      [-20, 195], [-20, -70], [50, -205], [195, -225], [285, -120],
      [275, 45], [195, 185], [85, 230],
    ],
  },
  {
    id: 'forest_canopy',
    name: 'Redwood Valley GP',
    subtitle: 'Challenging multi-apex woodland circuit for late brakers',
    environment: 'forest_racing',
    difficulty: 'Hard',
    roadHalfWidth: 9.0,
    defaultWeather: 'overcast',
    buildingDensity: 0.3,
    defaultLaps: 4,
    points: [
      [-10, 150], [-75, 35], [-10, -85], [-65, -200], [65, -255],
      [185, -195], [260, -245], [320, -110], [235, 25], [265, 165], [125, 225],
    ],
  },

  // 6. Night City (3 tracks)
  {
    id: 'cyberpunk_city',
    name: 'Cyberpunk City',
    subtitle: 'Neon megacity district · wet reflective asphalt, holo-arches & street chicanes',
    environment: 'night_city',
    difficulty: 'Medium',
    roadHalfWidth: 9.8,
    hasWater: false,
    isCyberpunk: true,
    defaultWeather: 'cyberpunk',
    buildingDensity: 1.0,
    defaultLaps: 4,
    points: [
      [0, 150], [0, -60], [38, -178], [152, -210], [255, -135],
      [215, -20], [282, 75], [238, 195], [118, 240], [28, 212],
    ],
  },
  {
    id: 'night_neon_district',
    name: 'Neon District Midnight',
    subtitle: 'Rain-slick downtown glow under magenta and cyan towers',
    environment: 'night_city',
    difficulty: 'Hard',
    roadHalfWidth: 9.5,
    isCyberpunk: true,
    defaultWeather: 'cyberpunk',
    buildingDensity: 1.0,
    defaultLaps: 3,
    points: [
      [-20, 185], [-20, -20], [-85, -120], [10, -235], [150, -225],
      [245, -145], [190, -25], [275, 95], [200, 225], [70, 240],
    ],
  },
  {
    id: 'night_tokyo_express',
    name: 'Midnight Express Loop',
    subtitle: 'High-speed floodlit ring with dramatic overtaking zones',
    environment: 'night_city',
    difficulty: 'Easy',
    roadHalfWidth: 10.4,
    isCyberpunk: false,
    defaultWeather: 'night',
    buildingDensity: 0.95,
    defaultLaps: 4,
    points: [
      [-25, 200], [-25, -135], [40, -240], [205, -240],
      [285, -130], [285, 130], [205, 240], [45, 250],
    ],
  },

  // 7. Airport Circuit (3 tracks)
  {
    id: 'airport_runway',
    name: 'International Runway GP',
    subtitle: 'Flat-out tarmac drag straights linked by cone chicanes',
    environment: 'airport_circuit',
    difficulty: 'Easy',
    roadHalfWidth: 11.4,
    defaultWeather: 'day',
    buildingDensity: 0.45,
    defaultLaps: 3,
    points: [
      [-30, 230], [-30, -220], [40, -275], [130, -245],
      [155, -80], [225, -50], [255, 80], [220, 235], [95, 275],
    ],
  },
  {
    id: 'airport_hangar',
    name: 'Hangar Slalom Circuit',
    subtitle: 'Wide apron sweepers around jet terminals and control towers',
    environment: 'airport_circuit',
    difficulty: 'Medium',
    roadHalfWidth: 10.6,
    defaultWeather: 'day',
    buildingDensity: 0.5,
    defaultLaps: 4,
    points: [
      [0, 195], [-10, -130], [70, -240], [210, -225],
      [280, -110], [195, -5], [290, 115], [215, 235], [75, 235],
    ],
  },
  {
    id: 'airport_cargo',
    name: 'Cargo Terminal Express',
    subtitle: 'Long acceleration zones with sharp late-brake corners',
    environment: 'airport_circuit',
    difficulty: 'Hard',
    roadHalfWidth: 10.0,
    defaultWeather: 'overcast',
    buildingDensity: 0.55,
    defaultLaps: 3,
    points: [
      [-40, 210], [-40, -165], [30, -255], [120, -200], [195, -260],
      [295, -170], [295, 165], [215, 255], [85, 255],
    ],
  },

  // 8. Industrial Zone (3 tracks)
  {
    id: 'industrial_docks',
    name: 'Foundry Dockside Loop',
    subtitle: 'Factory corridors, freight depots, and concrete hairpins',
    environment: 'industrial_zone',
    difficulty: 'Medium',
    roadHalfWidth: 9.6,
    defaultWeather: 'overcast',
    buildingDensity: 0.85,
    defaultLaps: 3,
    points: [
      [-20, 160], [-20, -85], [45, -185], [165, -205], [255, -115],
      [230, 10], [165, 60], [240, 165], [140, 235], [25, 210],
    ],
  },
  {
    id: 'industrial_refinery',
    name: 'Refinery Night Works',
    subtitle: 'Floodlit steel-mill circuit with rapid direction changes',
    environment: 'industrial_zone',
    difficulty: 'Hard',
    roadHalfWidth: 9.2,
    defaultWeather: 'night',
    buildingDensity: 0.9,
    defaultLaps: 4,
    points: [
      [-15, 175], [-60, 55], [5, -60], [-55, -170], [60, -245],
      [195, -225], [265, -100], [200, 30], [255, 155], [135, 235],
    ],
  },
  {
    id: 'industrial_yard',
    name: 'Freight Yard Sprint',
    subtitle: 'Fast warehouse backstretch into wide loading-bay bend',
    environment: 'industrial_zone',
    difficulty: 'Easy',
    roadHalfWidth: 10.2,
    defaultWeather: 'overcast',
    buildingDensity: 0.8,
    defaultLaps: 3,
    points: [
      [-30, 185], [-30, -135], [55, -230], [220, -230],
      [285, -130], [270, 95], [185, 210], [45, 225],
    ],
  },

  // 9. Bridge Racing (3 tracks)
  {
    id: 'bridge_bay_crossing',
    name: 'Golden Bay Crossing',
    subtitle: 'High-speed suspended bay loop framed by twin ocean spans',
    environment: 'bridge_racing',
    difficulty: 'Easy',
    roadHalfWidth: 10.2,
    hasWater: true,
    defaultWeather: 'day',
    buildingDensity: 0.45,
    defaultLaps: 3,
    points: [
      [-35, 220], [-35, -170], [40, -255], [185, -255],
      [265, -165], [265, 185], [180, 265], [40, 265],
    ],
  },
  {
    id: 'bridge_skyway',
    name: 'Skyway Causeway GP',
    subtitle: 'Over-water twin expressway linked by island roundabouts',
    environment: 'bridge_racing',
    difficulty: 'Medium',
    roadHalfWidth: 9.8,
    hasWater: true,
    defaultWeather: 'day',
    buildingDensity: 0.5,
    defaultLaps: 4,
    points: [
      [-20, 200], [-65, 65], [-20, -120], [50, -240], [190, -240],
      [260, -125], [215, 35], [275, 165], [160, 255], [45, 255],
    ],
  },
  {
    id: 'bridge_night_span',
    name: 'Harbor Span Midnight',
    subtitle: 'Dramatic illuminated crossing across dark bay waters',
    environment: 'bridge_racing',
    difficulty: 'Hard',
    roadHalfWidth: 9.4,
    hasWater: true,
    defaultWeather: 'night',
    buildingDensity: 0.55,
    defaultLaps: 3,
    points: [
      [-30, 175], [-30, -90], [30, -210], [150, -250], [270, -180],
      [245, -35], [295, 95], [220, 220], [90, 245],
    ],
  },

  // 10. Extreme Street Racing (3 tracks)
  {
    id: 'extreme_iron_alley',
    name: 'Iron Alley Showdown',
    subtitle: 'Aggressive tight chicanes and rapid apex transitions',
    environment: 'extreme_street',
    difficulty: 'Pro',
    roadHalfWidth: 8.8,
    defaultWeather: 'night',
    buildingDensity: 1.0,
    defaultLaps: 4,
    points: [
      [0, 165], [-55, 65], [10, -45], [-65, -145], [25, -240],
      [145, -200], [205, -255], [285, -150], [215, -20], [275, 115],
      [180, 230], [70, 215],
    ],
  },
  {
    id: 'extreme_midnight_drift',
    name: 'Drift Kings Boulevard',
    subtitle: 'Hairpin-heavy underground circuit tuned for power slides',
    environment: 'extreme_street',
    difficulty: 'Hard',
    roadHalfWidth: 9.2,
    isCyberpunk: true,
    defaultWeather: 'cyberpunk',
    buildingDensity: 1.0,
    defaultLaps: 3,
    points: [
      [-15, 180], [-75, 70], [-5, -50], [-55, -185], [70, -255],
      [205, -220], [275, -110], [195, -5], [275, 125], [185, 240], [55, 230],
    ],
  },
  {
    id: 'extreme_outlaw_ring',
    name: 'Outlaw Street Ring',
    subtitle: 'Maximum-speed urban gauntlet with late double-apex finish',
    environment: 'extreme_street',
    difficulty: 'Pro',
    roadHalfWidth: 9.0,
    defaultWeather: 'night',
    buildingDensity: 1.0,
    defaultLaps: 4,
    points: [
      [-35, 195], [-35, -75], [20, -180], [135, -250], [255, -205],
      [300, -75], [220, 15], [305, 130], [225, 240], [95, 265], [15, 225],
    ],
  },

  // ========== 15 NEW MAJOR EXPANSION ENVIRONMENTS (30 NEW PLAYABLE TRACKS) ==========

  // 11. Mega City Racing
  {
    id: 'mega_city_skyline',
    name: 'Skyline Overpass GP',
    subtitle: 'Massive skyscraper canyons, dual tunnels, turbo lanes & launch ramps',
    environment: 'mega_city',
    difficulty: 'Medium',
    roadHalfWidth: 10.6,
    defaultWeather: 'day',
    buildingDensity: 1.0,
    defaultLaps: 3,
    features: { ramps: 2, turboPads: 4, nitroPickups: 6, tunnels: 2, breakableCrates: 2, movingBarriers: 1 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [0, 240], [0, -140], [65, -265], [210, -265], [320, -160],
      [320, 30], [240, 110], [310, 220], [190, 315], [50, 300],
    ],
  },
  {
    id: 'mega_city_viaduct',
    name: 'Metropolis Loop Rush',
    subtitle: 'Complex elevated city highway with a full 360° downtown loop & traffic',
    environment: 'mega_city',
    difficulty: 'Hard',
    roadHalfWidth: 10.2,
    defaultWeather: 'day',
    buildingDensity: 1.0,
    defaultLaps: 4,
    features: { ramps: 2, loops: 1, turboPads: 5, nitroPickups: 8, tunnels: 2, trafficObstacles: 2, movingBarriers: 2 },
    unlockRule: { type: 'races', value: 1 },
    points: [
      [-30, 250], [-30, -190], [45, -295], [185, -295], [280, -210],
      [255, -70], [350, 35], [315, 200], [185, 290], [40, 310],
    ],
  },

  // 12. Sky Highway
  {
    id: 'sky_highway_clouds',
    name: 'Cloudbreaker Skyway',
    subtitle: 'High-altitude floating highway with giant ramps, gaps & turbo strips',
    environment: 'sky_highway',
    difficulty: 'Extreme',
    roadHalfWidth: 10.4,
    defaultWeather: 'day',
    buildingDensity: 0.25,
    defaultLaps: 3,
    features: { skyRoad: true, ramps: 4, doubleRamps: 1, turboPads: 6, nitroPickups: 8, rotatingArms: 1 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [0, 270], [0, -210], [75, -310], [235, -305], [335, -190],
      [335, 190], [235, 315], [75, 325],
    ],
  },
  {
    id: 'sky_highway_apex_loop',
    name: 'Stratosphere Double Loop',
    subtitle: 'Floating sky track featuring twin 360° loops & high-altitude mega jumps',
    environment: 'sky_highway',
    difficulty: 'Extreme',
    roadHalfWidth: 10.2,
    defaultWeather: 'day',
    buildingDensity: 0.2,
    defaultLaps: 3,
    features: { skyRoad: true, ramps: 3, loops: 2, turboPads: 7, nitroPickups: 10, movingBarriers: 2 },
    unlockRule: { type: 'stuntScore', value: 800 },
    points: [
      [-20, 290], [-20, -230], [70, -340], [240, -340], [350, -210],
      [295, 0], [350, 210], [240, 340], [70, 345],
    ],
  },

  // 13. Extreme Stunt City
  {
    id: 'stunt_city_mega_ramps',
    name: 'Mega Ramp Metropolis',
    subtitle: 'Giant upward ramps, double jumps, breakable crates & swinging hammers',
    environment: 'extreme_stunt_city',
    difficulty: 'Extreme',
    roadHalfWidth: 10.8,
    defaultWeather: 'day',
    buildingDensity: 0.75,
    defaultLaps: 3,
    features: { ramps: 4, doubleRamps: 2, loops: 1, turboPads: 6, nitroPickups: 9, breakableCrates: 3, swingingHammers: 1 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [0, 250], [0, -180], [80, -295], [250, -295], [340, -180],
      [340, 180], [245, 295], [75, 295],
    ],
  },
  {
    id: 'stunt_city_corkscrew',
    name: 'Skyline Loop & Hammer Run',
    subtitle: 'Vertical 360° loops paired with rotating arms and consecutive jump zones',
    environment: 'extreme_stunt_city',
    difficulty: 'Extreme',
    roadHalfWidth: 10.4,
    defaultWeather: 'day',
    buildingDensity: 0.8,
    defaultLaps: 3,
    features: { ramps: 4, loops: 2, turboPads: 7, nitroPickups: 10, rotatingArms: 2, swingingHammers: 2, breakableCrates: 2 },
    unlockRule: { type: 'stuntScore', value: 1200 },
    points: [
      [-15, 270], [-15, -210], [65, -320], [230, -320], [335, -200],
      [335, 195], [230, 320], [65, 325],
    ],
  },

  // 14. Tropical Island
  {
    id: 'tropical_lagoon_run',
    name: 'Palm Lagoon Coastline',
    subtitle: 'Turquoise beaches, ocean bridges, water splash zones & island jumps',
    environment: 'tropical_island',
    difficulty: 'Easy',
    roadHalfWidth: 10.2,
    hasWater: true,
    defaultWeather: 'day',
    buildingDensity: 0.35,
    defaultLaps: 3,
    features: { ramps: 2, turboPads: 4, nitroPickups: 6, waterCrossings: true, breakableCrates: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-30, 220], [-55, -80], [30, -225], [195, -245], [305, -125],
      [255, 20], [320, 145], [215, 265], [75, 270],
    ],
  },
  {
    id: 'tropical_reef_bridge',
    name: 'Coral Reef Island Loop',
    subtitle: 'Fast sunlit ocean bridge sweepers with double stunt ramps over the bay',
    environment: 'tropical_island',
    difficulty: 'Medium',
    roadHalfWidth: 10.0,
    hasWater: true,
    defaultWeather: 'day',
    buildingDensity: 0.3,
    defaultLaps: 4,
    features: { ramps: 3, doubleRamps: 1, turboPads: 5, nitroPickups: 7, waterCrossings: true, movingBarriers: 1 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-15, 235], [-15, -155], [70, -265], [235, -255], [325, -145],
      [325, 130], [235, 265], [75, 280],
    ],
  },

  // 15. Snow Mountain
  {
    id: 'snow_peak_descent',
    name: 'Frostbite Ridge Run',
    subtitle: 'Snow-packed alpine cliffs, icy sweepers, mountain tunnels & big air ramps',
    environment: 'snow_mountain',
    difficulty: 'Hard',
    roadHalfWidth: 9.8,
    defaultWeather: 'overcast',
    buildingDensity: 0.3,
    defaultLaps: 3,
    features: { ramps: 3, turboPads: 4, nitroPickups: 7, tunnels: 2, bumpyStrips: true, movingBarriers: 1 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [0, 225], [-65, 95], [-10, -55], [-75, -180], [45, -280],
      [205, -265], [295, -145], [235, -5], [305, 135], [175, 265],
    ],
  },
  {
    id: 'snow_glacier_chasm',
    name: 'Glacier Tunnel Circuit',
    subtitle: 'Icy switchbacks, narrow rock tunnels & high-speed jump launch cliffs',
    environment: 'snow_mountain',
    difficulty: 'Pro',
    roadHalfWidth: 9.5,
    defaultWeather: 'overcast',
    buildingDensity: 0.25,
    defaultLaps: 4,
    features: { ramps: 3, loops: 1, turboPads: 5, nitroPickups: 8, tunnels: 3, rotatingArms: 1, bumpyStrips: true },
    unlockRule: { type: 'races', value: 2 },
    points: [
      [-15, 240], [-15, -165], [60, -280], [200, -280], [295, -175],
      [245, -20], [320, 120], [230, 265], [75, 290],
    ],
  },

  // 16. Volcano Island
  {
    id: 'volcano_lava_ridge',
    name: 'Magma Core Run',
    subtitle: 'Glowing lava lakes, basalt cliffs, swinging hammers & fiery mega jumps',
    environment: 'volcano_island',
    difficulty: 'Extreme',
    roadHalfWidth: 10.2,
    defaultWeather: 'night',
    buildingDensity: 0.35,
    defaultLaps: 3,
    features: { ramps: 4, doubleRamps: 1, turboPads: 5, nitroPickups: 8, swingingHammers: 2, movingBarriers: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [0, 240], [0, -160], [75, -285], [230, -285], [325, -175],
      [325, 140], [235, 275], [80, 285],
    ],
  },
  {
    id: 'volcano_obsidian_loop',
    name: 'Caldera Loop Inferno',
    subtitle: 'Blazing vertical 360° loop over molten rock with extreme obstacles',
    environment: 'volcano_island',
    difficulty: 'Extreme',
    roadHalfWidth: 10.0,
    defaultWeather: 'night',
    buildingDensity: 0.35,
    defaultLaps: 3,
    features: { ramps: 3, loops: 2, turboPads: 6, nitroPickups: 9, rotatingArms: 2, swingingHammers: 2, breakableCrates: 2 },
    unlockRule: { type: 'stuntScore', value: 1500 },
    points: [
      [-15, 265], [-15, -200], [65, -310], [225, -310], [330, -195],
      [330, 185], [225, 310], [65, 315],
    ],
  },

  // 17. Desert Adventure
  {
    id: 'desert_dune_jump',
    name: 'Dune Jumper Expressway',
    subtitle: 'Sunlit canyon dunes, long desert mega jumps & smashable barrier zones',
    environment: 'desert_adventure',
    difficulty: 'Medium',
    roadHalfWidth: 10.8,
    defaultWeather: 'day',
    buildingDensity: 0.25,
    defaultLaps: 3,
    features: { ramps: 4, doubleRamps: 1, turboPads: 5, nitroPickups: 8, breakableCrates: 3, bumpyStrips: true },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [0, 235], [0, -175], [85, -285], [250, -285], [340, -165],
      [330, 150], [230, 270], [80, 285],
    ],
  },
  {
    id: 'desert_canyon_stunts',
    name: 'Red Rock Stunt Loop',
    subtitle: 'High-speed canyon sprint featuring a giant 360° sandstone loop & nitro rings',
    environment: 'desert_adventure',
    difficulty: 'Hard',
    roadHalfWidth: 10.4,
    defaultWeather: 'day',
    buildingDensity: 0.3,
    defaultLaps: 4,
    features: { ramps: 3, loops: 1, turboPads: 6, nitroPickups: 8, rotatingArms: 1, breakableCrates: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-20, 250], [-20, -185], [65, -295], [225, -295], [320, -175],
      [270, 5], [330, 165], [215, 290], [65, 295],
    ],
  },

  // 18. Forest Adventure
  {
    id: 'forest_timber_bridge',
    name: 'Whispering Pines Run',
    subtitle: 'Dense evergreen woods, river splash crossings, tunnels & log jumps',
    environment: 'forest_adventure',
    difficulty: 'Medium',
    roadHalfWidth: 9.8,
    defaultWeather: 'day',
    buildingDensity: 0.25,
    defaultLaps: 3,
    features: { ramps: 2, turboPads: 4, nitroPickups: 6, tunnels: 1, waterCrossings: true, breakableCrates: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [0, 215], [-45, 70], [25, -75], [-35, -205], [90, -280],
      [245, -225], [295, -80], [220, 55], [275, 185], [140, 270],
    ],
  },
  {
    id: 'forest_canyon_rally',
    name: 'Wildwood Stunt Trail',
    subtitle: 'Technical woodland rally with bumpy trails, moving gates & jump ramps',
    environment: 'forest_adventure',
    difficulty: 'Hard',
    roadHalfWidth: 9.5,
    defaultWeather: 'overcast',
    buildingDensity: 0.28,
    defaultLaps: 4,
    features: { ramps: 3, turboPads: 4, nitroPickups: 7, movingBarriers: 2, bumpyStrips: true, waterCrossings: true },
    unlockRule: { type: 'races', value: 1 },
    points: [
      [-20, 225], [-85, 90], [-15, -60], [-75, -205], [75, -290],
      [225, -230], [310, -100], [235, 35], [285, 190], [135, 275],
    ],
  },

  // 19. Futuristic Neon City
  {
    id: 'neon_cyber_loop',
    name: 'Hyperion Neon Loop',
    subtitle: 'Glowing holo-tunnels, dual 360° neon loops & high-voltage turbo strips',
    environment: 'futuristic_neon_city',
    difficulty: 'Extreme',
    roadHalfWidth: 10.6,
    isCyberpunk: true,
    defaultWeather: 'cyberpunk',
    buildingDensity: 1.0,
    defaultLaps: 3,
    features: { ramps: 3, loops: 2, turboPads: 7, nitroPickups: 10, tunnels: 2, rotatingArms: 1 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-15, 265], [-15, -205], [70, -320], [235, -320], [340, -195],
      [340, 195], [235, 320], [70, 320],
    ],
  },
  {
    id: 'neon_quantum_run',
    name: 'Quantum Grid Express',
    subtitle: 'Cybernetic megacity gauntlet with moving energy gates & triple jumps',
    environment: 'futuristic_neon_city',
    difficulty: 'Pro',
    roadHalfWidth: 10.2,
    isCyberpunk: true,
    defaultWeather: 'cyberpunk',
    buildingDensity: 1.0,
    defaultLaps: 4,
    features: { ramps: 4, doubleRamps: 1, loops: 1, turboPads: 6, nitroPickups: 9, movingBarriers: 2, swingingHammers: 1, tunnels: 2 },
    unlockRule: { type: 'stuntScore', value: 1000 },
    points: [
      [-25, 240], [-25, -170], [55, -285], [215, -285], [315, -165],
      [255, -10], [335, 135], [225, 275], [75, 290],
    ],
  },

  // 20. Airport Racing
  {
    id: 'airfield_turbo_drag',
    name: 'Jetstream Runway Challenge',
    subtitle: 'Ultra-wide runways, massive turbo strips, hangar ramps & crate stacks',
    environment: 'airport_racing',
    difficulty: 'Easy',
    roadHalfWidth: 11.6,
    defaultWeather: 'day',
    buildingDensity: 0.45,
    defaultLaps: 3,
    features: { ramps: 3, doubleRamps: 1, turboPads: 6, nitroPickups: 8, breakableCrates: 3 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-25, 265], [-25, -235], [65, -310], [210, -300],
      [295, -180], [295, 180], [210, 300], [65, 315],
    ],
  },
  {
    id: 'airfield_tarmac_stunt',
    name: 'Control Tower Stunt GP',
    subtitle: 'Flat-out tarmac circuit featuring a runway loop & moving baggage gates',
    environment: 'airport_racing',
    difficulty: 'Medium',
    roadHalfWidth: 11.0,
    defaultWeather: 'day',
    buildingDensity: 0.5,
    defaultLaps: 4,
    features: { ramps: 2, loops: 1, turboPads: 6, nitroPickups: 8, movingBarriers: 2, breakableCrates: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-35, 250], [-35, -210], [50, -305], [195, -305], [290, -190],
      [220, -25], [305, 145], [205, 285], [65, 295],
    ],
  },

  // 21. Industrial Racing
  {
    id: 'factory_hazard_run',
    name: 'Steel Foundry Gauntlet',
    subtitle: 'Swinging crane hammers, rotating arms, narrow tunnels & smash barriers',
    environment: 'industrial_racing',
    difficulty: 'Hard',
    roadHalfWidth: 10.0,
    defaultWeather: 'overcast',
    buildingDensity: 0.9,
    defaultLaps: 3,
    features: { ramps: 2, turboPads: 4, nitroPickups: 7, swingingHammers: 2, rotatingArms: 2, breakableCrates: 3, tunnels: 1 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-15, 215], [-15, -150], [65, -255], [215, -255], [305, -145],
      [260, 10], [320, 155], [215, 265], [70, 275],
    ],
  },
  {
    id: 'factory_crane_arena',
    name: 'Cargo Crane Stunt Yard',
    subtitle: 'Containers, night floodlights, launch ramps & tough moving barrier lanes',
    environment: 'industrial_racing',
    difficulty: 'Pro',
    roadHalfWidth: 9.8,
    defaultWeather: 'night',
    buildingDensity: 0.92,
    defaultLaps: 4,
    features: { ramps: 3, loops: 1, turboPads: 5, nitroPickups: 8, movingBarriers: 3, rotatingArms: 1, breakableCrates: 3 },
    unlockRule: { type: 'races', value: 2 },
    points: [
      [-20, 235], [-20, -175], [60, -275], [215, -275], [310, -160],
      [310, 155], [210, 275], [65, 280],
    ],
  },

  // 22. Ocean Bridge Challenge
  {
    id: 'ocean_mega_span',
    name: 'Pacific Mega Bridge',
    subtitle: 'Epic long-span ocean bridge straights, twin turbo ramps & dramatic turns',
    environment: 'ocean_bridge',
    difficulty: 'Medium',
    roadHalfWidth: 10.6,
    hasWater: true,
    defaultWeather: 'day',
    buildingDensity: 0.4,
    defaultLaps: 3,
    features: { skyRoad: true, ramps: 3, turboPads: 6, nitroPickups: 8, movingBarriers: 1, trafficObstacles: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-20, 275], [-20, -215], [70, -320], [230, -320], [325, -205],
      [325, 200], [225, 320], [65, 325],
    ],
  },
  {
    id: 'ocean_storm_crossing',
    name: 'Titan Suspension Challenge',
    subtitle: 'Suspended sea-level crossing with 360° bridge loop & fierce cross-hazards',
    environment: 'ocean_bridge',
    difficulty: 'Extreme',
    roadHalfWidth: 10.2,
    hasWater: true,
    defaultWeather: 'overcast',
    buildingDensity: 0.4,
    defaultLaps: 3,
    features: { skyRoad: true, ramps: 3, loops: 1, turboPads: 6, nitroPickups: 9, swingingHammers: 1, rotatingArms: 1 },
    unlockRule: { type: 'races', value: 2 },
    points: [
      [-15, 265], [-15, -205], [65, -310], [225, -310], [325, -195],
      [270, 0], [335, 195], [225, 315], [65, 320],
    ],
  },

  // 23. Mega Stunt Arena
  {
    id: 'arena_ultimate_stunts',
    name: 'Titan Stunt Bowl',
    subtitle: 'Dedicated stunt arena packed with double mega ramps, 360° loops & crates',
    environment: 'mega_stunt_arena',
    difficulty: 'Extreme',
    roadHalfWidth: 12.0,
    isCyberpunk: true,
    defaultWeather: 'cyberpunk',
    buildingDensity: 0.45,
    defaultLaps: 3,
    features: { ramps: 5, doubleRamps: 2, loops: 2, turboPads: 8, nitroPickups: 12, breakableCrates: 4, rotatingArms: 1, swingingHammers: 1 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-20, 275], [-20, -225], [75, -335], [245, -335], [350, -220],
      [350, 215], [245, 335], [75, 335],
    ],
  },
  {
    id: 'arena_triple_loop',
    name: 'Hyper Loop Colosseum',
    subtitle: 'Three consecutive 360° vertical loops, sky ramps & maximum stunt combos',
    environment: 'mega_stunt_arena',
    difficulty: 'Extreme',
    roadHalfWidth: 11.8,
    isCyberpunk: true,
    defaultWeather: 'cyberpunk',
    buildingDensity: 0.5,
    defaultLaps: 3,
    features: { skyRoad: true, ramps: 4, doubleRamps: 2, loops: 3, turboPads: 9, nitroPickups: 12, swingingHammers: 2, breakableCrates: 3 },
    unlockRule: { type: 'stuntScore', value: 2000 },
    points: [
      [-30, 300], [-30, -250], [70, -370], [260, -370], [375, -245],
      [375, 245], [260, 370], [70, 375],
    ],
  },

  // 24. Night Highway
  {
    id: 'night_hwy_velocity',
    name: 'Midnight Interstate 280',
    subtitle: 'Neon-lit night expressway with traffic weaves, boost strips & tunnels',
    environment: 'night_highway',
    difficulty: 'Medium',
    roadHalfWidth: 10.6,
    defaultWeather: 'night',
    buildingDensity: 0.85,
    defaultLaps: 4,
    features: { ramps: 2, turboPads: 6, nitroPickups: 8, trafficObstacles: 3, tunnels: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-20, 255], [-20, -210], [65, -310], [230, -310], [320, -200],
      [320, 195], [230, 305], [65, 310],
    ],
  },
  {
    id: 'night_hwy_overdrive',
    name: 'Neon Horizon Overdrive',
    subtitle: 'Blistering midnight highway loop with mega jumps & sweeping lights',
    environment: 'night_highway',
    difficulty: 'Hard',
    roadHalfWidth: 10.2,
    isCyberpunk: true,
    defaultWeather: 'cyberpunk',
    buildingDensity: 0.9,
    defaultLaps: 4,
    features: { ramps: 3, loops: 1, turboPads: 7, nitroPickups: 9, trafficObstacles: 3, movingBarriers: 2, tunnels: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-30, 270], [-30, -220], [55, -330], [225, -330], [330, -215],
      [275, 0], [335, 200], [220, 330], [60, 330],
    ],
  },

  // 25. Grand Championship Circuit
  {
    id: 'grand_champ_monza_run',
    name: 'Grand Prix International',
    subtitle: 'Premier multi-section championship circuit built for flat-out battles',
    environment: 'grand_championship',
    difficulty: 'Championship',
    roadHalfWidth: 11.2,
    defaultWeather: 'day',
    buildingDensity: 0.7,
    defaultLaps: 4,
    features: { ramps: 2, turboPads: 6, nitroPickups: 8, tunnels: 1, breakableCrates: 2 },
    unlockRule: { type: 'free', value: 0 },
    points: [
      [-30, 285], [-30, -210], [55, -325], [170, -285], [260, -335],
      [360, -215], [320, -45], [380, 125], [270, 295], [125, 325], [20, 320],
    ],
  },
  {
    id: 'grand_champ_world_finale',
    name: 'World Series Stunt Finale',
    subtitle: 'Ultimate championship arena blending pro circuit corners, loops & mega jumps',
    environment: 'grand_championship',
    difficulty: 'Championship',
    roadHalfWidth: 11.0,
    defaultWeather: 'day',
    buildingDensity: 0.75,
    defaultLaps: 4,
    features: { ramps: 4, doubleRamps: 1, loops: 2, turboPads: 8, nitroPickups: 12, movingBarriers: 2, rotatingArms: 1, tunnels: 2 },
    unlockRule: { type: 'races', value: 3 },
    points: [
      [-25, 300], [-25, -240], [70, -355], [240, -355], [355, -235],
      [300, -10], [365, 195], [245, 355], [70, 360],
    ],
  },
];

function applyFullStuntSystem(m: MapSpec, idx: number): MapSpec {
  const existing = m.features ?? {};
  const isHardPlus =
    m.difficulty === 'Hard' ||
    m.difficulty === 'Extreme' ||
    m.difficulty === 'Pro' ||
    m.difficulty === 'Championship';
  const isMediumPlus = m.difficulty === 'Medium' || isHardPlus;
  const hasWaterEnv =
    Boolean(m.hasWater) ||
    m.environment === 'coastal_highway' ||
    m.environment === 'bridge_racing' ||
    m.environment === 'tropical_island' ||
    m.environment === 'ocean_bridge';
  const isTunnelEnv =
    m.environment === 'downtown_city' ||
    m.environment === 'mega_city' ||
    m.environment === 'night_city' ||
    m.environment === 'futuristic_neon_city' ||
    m.environment === 'mountain_racing' ||
    m.environment === 'snow_mountain' ||
    m.environment === 'night_highway' ||
    m.environment === 'grand_championship' ||
    m.environment === 'extreme_street';

  const zigZagZones = Math.max(
    existing.zigZagZones ?? 0,
    m.difficulty === 'Extreme' || m.difficulty === 'Pro' || m.difficulty === 'Championship'
      ? 6
      : m.difficulty === 'Hard'
        ? 5
        : 4,
  );

  // Assign balanced coin unlock rules/costs while preserving starter free tracks!
  let unlockRule: TrackUnlockRule = existingRuleOrFree(m.unlockRule);
  let coinCost = m.coinCost ?? 0;

  if (idx === 0 || idx === 1 || idx === 2) {
    // First 3 Downtown circuits are always free starter tracks
    unlockRule = { type: 'free', value: 0 };
    coinCost = 0;
  } else if (m.unlockRule && m.unlockRule.type !== 'free') {
    // Keep existing progression rule AND allow instant buy with coins
    coinCost =
      coinCost > 0
        ? coinCost
        : m.difficulty === 'Championship'
          ? 1500
          : m.difficulty === 'Pro'
            ? 1200
            : m.difficulty === 'Extreme'
              ? 900
              : m.difficulty === 'Hard'
                ? 600
                : 350;
  } else if (idx % 3 === 0) {
    // Keep 1 free track in every group of 3 so players always have lots of free choices
    unlockRule = { type: 'free', value: 0 };
    coinCost = 0;
  } else {
    // Unlock automatically when player reaches the currency OR let them buy permanently!
    const price =
      m.difficulty === 'Championship'
        ? 1500
        : m.difficulty === 'Pro'
          ? 1100
          : m.difficulty === 'Extreme'
            ? 850
            : m.difficulty === 'Hard'
              ? 550
              : m.difficulty === 'Medium'
                ? 350
                : 250;
    unlockRule = { type: 'coins', value: price };
    coinCost = price;
  }

  return {
    ...m,
    unlockRule,
    coinCost,
    features: {
      ramps: Math.max(existing.ramps ?? 0, isHardPlus ? 3 : 2),
      doubleRamps: Math.max(existing.doubleRamps ?? 0, isHardPlus || idx % 2 === 1 ? 1 : 0),
      loops: Math.max(existing.loops ?? 0, m.difficulty === 'Extreme' || m.difficulty === 'Pro' ? 2 : 1),
      turboPads: Math.max(existing.turboPads ?? 0, isHardPlus ? 6 : 5),
      nitroPickups: Math.max(existing.nitroPickups ?? 0, isHardPlus ? 9 : 7),
      breakableCrates: Math.max(existing.breakableCrates ?? 0, isHardPlus ? 4 : 3),
      movingBarriers: Math.max(existing.movingBarriers ?? 0, isHardPlus ? 2 : 1),
      rotatingArms: Math.max(existing.rotatingArms ?? 0, isMediumPlus ? 1 : 0),
      swingingHammers: Math.max(existing.swingingHammers ?? 0, isHardPlus ? 1 : 0),
      tunnels: Math.max(existing.tunnels ?? 0, isTunnelEnv ? 1 : 0),
      bumpyStrips:
        existing.bumpyStrips ??
        (m.environment === 'mountain_racing' ||
          m.environment === 'desert_racing' ||
          m.environment === 'desert_adventure' ||
          m.environment === 'forest_racing' ||
          m.environment === 'forest_adventure' ||
          m.environment === 'industrial_zone' ||
          m.environment === 'industrial_racing' ||
          m.environment === 'extreme_stunt_city' ||
          m.environment === 'mega_stunt_arena'),
      waterCrossings: existing.waterCrossings ?? hasWaterEnv,
      skyRoad: existing.skyRoad ?? m.environment === 'sky_highway',
      trafficObstacles: existing.trafficObstacles ?? (m.environment === 'night_highway' || m.environment === 'downtown_city' ? 2 : 0),
      zigZagZones,
    },
  };
}

function existingRuleOrFree(rule: TrackUnlockRule | undefined): TrackUnlockRule {
  return rule ?? { type: 'free', value: 0 };
}

export const BUILT_IN_MAPS: MapSpec[] = RAW_BUILT_IN_MAPS.map(applyFullStuntSystem);

export function getMapsByEnvironment(env: TrackEnvironment): MapSpec[] {
  return BUILT_IN_MAPS.filter((m) => m.environment === env);
}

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
