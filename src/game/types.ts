export type HamsterBreedId = 'syrian' | 'winter_white' | 'roborovski';

export interface HamsterBreedSpec {
  id: HamsterBreedId;
  name: string;
  subtitle: string;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  stripeColor?: string;
  eyebrowColor?: string;
  earInnerColor: string;
  scale: number;
  chubbiness: number;
  swatchHex: [string, string];
}

export interface HamsterStats {
  happiness: number; // 0-100 (higher = happier)
  hunger: number; // 0-100 (higher = fuller / well-fed)
  thirst: number; // 0-100 (higher = hydrated)
  sleepiness: number; // 0-100 (higher = sleepier / needs nap)
}

export type HamsterMood =
  | 'ecstatic'
  | 'happy'
  | 'curious'
  | 'eating'
  | 'drinking'
  | 'napping'
  | 'running'
  | 'hungry'
  | 'thirsty'
  | 'sleepy';

export type RoomId = 'bedroom' | 'kitchen' | 'playground' | 'classroom' | 'gym';

export interface RoomLayout {
  placedItems: PlacedItem[];
  activeWallpaper: string;
  activeFloor: string;
  activeWallArt: string;
}

export type ItemCategory = 'treat' | 'toy' | 'furniture' | 'wallpaper' | 'floor' | 'wall_art';

export type FloorStyle =
  | 'warm_oak'
  | 'birch_herringbone'
  | 'smoked_walnut'
  | 'terracotta_tile'
  | 'tatami_weave'
  | 'sage_checker'
  | 'kitchen_checker'
  | 'school_linoleum'
  | 'park_grass';

export type WallpaperStyle =
  | 'oat_linen'
  | 'sage_stripe'
  | 'honey_gingham'
  | 'starry_dusk'
  | 'terracotta_arch'
  | 'cedar_slats'
  | 'kitchen_tile'
  | 'classroom_mint';

export type WallArtStyle =
  | 'sun_hills'
  | 'botanical_fern'
  | 'starry_moon'
  | 'hamster_folk'
  | 'indigo_waves'
  | 'terracotta_geo';

export interface TextureVariantOption {
  id: string;
  label: string;
  primaryHex: string;
  secondaryHex: string;
  pattern?: 'solid' | 'diamond' | 'kilim' | 'botanical' | 'plaid' | 'rings' | 'corduroy';
}

export interface CatalogItem {
  id: string;
  name: string;
  category: ItemCategory;
  price: number;
  description: string;
  accentHex: string;
  secondaryHex: string;
  // Optional room unlock gate for shop purchases
  unlockRoom?: RoomId;
  // Treat stats
  hungerBoost?: number;
  happinessBoost?: number;
  thirstBoost?: number;
  // Placement properties for furniture/toys
  gridWidth?: number;
  gridDepth?: number;
  walkable?: boolean; // e.g., rugs & carpets
  interactiveRole?:
    | 'wheel'
    | 'water'
    | 'food'
    | 'bed'
    | 'sand_bath'
    | 'dig_box'
    | 'chew'
    | 'ball'
    | 'seesaw'
    | 'tunnel'
    | 'music'
    | 'perch'
    | 'lamp'
    | 'decor';
  // Customizable texture/finish options for furniture & carpets
  textureVariants?: TextureVariantOption[];
  // Surface & wall art styles
  wallpaperStyle?: WallpaperStyle;
  floorStyle?: FloorStyle;
  wallArtStyle?: WallArtStyle;
}

export interface PlacedItem {
  instanceId: string;
  itemId: string;
  gridX: number; // 0..5
  gridZ: number; // 0..5
  rotation: 0 | 90 | 180 | 270;
  variantId?: string;
  lampOn?: boolean;
  lampIntensityStep?: 0 | 1 | 2; // 0 = 35%, 1 = 70%, 2 = 100%
}

export type TimeMode = 'auto' | 'morning' | 'dusk' | 'night';

export type DayDurationMinutes = 2 | 5 | 10;

export type LampMode = 'auto' | 'on' | 'off';

export interface LightingSettings {
  lampMode: LampMode;
  lampBrightness: number; // 0.2 .. 1.0
  ceilingLightOn: boolean;
}

export interface StoredHouseFood {
  id: string;
  treatId: string;
}

export interface IgnoredFloorFood {
  id: string;
  treatId: string;
  x: number;
  z: number;
  droppedAtDay: number;
}

export interface WaterTankOverlayState {
  visible: boolean;
  x: number;
  y: number;
  level: number; // 0..100
  filling: boolean;
}

export interface FoodBowlOverlayState {
  visible: boolean;
  x: number;
  y: number;
  level: number; // 0..100
  filling: boolean;
}

export interface BedOverlayState {
  visible: boolean;
  x: number;
  y: number;
  dirtiness: number; // 0..100 (0 = clean, 100 = very dirty)
  cleaning: boolean;
}

export interface SandBathOverlayState {
  visible: boolean;
  x: number;
  y: number;
  dirtiness: number; // 0..100 (0 = fresh sand, 100 = needs sifting)
  sifting: boolean;
}

export type CameraMode = 'room' | 'hamster' | 'wheel' | 'hug';

export type InteractionMode =
  | 'care'
  | 'decorate'
  | 'wheel_game'
  | 'forage_game'
  | 'hug'
  | 'gym_build'
  | 'gym_run';

export type GymPieceCategory = 'core' | 'tube' | 'trap' | 'prop';

export type GymPieceId =
  | 'start_gate'
  | 'finish_arch'
  | 'tube_straight'
  | 'tube_corner'
  | 'tube_vertical'
  | 'tube_elbow_up'
  | 'tube_elbow_top'
  | 'tube_ramp_up'
  | 'trap_booster'
  | 'trap_mud'
  | 'trap_bounce'
  | 'trap_spinner'
  | 'prop_pillar'
  | 'prop_hoop'
  | 'prop_banner';

export type GymTrackEffect = 'none' | 'boost' | 'slow' | 'bounce' | 'spin' | 'hoop';

export interface GymTrackPiece {
  id: string;
  pieceId: GymPieceId;
  x: number; // 0..9
  y: number; // 0..4
  z: number; // 0..9
  rotation: 0 | 90 | 180 | 270;
}

export interface SavedGymTrack {
  id: string;
  name: string;
  pieces: GymTrackPiece[];
  updatedAtMs: number;
  bestTimeSec?: number;
}

export interface GymRunState {
  active: boolean;
  elapsedSec: number;
  progress: number; // 0..1
  activeEffect: GymTrackEffect;
  finished: boolean;
  coinsEarned: number;
  isNewBest: boolean;
}

export type WheelOverspeedPhase = 'none' | 'rolling' | 'thrown';

export interface WheelGameState {
  active: boolean;
  timeLeft: number; // seconds
  duration: number;
  speed: number; // 0..100 normalized cadence gauge
  distanceMeters: number;
  sweetSpotHits: number;
  overspeedPhase: WheelOverspeedPhase;
  wipedOut: boolean;
  finished: boolean;
  coinsEarned: number;
}

export interface ForageGameState {
  active: boolean;
  timeLeft: number; // seconds
  duration: number;
  carrying: number; // 0..maxCarry treats in cheeks
  maxCarry: number;
  carriedPoints: number;
  bankedScore: number;
  treatsCollected: number;
  goldenCollected: number;
  finished: boolean;
  coinsEarned: number;
}

export type NeglectMetric = 'hunger' | 'thirst' | 'happiness';

export interface NeglectZeroDays {
  hunger: number;
  thirst: number;
  happiness: number;
}

export type GraphicsQualitySetting = 'auto' | 'low' | 'medium' | 'high';

export type QualityTier = 'low' | 'medium' | 'high';

export type SicknessPhase = 'none' | 'sick' | 'ambulance_pickup' | 'waiting_room';

export interface GameSaveData {
  adopted: boolean;
  breed: HamsterBreedId;
  name: string;
  coins: number;
  stats: HamsterStats;
  petStreak: number;
  bestWheelDistance: number;
  bestForageScore: number;
  playtimeDays: number;
  dayDurationMinutes: DayDurationMinutes;
  waterTankLevel: number; // 0..100
  foodBowlLevel: number; // 0..100
  bedDirtiness: number; // 0..100
  sandBathDirtiness: number; // 0..100
  storedHouseFood: StoredHouseFood[]; // max 4 pieces
  ignoredFloorFood: IgnoredFloorFood[]; // auto-disappears after 2 in-game days
  doctorVisits: number; // 0..4 (up to 3 allowed; 4th requires game reset)
  neglectZeroDays: NeglectZeroDays; // continuous in-game days each metric has stayed at 0%
  sicknessPhase: SicknessPhase;
  sickReason: NeglectMetric | null;
  doctorReturnAtMs: number | null;
  activeWallpaper: string;
  activeFloor: string;
  activeWallArt: string;
  timeMode: TimeMode;
  lighting: LightingSettings;
  graphicsQuality: GraphicsQualitySetting;
  autoCare: boolean;
  muted: boolean;
  inventory: Record<string, number>; // itemId -> count (treats + unplaced items)
  ownedWallpapers: string[];
  ownedFloors: string[];
  ownedWallArt: string[];
  placedItems: PlacedItem[];
  unlockedMoments: string[];
  currentRoom: RoomId;
  unlockedRooms: RoomId[];
  daysInNewestRoom: number;
  roomLayouts: Partial<Record<RoomId, RoomLayout>>;
  gymActiveTrack: GymTrackPiece[];
  gymSavedTracks: SavedGymTrack[];
  gymActiveSavedTrackId: string | null;
}

export interface FloatingToast {
  id: number;
  text: string;
  tone: 'amber' | 'sage' | 'sky' | 'berry';
}
