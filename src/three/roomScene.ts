import { findPath, PathPoint } from '../game/pathfinding';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CATALOG_BY_ID,
  GRID_SIZE,
  calculateForageMultiplier,
  getBreedBehaviorProfile,
  getCircadianActivityProfile,
  getItemFootprint,
  getOccupiedCells,
  gridToWorldCenter,
  lampIntensityFromStep,
} from '../game/catalog';
import {
  GAME_HITBOX_SPECS,
  WorldAabb,
  computeWorldAabb,
  getPropHitboxSpec,
  isPointInsideAnyAabb,
  resolveCircleVsAabbs,
} from '../game/hitboxes';
import {
  SLEEP_PETS_TO_WAKE,
  TOY_TAPS_TO_PLAY,
  ToyInteractiveRole,
  decideFloorFoodTapAction,
  decideFloorTapReaction,
  findNearestFloorFood,
  isToyRole,
  pickScatterSpots,
  registerSleepPet,
  registerToyTap,
} from '../game/interactions';
import { cozyAudio } from '../game/audio';
import { HamsterMomentSnapshot } from '../game/moments';
import { findClearAmbulanceSpot } from '../game/sickness';
import {
  BedOverlayState,
  CameraMode,
  DayDurationMinutes,
  FoodBowlOverlayState,
  GraphicsQualitySetting,
  HamsterBreedId,
  HamsterStats,
  IgnoredFloorFood,
  InteractionMode,
  LightingSettings,
  PlacedItem,
  QualityTier,
  RoomId,
  SandBathOverlayState,
  SicknessPhase,
  StoredHouseFood,
  TimeMode,
  WaterTankOverlayState,
  WheelOverspeedPhase,
} from '../game/types';
import { CuteAmbulance } from './ambulanceModel';
import {
  FurnitureBuildResult,
  buildFurnitureModel,
  buildTreatMesh,
} from './furnitureModels';
import { HamsterPose, ProceduralHamster } from './hamsterModel';
import {
  AdaptiveFpsMonitor,
  QualityProfile,
  classifyHardwareTier,
  getQualityProfile,
  probeHardwareSignals,
  resolveQualityTier,
} from './performance';
import { RoomShell, buildRoomShell } from './roomShells';
import {
  GYM_GRID_X,
  GYM_GRID_Y,
  GYM_GRID_Z,
  GYM_PIECES_BY_ID,
  GymWaypoint,
  WorldPort,
  canPlaceGymPiece,
  computePortSnapPlacement,
  getOpenPorts,
  gymVoxelToWorld,
} from '../game/gymTrack';
import {
  GymPieceId,
  GymRunState,
  GymTrackEffect,
  GymTrackPiece,
} from '../game/types';
import {
  GymPieceMeshBuild,
  buildAutoSupportStilts,
  buildGymPieceMesh,
} from './gymModels';
import { createSoftShadowTexture } from './textures';

export interface RoomEngineCallbacks {
  onPetted: () => void;
  onSleepPetStirred?: (count: number, needed: number) => void;
  onWokeFromPetting?: () => void;
  onToyTapped?: (
    itemId: string,
    tapCount: number,
    needed: number,
    startedPlaying: boolean,
    sleeping: boolean
  ) => void;
  onToyPlayed?: (itemId: string, role: ToyInteractiveRole) => void;
  onWheelGameTap?: () => void;
  onTreatEaten: (treatId: string) => void;
  onScatterComplete?: (treatId: string) => void;
  onBowlSnackEaten: () => void;
  onDrankWater: () => void;
  onSleepChanged: (sleeping: boolean) => void;
  onAutonomousWheelComplete: () => void;
  onClickedWheel: () => void;
  onClickedLamp?: () => void;
  onLampUpdated?: (
    instanceId: string,
    lampOn: boolean,
    intensityStep: 0 | 1 | 2,
    isIntensityChange: boolean
  ) => void;
  onWaterTankLevelChanged?: (level: number, filling: boolean) => void;
  onWaterTankOverlay?: (overlay: WaterTankOverlayState) => void;
  onFoodBowlLevelChanged?: (level: number, filling: boolean) => void;
  onFoodBowlOverlay?: (overlay: FoodBowlOverlayState) => void;
  onFoodBowlEmptyClick?: () => void;
  onBedDirtinessChanged?: (dirtiness: number, cleaning: boolean) => void;
  onBedOverlay?: (overlay: BedOverlayState) => void;
  onSandBathDirtinessChanged?: (dirtiness: number, sifting: boolean) => void;
  onSandBathOverlay?: (overlay: SandBathOverlayState) => void;
  onSandBathCompleted?: () => void;
  onDigBoxTreasure?: (coins: number) => void;
  onVinylToggled?: (playing: boolean) => void;
  onWheelOverspeedPhase?: (phase: WheelOverspeedPhase) => void;
  onWheelThrowComplete?: () => void;
  onFoodStoredInHouse?: (treatId: string) => void;
  onFoodIgnoredOnFloor?: (treatId: string, x: number, z: number) => void;
  onAteFloorFood?: (foodId: string, treatId: string) => void;
  onFloorFoodStashed?: (foodId: string, treatId: string) => void;
  onCleanedFloorFood?: (foodId: string, treatId: string) => void;
  onFloorFoodStillFull?: () => void;
  onAteHouseStash?: () => void;
  onForageCollected?: (points: number, isGolden: boolean, carrying: number, maxCarry: number) => void;
  onForageBanked?: (bankedPoints: number, count: number) => void;
  onGridPlaceCommit: (
    itemId: string,
    gridX: number,
    gridZ: number,
    rotation: 0 | 90 | 180 | 270,
    movingInstanceId: string | null,
    variantId?: string
  ) => void;
  onSelectPlacedItem: (placed: PlacedItem | null) => void;
  onTimeOfDayLabel: (label: string, isNight: boolean) => void;
  onAmbulanceDeparted?: () => void;
  onWebGLFallback?: () => void;
  onQualityTierChanged?: (
    activeTier: QualityTier,
    detectedTier: QualityTier,
    autoDowngraded: boolean
  ) => void;
  onGymPiecePlaceCommit?: (
    pieceId: GymPieceId,
    x: number,
    y: number,
    z: number,
    rotation: 0 | 90 | 180 | 270,
    movingId: string | null
  ) => void;
  onGymPieceSelect?: (piece: GymTrackPiece | null) => void;
  onGymHoverChange?: (info: {
    x: number;
    y: number;
    z: number;
    valid: boolean;
    snapped: boolean;
  } | null) => void;
  onGymRunUpdate?: (state: GymRunState) => void;
  onGymRunFinished?: (elapsedSec: number, coinsEarned: number) => void;
}

interface ForageSpawn {
  id: number;
  treatId: string;
  isGolden: boolean;
  points: number;
  pos: THREE.Vector3;
  group: THREE.Group;
  treatMesh: THREE.Group;
  ringMesh: THREE.Mesh;
  hitBox: THREE.Mesh;
  bobOffset: number;
}

interface ActiveTreat {
  id: number;
  treatId: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  settled: boolean;
  beingEaten: boolean;
  forStorage?: boolean;
  ignored?: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  kind: 'heart' | 'crumb' | 'drop' | 'zzz' | 'sparkle';
}

interface ScatterMorsel {
  id: number;
  treatId: string;
  group: THREE.Group;
  treatMesh: THREE.Group;
  ringMesh: THREE.Mesh;
  pos: THREE.Vector3;
  velY: number;
  settled: boolean;
}

interface FloorTapRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface PlacedSceneObject {
  data: PlacedItem;
  build: FurnitureBuildResult;
  hitBox: THREE.Mesh;
  aabb: WorldAabb;
  tapCount: number;
  tapWindowStart: number;
  lastTapAt: number;
  tunnelWiggle: number;
  seesawAngle: number;
  seesawVel: number;
  doorOpen: boolean;
  doorAngle: number;
  ballPos: THREE.Vector3;
  ballVel: THREE.Vector3;
  lampGlow: number;
}

// Module-scope scratch math objects (zero GC allocations inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _hugPrevHit = new THREE.Vector3();
const _hugDragVel = new THREE.Vector3();
const _pullDragPlane = new THREE.Plane();
const _pullStartWorld = new THREE.Vector3();
const _pullCurWorld = new THREE.Vector3();
const _pullNormalWorld = new THREE.Vector3();
const _pullDelta = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _normalMatrix = new THREE.Matrix3();
const _quat = new THREE.Quaternion();
const _quat2 = new THREE.Quaternion();
const _quat3 = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _mouse = new THREE.Vector2();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export class HamsterRoomEngine {
  private container: HTMLElement;
  private callbacks: RoomEngineCallbacks;
  private isSoftwareGl: boolean;
  private graphicsQuality: GraphicsQualitySetting = 'auto';
  private detectedTier: QualityTier = 'high';
  private qualityProfile!: QualityProfile;
  private fpsMonitor!: AdaptiveFpsMonitor;
  private lastRenderTimeMs = 0;
  private shadowFrameCounter = 0;
  private wheelParticleTimer = 0;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private clock = new THREE.Clock();
  private raycaster = new THREE.Raycaster();
  private frameId = 0;
  private disposed = false;

  // Shared procedural textures
  private shadowTex!: THREE.CanvasTexture;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private maxAnisotropy = 4;

  // Modular room shell architecture
  private roomShell!: RoomShell;

  // Dynamic Day/Night & Interior Lighting Rig
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private windowBounceLight!: THREE.SpotLight;
  private ceilingLight!: THREE.PointLight;
  private hugKeyLight!: THREE.PointLight;
  private timeMode: TimeMode = 'auto';
  private lightingSettings: LightingSettings = {
    lampMode: 'off',
    lampBrightness: 0.85,
    ceilingLightOn: false,
  };
  private dayDurationMinutes: DayDurationMinutes = 5;
  private cyclePhase = 0.24; // 0..1
  private ceilingCurrentGlow = 0;
  private lastDayLabel = '';
  private lastNightFlag = false;

  // Water tank, food bowl capacity, bed dirtiness, long-press actions & projected overlays
  private waterTankLevel = 100;
  private waterFillSoundTimer = 0;
  private lastWaterOverlayEmit = 0;
  private foodBowlLevel = 100;
  private foodFillSoundTimer = 0;
  private lastFoodOverlayEmit = 0;
  private bedDirtiness = 0;
  private bedCleanSoundTimer = 0;
  private bedStinkTimer = 0;
  private lastBedOverlayEmit = 0;
  private bedDirtGroup = new THREE.Group();
  private sandBathDirtiness = 0;
  private sandSiftSoundTimer = 0;
  private lastSandBathOverlayEmit = 0;
  private enrichmentSoundTimer = 0;
  private vinylPlaying = false;
  private vinylParticleTimer = 0;
  private perchPoseMode: 'meerkat' | 'pancake' = 'meerkat';
  private bedStashAlerted = false;
  private longPressTarget: {
    instanceId: string;
    role: 'water' | 'food' | 'lamp' | 'bed' | 'sand_bath' | 'floor_food';
    startedAt: number;
    fired: boolean;
  } | null = null;

  // Stored house food (max 4) & ignored floor food (expires after 2 days)
  private storedHouseFood: StoredHouseFood[] = [];
  private ignoredFloorFood: IgnoredFloorFood[] = [];
  private houseStashGroup = new THREE.Group();
  private ignoredFoodGroup = new THREE.Group();
  private floorFoodMeshes = new Map<string, THREE.Group>();
  private floorFoodHitBoxes: THREE.Mesh[] = [];
  private activeFloorFoodId: string | null = null;
  private activeFloorFoodMode: 'eat' | 'stash' = 'eat';
  private carryingFloorFoodId: string | null = null;
  private carryingStashTreatId: string | null = null;

  // Live stats snapshot for autonomous AI decisions
  private latestStats: HamsterStats = {
    happiness: 84,
    hunger: 76,
    thirst: 78,
    sleepiness: 22,
  };
  private autoCareEnabled = false;

  // Hamster & Autonomous AI
  private hamster!: ProceduralHamster;
  private breedId: HamsterBreedId = 'syrian';
  private hamsterPos = new THREE.Vector3(0.4, 0, 0.5);
  private hamsterSavedFloorPos = new THREE.Vector3(0.4, 0, 0.5);
  private hamsterYaw = 0.45;
  private hamsterPose: HamsterPose = 'idle';
  private aiState:
    | 'idle'
    | 'wander'
    | 'grooming'
    | 'stretching'
    | 'meerkat'
    | 'pancake_lounge'
    | 'to_treat'
    | 'eating'
    | 'to_floor_food'
    | 'eating_floor_food'
    | 'to_stash_treat'
    | 'carry_to_house'
    | 'to_house_snack'
    | 'to_bowl'
    | 'eating_bowl'
    | 'to_water'
    | 'drinking'
    | 'to_bed'
    | 'sleeping'
    | 'to_wheel'
    | 'auto_wheel'
    | 'to_ball'
    | 'to_seesaw'
    | 'playing_seesaw'
    | 'to_tunnel'
    | 'playing_tunnel'
    | 'to_sand_bath'
    | 'sand_bathing'
    | 'to_dig_box'
    | 'digging'
    | 'to_chew'
    | 'chewing'
    | 'unloading_stash'
    | 'grooving'
    | 'to_perch'
    | 'perching'
    | 'called_to_spot'
    | 'scent_hunting'
    | 'wheel_game'
    | 'forage_game'
    | 'hug'
    | 'sick'
    | 'ambulance_boarding'
    | 'at_doctor' = 'idle';
  private aiTarget = new THREE.Vector3(0.4, 0, 0.5);
  private aiTimer = 2.0;

  // Sickness & Cute Ambulance Pickup Sequence
  private sicknessPhase: SicknessPhase = 'none';
  private ambulance: CuteAmbulance | null = null;
  private ambulancePhase:
    | 'idle'
    | 'drive_in'
    | 'open_doors'
    | 'hamster_walk'
    | 'hamster_hop_in'
    | 'close_doors'
    | 'drive_out' = 'idle';
  private ambulancePos = new THREE.Vector3(5.6, 0, 0.5);
  private ambulanceYaw = -Math.PI / 2;
  private ambulanceStopPos = new THREE.Vector3(0.8, 0, 0.5);
  private ambulanceTimer = 0;
  private ambulanceSirenTimer = 0;
  private ambulanceHopStart = new THREE.Vector3();
  private ambulanceHopEnd = new THREE.Vector3();
  private activeTreatTarget: ActiveTreat | null = null;
  private activeToyInstanceId: string | null = null;
  private sleepPetCount = 0;
  private nibbleSoundTimer = 0;
  private groomSoundTimer = 0;
  private sleepZTimer = 0;
  private wheelClickTimer = 0;
  private currentWheelSpeed = 0;
  private wheelAngularVel = 0;
  private wheelWipeoutPhase: WheelOverspeedPhase = 'none';
  private wheelRollAngle = -Math.PI / 2;
  private wheelWipeoutTimer = 0;
  private wheelThrowVel = new THREE.Vector3();
  private wheelThrowSpin = new THREE.Vector3();
  private wheelThrowSettled = false;
  private wheelThrowNotified = false;

  // Seed Rush (Cheek-Stuff Foraging) Mini-Game State
  private forageGroup = new THREE.Group();
  private forageItems: ForageSpawn[] = [];
  private forageBeacon: THREE.Mesh | null = null;
  private forageBeaconMat: THREE.MeshBasicMaterial | null = null;
  private forageBankHitBox: THREE.Mesh | null = null;
  private forageTargetId: number | null = null;
  private forageHeadingToBank = false;
  private forageCarrying = 0;
  private forageCarriedPoints = 0;
  private readonly forageMaxCarry = 5;
  private forageSeq = 1;
  private forageBankPos = new THREE.Vector3(-2.1, 0, -2.1);
  private foragePhase = 0;

  // Dynamic Placed Furniture & Toys
  private placedMap = new Map<string, PlacedSceneObject>();
  private placedByRole = new Map<string, PlacedSceneObject>();
  private placedHitBoxes: THREE.Mesh[] = [];
  private placedItemsList: PlacedItem[] = [];
  private propAabbs: WorldAabb[] = [];
  private furnitureGroup = new THREE.Group();

  // Active Tossed Physics Treats & Pooled Particles
  private activeTreats: ActiveTreat[] = [];
  private nextTreatSeq = 1;
  private particles: Particle[] = [];
  private particlePool: Particle[] = [];
  private heartGeo!: THREE.ShapeGeometry;
  private crumbGeo!: THREE.DodecahedronGeometry;
  private dropGeo!: THREE.SphereGeometry;
  private tapRingGeo!: THREE.RingGeometry;
  private lastWaterOverlayKey = '';
  private lastFoodOverlayKey = '';
  private lastBedOverlayKey = '';
  private lastSandBathOverlayKey = '';

  // Phase 4: Hug Mode Hand-Feeding, Floor Tap Ripples & Scatter-Feed Scent Hunt
  private hugTreat: {
    treatId: string;
    mesh: THREE.Group;
    timer: number;
    duration: number;
    nibbleSoundTimer: number;
  } | null = null;
  private floorTapRings: FloorTapRing[] = [];
  private scatterMorsels: ScatterMorsel[] = [];
  private scatterTreatId: string | null = null;
  private scatterActiveMorselId: number | null = null;
  private scatterMunchTimer = 0;
  private scatterEatenCount = 0;
  private scatterSeq = 1;
  private unreachableScatterMorselIds = new Set<number>();
  private treatStuckTimer = 0;
  private treatLastProgressDist = Infinity;
  private treatLastTargetKey = '';

  // Interaction & Decorate Mode
  private interactionMode: InteractionMode = 'care';
  private gridOverlayGroup = new THREE.Group();
  private ghostGroup: THREE.Group | null = null;
  private ghostRing!: THREE.Mesh;
  private ghostRingMat!: THREE.MeshBasicMaterial;
  private placingItemId: string | null = null;
  private placingVariantId: string | undefined = undefined;
  private movingInstanceId: string | null = null;
  private placingRotation: 0 | 90 | 180 | 270 = 0;
  private hoverGridX = 2;
  private hoverGridZ = 2;
  private hoverValid = false;

  // Pointer, Hover Fur-Ruffle & Pull-Squeeze Drag State
  private isPointerDown = false;
  private isPettingDrag = false;
  private isPullSqueezeDrag = false;
  private pullGrabbedMesh: THREE.Object3D | null = null;
  private pullGrabbedUv: THREE.Vector2 | undefined = undefined;
  private pullMovedEnough = false;
  private hasHoverFurHit = false;
  private lastBallSoundAt = 0;
  private lastHoverRuffleTime = 0;
  private pointerDownPos = new THREE.Vector2();
  private lastPetPos = new THREE.Vector2();
  private lastHoverCheck = 0;
  private petSoundCooldown = 0;

  // Camera Presets & Smooth Damping
  private cameraMode: CameraMode = 'room';
  private cameraTransitionActive = false;
  private camGoalPos = new THREE.Vector3(7.8, 6.9, 7.8);
  private camGoalTarget = new THREE.Vector3(0, 0.55, 0);

  // ==================== GYM 3D TRACK BUILDER & RUNNER STATE ====================
  private gymGroup = new THREE.Group();
  private gymPiecesGroup = new THREE.Group();
  private gymSupportsGroup = new THREE.Group();
  private gymGridGroup = new THREE.Group();
  private gymPortRingsGroup = new THREE.Group();
  private gymSelectionRing!: THREE.Mesh;
  private gymGhostGroup: THREE.Group | null = null;
  private gymGhostBox!: THREE.Mesh;
  private gymGhostBoxMat!: THREE.MeshBasicMaterial;
  private gymTrackPieces: GymTrackPiece[] = [];
  private gymPieceMap = new Map<string, { data: GymTrackPiece; build: GymPieceMeshBuild }>();
  private gymPieceHitBoxes: THREE.Mesh[] = [];
  private gymPortHitMeshes: THREE.Mesh[] = [];
  private gymOpenPorts: WorldPort[] = [];
  private gymBuildLayer = 0; // 0..4
  private gymPlacingPieceId: GymPieceId | null = null;
  private gymPlacingRotation: 0 | 90 | 180 | 270 = 0;
  private gymMovingPieceId: string | null = null;
  private gymSelectedPieceId: string | null = null;
  private gymHoverX = 4;
  private gymHoverY = 0;
  private gymHoverZ = 4;
  private gymHoverRotation: 0 | 90 | 180 | 270 = 0;
  private gymHoverValid = false;
  private gymHoverSnapped = false;
  private gymBuildPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Gym Runner State
  private gymRunWaypoints: GymWaypoint[] = [];
  private gymRunTotalLength = 0;
  private gymRunDist = 0;
  private gymRunElapsed = 0;
  private gymRunSpinPause = 0;
  private gymRunLastSpunPieceId: string | null = null;
  private gymRunRewardCoins = 0;
  private gymRunFinished = false;
  private gymRunActiveEffect: GymTrackEffect = 'none';
  private gymRunLastEmitAt = 0;
  private gymRunSparkleAccum = 0;

  constructor(
    container: HTMLElement,
    initialBreed: HamsterBreedId,
    initialWallpaper: string,
    initialPlaced: PlacedItem[],
    callbacks: RoomEngineCallbacks,
    initialFloor = 'fl_warm_oak',
    initialWallArt = 'art_sun_hills',
    initialGraphicsQuality: GraphicsQualitySetting = 'auto',
    initialRoom: RoomId = 'bedroom'
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.breedId = initialBreed;
    this.graphicsQuality = initialGraphicsQuality;

    const hwSignals = probeHardwareSignals();
    this.isSoftwareGl = hwSignals.isSoftwareGl;
    this.detectedTier = classifyHardwareTier(hwSignals);
    const activeTier = resolveQualityTier(initialGraphicsQuality, this.detectedTier);
    this.qualityProfile = getQualityProfile(activeTier, this.isSoftwareGl);
    this.fpsMonitor = new AdaptiveFpsMonitor(activeTier);

    try {
      this.initRenderer();
    } catch {
      callbacks.onWebGLFallback?.();
      return;
    }

    this.initSceneAndLighting();
    this.installRoomShell(initialRoom, initialWallpaper, initialFloor, initialWallArt);
    this.initParticleGeometries();
    this.initGridOverlay();
    this.initGymOverlay();

    this.hamster = new ProceduralHamster(
      initialBreed,
      this.maxAnisotropy,
      this.shadowTex,
      this.isSoftwareGl,
      this.qualityProfile
    );
    this.hamster.root.position.copy(this.hamsterPos);
    this.hamster.root.rotation.y = this.hamsterYaw;
    this.scene.add(this.hamster.root);

    this.scene.add(this.furnitureGroup);
    this.scene.add(this.forageGroup);
    this.scene.add(this.houseStashGroup);
    this.scene.add(this.ignoredFoodGroup);
    this.scene.add(this.bedDirtGroup);
    this.scene.add(this.gymGroup);
    this.syncPlacedItems(initialPlaced);

    if (initialRoom === 'gym') {
      this.enterGymVisualMode();
    }

    this.bindEvents();
    this.onResize();

    if (!this.isSoftwareGl && this.qualityProfile.tier !== 'low') {
      this.renderer.compile(this.scene, this.camera);
    }

    this.callbacks.onQualityTierChanged?.(
      this.qualityProfile.tier,
      this.detectedTier,
      false
    );

    this.clock.start();
    this.tick();
  }

  private initRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.qualityProfile.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.qualityProfile.maxPixelRatio)
    );
    this.renderer.shadowMap.enabled = this.qualityProfile.shadowsEnabled;
    this.renderer.shadowMap.type = this.qualityProfile.softShadows
      ? THREE.PCFSoftShadowMap
      : THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = this.qualityProfile.shadowUpdateInterval <= 1;
    this.renderer.shadowMap.needsUpdate = true;
    this.maxAnisotropy = Math.min(
      this.qualityProfile.maxAnisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    if (!this.disposed) {
      this.clock.start();
      this.tick();
    }
  };

  private initSceneAndLighting(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#E8E1D5');
    this.scene.fog = new THREE.FogExp2('#E8E1D5', 0.018);

    // Studio environment reflections (skipped on low tier to save shader & IBL cost)
    if (this.qualityProfile.tier !== 'low') {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.95;
      roomEnv.dispose();
      pmrem.dispose();
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 80);
    this.camera.position.set(7.8, 6.9, 7.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false;
    this.applyRoomOrbitLimits();
    this.controls.target.set(0, 0.55, 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });

    // 1. Primary Directional Sun / Moon light shining through the mullioned window
    this.sunLight = new THREE.DirectionalLight('#FFF1DA', 2.4);
    this.sunLight.position.set(-5.8, 7.2, 3.6);
    this.sunLight.castShadow = this.qualityProfile.shadowsEnabled;
    this.sunLight.shadow.mapSize.width = this.qualityProfile.sunShadowMapSize;
    this.sunLight.shadow.mapSize.height = this.qualityProfile.sunShadowMapSize;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 22;
    const d = 5.4;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = this.qualityProfile.softShadows ? 3 : 1.5;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 2. Window Sky-Bounce SpotLight flooding the interior with real sky color temperature!
    this.windowBounceLight = new THREE.SpotLight('#D6ECFF', 3.4, 14, Math.PI / 2.2, 0.85, 1.35);
    this.windowBounceLight.position.set(-3.1, 2.05, 0.0);
    this.windowBounceLight.target.position.set(1.2, 0.15, 0.25);
    this.windowBounceLight.visible = this.qualityProfile.useSecondaryFillLights;
    this.scene.add(this.windowBounceLight);
    this.scene.add(this.windowBounceLight.target);

    // 3. Sky/Ground HemisphereLight fill
    this.hemiLight = new THREE.HemisphereLight(
      '#DCEBFF',
      '#B08968',
      this.qualityProfile.tier === 'low' ? 0.98 : 0.78
    );
    this.scene.add(this.hemiLight);

    // 4. Subtle front-right fill so dark fur never loses shape
    this.rimLight = new THREE.DirectionalLight('#E8F0FF', 0.35);
    this.rimLight.position.set(5.5, 4.5, 6.0);
    this.rimLight.visible = this.qualityProfile.useSecondaryFillLights;
    this.scene.add(this.rimLight);

    // 5. Controllable Warm Room Ceiling Light (casts soft real object shadows on high tier)
    this.ceilingLight = new THREE.PointLight('#FFE2B8', 0, 13.5, 1.3);
    this.ceilingLight.position.set(0.15, 3.25, 0.15);
    if (this.qualityProfile.shadowsEnabled && this.qualityProfile.interiorLightShadows) {
      this.ceilingLight.castShadow = true;
      this.ceilingLight.shadow.mapSize.width = 1024;
      this.ceilingLight.shadow.mapSize.height = 1024;
      this.ceilingLight.shadow.bias = -0.0012;
      this.ceilingLight.shadow.radius = 2.5;
    }
    this.scene.add(this.ceilingLight);

    // 6. Dedicated soft studio light that gently fades in during Close-Up Hug Mode
    this.hugKeyLight = new THREE.PointLight('#FFF3E0', 0, 5.0, 1.5);
    this.hugKeyLight.position.set(0.8, 2.35, 1.15);
    this.scene.add(this.hugKeyLight);

    this.shadowTex = createSoftShadowTexture();
  }

  private applyRoomOrbitLimits(): void {
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 26;
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = 1.5;
  }

  private applyGymOrbitLimits(): void {
    this.controls.enablePan = true;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 28;
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minPolarAngle = 0.16;
    this.controls.maxPolarAngle = 1.52;
  }

  private applyHugOrbitLimits(): void {
    this.controls.enablePan = false;
    this.controls.minDistance = 0.95;
    this.controls.maxDistance = 2.65;
    // Full 360-degree inspection rotation around the cradled hamster!
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minPolarAngle = 0.24;
    this.controls.maxPolarAngle = 2.28;
  }

  private installRoomShell(
    room: RoomId,
    wallpaperId: string,
    floorId: string,
    wallArtId: string
  ): void {
    if (this.roomShell) {
      this.scene.remove(this.roomShell.group);
      this.roomShell.dispose();
    }
    this.roomShell = buildRoomShell(room, {
      wallpaperId,
      floorId,
      wallArtId,
      maxAnisotropy: this.maxAnisotropy,
    });
    this.scene.add(this.roomShell.group);
  }

  private initParticleGeometries(): void {
    const s = new THREE.Shape();
    s.moveTo(0, 0.03);
    s.bezierCurveTo(0, 0.075, -0.06, 0.075, -0.06, 0.025);
    s.bezierCurveTo(-0.06, -0.02, 0, -0.055, 0, -0.075);
    s.bezierCurveTo(0, -0.055, 0.06, -0.02, 0.06, 0.025);
    s.bezierCurveTo(0.06, 0.075, 0, 0.075, 0, 0.03);
    this.heartGeo = new THREE.ShapeGeometry(s);
    this.crumbGeo = new THREE.DodecahedronGeometry(0.028, 0);
    this.dropGeo = new THREE.SphereGeometry(0.03, 8, 8);
    this.tapRingGeo = new THREE.RingGeometry(0.11, 0.18, 24);
    this.tapRingGeo.rotateX(-Math.PI / 2);
  }

  private initGridOverlay(): void {
    const half = GRID_SIZE / 2;
    const linePoints: THREE.Vector3[] = [];
    for (let i = 0; i <= GRID_SIZE; i++) {
      const p = -half + i;
      linePoints.push(new THREE.Vector3(p, 0.025, -half));
      linePoints.push(new THREE.Vector3(p, 0.025, half));
      linePoints.push(new THREE.Vector3(-half, 0.025, p));
      linePoints.push(new THREE.Vector3(half, 0.025, p));
    }
    const gridGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
    const gridMat = new THREE.LineBasicMaterial({
      color: '#6E523A',
      transparent: true,
      opacity: 0.32,
    });
    const gridLines = new THREE.LineSegments(gridGeo, gridMat);
    this.gridOverlayGroup.add(gridLines);

    this.ghostRingMat = new THREE.MeshBasicMaterial({
      color: '#4A7C59',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ghostRing = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), this.ghostRingMat);
    this.ghostRing.rotation.x = -Math.PI / 2;
    this.ghostRing.position.y = 0.03;
    this.ghostRing.visible = false;
    this.gridOverlayGroup.add(this.ghostRing);

    this.gridOverlayGroup.visible = false;
    this.scene.add(this.gridOverlayGroup);
  }

  private initGymOverlay(): void {
    this.gymGroup.visible = false;
    this.gymGroup.add(this.gymPiecesGroup);
    this.gymGroup.add(this.gymSupportsGroup);
    this.gymGroup.add(this.gymGridGroup);
    this.gymGroup.add(this.gymPortRingsGroup);

    // 10x10 moveable 3D build-layer grid
    const halfX = GYM_GRID_X / 2;
    const halfZ = GYM_GRID_Z / 2;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= GYM_GRID_X; i++) {
      const px = -halfX + i;
      pts.push(new THREE.Vector3(px, 0.02, -halfZ));
      pts.push(new THREE.Vector3(px, 0.02, halfZ));
    }
    for (let j = 0; j <= GYM_GRID_Z; j++) {
      const pz = -halfZ + j;
      pts.push(new THREE.Vector3(-halfX, 0.02, pz));
      pts.push(new THREE.Vector3(halfX, 0.02, pz));
    }
    const lines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({
        color: '#3B6E4E',
        transparent: true,
        opacity: 0.38,
      })
    );
    this.gymGridGroup.add(lines);

    // Translucent build-layer sheet (subtle hint when elevated above Y=0)
    const layerSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(GYM_GRID_X, GYM_GRID_Z),
      new THREE.MeshBasicMaterial({
        color: '#6BB88A',
        transparent: true,
        opacity: 0.07,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    layerSheet.rotation.x = -Math.PI / 2;
    layerSheet.position.y = 0.015;
    layerSheet.name = 'gymLayerSheet';
    this.gymGridGroup.add(layerSheet);

    // 3D voxel footprint highlight box for ghost placement
    this.gymGhostBoxMat = new THREE.MeshBasicMaterial({
      color: '#4A7C59',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.gymGhostBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.96, 0.96),
      this.gymGhostBoxMat
    );
    this.gymGhostBox.visible = false;
    this.gymGroup.add(this.gymGhostBox);

    // Selected piece highlight ring
    this.gymSelectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 28),
      new THREE.MeshBasicMaterial({
        color: '#E08B2B',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.gymSelectionRing.rotation.x = -Math.PI / 2;
    this.gymSelectionRing.visible = false;
    this.gymGroup.add(this.gymSelectionRing);
  }

  private enterGymVisualMode(): void {
    this.gymGroup.visible = true;
    this.furnitureGroup.visible = false;
    this.forageGroup.visible = false;
    this.houseStashGroup.visible = false;
    this.ignoredFoodGroup.visible = false;
    this.bedDirtGroup.visible = false;
    this.gridOverlayGroup.visible = false;
    this.interactionMode = 'gym_build';

    this.applyGymOrbitLimits();
    this.sunLight.shadow.camera.left = -8;
    this.sunLight.shadow.camera.right = 8;
    this.sunLight.shadow.camera.top = 8;
    this.sunLight.shadow.camera.bottom = -8;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;

    this.camGoalPos.set(11.8, 9.4, 11.8);
    this.camGoalTarget.set(0, 1.35, 0);
    this.cameraTransitionActive = true;
    this.positionHamsterAtGymStart();
  }

  private exitGymVisualMode(): void {
    this.stopGymRun();
    this.clearGymGhost();
    this.gymPlacingPieceId = null;
    this.gymMovingPieceId = null;
    this.gymSelectedPieceId = null;
    this.gymSelectionRing.visible = false;
    this.gymGroup.visible = false;

    this.furnitureGroup.visible = true;
    this.forageGroup.visible = true;
    this.houseStashGroup.visible = true;
    this.ignoredFoodGroup.visible = true;
    this.bedDirtGroup.visible = true;

    this.applyRoomOrbitLimits();
    this.sunLight.shadow.camera.left = -5.4;
    this.sunLight.shadow.camera.right = 5.4;
    this.sunLight.shadow.camera.top = 5.4;
    this.sunLight.shadow.camera.bottom = -5.4;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
  }

  private positionHamsterAtGymStart(): void {
    const start = this.gymTrackPieces.find((p) => p.pieceId === 'start_gate');
    if (start) {
      const w = gymVoxelToWorld(start.x, start.y, start.z);
      this.hamsterPos.set(w.x, w.y + 0.25, w.z);
      this.hamsterYaw = THREE.MathUtils.degToRad(start.rotation);
    } else {
      this.hamsterPos.set(0, 0, 0);
      this.hamsterYaw = 0;
    }
    if (this.hamster) {
      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
    }
  }

  // ==================== PUBLIC API FOR REACT ====================

  public setBreed(breedId: HamsterBreedId): void {
    this.breedId = breedId;
    this.hamster?.applyBreedVisuals(breedId);
  }

  public setRoom(
    room: RoomId,
    wallpaperId: string,
    floorId: string,
    wallArtId: string
  ): void {
    const prevRoom = this.roomShell?.room;
    if (prevRoom === room) {
      this.setWallpaper(wallpaperId);
      this.setFloor(floorId);
      this.setWallArt(wallArtId);
      return;
    }

    if (prevRoom === 'gym') {
      this.exitGymVisualMode();
    }

    this.installRoomShell(room, wallpaperId, floorId, wallArtId);
    this.clearScatterMorsels();
    for (const tr of this.activeTreats) {
      this.scene.remove(tr.mesh);
      this.disposeObject3D(tr.mesh);
    }
    this.activeTreats = [];

    this.navPath = [];
    this.navKey = '';
    this.navBlocker = null;
    this.climbBox = null;
    this.activeToyInstanceId = null;

    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }

    if (room === 'gym') {
      this.enterGymVisualMode();
      return;
    }

    if (this.sicknessPhase === 'none' && this.aiState !== 'hug') {
      this.aiState = 'idle';
      this.aiTimer = 1.6;
      this.hamsterPos.set(0.2, 0, 0.35);
      this.hamsterYaw = 0.35;
      this.hamster?.resetRelaxation();
      this.hamster?.triggerHappyHop(0.75);
      this.spawnParticles(0.2, 0.35, 0.35, 'sparkle', 5);
    }

    if (this.cameraMode === 'room') {
      this.camGoalPos.set(7.8, 6.9, 7.8);
      this.camGoalTarget.set(0, 0.55, 0);
      this.cameraTransitionActive = true;
    }
  }

  public setWallpaper(wallpaperId: string): void {
    this.roomShell?.setWallpaper(wallpaperId, this.maxAnisotropy);
  }

  public setFloor(floorId: string): void {
    this.roomShell?.setFloor(floorId, this.maxAnisotropy);
  }

  public setWallArt(wallArtId: string): void {
    this.roomShell?.setWallArt(wallArtId, this.maxAnisotropy);
  }

  public getQualityInfo(): { activeTier: QualityTier; detectedTier: QualityTier } {
    return { activeTier: this.qualityProfile.tier, detectedTier: this.detectedTier };
  }

  public setGraphicsQuality(setting: GraphicsQualitySetting): void {
    this.graphicsQuality = setting;
    const targetTier = resolveQualityTier(setting, this.detectedTier);
    this.fpsMonitor.reset(targetTier);
    if (targetTier !== this.qualityProfile.tier) {
      this.applyQualityTier(targetTier, false);
    }
  }

  private applyQualityTier(tier: QualityTier, autoDowngraded: boolean): void {
    this.qualityProfile = getQualityProfile(tier, this.isSoftwareGl);
    if (!this.renderer || this.disposed) return;

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.qualityProfile.maxPixelRatio)
    );
    this.renderer.shadowMap.enabled = this.qualityProfile.shadowsEnabled;
    this.renderer.shadowMap.type = this.qualityProfile.softShadows
      ? THREE.PCFSoftShadowMap
      : THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = this.qualityProfile.shadowUpdateInterval <= 1;
    this.renderer.shadowMap.needsUpdate = true;
    this.maxAnisotropy = Math.min(
      this.qualityProfile.maxAnisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );

    if (this.sunLight) {
      this.sunLight.castShadow = this.qualityProfile.shadowsEnabled;
      this.sunLight.shadow.radius = this.qualityProfile.softShadows ? 3 : 1.5;
    }
    if (this.ceilingLight) {
      this.ceilingLight.castShadow =
        this.qualityProfile.shadowsEnabled && this.qualityProfile.interiorLightShadows;
    }
    if (this.windowBounceLight) {
      this.windowBounceLight.visible = this.qualityProfile.useSecondaryFillLights;
    }
    if (this.rimLight) {
      this.rimLight.visible = this.qualityProfile.useSecondaryFillLights;
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = this.qualityProfile.tier === 'low' ? 0.98 : 0.78;
    }

    for (const entry of this.placedMap.values()) {
      if (entry.build.lampSpot) {
        entry.build.lampSpot.castShadow =
          this.qualityProfile.shadowsEnabled && this.qualityProfile.interiorLightShadows;
      }
    }

    // Rebuild hamster so fur shell count, comb-map size, and shader complexity match the new tier
    if (this.hamster) {
      const prevPos = this.hamster.root.position.clone();
      const prevRotY = this.hamster.root.rotation.y;
      this.scene.remove(this.hamster.root);
      this.hamster.dispose();
      this.hamster = new ProceduralHamster(
        this.breedId,
        this.maxAnisotropy,
        this.shadowTex,
        this.isSoftwareGl,
        this.qualityProfile
      );
      this.hamster.root.position.copy(prevPos);
      this.hamster.root.rotation.y = prevRotY;
      this.scene.add(this.hamster.root);
    }

    this.onResize();
    this.callbacks.onQualityTierChanged?.(
      this.qualityProfile.tier,
      this.detectedTier,
      autoDowngraded
    );
  }

  public setTimeMode(mode: TimeMode): void {
    this.timeMode = mode;
  }

  public setLightingSettings(settings: LightingSettings): void {
    this.lightingSettings = { ...settings };
  }

  public updateStatsSnapshot(stats: HamsterStats, autoCare: boolean): void {
    this.latestStats = { ...stats };
    this.autoCareEnabled = autoCare;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.cameraTransitionActive = true;
    if (mode === 'room') {
      this.applyRoomOrbitLimits();
      this.camGoalPos.set(7.8, 6.9, 7.8);
      this.camGoalTarget.set(0, 0.55, 0);
    } else if (mode === 'hamster') {
      this.applyRoomOrbitLimits();
      this.camGoalTarget.set(this.hamsterPos.x, 0.35, this.hamsterPos.z);
      this.camGoalPos.set(
        this.hamsterPos.x + 2.9,
        2.45,
        this.hamsterPos.z + 2.9
      );
    } else if (mode === 'wheel') {
      this.applyRoomOrbitLimits();
      const wheel = this.findPlacedByRole('wheel');
      if (wheel) {
        const p = wheel.build.group.position;
        this.camGoalTarget.set(p.x, 0.82, p.z);
        this.camGoalPos.set(p.x + 2.85, 2.35, p.z + 3.65);
      }
    } else if (mode === 'hug') {
      this.applyHugOrbitLimits();
      this.camGoalTarget.set(0, 1.72, 0.04);
      this.camGoalPos.set(0.85, 2.1, 1.55);
    }
  }

  /**
   * Renders a crisp on-demand WebGL frame and returns a PNG data URL alongside
   * the hamster's live pose/state snapshot for Photo Mode & Hamster Moments.
   */
  public captureSnapshot(): { dataUrl: string; snapshot: HamsterMomentSnapshot } | null {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return null;
    try {
      this.renderer.render(this.scene, this.camera);
      const dataUrl = this.renderer.domElement.toDataURL('image/png');
      const snapshot: HamsterMomentSnapshot = {
        pose: this.hamsterPose,
        aiState: this.aiState,
        isNight: this.lastNightFlag,
        cheekPuff: this.hamster ? this.hamster.getCheekPuffLevel() : 0,
        pancakeAmount: this.hamster ? this.hamster.getPancakeAmount() : 0,
        isHugFeeding: this.aiState === 'hug' && this.hugTreat !== null,
        vinylPlaying: this.vinylPlaying,
      };
      return { dataUrl, snapshot };
    } catch {
      return null;
    }
  }

  /**
   * Picks up the hamster into Close-Up Hug Mode with 360-degree camera orbit & direct fur touch physics.
   */
  public enterHugMode(): void {
    if (this.aiState === 'hug') return;
    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }
    this.hamsterSavedFloorPos.copy(this.hamsterPos);
    this.hamsterSavedFloorPos.y = 0;
    this.clampToRoom(this.hamsterSavedFloorPos);

    this.aiState = 'hug';
    this.interactionMode = 'hug';
    this.gridOverlayGroup.visible = false;
    this.clearGhost();
    this.hamster.applyPetImpulse(0, 0, 0.65);
    cozyAudio.playHappyChirp(2);
    this.setCameraMode('hug');
  }

  public resetHugCamera(): void {
    if (this.aiState !== 'hug') return;
    this.cameraTransitionActive = true;
    this.camGoalTarget.set(0, 1.72, 0.04);
    this.camGoalPos.set(0.85, 2.1, 1.55);
  }

  public triggerHugTickle(): void {
    if (this.aiState !== 'hug') return;
    this.hamster.triggerFullFurRuffle();
    this.spawnParticles(0, 1.95, 0.1, 'heart', 5);
    cozyAudio.playHappyChirp(4);
    this.callbacks.onPetted();
  }

  /**
   * Hand-feeds a treat directly in front of the hamster's snout while lifted in Hug Mode.
   */
  public feedTreatInHug(treatId: string): boolean {
    if (this.aiState !== 'hug' || this.hugTreat !== null) return false;
    const mesh = buildTreatMesh(treatId);
    const fwdX = Math.sin(this.hamsterYaw);
    const fwdZ = Math.cos(this.hamsterYaw);
    mesh.position.set(
      this.hamsterPos.x + fwdX * 0.42,
      this.hamsterPos.y + 0.31,
      this.hamsterPos.z + fwdZ * 0.42
    );
    this.scene.add(mesh);
    this.hugTreat = {
      treatId,
      mesh,
      timer: 1.9,
      duration: 1.9,
      nibbleSoundTimer: 0.04,
    };
    this.hamster.resetRelaxation();
    this.hamster.triggerCheekPuff(0.45);
    cozyAudio.playTossPop();
    return true;
  }

  private clearHugTreat(): void {
    if (!this.hugTreat) return;
    this.scene.remove(this.hugTreat.mesh);
    this.disposeObject3D(this.hugTreat.mesh);
    this.hugTreat = null;
  }

  public exitHugMode(): void {
    if (this.aiState !== 'hug') return;
    this.clearHugTreat();
    this.aiState = 'idle';
    this.aiTimer = 1.6;
    this.interactionMode = 'care';
    this.isPullSqueezeDrag = false;
    this.pullGrabbedMesh = null;
    this.pullGrabbedUv = undefined;
    this.hasHoverFurHit = false;
    this.hamster.endPullSqueeze();
    this.hamster.resetRelaxation();
    this.controls.enabled = true;
    this.hamsterPos.copy(this.hamsterSavedFloorPos);
    this.hamsterPos.y = 0;
    this.hamster.applyPetImpulse(0, 0, 0.45);
    this.setCameraMode('room');
  }

  public setInteractionMode(mode: InteractionMode): void {
    if (this.aiState === 'hug' && mode !== 'hug') {
      this.exitHugMode();
    }
    this.interactionMode = mode;
    this.gridOverlayGroup.visible = mode === 'decorate';
    if (mode !== 'decorate') {
      this.clearGhost();
      this.placingItemId = null;
      this.movingInstanceId = null;
    }
  }

  public startPlacingItem(
    itemId: string,
    rotation: 0 | 90 | 180 | 270 = 0,
    movingInstanceId: string | null = null,
    variantId?: string
  ): void {
    if (this.aiState === 'hug') this.exitHugMode();
    this.interactionMode = 'decorate';
    this.gridOverlayGroup.visible = true;
    this.placingItemId = itemId;
    this.placingVariantId = variantId;
    this.movingInstanceId = movingInstanceId;
    this.placingRotation = rotation;
    this.rebuildGhostPreview(itemId, variantId);
    this.updateGhostTransform(this.hoverGridX, this.hoverGridZ);
  }

  public setPlacingVariant(variantId: string): void {
    this.placingVariantId = variantId;
    if (this.placingItemId) {
      this.rebuildGhostPreview(this.placingItemId, variantId);
      this.updateGhostTransform(this.hoverGridX, this.hoverGridZ);
    }
  }

  public rotatePlacingItem(): 0 | 90 | 180 | 270 {
    this.placingRotation = ((this.placingRotation + 90) % 360) as 0 | 90 | 180 | 270;
    if (this.placingItemId) {
      this.updateGhostTransform(this.hoverGridX, this.hoverGridZ);
      cozyAudio.playWoodTap(1.25);
    }
    return this.placingRotation;
  }

  public cancelPlacing(): void {
    this.placingItemId = null;
    this.placingVariantId = undefined;
    this.movingInstanceId = null;
    this.clearGhost();
  }

  // ==================== GYM 3D TRACK BUILDER & RUNNER API ====================

  public syncGymTrack(pieces: GymTrackPiece[]): void {
    this.gymTrackPieces = pieces;
    const incomingIds = new Set(pieces.map((p) => p.id));

    for (const [id, entry] of this.gymPieceMap.entries()) {
      if (!incomingIds.has(id)) {
        this.gymPiecesGroup.remove(entry.build.group);
        this.disposeObject3D(entry.build.group);
        this.gymPieceMap.delete(id);
      }
    }

    for (const piece of pieces) {
      const world = gymVoxelToWorld(piece.x, piece.y, piece.z);
      const existing = this.gymPieceMap.get(piece.id);
      if (existing && existing.data.pieceId === piece.pieceId) {
        existing.data = piece;
        existing.build.group.position.set(world.x, world.y, world.z);
        existing.build.group.rotation.y = THREE.MathUtils.degToRad(piece.rotation);
      } else {
        if (existing) {
          this.gymPiecesGroup.remove(existing.build.group);
          this.disposeObject3D(existing.build.group);
        }
        const build = buildGymPieceMesh(piece.pieceId);
        build.group.position.set(world.x, world.y, world.z);
        build.group.rotation.y = THREE.MathUtils.degToRad(piece.rotation);
        for (const hb of build.hitBoxes) {
          hb.userData.gymPieceId = piece.id;
        }
        this.gymPiecesGroup.add(build.group);
        this.gymPieceMap.set(piece.id, { data: piece, build });
      }
    }

    // Rebuild hitboxes list
    this.gymPieceHitBoxes = [];
    for (const entry of this.gymPieceMap.values()) {
      this.gymPieceHitBoxes.push(...entry.build.hitBoxes);
    }

    // Rebuild auto-support stilts under elevated pieces
    this.clearGroupChildren(this.gymSupportsGroup);
    const stilts = buildAutoSupportStilts(pieces);
    this.gymSupportsGroup.add(stilts);

    // Rebuild open port snap targets & glowing rings
    this.rebuildGymOpenPorts();

    // Update selection ring if selected piece still exists
    this.updateGymSelectionRing();

    if (this.roomShell?.room === 'gym' && this.interactionMode !== 'gym_run') {
      this.positionHamsterAtGymStart();
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  public setGymBuildLayer(layer: number): void {
    const clamped = Math.max(0, Math.min(GYM_GRID_Y - 1, Math.round(layer)));
    this.gymBuildLayer = clamped;
    this.gymGridGroup.position.y = clamped;
    this.gymBuildPlane.constant = -clamped;
    const sheet = this.gymGridGroup.getObjectByName('gymLayerSheet') as THREE.Mesh | undefined;
    if (sheet && sheet.material instanceof THREE.MeshBasicMaterial) {
      sheet.material.opacity = clamped === 0 ? 0.03 : 0.1;
    }
    if (this.gymPlacingPieceId) {
      this.updateGymGhostAtVoxel(
        this.gymHoverX,
        this.gymBuildLayer,
        this.gymHoverZ,
        this.gymPlacingRotation,
        false
      );
    }
  }

  public startPlacingGymPiece(
    pieceId: GymPieceId | null,
    rotation: 0 | 90 | 180 | 270 = 0,
    movingId: string | null = null
  ): void {
    this.gymPlacingPieceId = pieceId;
    this.gymPlacingRotation = rotation;
    this.gymMovingPieceId = movingId;
    if (!pieceId) {
      this.clearGymGhost();
      this.gymPortRingsGroup.visible = false;
      this.callbacks.onGymHoverChange?.(null);
      return;
    }

    this.gymSelectedPieceId = null;
    this.gymSelectionRing.visible = false;
    this.rebuildGymOpenPorts();
    this.gymPortRingsGroup.visible = GYM_PIECES_BY_ID[pieceId].ports.length > 0;
    this.rebuildGymGhost(pieceId);
    this.updateGymGhostAtVoxel(
      this.gymHoverX,
      this.gymBuildLayer,
      this.gymHoverZ,
      this.gymPlacingRotation,
      false
    );
  }

  public rotatePlacingGymPiece(): 0 | 90 | 180 | 270 {
    this.gymPlacingRotation = ((this.gymPlacingRotation + 90) % 360) as 0 | 90 | 180 | 270;
    if (this.gymPlacingPieceId) {
      this.updateGymGhostAtVoxel(
        this.gymHoverX,
        this.gymHoverY,
        this.gymHoverZ,
        this.gymPlacingRotation,
        false
      );
      cozyAudio.playWoodTap(1.25);
    }
    return this.gymPlacingRotation;
  }

  public selectGymPiece(id: string | null): void {
    this.gymSelectedPieceId = id;
    this.updateGymSelectionRing();
  }

  public startGymRun(waypoints: GymWaypoint[], rewardCoins: number): void {
    if (waypoints.length < 2) return;
    this.clearGymGhost();
    this.gymPlacingPieceId = null;
    this.gymMovingPieceId = null;
    this.gymSelectedPieceId = null;
    this.gymSelectionRing.visible = false;
    this.gymPortRingsGroup.visible = false;
    this.gymGridGroup.visible = false;

    this.interactionMode = 'gym_run';
    this.gymRunWaypoints = waypoints;
    this.gymRunTotalLength = waypoints[waypoints.length - 1].dist;
    this.gymRunDist = 0;
    this.gymRunElapsed = 0;
    this.gymRunSpinPause = 0;
    this.gymRunLastSpunPieceId = null;
    this.gymRunRewardCoins = rewardCoins;
    this.gymRunFinished = false;
    this.gymRunActiveEffect = 'none';
    this.gymRunLastEmitAt = 0;
    this.gymRunSparkleAccum = 0;

    const first = waypoints[0];
    this.hamsterPos.set(first.pos.x, first.pos.y, first.pos.z);
    this.hamsterYaw = Math.atan2(first.tangent.x, first.tangent.z);
    this.hamster.root.position.copy(this.hamsterPos);
    this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
    this.hamster.triggerHappyHop(0.7);
    cozyAudio.playHappyChirp(2);

    this.callbacks.onGymRunUpdate?.({
      active: true,
      elapsedSec: 0,
      progress: 0,
      activeEffect: 'none',
      finished: false,
      coinsEarned: 0,
      isNewBest: false,
    });
  }

  public stopGymRun(): void {
    if (this.interactionMode === 'gym_run') {
      this.interactionMode = 'gym_build';
    }
    this.gymRunWaypoints = [];
    this.gymRunFinished = false;
    this.gymRunActiveEffect = 'none';
    this.gymRunSpinPause = 0;
    this.gymGridGroup.visible = true;
    if (this.roomShell?.room === 'gym') {
      this.positionHamsterAtGymStart();
    }
  }

  private clearGymGhost(): void {
    if (this.gymGhostGroup) {
      this.gymGroup.remove(this.gymGhostGroup);
      this.disposeObject3D(this.gymGhostGroup);
      this.gymGhostGroup = null;
    }
    this.gymGhostBox.visible = false;
  }

  private rebuildGymGhost(pieceId: GymPieceId): void {
    this.clearGymGhost();
    const built = buildGymPieceMesh(pieceId);
    built.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const cloned = mats.map((m) => {
          const c = m.clone();
          c.transparent = true;
          c.opacity = Math.min(0.65, c.opacity || 0.65);
          c.depthWrite = false;
          return c;
        });
        mesh.material = cloned.length === 1 ? cloned[0] : cloned;
        mesh.castShadow = false;
      }
    });
    this.gymGhostGroup = built.group;
    this.gymGroup.add(this.gymGhostGroup);
    this.gymGhostBox.visible = true;
  }

  private rebuildGymOpenPorts(): void {
    this.clearGroupChildren(this.gymPortRingsGroup);
    this.gymPortHitMeshes = [];
    this.gymOpenPorts = getOpenPorts(this.gymTrackPieces, this.gymMovingPieceId);

    const ringGeo = new THREE.TorusGeometry(0.24, 0.036, 8, 18);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#34C6B4',
      transparent: true,
      opacity: 0.85,
    });
    const hitGeo = new THREE.SphereGeometry(0.38, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    this.gymOpenPorts.forEach((port, idx) => {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(port.worldX, port.worldY, port.worldZ);
      if (port.dir === '+x' || port.dir === '-x') {
        ring.rotation.y = Math.PI / 2;
      } else if (port.dir === '+y' || port.dir === '-y') {
        ring.rotation.x = Math.PI / 2;
      }
      this.gymPortRingsGroup.add(ring);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(port.worldX, port.worldY, port.worldZ);
      hit.userData.gymPortIdx = idx;
      this.gymPortRingsGroup.add(hit);
      this.gymPortHitMeshes.push(hit);
    });

    this.gymPortRingsGroup.visible =
      Boolean(this.gymPlacingPieceId) &&
      GYM_PIECES_BY_ID[this.gymPlacingPieceId!].ports.length > 0;
  }

  private updateGymSelectionRing(): void {
    if (!this.gymSelectedPieceId) {
      this.gymSelectionRing.visible = false;
      return;
    }
    const found = this.gymPieceMap.get(this.gymSelectedPieceId);
    if (!found) {
      this.gymSelectionRing.visible = false;
      return;
    }
    const w = gymVoxelToWorld(found.data.x, found.data.y, found.data.z);
    this.gymSelectionRing.position.set(w.x, w.y + 0.05, w.z);
    this.gymSelectionRing.visible = true;
  }

  private updateGymGhostAtVoxel(
    x: number,
    y: number,
    z: number,
    rotation: 0 | 90 | 180 | 270,
    snapped: boolean
  ): void {
    if (!this.gymPlacingPieceId || !this.gymGhostGroup) return;
    const cx = THREE.MathUtils.clamp(x, 0, GYM_GRID_X - 1);
    const cy = THREE.MathUtils.clamp(y, 0, GYM_GRID_Y - 1);
    const cz = THREE.MathUtils.clamp(z, 0, GYM_GRID_Z - 1);

    this.gymHoverX = cx;
    this.gymHoverY = cy;
    this.gymHoverZ = cz;
    this.gymHoverRotation = rotation;
    this.gymHoverSnapped = snapped;
    this.gymHoverValid = canPlaceGymPiece(
      this.gymTrackPieces,
      { pieceId: this.gymPlacingPieceId, x: cx, y: cy, z: cz, rotation },
      this.gymMovingPieceId
    );

    const world = gymVoxelToWorld(cx, cy, cz);
    this.gymGhostGroup.position.set(world.x, world.y, world.z);
    this.gymGhostGroup.rotation.y = THREE.MathUtils.degToRad(rotation);

    this.gymGhostBox.position.set(world.x, world.y + 0.5, world.z);
    this.gymGhostBoxMat.color.set(
      this.gymHoverValid ? (snapped ? '#26B5A4' : '#4A7C59') : '#C4514B'
    );

    this.callbacks.onGymHoverChange?.({
      x: cx,
      y: cy,
      z: cz,
      valid: this.gymHoverValid,
      snapped,
    });
  }

  private updateGymHoverFromRay(): void {
    if (!this.gymPlacingPieceId) return;
    const def = GYM_PIECES_BY_ID[this.gymPlacingPieceId];

    // 1. Smart port-snapping when hovering near an open connector
    if (def.ports.length > 0 && this.gymPortHitMeshes.length > 0) {
      const portHits = this.raycaster.intersectObjects(this.gymPortHitMeshes, false);
      if (portHits.length > 0) {
        const idx = portHits[0].object.userData.gymPortIdx as number;
        const targetPort = this.gymOpenPorts[idx];
        if (targetPort) {
          const snapped = computePortSnapPlacement(
            this.gymTrackPieces,
            this.gymPlacingPieceId,
            targetPort,
            this.gymPlacingRotation,
            this.gymMovingPieceId
          );
          if (snapped) {
            this.updateGymGhostAtVoxel(
              snapped.x,
              snapped.y,
              snapped.z,
              snapped.rotation,
              true
            );
            return;
          }
        }
      }
    }

    // 2. Fallback: intersect horizontal build plane at activeBuildLayer
    if (this.raycaster.ray.intersectPlane(this.gymBuildPlane, _v1)) {
      const gx = Math.floor(_v1.x + GYM_GRID_X / 2);
      const gz = Math.floor(_v1.z + GYM_GRID_Z / 2);
      this.updateGymGhostAtVoxel(
        gx,
        this.gymBuildLayer,
        gz,
        this.gymPlacingRotation,
        false
      );
    }
  }

  private updateGymScene(dt: number, elapsed: number): void {
    if (this.roomShell?.room !== 'gym') return;

    // Animate Gym piece props & traps
    for (const entry of this.gymPieceMap.values()) {
      if (entry.build.spinnerRotor) {
        const spinSpeed =
          this.interactionMode === 'gym_run' && this.gymRunSpinPause > 0 ? 11.0 : 2.2;
        entry.build.spinnerRotor.rotation.y += dt * spinSpeed;
      }
      if (entry.build.boosterMat) {
        entry.build.boosterMat.emissiveIntensity = 0.55 + Math.sin(elapsed * 7.5) * 0.35;
      }
      if (entry.build.flagMesh) {
        const waveAmp = this.interactionMode === 'gym_run' ? 0.28 : 0.1;
        const waveFreq = this.interactionMode === 'gym_run' ? 9.5 : 3.2;
        entry.build.flagMesh.rotation.y = Math.sin(elapsed * waveFreq) * waveAmp;
      }
      if (entry.build.bounceSpring) {
        const pulse =
          this.interactionMode === 'gym_run' && this.gymRunActiveEffect === 'bounce'
            ? 1 + Math.sin(elapsed * 22) * 0.22
            : 1 + Math.sin(elapsed * 3.5) * 0.04;
        entry.build.bounceSpring.scale.y = pulse;
      }
    }

    // Pulse open port rings softly when placing
    if (this.gymPortRingsGroup.visible) {
      const s = 1 + Math.sin(elapsed * 5.2) * 0.1;
      for (const child of this.gymPortRingsGroup.children) {
        if ((child as THREE.Mesh).material && (child as THREE.Mesh).visible) {
          child.scale.setScalar(s);
        }
      }
    }

    if (this.interactionMode === 'gym_run' && !this.gymRunFinished) {
      this.updateGymRun(dt);
    }
  }

  private sampleGymWaypointAtDist(dist: number): {
    pos: THREE.Vector3;
    tangent: THREE.Vector3;
    wp: GymWaypoint;
  } {
    const wps = this.gymRunWaypoints;
    if (wps.length === 0) {
      return {
        pos: new THREE.Vector3(),
        tangent: new THREE.Vector3(0, 0, 1),
        wp: {
          pos: { x: 0, y: 0, z: 0 },
          tangent: { x: 0, y: 0, z: 1 },
          dist: 0,
          speedMul: 1,
          effect: 'none',
          inTube: false,
          pieceInstanceId: '',
        },
      };
    }
    if (dist <= 0) {
      const w = wps[0];
      return {
        pos: new THREE.Vector3(w.pos.x, w.pos.y, w.pos.z),
        tangent: new THREE.Vector3(w.tangent.x, w.tangent.y, w.tangent.z),
        wp: w,
      };
    }
    const last = wps[wps.length - 1];
    if (dist >= last.dist) {
      return {
        pos: new THREE.Vector3(last.pos.x, last.pos.y, last.pos.z),
        tangent: new THREE.Vector3(last.tangent.x, last.tangent.y, last.tangent.z),
        wp: last,
      };
    }

    // Binary search for segment
    let lo = 0;
    let hi = wps.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (wps[mid].dist <= dist) lo = mid;
      else hi = mid;
    }
    const a = wps[lo];
    const b = wps[hi];
    const segLen = Math.max(1e-5, b.dist - a.dist);
    const t = THREE.MathUtils.clamp((dist - a.dist) / segLen, 0, 1);

    const pos = new THREE.Vector3(
      THREE.MathUtils.lerp(a.pos.x, b.pos.x, t),
      THREE.MathUtils.lerp(a.pos.y, b.pos.y, t),
      THREE.MathUtils.lerp(a.pos.z, b.pos.z, t)
    );
    const tangent = new THREE.Vector3(
      THREE.MathUtils.lerp(a.tangent.x, b.tangent.x, t),
      THREE.MathUtils.lerp(a.tangent.y, b.tangent.y, t),
      THREE.MathUtils.lerp(a.tangent.z, b.tangent.z, t)
    ).normalize();

    return { pos, tangent, wp: t < 0.5 ? a : b };
  }

  private updateGymRun(dt: number): void {
    if (this.gymRunWaypoints.length < 2) return;

    this.gymRunElapsed += dt;
    const sample = this.sampleGymWaypointAtDist(this.gymRunDist);
    const prevEffect = this.gymRunActiveEffect;
    this.gymRunActiveEffect = sample.wp.effect;

    // Trigger one-shot sounds / spin pause on entering trap pieces
    if (sample.wp.effect !== prevEffect) {
      if (sample.wp.effect === 'boost') {
        cozyAudio.playHappyChirp(3);
      } else if (sample.wp.effect === 'bounce') {
        cozyAudio.playTossPop();
      } else if (sample.wp.effect === 'hoop') {
        cozyAudio.playHappyChirp(2);
      } else if (sample.wp.effect === 'slow') {
        cozyAudio.playSandRoll();
      }
    }

    if (
      sample.wp.effect === 'spin' &&
      sample.wp.pieceInstanceId !== this.gymRunLastSpunPieceId
    ) {
      this.gymRunLastSpunPieceId = sample.wp.pieceInstanceId;
      this.gymRunSpinPause = 0.65;
      cozyAudio.playCuriousSqueak();
    }

    let animSpeed = 0;
    if (this.gymRunSpinPause > 0) {
      this.gymRunSpinPause = Math.max(0, this.gymRunSpinPause - dt);
      this.hamsterYaw += dt * 14.5;
      this.hamster.root.position.set(sample.pos.x, sample.pos.y - 0.12, sample.pos.z);
      this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
      this.hamster.update(dt, 'walk', 1.4, 0);
    } else {
      const baseSpeed = 2.35;
      const speed = baseSpeed * sample.wp.speedMul;
      this.gymRunDist = Math.min(this.gymRunTotalLength, this.gymRunDist + speed * dt);
      animSpeed = speed;

      const next = this.sampleGymWaypointAtDist(this.gymRunDist);
      // Offset hamster slightly below tube centerline so feet touch tube floor
      const yOffset = next.wp.inTube ? -0.18 : -0.14;
      this.hamsterPos.set(next.pos.x, next.pos.y + yOffset, next.pos.z);

      const horizLen = Math.hypot(next.tangent.x, next.tangent.z);
      if (horizLen > 0.08) {
        this.hamsterYaw = Math.atan2(next.tangent.x, next.tangent.z);
      }
      const pitch = -Math.atan2(next.tangent.y, Math.max(0.12, horizLen));
      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.rotation.order = 'YXZ';
      this.hamster.root.rotation.set(pitch * 0.72, this.hamsterYaw, 0);
      this.hamster.update(
        dt,
        next.wp.effect === 'boost' ? 'wheel_run' : 'walk',
        Math.min(3.5, animSpeed * 0.95),
        0
      );

      // Trail particles on special effects
      this.gymRunSparkleAccum += dt;
      if (this.gymRunSparkleAccum >= 0.1) {
        this.gymRunSparkleAccum = 0;
        if (next.wp.effect === 'boost' || next.wp.effect === 'hoop' || next.wp.effect === 'bounce') {
          this.spawnParticles(this.hamsterPos.x, this.hamsterPos.y + 0.18, this.hamsterPos.z, 'sparkle', 1);
        } else if (next.wp.effect === 'slow') {
          this.spawnParticles(this.hamsterPos.x, this.hamsterPos.y + 0.1, this.hamsterPos.z, 'crumb', 1);
        }
      }
    }

    const progress =
      this.gymRunTotalLength > 0 ? Math.min(1, this.gymRunDist / this.gymRunTotalLength) : 1;

    if (this.gymRunDist >= this.gymRunTotalLength) {
      this.gymRunFinished = true;
      this.gymRunActiveEffect = 'none';
      this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
      this.hamster.triggerHappyHop(1.0);
      cozyAudio.playCoinChime(true);
      this.spawnParticles(this.hamsterPos.x, this.hamsterPos.y + 0.35, this.hamsterPos.z, 'sparkle', 14);
      this.spawnParticles(this.hamsterPos.x, this.hamsterPos.y + 0.35, this.hamsterPos.z, 'heart', 5);
      this.callbacks.onGymRunFinished?.(this.gymRunElapsed, this.gymRunRewardCoins);
      return;
    }

    const now = performance.now();
    if (now - this.gymRunLastEmitAt >= 65) {
      this.gymRunLastEmitAt = now;
      this.callbacks.onGymRunUpdate?.({
        active: true,
        elapsedSec: this.gymRunElapsed,
        progress,
        activeEffect: this.gymRunActiveEffect,
        finished: false,
        coinsEarned: 0,
        isNewBest: false,
      });
    }
  }

  public syncPlacedItems(items: PlacedItem[]): void {
    this.placedItemsList = items;
    const incomingIds = new Set(items.map((i) => i.instanceId));

    for (const [id, entry] of this.placedMap.entries()) {
      if (!incomingIds.has(id)) {
        this.furnitureGroup.remove(entry.build.group);
        this.disposeObject3D(entry.build.group);
        this.placedMap.delete(id);
      }
    }

    const hadExistingItems = this.placedMap.size > 0;
    let meerkatFocus: THREE.Vector3 | null = null;

    for (const item of items) {
      const cat = CATALOG_BY_ID[item.itemId];
      if (!cat) continue;
      const { w, d } = getItemFootprint(cat, item.rotation);
      const center = gridToWorldCenter(item.gridX, item.gridZ, w, d);

      const existing = this.placedMap.get(item.instanceId);
      if (existing && existing.data.variantId === item.variantId) {
        const prevGridX = existing.data.gridX;
        const prevGridZ = existing.data.gridZ;
        const prevRot = existing.data.rotation;
        existing.data = item;
        if (cat.interactiveRole !== 'ball') {
          existing.build.group.position.set(center.x, 0, center.z);
          existing.build.group.rotation.y = THREE.MathUtils.degToRad(item.rotation);
          existing.aabb = computeWorldAabb(
            item.instanceId,
            item.itemId,
            center.x,
            center.z,
            item.rotation
          );
        } else if (prevGridX !== item.gridX || prevGridZ !== item.gridZ) {
          existing.ballPos.set(center.x, 0, center.z);
          existing.build.group.position.set(center.x, 0, center.z);
          existing.aabb = computeWorldAabb(
            item.instanceId,
            item.itemId,
            center.x,
            center.z,
            item.rotation
          );
        }
        if (hadExistingItems && (prevGridX !== item.gridX || prevGridZ !== item.gridZ || prevRot !== item.rotation)) {
          meerkatFocus = new THREE.Vector3(center.x, 0, center.z);
        }
      } else {
        if (existing) {
          this.furnitureGroup.remove(existing.build.group);
          this.disposeObject3D(existing.build.group);
          this.placedMap.delete(item.instanceId);
        }
        const build = buildFurnitureModel(
          item.itemId,
          this.shadowTex,
          this.maxAnisotropy,
          this.isSoftwareGl,
          item.variantId,
          this.qualityProfile
        );
        build.group.position.set(center.x, 0, center.z);
        build.group.rotation.y = THREE.MathUtils.degToRad(item.rotation);

        const hbSpec = getPropHitboxSpec(item.itemId);
        const hitBox = new THREE.Mesh(
          new THREE.BoxGeometry(hbSpec.width, hbSpec.height, hbSpec.depth),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.set(
          hbSpec.offsetX ?? 0,
          hbSpec.offsetY ?? hbSpec.height * 0.5,
          hbSpec.offsetZ ?? 0
        );
        hitBox.userData = {
          role: 'placed_item',
          instanceId: item.instanceId,
          itemId: item.itemId,
          interactiveRole: cat.interactiveRole,
          solid: hbSpec.solid,
        };
        build.group.add(hitBox);

        this.furnitureGroup.add(build.group);
        if (
          build.lampSpot &&
          this.qualityProfile.shadowsEnabled &&
          this.qualityProfile.interiorLightShadows
        ) {
          build.lampSpot.castShadow = true;
          build.lampSpot.shadow.mapSize.width = 512;
          build.lampSpot.shadow.mapSize.height = 512;
          build.lampSpot.shadow.bias = -0.0008;
        }
        if (build.waterFillMesh) {
          build.waterFillMesh.scale.y = Math.max(0.001, this.waterTankLevel / 100);
          build.waterFillMesh.visible = this.waterTankLevel > 1;
        }
        if (build.foodFillGroup) {
          const frac = THREE.MathUtils.clamp(this.foodBowlLevel / 100, 0, 1);
          build.foodFillGroup.scale.set(0.55 + 0.45 * frac, Math.max(0.001, frac), 0.55 + 0.45 * frac);
          build.foodFillGroup.visible = frac > 0.01;
        }
        this.placedMap.set(item.instanceId, {
          data: item,
          build,
          hitBox,
          aabb: computeWorldAabb(
            item.instanceId,
            item.itemId,
            center.x,
            center.z,
            item.rotation
          ),
          tapCount: 0,
          tapWindowStart: 0,
          lastTapAt: 0,
          tunnelWiggle: 0,
          seesawAngle: 0.14,
          seesawVel: 0,
          doorOpen: false,
          doorAngle: 0,
          ballPos: new THREE.Vector3(center.x, 0, center.z),
          ballVel: new THREE.Vector3(),
          lampGlow: item.lampOn ? lampIntensityFromStep(item.lampIntensityStep) : 0,
        });
        if (hadExistingItems) {
          meerkatFocus = new THREE.Vector3(center.x, 0, center.z);
        }
      }
    }
    this.propAabbs = [];
    this.unreachableScatterMorselIds.clear();
    this.placedHitBoxes = [];
    this.placedByRole.clear();
    for (const entry of this.placedMap.values()) {
      this.propAabbs.push(entry.aabb);
      this.placedHitBoxes.push(entry.hitBox);
      const role = CATALOG_BY_ID[entry.data.itemId]?.interactiveRole;
      if (role && !this.placedByRole.has(role)) {
        this.placedByRole.set(role, entry);
      }
    }
    if (meerkatFocus) {
      this.triggerMeerkatAlert(meerkatFocus, 1.8);
    }
    this.rebuildHouseStashVisuals();
    this.rebuildBedDirtVisuals();
    this.syncSandBathMesh();
  }

  public setDayDurationMinutes(minutes: DayDurationMinutes): void {
    this.dayDurationMinutes = minutes;
  }

  public setWaterTankLevel(level: number): void {
    this.waterTankLevel = THREE.MathUtils.clamp(level, 0, 100);
    this.syncWaterTankMesh();
  }

  public setFoodBowlLevel(level: number): void {
    this.foodBowlLevel = THREE.MathUtils.clamp(level, 0, 100);
    this.syncFoodBowlMesh();
  }

  public setBedDirtiness(dirtiness: number): void {
    const prevBucket = Math.floor(this.bedDirtiness / 12);
    this.bedDirtiness = THREE.MathUtils.clamp(dirtiness, 0, 100);
    const nextBucket = Math.floor(this.bedDirtiness / 12);
    if (prevBucket !== nextBucket || this.bedDirtiness <= 0 || this.bedDirtiness >= 70) {
      this.rebuildBedDirtVisuals();
    }
  }

  public setSandBathDirtiness(dirtiness: number): void {
    this.sandBathDirtiness = THREE.MathUtils.clamp(dirtiness, 0, 100);
    this.syncSandBathMesh();
  }

  private syncSandBathMesh(): void {
    for (const obj of this.placedMap.values()) {
      const clumps = obj.build.sandClumpsGroup;
      if (!clumps) continue;
      const visibleCount = Math.floor((this.sandBathDirtiness / 100) * clumps.children.length);
      clumps.visible = visibleCount > 0;
      clumps.children.forEach((child, idx) => {
        child.visible = idx < visibleCount;
      });
    }
  }

  public syncFoodState(stored: StoredHouseFood[], ignored: IgnoredFloorFood[]): void {
    this.storedHouseFood = stored;
    this.ignoredFloorFood = ignored;
    this.rebuildHouseStashVisuals();
    this.rebuildIgnoredFoodVisuals();
  }

  private syncWaterTankMesh(): void {
    const water = this.findPlacedByRole('water');
    if (water?.build.waterFillMesh) {
      const frac = THREE.MathUtils.clamp(this.waterTankLevel / 100, 0, 1);
      water.build.waterFillMesh.scale.y = Math.max(0.001, frac);
      water.build.waterFillMesh.visible = frac > 0.01;
    }
  }

  private syncFoodBowlMesh(): void {
    const bowl = this.findPlacedByRole('food');
    if (bowl?.build.foodFillGroup) {
      const frac = THREE.MathUtils.clamp(this.foodBowlLevel / 100, 0, 1);
      bowl.build.foodFillGroup.scale.set(0.55 + 0.45 * frac, Math.max(0.001, frac), 0.55 + 0.45 * frac);
      bowl.build.foodFillGroup.visible = frac > 0.01;
    }
  }

  private rebuildBedDirtVisuals(): void {
    this.clearGroupChildren(this.bedDirtGroup);
    const bed = this.findPlacedByRole('bed');
    if (!bed || this.bedDirtiness < 12) return;

    const bp = bed.build.group.position;
    const frac = THREE.MathUtils.clamp(this.bedDirtiness / 100, 0, 1);
    const clumpCount = Math.min(14, Math.max(2, Math.round(frac * 14)));
    const isSevere = this.bedDirtiness > 70;

    const smudgeMat = new THREE.MeshStandardMaterial({
      color: isSevere ? '#5C4A33' : '#7C684C',
      roughness: 0.96,
      transparent: true,
      opacity: 0.45 + frac * 0.42,
      depthWrite: false,
    });
    const clumpMat = new THREE.MeshStandardMaterial({
      color: isSevere ? '#4E3F2B' : '#6F5B40',
      roughness: 0.95,
    });

    // Subtle soiled bedding smudge ring around the bed base
    const ringRadius = 0.48 + frac * 0.16;
    const smudge = new THREE.Mesh(new THREE.CircleGeometry(ringRadius, 18), smudgeMat);
    smudge.rotation.x = -Math.PI / 2;
    smudge.position.set(bp.x, 0.018, bp.z);
    this.bedDirtGroup.add(smudge);

    // Scattered soiled bedding crumbs & mess clumps around the bed entrance and rim
    for (let i = 0; i < clumpCount; i++) {
      const angle = (i * 2.39996) % (Math.PI * 2); // golden angle distribution
      const rad = 0.24 + ((i * 37) % 100) / 100 * 0.36;
      const sz = 0.024 + ((i * 19) % 10) * 0.0025 + frac * 0.014;
      const clump = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), clumpMat);
      clump.position.set(
        THREE.MathUtils.clamp(bp.x + Math.cos(angle) * rad, -2.55, 2.55),
        sz * 0.72,
        THREE.MathUtils.clamp(bp.z + Math.sin(angle) * rad, -2.55, 2.55)
      );
      clump.scale.set(1.25, 0.65, 1.0);
      clump.rotation.set(i * 0.7, angle, i * 0.4);
      this.bedDirtGroup.add(clump);
    }
  }

  private clearGroupChildren(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      this.disposeObject3D(child);
    }
  }

  private rebuildHouseStashVisuals(): void {
    this.clearGroupChildren(this.houseStashGroup);
    const bed = this.findPlacedByRole('bed');
    if (!bed || this.storedHouseFood.length === 0) return;
    const bp = bed.build.group.position;
    const offsets: Array<[number, number]> = [
      [-0.22, 0.34],
      [0.22, 0.34],
      [-0.14, 0.44],
      [0.14, 0.44],
    ];
    this.storedHouseFood.slice(0, 4).forEach((entry, idx) => {
      const mesh = buildTreatMesh(entry.treatId);
      mesh.scale.setScalar(0.88);
      const [ox, oz] = offsets[idx % offsets.length];
      mesh.position.set(
        THREE.MathUtils.clamp(bp.x + ox, -2.5, 2.5),
        0.055,
        THREE.MathUtils.clamp(bp.z + oz, -2.5, 2.5)
      );
      this.houseStashGroup.add(mesh);
    });
  }

  private rebuildIgnoredFoodVisuals(): void {
    this.clearGroupChildren(this.ignoredFoodGroup);
    this.floorFoodMeshes.clear();
    this.floorFoodHitBoxes = [];
    for (const item of this.ignoredFloorFood) {
      if (item.id === this.carryingFloorFoodId) continue;
      const mesh = buildTreatMesh(item.treatId);
      mesh.position.set(item.x, 0.06, item.z);
      mesh.rotation.y = (item.x * 7 + item.z * 5) % (Math.PI * 2);
      this.ignoredFoodGroup.add(mesh);
      this.floorFoodMeshes.set(item.id, mesh);

      const hitBox = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.34, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.set(item.x, 0.17, item.z);
      hitBox.userData = { floorFoodId: item.id, treatId: item.treatId };
      this.ignoredFoodGroup.add(hitBox);
      this.floorFoodHitBoxes.push(hitBox);
    }
  }

  public commandInteractFloorFood(foodId: string): boolean {
    if (
      this.sicknessPhase !== 'none' ||
      this.aiState === 'wheel_game' ||
      this.aiState === 'forage_game' ||
      this.aiState === 'hug'
    ) {
      return false;
    }
    const item = this.ignoredFloorFood.find((f) => f.id === foodId);
    if (!item) return false;

    this.spawnFloorTapRing(item.x, item.z);
    this.spawnParticles(item.x, 0.16, item.z, 'sparkle', 3);
    cozyAudio.playWoodTap(1.65);

    const hasBed = Boolean(this.findPlacedByRole('bed'));
    const action = decideFloorFoodTapAction(
      this.latestStats.hunger,
      hasBed,
      this.storedHouseFood.length
    );

    if (action === 'full') {
      this.triggerMeerkatAlert(new THREE.Vector3(item.x, 0, item.z), 1.45);
      cozyAudio.playHappyChirp(1);
      this.callbacks.onFloorFoodStillFull?.();
      return false;
    }

    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }
    if (this.aiState === 'auto_wheel') {
      this.hamsterPos.y = 0;
    }
    this.hamster.resetRelaxation();
    this.activeFloorFoodId = item.id;
    this.activeFloorFoodMode = action;
    this.aiTarget.set(item.x, 0, item.z);
    this.clampToRoom(this.aiTarget);
    this.aiState = 'to_floor_food';
    this.aiTimer = 10.0;
    cozyAudio.playHappyChirp(1);
    return true;
  }

  public tossTreat(treatId: string): void {
    if (this.aiState === 'hug') this.exitHugMode();
    const mesh = buildTreatMesh(treatId);
    const reachableSpots = pickScatterSpots(
      1,
      GRID_SIZE / 2,
      this.propAabbs,
      Math.random,
      { x: this.hamsterPos.x, z: this.hamsterPos.z }
    );
    const targetX = reachableSpots[0]?.x ?? (Math.random() - 0.5) * 2.2;
    const targetZ = reachableSpots[0]?.z ?? (Math.random() - 0.5) * 2.2;

    const startPos = new THREE.Vector3(targetX + 1.4, 2.5, targetZ + 1.4);
    mesh.position.copy(startPos);
    this.scene.add(mesh);

    const isFull = this.latestStats.hunger >= 99.5;
    const hasHouse = Boolean(this.findPlacedByRole('bed'));
    const pendingStashCount = this.activeTreats.filter((t) => t.forStorage).length + (this.carryingStashTreatId ? 1 : 0);
    const shouldStore = isFull && hasHouse && this.storedHouseFood.length + pendingStashCount < 4;
    const shouldIgnore = isFull && !shouldStore;

    const treat: ActiveTreat = {
      id: this.nextTreatSeq++,
      treatId,
      mesh,
      pos: startPos,
      vel: new THREE.Vector3(
        (targetX - startPos.x) * 1.45,
        1.1,
        (targetZ - startPos.z) * 1.45
      ),
      rotSpeed: new THREE.Vector3(
        (Math.random() - 0.5) * 7,
        (Math.random() - 0.5) * 7,
        (Math.random() - 0.5) * 7
      ),
      settled: false,
      beingEaten: false,
      forStorage: shouldStore,
      ignored: shouldIgnore,
    };
    this.activeTreats.push(treat);
    cozyAudio.playTossPop();

    if (shouldIgnore) {
      // Hamster is full and house stash is at max 4 — ignores extra food on floor
      return;
    }

    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }
    if (this.aiState !== 'wheel_game' && this.aiState !== 'forage_game') {
      this.activeTreatTarget = treat;
      this.treatStuckTimer = 0;
      this.treatLastTargetKey = '';
      this.aiState = shouldStore ? 'to_stash_treat' : 'to_treat';
    }
  }

  /**
   * Sprinkles 4-5 small edible morsels across walkable floor/rug spots for a cozy scent hunt.
   */
  public scatterFeed(treatId: string): boolean {
    if (
      this.sicknessPhase !== 'none' ||
      this.aiState === 'wheel_game' ||
      this.aiState === 'forage_game' ||
      this.scatterMorsels.length > 0
    ) {
      return false;
    }
    if (this.aiState === 'hug') this.exitHugMode();
    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }
    if (this.aiState === 'auto_wheel') {
      this.hamsterPos.y = 0;
    }

    const morselCount = 4 + (Math.random() < 0.5 ? 1 : 0);
    const spots = pickScatterSpots(
      morselCount,
      GRID_SIZE / 2,
      this.propAabbs,
      Math.random,
      { x: this.hamsterPos.x, z: this.hamsterPos.z }
    );
    if (spots.length === 0) return false;

    const ringGeo = new THREE.RingGeometry(0.08, 0.135, 18);
    ringGeo.rotateX(-Math.PI / 2);

    for (const spot of spots) {
      const group = new THREE.Group();
      group.position.set(spot.x, 0, spot.z);

      const treatMesh = buildTreatMesh(treatId);
      treatMesh.scale.setScalar(0.62);
      treatMesh.position.y = 1.15 + Math.random() * 0.45;
      treatMesh.rotation.set(
        Math.random() * 0.5,
        Math.random() * Math.PI * 2,
        Math.random() * 0.5
      );
      group.add(treatMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: '#F2C14E',
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo.clone(), ringMat);
      ringMesh.position.y = 0.022;
      group.add(ringMesh);

      this.scene.add(group);
      this.scatterMorsels.push({
        id: this.scatterSeq++,
        treatId,
        group,
        treatMesh,
        ringMesh,
        pos: new THREE.Vector3(spot.x, 0, spot.z),
        velY: -0.6 - Math.random() * 0.4,
        settled: false,
      });
      this.spawnParticles(spot.x, 0.28, spot.z, 'sparkle', 2);
    }
    ringGeo.dispose();

    this.scatterTreatId = treatId;
    this.scatterActiveMorselId = null;
    this.scatterMunchTimer = 0;
    this.scatterEatenCount = 0;
    this.unreachableScatterMorselIds.clear();
    this.treatStuckTimer = 0;
    this.treatLastTargetKey = '';
    this.hamster.resetRelaxation();
    this.hamster.applyPetImpulse(0, 0, 0.35);
    this.aiState = 'scent_hunting';
    this.aiTimer = 18.0;
    cozyAudio.playTossPop();
    return true;
  }

  private clearScatterMorsels(): void {
    for (const m of this.scatterMorsels) {
      this.scene.remove(m.group);
      this.disposeObject3D(m.group);
    }
    this.scatterMorsels = [];
    this.scatterTreatId = null;
    this.scatterActiveMorselId = null;
    this.scatterMunchTimer = 0;
    this.scatterEatenCount = 0;
    this.unreachableScatterMorselIds.clear();
  }

  public commandDrink(): boolean {
    if (this.aiState === 'wheel_game' || this.aiState === 'forage_game' || this.aiState === 'hug') {
      return false;
    }
    const water = this.findPlacedByRole('water');
    if (!water || this.waterTankLevel <= 0.5) return false;
    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }
    const p = water.build.group.position;
    this.aiTarget.set(p.x, 0, p.z + 0.55);
    this.clampToRoom(this.aiTarget);
    this.aiState = 'to_water';
    return true;
  }

  public commandEatBowl(): boolean {
    if (this.aiState === 'wheel_game' || this.aiState === 'forage_game' || this.aiState === 'hug') {
      return false;
    }
    const bowl = this.findPlacedByRole('food');
    if (!bowl || this.foodBowlLevel <= 0.5) {
      this.callbacks.onFoodBowlEmptyClick?.();
      return false;
    }
    if (this.aiState === 'sleeping') {
      this.callbacks.onSleepChanged(false);
    }
    const p = bowl.build.group.position;
    this.aiTarget.set(p.x, 0, p.z + 0.52);
    this.clampToRoom(this.aiTarget);
    this.aiState = 'to_bowl';
    return true;
  }

  public commandToggleSleep(): boolean {
    if (this.aiState === 'wheel_game' || this.aiState === 'hug') return false;
    if (this.aiState === 'sleeping' || this.aiState === 'to_bed') {
      this.sleepPetCount = 0;
      const wasSleeping = this.aiState === 'sleeping';
      this.aiState = wasSleeping ? 'stretching' : 'idle';
      this.aiTimer = wasSleeping ? 1.75 : 1.6;
      if (wasSleeping) {
        cozyAudio.playYawnSigh();
      } else {
        this.hamster.applyPetImpulse(0, 0, 0.5);
        cozyAudio.playHappyChirp(1);
      }
      this.callbacks.onSleepChanged(false);
      return false;
    }
    const bed = this.findPlacedByRole('bed');
    if (bed) {
      const p = bed.build.group.position;
      this.aiTarget.set(p.x, 0, p.z + 0.08);
    } else {
      this.aiTarget.copy(this.hamsterPos);
    }
    this.aiState = 'to_bed';
    return true;
  }

  public commandUseSandBath(instId?: string): boolean {
    if (this.aiState === 'wheel_game' || this.aiState === 'forage_game' || this.aiState === 'hug') {
      return false;
    }
    const bath =
      (instId ? this.placedMap.get(instId) : null) ?? this.findPlacedByRole('sand_bath');
    if (!bath) return false;
    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }
    if (this.aiState === 'auto_wheel') {
      this.hamsterPos.y = 0;
    }
    this.activeToyInstanceId = bath.data.instanceId;
    const p = bath.build.group.position;
    this.aiTarget.set(p.x, 0, p.z);
    this.aiState = 'to_sand_bath';
    this.aiTimer = 5.0;
    cozyAudio.playHappyChirp(1);
    return true;
  }

  private placeHamsterInWheel(wheel: PlacedSceneObject): void {
    const wp = wheel.build.group.position;
    const rotY = wheel.build.group.rotation.y;
    if (wheel.build.carouselPlatter) {
      const r = 0.24;
      const a = wheel.build.carouselPlatter.rotation.y;
      this.hamsterPos.set(wp.x + Math.cos(a) * r, 0.15, wp.z - Math.sin(a) * r);
      this.hamsterYaw = a + Math.PI / 2;
      return;
    }
    // Wheel drum center sits at local (0, 0.88, 0.06) with inner track radius 0.735 -> floor y = 0.145
    const drumLocalZ = 0.06;
    const wx = wp.x + Math.sin(rotY) * drumLocalZ;
    const wz = wp.z + Math.cos(rotY) * drumLocalZ;
    this.hamsterPos.set(wx, 0.145, wz);
    this.hamsterYaw = rotY + Math.PI / 2;
  }

  private placeHamsterExitingWheel(wheel: PlacedSceneObject): void {
    const wp = wheel.build.group.position;
    const rotY = wheel.build.group.rotation.y;
    const exitX = THREE.MathUtils.clamp(wp.x + Math.sin(rotY) * 0.78, -2.3, 2.3);
    const exitZ = THREE.MathUtils.clamp(wp.z + Math.cos(rotY) * 0.78, -2.3, 2.3);
    this.hamsterPos.set(exitX, 0, exitZ);
  }

  public enterWheelGame(): boolean {
    if (this.aiState === 'hug') this.exitHugMode();
    const wheel = this.findPlacedByRole('wheel');
    if (!wheel) return false;
    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }
    this.clearScatterMorsels();
    this.aiState = 'wheel_game';
    this.interactionMode = 'wheel_game';
    this.currentWheelSpeed = 28;
    this.wheelWipeoutPhase = 'none';
    this.wheelRollAngle = -Math.PI / 2;
    this.wheelWipeoutTimer = 0;
    this.wheelThrowSettled = false;
    this.wheelThrowNotified = false;
    this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
    this.placeHamsterInWheel(wheel);
    this.setCameraMode('wheel');
    return true;
  }

  public triggerWheelOverspeed(): void {
    if (this.aiState !== 'wheel_game' || this.wheelWipeoutPhase !== 'none') return;
    this.wheelWipeoutPhase = 'rolling';
    this.wheelRollAngle = -Math.PI / 2;
    this.wheelWipeoutTimer = 0;
    this.wheelThrowSettled = false;
    this.wheelThrowNotified = false;
    this.wheelAngularVel = Math.max(this.wheelAngularVel, 14.5);
    cozyAudio.playHappyChirp(3);
    this.spawnParticles(this.hamsterPos.x, this.hamsterPos.y + 0.45, this.hamsterPos.z, 'sparkle', 5);
    this.callbacks.onWheelOverspeedPhase?.('rolling');
  }

  public setWheelGameSpeed(speed0to100: number): void {
    this.currentWheelSpeed = THREE.MathUtils.clamp(speed0to100, 0, 100);
    if (speed0to100 > 55 && this.wheelWipeoutPhase === 'none') {
      const now = performance.now();
      if (now - this.wheelParticleTimer >= 140) {
        this.wheelParticleTimer = now;
        this.spawnParticles(
          this.hamsterPos.x,
          this.hamsterPos.y + 0.55,
          this.hamsterPos.z,
          'sparkle',
          2
        );
      }
    }
  }

  public exitWheelGame(): void {
    if (this.aiState !== 'wheel_game') return;
    const wasThrown = this.wheelWipeoutPhase === 'thrown';
    this.aiState = 'idle';
    this.interactionMode = 'care';
    this.currentWheelSpeed = 0;
    this.wheelWipeoutPhase = 'none';
    this.wheelWipeoutTimer = 0;
    this.wheelThrowSettled = false;
    this.wheelThrowNotified = false;
    this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
    if (!wasThrown) {
      const wheel = this.findPlacedByRole('wheel');
      if (wheel) {
        this.placeHamsterExitingWheel(wheel);
      } else {
        this.hamsterPos.set(0.3, 0, 0.4);
      }
    } else {
      this.hamsterPos.y = 0;
      this.clampToRoom(this.hamsterPos);
    }
    this.hamster.applyPetImpulse(0, 0, 0.7);
    this.setCameraMode('room');
  }

  public enterForageGame(): void {
    if (this.aiState === 'hug') this.exitHugMode();
    if (this.aiState === 'wheel_game') this.exitWheelGame();
    if (this.aiState === 'sleeping') {
      this.sleepPetCount = 0;
      this.callbacks.onSleepChanged(false);
    }
    this.clearScatterMorsels();
    this.clearForageArena();
    this.hamsterPos.y = 0;
    this.aiState = 'forage_game';
    this.interactionMode = 'forage_game';
    this.forageCarrying = 0;
    this.forageCarriedPoints = 0;
    this.forageTargetId = null;
    this.forageHeadingToBank = false;
    this.foragePhase = 0;
    this.hamster.triggerCheekPuff(0);

    // Anchor stash banking beacon at the Hideout Bed if placed, otherwise front-left corner
    const bed = this.findPlacedByRole('bed');
    if (bed) {
      const bp = bed.build.group.position;
      this.forageBankPos.set(
        THREE.MathUtils.clamp(bp.x, -2.25, 2.25),
        0,
        THREE.MathUtils.clamp(bp.z + 0.35, -2.25, 2.25)
      );
    } else {
      this.forageBankPos.set(-2.0, 0, -2.0);
    }

    const beaconGeo = new THREE.RingGeometry(0.42, 0.56, 32);
    beaconGeo.rotateX(-Math.PI / 2);
    this.forageBeaconMat = new THREE.MeshBasicMaterial({
      color: '#D49B2A',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.forageBeacon = new THREE.Mesh(beaconGeo, this.forageBeaconMat);
    this.forageBeacon.position.set(this.forageBankPos.x, 0.03, this.forageBankPos.z);
    this.forageGroup.add(this.forageBeacon);

    // Dedicated 3D hitbox for the Seed Rush stash banking zone
    this.forageBankHitBox = new THREE.Mesh(
      new THREE.CylinderGeometry(
        GAME_HITBOX_SPECS.forageBankRadius,
        GAME_HITBOX_SPECS.forageBankRadius,
        GAME_HITBOX_SPECS.forageBankHeight,
        20
      ),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.forageBankHitBox.position.set(
      this.forageBankPos.x,
      GAME_HITBOX_SPECS.forageBankHeight * 0.5,
      this.forageBankPos.z
    );
    this.forageBankHitBox.userData = { role: 'forage_bank' };
    this.forageGroup.add(this.forageBankHitBox);

    this.refillForageTreats(5);
    this.setCameraMode('room');
    this.camGoalPos.set(7.4, 7.6, 7.4);
    this.camGoalTarget.set(0, 0.25, 0);
    this.cameraTransitionActive = true;
  }

  public exitForageGame(): void {
    if (this.aiState !== 'forage_game') return;
    this.clearForageArena();
    this.aiState = 'idle';
    this.interactionMode = 'care';
    this.forageCarrying = 0;
    this.forageCarriedPoints = 0;
    this.forageTargetId = null;
    this.forageHeadingToBank = false;
    this.hamster.triggerCheekPuff(0);
    this.hamster.triggerHappyHop(0.75);
    this.setCameraMode('room');
  }

  public commandForageBank(): boolean {
    if (this.aiState !== 'forage_game' || this.forageCarrying <= 0) return false;
    this.forageHeadingToBank = true;
    this.forageTargetId = null;
    cozyAudio.playWoodTap(1.25);
    return true;
  }

  public commandForageNearest(): boolean {
    if (this.aiState !== 'forage_game') return false;
    if (this.forageCarrying >= this.forageMaxCarry) {
      return this.commandForageBank();
    }
    let best: ForageSpawn | null = null;
    let bestDistSq = Infinity;
    for (const item of this.forageItems) {
      const dSq = item.pos.distanceToSquared(this.hamsterPos);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = item;
      }
    }
    if (!best) return false;
    this.forageTargetId = best.id;
    this.forageHeadingToBank = false;
    cozyAudio.playWoodTap(1.1);
    return true;
  }

  private getOpenForageTiles(): Array<{ x: number; z: number }> {
    const blocked = new Set<string>();
    for (const placed of this.placedItemsList) {
      const cat = CATALOG_BY_ID[placed.itemId];
      if (!cat || cat.walkable) continue;
      for (const cell of getOccupiedCells(placed)) {
        blocked.add(`${cell.x},${cell.z}`);
      }
    }
    const open: Array<{ x: number; z: number }> = [];
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        if (!blocked.has(`${gx},${gz}`)) {
          open.push(gridToWorldCenter(gx, gz, 1, 1));
        }
      }
    }
    if (open.length === 0) {
      open.push({ x: 0, z: 0 }, { x: 1, z: 0 }, { x: -1, z: 1 }, { x: 0, z: -1 });
    }
    return open;
  }

  private refillForageTreats(targetCount = 5): void {
    const candidates = this.getOpenForageTiles();
    let safety = 0;
    while (this.forageItems.length < targetCount && safety < 48) {
      safety++;
      const tile = candidates[Math.floor(Math.random() * candidates.length)];
      const wx = THREE.MathUtils.clamp(tile.x + (Math.random() - 0.5) * 0.45, -2.4, 2.4);
      const wz = THREE.MathUtils.clamp(tile.z + (Math.random() - 0.5) * 0.45, -2.4, 2.4);

      const insideProp = isPointInsideAnyAabb(
        wx,
        wz,
        GAME_HITBOX_SPECS.forageTreatRadius * 0.75,
        this.propAabbs
      );
      const tooCloseToBank = Math.hypot(wx - this.forageBankPos.x, wz - this.forageBankPos.z) < 0.85;
      const tooCloseToHamster = Math.hypot(wx - this.hamsterPos.x, wz - this.hamsterPos.z) < 0.7;
      const tooCloseToOther = this.forageItems.some(
        (other) => Math.hypot(wx - other.pos.x, wz - other.pos.z) < 0.8
      );
      if (insideProp || ((tooCloseToBank || tooCloseToHamster || tooCloseToOther) && safety < 32)) {
        continue;
      }

      const roll = Math.random();
      const isGolden = roll > 0.82;
      const treatId = isGolden
        ? 'honey_biscuit'
        : roll > 0.55
        ? 'strawberry_slice'
        : roll > 0.28
        ? 'carrot_coin'
        : 'sunflower_seed';
      const points = isGolden ? 24 : treatId === 'strawberry_slice' ? 14 : treatId === 'carrot_coin' ? 10 : 6;
      const forageId = this.forageSeq++;

      const wrapper = new THREE.Group();
      wrapper.position.set(wx, 0, wz);

      const treatMesh = buildTreatMesh(treatId);
      treatMesh.scale.setScalar(isGolden ? 1.55 : 1.35);
      treatMesh.position.y = 0.18;
      if (isGolden) {
        treatMesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (m && 'emissive' in m) {
              m.emissive = new THREE.Color('#D49B2A');
              m.emissiveIntensity = 0.45;
            }
          }
        });
      }
      wrapper.add(treatMesh);

      const ringGeo = new THREE.RingGeometry(0.18, 0.25, 20);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: isGolden ? '#E6B23C' : '#6F9F76',
        transparent: true,
        opacity: isGolden ? 0.85 : 0.58,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.025;
      wrapper.add(ringMesh);

      // Dedicated 3D raycast hitbox for clicking this forage treat
      const hitBox = new THREE.Mesh(
        new THREE.CylinderGeometry(
          GAME_HITBOX_SPECS.forageTreatRadius,
          GAME_HITBOX_SPECS.forageTreatRadius,
          GAME_HITBOX_SPECS.forageTreatHeight,
          14
        ),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.y = GAME_HITBOX_SPECS.forageTreatHeight * 0.5;
      hitBox.userData = { role: 'forage_treat', forageId };
      wrapper.add(hitBox);

      this.forageGroup.add(wrapper);
      this.forageItems.push({
        id: forageId,
        treatId,
        isGolden,
        points,
        pos: new THREE.Vector3(wx, 0, wz),
        group: wrapper,
        treatMesh,
        ringMesh,
        hitBox,
        bobOffset: Math.random() * Math.PI * 2,
      });
    }
  }

  private clearForageArena(): void {
    for (const item of this.forageItems) {
      this.forageGroup.remove(item.group);
      this.disposeObject3D(item.group);
    }
    this.forageItems = [];
    if (this.forageBeacon) {
      this.forageGroup.remove(this.forageBeacon);
      this.disposeObject3D(this.forageBeacon);
      this.forageBeacon = null;
      this.forageBeaconMat = null;
    }
    if (this.forageBankHitBox) {
      this.forageGroup.remove(this.forageBankHitBox);
      this.disposeObject3D(this.forageBankHitBox);
      this.forageBankHitBox = null;
    }
  }

  private handlePetWhileSleeping(worldPos?: THREE.Vector3): void {
    const outcome = registerSleepPet(this.sleepPetCount);
    this.sleepPetCount = outcome.nextCount;
    this.hamster.applyPetImpulse(0, 0, outcome.wokeUp ? 0.55 : 0.25);

    if (outcome.wokeUp) {
      this.aiState = 'idle';
      this.aiTimer = 1.8;
      cozyAudio.playHappyChirp(1);
      this.callbacks.onSleepChanged(false);
      this.callbacks.onWokeFromPetting?.();
    } else {
      cozyAudio.playSleepySigh();
      const px = worldPos?.x ?? this.hamsterPos.x;
      const py = worldPos?.y ?? this.hamsterPos.y + 0.45;
      const pz = worldPos?.z ?? this.hamsterPos.z;
      this.spawnParticles(px, py + 0.05, pz, 'zzz', 1);
      this.callbacks.onSleepPetStirred?.(outcome.nextCount, SLEEP_PETS_TO_WAKE);
    }
  }

  public triggerPetFromButton(): void {
    if (this.aiState === 'wheel_game') return;
    if (this.aiState === 'hug') {
      this.triggerHugTickle();
      return;
    }
    if (this.aiState === 'sleeping') {
      this.handlePetWhileSleeping();
      return;
    }
    this.hamster.triggerFullFurRuffle();
    this.spawnParticles(
      this.hamsterPos.x,
      this.hamsterPos.y + 0.55,
      this.hamsterPos.z,
      'heart',
      4
    );
    cozyAudio.playHappyChirp(2);
    this.callbacks.onPetted();
  }

  // ==================== INTERNALS ====================

  private findPlacedByRole(role: string): PlacedSceneObject | null {
    return this.placedByRole.get(role) ?? null;
  }

  private clearGhost(): void {
    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      this.disposeObject3D(this.ghostGroup);
      this.ghostGroup = null;
    }
    this.ghostRing.visible = false;
  }

  private rebuildGhostPreview(itemId: string, variantId?: string): void {
    this.clearGhost();
    const build = buildFurnitureModel(
      itemId,
      this.shadowTex,
      this.maxAnisotropy,
      this.isSoftwareGl,
      variantId,
      this.qualityProfile
    );
    build.group.userData.isGhost = true;
    build.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          m.transparent = true;
          m.opacity = Math.min(m.opacity ?? 1, 0.62);
          m.depthWrite = false;
        });
      }
    });
    this.ghostGroup = build.group;
    this.scene.add(this.ghostGroup);
    this.ghostRing.visible = true;
  }

  private isPlacementValid(
    itemId: string,
    gridX: number,
    gridZ: number,
    rotation: 0 | 90 | 180 | 270
  ): boolean {
    const cat = CATALOG_BY_ID[itemId];
    if (!cat) return false;
    const { w, d } = getItemFootprint(cat, rotation);
    if (gridX < 0 || gridZ < 0 || gridX + w > GRID_SIZE || gridZ + d > GRID_SIZE) {
      return false;
    }

    const wanted = new Set<string>();
    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < d; dz++) {
        wanted.add(`${gridX + dx},${gridZ + dz}`);
      }
    }

    for (const placed of this.placedItemsList) {
      if (placed.instanceId === this.movingInstanceId) continue;
      const otherCat = CATALOG_BY_ID[placed.itemId];
      if (Boolean(cat.walkable) !== Boolean(otherCat?.walkable)) continue;
      for (const cell of getOccupiedCells(placed)) {
        if (wanted.has(`${cell.x},${cell.z}`)) return false;
      }
    }
    return true;
  }

  private updateGhostTransform(gridX: number, gridZ: number): void {
    if (!this.placingItemId || !this.ghostGroup) return;
    const cat = CATALOG_BY_ID[this.placingItemId];
    if (!cat) return;
    const { w, d } = getItemFootprint(cat, this.placingRotation);

    const clampedX = THREE.MathUtils.clamp(gridX, 0, GRID_SIZE - w);
    const clampedZ = THREE.MathUtils.clamp(gridZ, 0, GRID_SIZE - d);
    this.hoverGridX = clampedX;
    this.hoverGridZ = clampedZ;

    this.hoverValid = this.isPlacementValid(
      this.placingItemId,
      clampedX,
      clampedZ,
      this.placingRotation
    );

    const center = gridToWorldCenter(clampedX, clampedZ, w, d);
    this.ghostGroup.position.set(center.x, 0.04, center.z);
    this.ghostGroup.rotation.y = THREE.MathUtils.degToRad(this.placingRotation);

    this.ghostRing.position.set(center.x, 0.032, center.z);
    this.ghostRing.scale.set(w, d, 1);
    this.ghostRingMat.color.set(this.hoverValid ? '#4A7C59' : '#C4514B');
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
  }

  private updatePointerNDC(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getHitWorldNormal(hit: THREE.Intersection, out: THREE.Vector3): THREE.Vector3 {
    if (hit.face) {
      _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
      out.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
      return out;
    }
    hit.object.getWorldPosition(_v1);
    out.subVectors(hit.point, _v1);
    if (out.lengthSq() > 1e-6) {
      out.normalize();
    } else {
      out.set(0, 1, 0);
    }
    return out;
  }

  private beginPullSqueeze(hit: THREE.Intersection): void {
    if (this.interactionMode === 'care' && this.aiState !== 'sleeping') {
      this.aiTimer = Math.max(this.aiTimer, 2.2);
      if (this.aiState === 'wander' || this.aiState === 'auto_wheel') {
        if (this.aiState === 'auto_wheel') this.hamsterPos.y = 0;
        this.aiState = 'idle';
      }
    }

    this.isPullSqueezeDrag = true;
    this.pullMovedEnough = false;
    this.pullGrabbedMesh = hit.object;
    this.pullGrabbedUv = hit.uv ? hit.uv.clone() : undefined;
    this.controls.enabled = false;

    _pullStartWorld.copy(hit.point);
    this.getHitWorldNormal(hit, _pullNormalWorld);
    this.camera.getWorldDirection(_camDir);
    _pullDragPlane.setFromNormalAndCoplanarPoint(_camDir, _pullStartWorld);

    this.hamster.startPullSqueeze(_pullStartWorld, _pullNormalWorld, hit.object);
    this.renderer.domElement.style.cursor = 'grabbing';
  }

  private handleHoverFurRuffle(now: number, hit: THREE.Intersection): void {
    const dtSec = Math.max(0.012, (now - this.lastHoverRuffleTime) / 1000);
    this.lastHoverRuffleTime = now;

    let movedDistSq = 0;
    if (this.hasHoverFurHit) {
      movedDistSq = _hugPrevHit.distanceToSquared(hit.point);
      if (movedDistSq < 0.00001) {
        return;
      }
      _hugDragVel.subVectors(hit.point, _hugPrevHit).divideScalar(dtSec).multiplyScalar(0.65);
    } else {
      _hugDragVel.set(0.25, 0.08, -0.25);
      movedDistSq = 0.001;
    }

    _hugPrevHit.copy(hit.point);
    this.hasHoverFurHit = true;

    const intensity = this.interactionMode === 'hug' ? 0.95 : 0.78;
    this.hamster.applyFurTouch(hit.point, _hugDragVel, hit.object, intensity, hit.uv);
    if (this.aiState === 'hug' && movedDistSq > 0.00004) {
      const profile = getBreedBehaviorProfile(this.breedId);
      this.hamster.addRelaxation(0.032 * profile.pancakeRate);
    }

    // Petting / hovering while sleeping must not increase happiness
    if (this.aiState === 'sleeping') {
      return;
    }

    if (movedDistSq > 0.00008 && Math.random() < 0.18) {
      this.spawnParticles(hit.point.x, hit.point.y + 0.06, hit.point.z, 'sparkle', 1);
    }
    if (movedDistSq > 0.00006 && this.petSoundCooldown <= 0) {
      cozyAudio.playSoftPurr();
      this.petSoundCooldown = 0.38;
      this.callbacks.onPetted();
    }
  }

  private getForageHitBoxes(): THREE.Object3D[] {
    const boxes: THREE.Object3D[] = this.forageItems.map((item) => item.hitBox);
    if (this.forageBankHitBox) {
      boxes.push(this.forageBankHitBox);
    }
    return boxes;
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    if (this.sicknessPhase !== 'none') return;
    this.isPointerDown = true;
    this.pointerDownPos.set(e.clientX, e.clientY);
    this.lastPetPos.set(e.clientX, e.clientY);
    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    // Hug Mode: click & drag on the hamster performs safe elastic pull-squeeze!
    // Dragging outside the hamster smoothly rotates the 360-degree camera.
    if (this.interactionMode === 'hug') {
      const furHits = this.raycaster.intersectObjects(this.hamster.furTouchTargets, false);
      if (furHits.length > 0) {
        this.beginPullSqueeze(furHits[0]);
        return;
      }
      return;
    }

    // Wheel Sprint mini-game: clicking the wheel or hamster 3D hitbox triggers a sprint tap!
    if (this.interactionMode === 'wheel_game') {
      const wheel = this.findPlacedByRole('wheel');
      const targets: THREE.Object3D[] = [...this.hamster.furTouchTargets, this.hamster.hitProxy];
      if (wheel) targets.push(wheel.hitBox);
      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        this.callbacks.onWheelGameTap?.();
      }
      return;
    }

    if (this.interactionMode === 'forage_game') {
      // First raycast directly against 3D forage treat & bank hitboxes
      const forageHits = this.raycaster.intersectObjects(this.getForageHitBoxes(), false);
      if (forageHits.length > 0) {
        const hitRole = forageHits[0].object.userData.role as string;
        if (hitRole === 'forage_bank') {
          if (this.forageCarrying > 0) {
            this.commandForageBank();
          }
          return;
        }
        if (hitRole === 'forage_treat') {
          const forageId = forageHits[0].object.userData.forageId as number;
          const picked = this.forageItems.find((item) => item.id === forageId);
          if (picked) {
            if (this.forageCarrying >= this.forageMaxCarry) {
              this.commandForageBank();
            } else {
              this.forageTargetId = picked.id;
              this.forageHeadingToBank = false;
              cozyAudio.playWoodTap(1.15);
              this.spawnParticles(picked.pos.x, 0.25, picked.pos.z, 'sparkle', 2);
            }
          }
          return;
        }
      }

      // Friendly floor-plane proximity fallback for near-miss clicks
      if (this.raycaster.ray.intersectPlane(_floorPlane, _v1)) {
        const distToBank = Math.hypot(_v1.x - this.forageBankPos.x, _v1.z - this.forageBankPos.z);
        if (this.forageCarrying > 0 && distToBank < 0.95) {
          this.commandForageBank();
          return;
        }
        let picked: ForageSpawn | null = null;
        let bestDist = 0.85;
        for (const item of this.forageItems) {
          const d = Math.hypot(_v1.x - item.pos.x, _v1.z - item.pos.z);
          if (d < bestDist) {
            bestDist = d;
            picked = item;
          }
        }
        if (picked) {
          if (this.forageCarrying >= this.forageMaxCarry) {
            this.commandForageBank();
          } else {
            this.forageTargetId = picked.id;
            this.forageHeadingToBank = false;
            cozyAudio.playWoodTap(1.15);
            this.spawnParticles(picked.pos.x, 0.25, picked.pos.z, 'sparkle', 2);
          }
        }
      }
      return;
    }

    if (this.interactionMode === 'care') {
      const furHits = this.raycaster.intersectObjects(this.hamster.furTouchTargets, false);
      if (furHits.length > 0) {
        this.beginPullSqueeze(furHits[0]);
        return;
      }
      const hamHits = this.raycaster.intersectObject(this.hamster.hitProxy, false);
      if (hamHits.length > 0 && this.hamster.furTouchTargets.length > 0) {
        this.beginPullSqueeze({
          ...hamHits[0],
          object: this.hamster.furTouchTargets[0],
        });
        return;
      }

      // Check for press on leftover floor food (tap to draw attention, long-press to clean)
      if (this.floorFoodHitBoxes.length > 0) {
        const floorFoodHits = this.raycaster.intersectObjects(this.floorFoodHitBoxes, false);
        if (floorFoodHits.length > 0) {
          const floorFoodId = floorFoodHits[0].object.userData.floorFoodId as string;
          this.longPressTarget = {
            instanceId: floorFoodId,
            role: 'floor_food',
            startedAt: performance.now(),
            fired: false,
          };
          this.controls.enabled = false;
          return;
        }
      }

      // Check for press on water tank / food bowl (long-press to fill), bed (long-press to clean), or lamp (long-press to cycle intensity)
      const hitBoxes = this.placedHitBoxes;
      const itemHits = this.raycaster.intersectObjects(hitBoxes, false);
      if (itemHits.length > 0) {
        const role = itemHits[0].object.userData.interactiveRole as string;
        const instId = itemHits[0].object.userData.instanceId as string;
        if (
          role === 'water' ||
          role === 'food' ||
          role === 'lamp' ||
          role === 'bed' ||
          role === 'sand_bath'
        ) {
          this.longPressTarget = {
            instanceId: instId,
            role,
            startedAt: performance.now(),
            fired: false,
          };
          this.controls.enabled = false;
        }
      }
    }

    if (this.interactionMode === 'decorate' && this.placingItemId) {
      if (this.raycaster.ray.intersectPlane(_floorPlane, _v1)) {
        const gx = Math.floor(_v1.x + GRID_SIZE / 2);
        const gz = Math.floor(_v1.z + GRID_SIZE / 2);
        this.updateGhostTransform(gx, gz);
        if (this.hoverValid) {
          cozyAudio.playWoodTap(0.95);
          this.callbacks.onGridPlaceCommit(
            this.placingItemId,
            this.hoverGridX,
            this.hoverGridZ,
            this.placingRotation,
            this.movingInstanceId,
            this.placingVariantId
          );
          this.cancelPlacing();
        }
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    this.updatePointerNDC(e);

    // Active click & drag safe pull-squeeze (both Hug Mode and Care Mode!)
    if (this.isPullSqueezeDrag) {
      this.raycaster.setFromCamera(_mouse, this.camera);
      if (this.raycaster.ray.intersectPlane(_pullDragPlane, _pullCurWorld)) {
        _pullDelta.subVectors(_pullCurWorld, _pullStartWorld);
        const movePx = Math.hypot(
          e.clientX - this.pointerDownPos.x,
          e.clientY - this.pointerDownPos.y
        );
        if (movePx > 5) {
          this.pullMovedEnough = true;
        }
        this.hamster.updatePullSqueeze(_pullDelta);

        // Do not emit hearts or increase happiness while sleeping
        if (this.aiState !== 'sleeping') {
          if (this.pullMovedEnough && Math.random() < 0.14) {
            this.spawnParticles(
              _pullStartWorld.x,
              _pullStartWorld.y + 0.08,
              _pullStartWorld.z,
              'heart',
              1
            );
          }
          if (this.pullMovedEnough && this.petSoundCooldown <= 0) {
            cozyAudio.playSoftPurr();
            this.petSoundCooldown = 0.34;
            this.callbacks.onPetted();
          }
        }
      }
      return;
    }

    if (this.isPettingDrag && this.interactionMode === 'care') {
      const dx = e.clientX - this.lastPetPos.x;
      const dy = e.clientY - this.lastPetPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        this.lastPetPos.set(e.clientX, e.clientY);
        this.raycaster.setFromCamera(_mouse, this.camera);
        const hits = this.raycaster.intersectObjects(this.hamster.furTouchTargets, false);
        this.performPetStroke(dx / 30, dy / 30, 0.72, hits[0]?.point);
      }
      return;
    }

    // Do not ruffle fur while orbiting the camera with mouse button held
    if (this.isPointerDown) {
      this.hasHoverFurHit = false;
      return;
    }

    const now = performance.now();
    const minInterval =
      this.interactionMode === 'hug'
        ? this.qualityProfile.hoverRaycastIntervalMs
        : Math.max(28, this.qualityProfile.hoverRaycastIntervalMs);
    if (now - this.lastHoverCheck < minInterval) return;
    this.lastHoverCheck = now;

    this.raycaster.setFromCamera(_mouse, this.camera);

    // Hug Mode: hovering mouse over the hamster ruffles & combs the fur in real time!
    if (this.interactionMode === 'hug') {
      const furHits = this.raycaster.intersectObjects(this.hamster.furTouchTargets, false);
      if (furHits.length > 0) {
        this.handleHoverFurRuffle(now, furHits[0]);
        this.renderer.domElement.style.cursor = 'grab';
      } else {
        this.hasHoverFurHit = false;
        this.renderer.domElement.style.cursor = 'grab';
      }
      return;
    }

    if (this.interactionMode === 'forage_game') {
      const forageHits = this.raycaster.intersectObjects(this.getForageHitBoxes(), false);
      this.renderer.domElement.style.cursor = forageHits.length > 0 ? 'pointer' : 'default';
      return;
    }

    if (this.interactionMode === 'wheel_game') {
      const wheel = this.findPlacedByRole('wheel');
      const targets: THREE.Object3D[] = [...this.hamster.furTouchTargets, this.hamster.hitProxy];
      if (wheel) targets.push(wheel.hitBox);
      const hits = this.raycaster.intersectObjects(targets, false);
      this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'default';
      return;
    }

    if (this.interactionMode === 'gym_build') {
      if (this.gymPlacingPieceId) {
        this.updateGymHoverFromRay();
        this.renderer.domElement.style.cursor = this.gymHoverValid ? 'pointer' : 'not-allowed';
      } else {
        const gymHits = this.raycaster.intersectObjects(this.gymPieceHitBoxes, false);
        this.renderer.domElement.style.cursor = gymHits.length > 0 ? 'pointer' : 'default';
      }
      return;
    }

    if (this.interactionMode === 'gym_run') {
      this.renderer.domElement.style.cursor = 'default';
      return;
    }

    if (this.interactionMode === 'decorate' && this.placingItemId) {
      if (this.raycaster.ray.intersectPlane(_floorPlane, _v1)) {
        const gx = Math.floor(_v1.x + GRID_SIZE / 2);
        const gz = Math.floor(_v1.z + GRID_SIZE / 2);
        this.updateGhostTransform(gx, gz);
      }
      this.renderer.domElement.style.cursor = this.hoverValid ? 'pointer' : 'not-allowed';
      return;
    }

    if (this.interactionMode === 'care') {
      const furHits = this.raycaster.intersectObjects(this.hamster.furTouchTargets, false);
      if (furHits.length > 0) {
        this.handleHoverFurRuffle(now, furHits[0]);
        this.renderer.domElement.style.cursor = 'grab';
        return;
      }
      this.hasHoverFurHit = false;

      const hamHits = this.raycaster.intersectObject(this.hamster.hitProxy, false);
      if (hamHits.length > 0) {
        this.renderer.domElement.style.cursor = 'grab';
        return;
      }
      if (this.floorFoodHitBoxes.length > 0) {
        const floorFoodHits = this.raycaster.intersectObjects(this.floorFoodHitBoxes, false);
        if (floorFoodHits.length > 0) {
          this.renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }
      const hitBoxes = this.placedHitBoxes;
      const itemHits = this.raycaster.intersectObjects(hitBoxes, false);
      if (itemHits.length > 0) {
        const role = itemHits[0].object.userData.interactiveRole;
        if (role && role !== 'decor') {
          this.renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }
      this.renderer.domElement.style.cursor = 'default';
    } else if (this.interactionMode === 'decorate') {
      const hitBoxes = this.placedHitBoxes;
      const itemHits = this.raycaster.intersectObjects(hitBoxes, false);
      this.renderer.domElement.style.cursor = itemHits.length > 0 ? 'pointer' : 'default';
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;

    const activeLongPress = this.longPressTarget;
    this.longPressTarget = null;
    if (activeLongPress) {
      this.controls.enabled = true;
      if (activeLongPress.fired) {
        if (activeLongPress.role === 'water') {
          this.callbacks.onWaterTankLevelChanged?.(Math.round(this.waterTankLevel), false);
        } else if (activeLongPress.role === 'food') {
          this.callbacks.onFoodBowlLevelChanged?.(Math.round(this.foodBowlLevel), false);
        } else if (activeLongPress.role === 'bed') {
          this.bedStashAlerted = false;
          this.callbacks.onBedDirtinessChanged?.(Math.round(this.bedDirtiness), false);
        } else if (activeLongPress.role === 'sand_bath') {
          this.callbacks.onSandBathDirtinessChanged?.(Math.round(this.sandBathDirtiness), false);
        }
        return;
      }
    }

    if (this.isPullSqueezeDrag) {
      this.isPullSqueezeDrag = false;
      this.controls.enabled = true;
      this.hamster.endPullSqueeze();

      if (this.aiState === 'sleeping') {
        if (!this.pullMovedEnough && this.pullGrabbedMesh) {
          this.hamster.applyGentlePat(
            _pullStartWorld,
            _pullNormalWorld,
            this.pullGrabbedMesh,
            this.pullGrabbedUv
          );
        }
        this.handlePetWhileSleeping(_pullStartWorld);
        this.pullGrabbedMesh = null;
        this.pullGrabbedUv = undefined;
        this.renderer.domElement.style.cursor = 'grab';
        return;
      }

      if (!this.pullMovedEnough && this.pullGrabbedMesh) {
        // Quick tap: gentle localized plush pat + tangent fur ripple
        this.hamster.applyGentlePat(
          _pullStartWorld,
          _pullNormalWorld,
          this.pullGrabbedMesh,
          this.pullGrabbedUv
        );
        this.spawnParticles(
          _pullStartWorld.x,
          _pullStartWorld.y + 0.08,
          _pullStartWorld.z,
          'heart',
          2
        );
        if (this.petSoundCooldown <= 0) {
          cozyAudio.playHappyChirp(2);
          this.petSoundCooldown = 0.24;
          this.callbacks.onPetted();
        }
      } else {
        // Released a pull-squeeze drag: happy elastic rebound!
        this.spawnParticles(
          _pullStartWorld.x,
          _pullStartWorld.y + 0.1,
          _pullStartWorld.z,
          'heart',
          3
        );
        if (this.petSoundCooldown <= 0) {
          cozyAudio.playHappyChirp(3);
          this.petSoundCooldown = 0.24;
          this.callbacks.onPetted();
        }
      }

      this.pullGrabbedMesh = null;
      this.pullGrabbedUv = undefined;
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }

    if (this.isPettingDrag) {
      this.isPettingDrag = false;
      this.controls.enabled = true;
      return;
    }

    const moveDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (moveDist > 7) return;

    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hitBoxes = this.placedHitBoxes;
    const hits = this.raycaster.intersectObjects(hitBoxes, false);

    if (this.interactionMode === 'gym_build') {
      if (this.gymPlacingPieceId) {
        this.updateGymHoverFromRay();
        if (this.gymHoverValid) {
          cozyAudio.playWoodTap(this.gymHoverSnapped ? 1.3 : 1.0);
          this.callbacks.onGymPiecePlaceCommit?.(
            this.gymPlacingPieceId,
            this.gymHoverX,
            this.gymHoverY,
            this.gymHoverZ,
            this.gymHoverRotation,
            this.gymMovingPieceId
          );
          // If moving an existing piece or placing unique Start/Finish, exit placing mode
          if (
            this.gymMovingPieceId ||
            GYM_PIECES_BY_ID[this.gymPlacingPieceId].unique
          ) {
            this.startPlacingGymPiece(null);
          }
        }
        return;
      }

      const gymHits = this.raycaster.intersectObjects(this.gymPieceHitBoxes, false);
      if (gymHits.length > 0) {
        const pid = gymHits[0].object.userData.gymPieceId as string;
        const found = this.gymPieceMap.get(pid);
        if (found) {
          cozyAudio.playWoodTap(1.1);
          this.selectGymPiece(pid);
          this.callbacks.onGymPieceSelect?.(found.data);
          return;
        }
      }
      this.selectGymPiece(null);
      this.callbacks.onGymPieceSelect?.(null);
      return;
    }

    if (this.interactionMode === 'gym_run') {
      return;
    }

    if (this.interactionMode === 'decorate' && !this.placingItemId) {
      if (hits.length > 0) {
        const instId = hits[0].object.userData.instanceId as string;
        const found = this.placedMap.get(instId);
        if (found) {
          cozyAudio.playWoodTap(1.1);
          this.callbacks.onSelectPlacedItem(found.data);
          return;
        }
      }
      this.callbacks.onSelectPlacedItem(null);
      return;
    }

    if (this.interactionMode === 'care') {
      if (this.floorFoodHitBoxes.length > 0) {
        const floorFoodHits = this.raycaster.intersectObjects(this.floorFoodHitBoxes, false);
        if (floorFoodHits.length > 0) {
          const floorFoodId = floorFoodHits[0].object.userData.floorFoodId as string;
          this.commandInteractFloorFood(floorFoodId);
          return;
        }
      }

      let hitSolidOrInteractiveProp = false;
      if (hits.length > 0) {
        const instId = hits[0].object.userData.instanceId as string;
        const role = hits[0].object.userData.interactiveRole as string;
        const obj = this.placedMap.get(instId);
        if (obj) {
          const cat = CATALOG_BY_ID[obj.data.itemId];
          if (!cat?.walkable) {
            hitSolidOrInteractiveProp = true;
            if (isToyRole(role)) {
              this.handleToyTap(instId, role, obj);
            } else if (role === 'water') {
              this.commandDrink();
            } else if (role === 'food') {
              this.commandEatBowl();
            } else if (role === 'bed') {
              this.commandToggleSleep();
            } else if (role === 'sand_bath') {
              this.commandUseSandBath(instId);
            } else if (role === 'music') {
              cozyAudio.playWoodTap(1.4);
              const nowPlaying = cozyAudio.toggleVinylMusic();
              this.vinylPlaying = nowPlaying;
              this.callbacks.onVinylToggled?.(nowPlaying);
              const p = obj.build.group.position;
              this.spawnParticles(p.x - 0.25, 0.92, p.z, 'sparkle', nowPlaying ? 5 : 2);
              if (
                nowPlaying &&
                (this.aiState === 'idle' ||
                  this.aiState === 'wander' ||
                  this.aiState === 'grooming' ||
                  this.aiState === 'pancake_lounge')
              ) {
                this.hamster.resetRelaxation();
                this.hamster.triggerHappyHop(0.85);
                this.aiState = 'grooving';
                this.aiTimer = 5.5;
              }
            } else if (role === 'perch') {
              if (
                this.aiState !== 'wheel_game' &&
                this.aiState !== 'forage_game' &&
                this.aiState !== 'hug' &&
                this.aiState !== 'sleeping'
              ) {
                if (this.aiState === 'auto_wheel') this.hamsterPos.y = 0;
                this.activeToyInstanceId = instId;
                const p = obj.build.group.position;
                this.aiTarget.set(p.x, 0, p.z);
                this.perchPoseMode = Math.random() < 0.55 ? 'meerkat' : 'pancake';
                this.aiState = 'to_perch';
                this.aiTimer = 5.0;
                cozyAudio.playHappyChirp(1);
              }
            } else if (role === 'lamp') {
              cozyAudio.playWoodTap(1.55);
              const nextOn = !obj.data.lampOn;
              const step = obj.data.lampIntensityStep ?? 2;
              obj.data = { ...obj.data, lampOn: nextOn, lampIntensityStep: step };
              this.callbacks.onLampUpdated?.(instId, nextOn, step, false);
              this.callbacks.onClickedLamp?.();
              this.triggerMeerkatAlert(obj.build.group.position, 1.75);
            } else if (obj.build.hingedDoor) {
              obj.doorOpen = !obj.doorOpen;
              cozyAudio.playWoodTap(obj.doorOpen ? 1.35 : 0.95);
              this.triggerMeerkatAlert(obj.build.group.position, 1.5);
            }
          }
        }
      }

      if (!hitSolidOrInteractiveProp && this.raycaster.ray.intersectPlane(_floorPlane, _v1)) {
        const half = GRID_SIZE / 2;
        if (Math.abs(_v1.x) <= half && Math.abs(_v1.z) <= half) {
          this.clampToRoom(_v1);
          const resolved = resolveCircleVsAabbs(
            _v1.x,
            _v1.z,
            GAME_HITBOX_SPECS.hamsterRadius,
            this.propAabbs
          );
          _v1.set(resolved.x, 0, resolved.z);
          this.clampToRoom(_v1);

          this.spawnFloorTapRing(_v1.x, _v1.z);
          this.spawnParticles(_v1.x, 0.08, _v1.z, 'sparkle', 3);
          cozyAudio.playWoodTap(1.75);

          const reaction = decideFloorTapReaction(
            _v1.x,
            _v1.z,
            this.hamsterPos.x,
            this.hamsterPos.z,
            this.latestStats.happiness,
            this.aiState
          );
          if (reaction === 'popcorn_hop') {
            this.hamster.resetRelaxation();
            this.hamster.triggerHappyHop(1.05);
            cozyAudio.playHappyChirp(3);
            this.spawnParticles(this.hamsterPos.x, 0.52, this.hamsterPos.z, 'heart', 3);
          } else if (reaction === 'call_to_spot') {
            this.hamster.resetRelaxation();
            this.hamster.applyPetImpulse(0, 0, 0.35);
            this.aiTarget.set(_v1.x, 0, _v1.z);
            this.aiState = 'called_to_spot';
            this.aiTimer = 4.5;
          }
        }
      }
    }
  };

  private handleToyTap(instId: string, role: ToyInteractiveRole, obj: PlacedSceneObject): void {
    const nowMs = performance.now();
    // Double-tapping the wheel launches the Wheel Sprint mini-game
    if (role === 'wheel') {
      const isDouble = nowMs - obj.lastTapAt < 450;
      obj.lastTapAt = nowMs;
      if (isDouble && this.aiState !== 'sleeping' && this.aiState !== 'hug' && this.aiState !== 'forage_game') {
        obj.lastTapAt = 0;
        obj.tapCount = 0;
        this.callbacks.onClickedWheel();
        return;
      }
    }
    // Tactile toy reaction on every tap (never increases happiness on its own)
    if (role === 'ball') {
      const angle = Math.random() * Math.PI * 2;
      obj.ballVel.set(Math.cos(angle) * 2.4, 0, Math.sin(angle) * 2.4);
      cozyAudio.playWoodTap(1.35);
      this.spawnParticles(obj.ballPos.x, 0.35, obj.ballPos.z, 'sparkle', 2);
    } else if (role === 'seesaw') {
      obj.seesawVel += obj.seesawAngle > 0 ? -4.2 : 4.2;
      cozyAudio.playWoodTap(0.85);
      const p = obj.build.group.position;
      this.spawnParticles(p.x, 0.35, p.z, 'sparkle', 2);
    } else if (role === 'tunnel') {
      obj.tunnelWiggle = 1.0;
      cozyAudio.playWoodTap(1.05);
      const p = obj.build.group.position;
      this.spawnParticles(p.x, 0.42, p.z, 'sparkle', 2);
    } else if (role === 'wheel') {
      this.wheelAngularVel = Math.max(this.wheelAngularVel, 4.2);
      cozyAudio.playWoodTap(1.2);
      const p = obj.build.group.position;
      this.spawnParticles(p.x, 0.72, p.z, 'sparkle', 2);
    } else if (role === 'dig_box') {
      cozyAudio.playSandRoll();
      const p = obj.build.group.position;
      this.spawnParticles(p.x, 0.36, p.z, 'crumb', 3);
    } else if (role === 'chew') {
      cozyAudio.playGnawCrunch();
      const p = obj.build.group.position;
      this.spawnParticles(p.x, 0.44, p.z, 'sparkle', 2);
    }

    // If sleeping, the hamster stays asleep and does not gain happiness
    if (this.aiState === 'sleeping') {
      this.callbacks.onToyTapped?.(obj.data.itemId, obj.tapCount, TOY_TAPS_TO_PLAY, false, true);
      return;
    }

    if (this.aiState === 'wheel_game' || this.aiState === 'forage_game' || this.aiState === 'hug') {
      return;
    }

    // The taps must all land within 5 seconds of the first one, otherwise the count restarts
    if (obj.tapCount > 0 && nowMs - obj.tapWindowStart > 5000) {
      obj.tapCount = 0;
    }
    if (obj.tapCount === 0) obj.tapWindowStart = nowMs;
    const outcome = registerToyTap(obj.tapCount);
    obj.tapCount = outcome.nextCount;

    if (outcome.shouldStartPlaying) {
      this.commandPlayWithToy(instId, role, obj);
      this.callbacks.onToyTapped?.(
        obj.data.itemId,
        TOY_TAPS_TO_PLAY,
        TOY_TAPS_TO_PLAY,
        true,
        false
      );
    } else {
      this.callbacks.onToyTapped?.(
        obj.data.itemId,
        outcome.nextCount,
        TOY_TAPS_TO_PLAY,
        false,
        false
      );
    }
  }

  private commandPlayWithToy(
    instId: string,
    role: ToyInteractiveRole,
    obj: PlacedSceneObject
  ): void {
    if (this.aiState === 'auto_wheel' && this.activeToyInstanceId !== instId) {
      this.hamsterPos.y = 0;
    }
    this.activeToyInstanceId = instId;
    cozyAudio.playHappyChirp(1);

    if (role === 'wheel') {
      const wp = obj.build.group.position;
      this.aiTarget.set(
        THREE.MathUtils.clamp(wp.x, -2.4, 2.4),
        0,
        THREE.MathUtils.clamp(wp.z + 0.55, -2.4, 2.4)
      );
      this.aiState = 'to_wheel';
    } else if (role === 'ball') {
      this.aiTarget.set(obj.ballPos.x, 0, obj.ballPos.z);
      this.aiState = 'to_ball';
      this.aiTimer = 5.0;
    } else if (role === 'seesaw') {
      const p = obj.build.group.position;
      this.aiTarget.set(p.x, 0, p.z);
      this.aiState = 'to_seesaw';
      this.aiTimer = 5.0;
    } else if (role === 'tunnel') {
      const p = obj.build.group.position;
      this.aiTarget.set(p.x, 0, p.z);
      this.aiState = 'to_tunnel';
      this.aiTimer = 5.0;
    } else if (role === 'dig_box') {
      const p = obj.build.group.position;
      this.aiTarget.set(p.x, 0, p.z);
      this.aiState = 'to_dig_box';
      this.aiTimer = 5.0;
    } else if (role === 'chew') {
      const p = obj.build.group.position;
      this.aiTarget.set(p.x, 0, p.z + 0.42);
      this.clampToRoom(this.aiTarget);
      this.aiState = 'to_chew';
      this.aiTimer = 5.0;
    }
  }

  private performPetStroke(
    dx: number,
    dz: number,
    intensity: number,
    worldHit?: THREE.Vector3
  ): void {
    if (this.aiState === 'sleeping') {
      if (this.petSoundCooldown <= 0) {
        this.petSoundCooldown = 0.35;
        this.handlePetWhileSleeping(worldHit);
      }
      return;
    }
    this.hamster.applyPetImpulse(dx, dz, intensity);
    if (worldHit) {
      _hugDragVel.set(dx * 1.4, -0.4, dz * 1.4);
      this.hamster.applyFurTouch(worldHit, _hugDragVel, undefined, intensity);
    }
    this.aiTimer = Math.max(this.aiTimer, 1.8);
    if (this.aiState === 'wander' || this.aiState === 'auto_wheel') {
      if (this.aiState === 'auto_wheel') this.hamsterPos.y = 0;
      this.aiState = 'idle';
    }

    this.spawnParticles(
      this.hamsterPos.x + (Math.random() - 0.5) * 0.25,
      this.hamsterPos.y + 0.52,
      this.hamsterPos.z + (Math.random() - 0.5) * 0.25,
      'heart',
      2
    );

    if (this.petSoundCooldown <= 0) {
      if (intensity > 0.9) cozyAudio.playHappyChirp(2);
      else cozyAudio.playSoftPurr();
      this.petSoundCooldown = 0.26;
      this.callbacks.onPetted();
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    kind: Particle['kind'],
    count: number
  ): void {
    const scaledCount =
      count <= 0
        ? 0
        : Math.max(1, Math.round(count * this.qualityProfile.particleSpawnScale));

    for (let i = 0; i < scaledCount; i++) {
      if (this.particles.length >= this.qualityProfile.maxParticles) break;

      let geo: THREE.BufferGeometry = this.crumbGeo;
      let color = '#E39B4F';
      let startScale = 1.0;

      if (kind === 'heart') {
        geo = this.heartGeo;
        color = i % 2 === 0 ? '#E36B6B' : '#F29A8C';
        startScale = this.aiState === 'hug' ? 0.72 : 1.15;
      } else if (kind === 'drop') {
        geo = this.dropGeo;
        color = '#7CC3E6';
        startScale = 0.85;
      } else if (kind === 'zzz') {
        geo = this.dropGeo;
        color = '#C6D4F0';
        startScale = 0.95;
      } else if (kind === 'sparkle') {
        geo = this.crumbGeo;
        color = '#F2C14E';
        startScale = 0.9;
      }

      const pooled = this.particlePool.pop();
      let mesh: THREE.Mesh;
      let mat: THREE.MeshBasicMaterial;
      if (pooled) {
        mesh = pooled.mesh;
        mat = pooled.mat;
        mesh.geometry = geo;
        mat.color.set(color);
        mat.opacity = 0.95;
        mesh.visible = true;
      } else {
        mat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
        });
        mesh = new THREE.Mesh(geo, mat);
      }

      mesh.position.set(
        x + (Math.random() - 0.5) * 0.14,
        y,
        z + (Math.random() - 0.5) * 0.14
      );
      mesh.scale.setScalar(startScale);
      this.scene.add(mesh);

      const particle = pooled ?? {
        mesh,
        mat,
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1,
        startScale: 1,
        kind,
      };
      particle.vel.set(
        (Math.random() - 0.5) * (kind === 'crumb' ? 1.4 : 0.35),
        kind === 'crumb' ? 1.1 + Math.random() * 0.6 : 0.62 + Math.random() * 0.28,
        (Math.random() - 0.5) * (kind === 'crumb' ? 1.4 : 0.35)
      );
      particle.age = 0;
      particle.maxAge = kind === 'crumb' ? 0.65 : 1.05;
      particle.startScale = startScale;
      particle.kind = kind;
      this.particles.push(particle);
    }
  }

  private spawnFloorTapRing(x: number, z: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: '#F2C14E',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.tapRingGeo, mat);
    mesh.position.set(x, 0.025, z);
    mesh.scale.setScalar(0.45);
    this.scene.add(mesh);
    this.floorTapRings.push({ mesh, mat, age: 0, maxAge: 0.48 });
  }

  private updateFloorTapRings(dt: number): void {
    for (let i = this.floorTapRings.length - 1; i >= 0; i--) {
      const r = this.floorTapRings[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.floorTapRings.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      const eased = 1 - (1 - t) * (1 - t);
      r.mesh.scale.setScalar(0.45 + eased * 1.15);
      r.mat.opacity = 0.78 * (1 - t);
    }
  }

  private updateScatterMorsels(dt: number): void {
    for (const m of this.scatterMorsels) {
      if (!m.settled) {
        m.velY -= 9.5 * dt;
        m.treatMesh.position.y += m.velY * dt;
        m.treatMesh.rotation.y += dt * 3.5;
        if (m.treatMesh.position.y <= 0.065) {
          m.treatMesh.position.y = 0.065;
          m.velY = 0;
          m.settled = true;
        }
      } else {
        m.ringMesh.rotation.z += dt * 1.1;
      }
    }
  }

  private clampToRoom(pos: THREE.Vector3): void {
    const limit = GRID_SIZE / 2 - 0.48;
    pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
    pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);
  }

  private isPointBlocked(x: number, z: number): boolean {
    const limit = GRID_SIZE / 2 - 0.46;
    if (Math.abs(x) > limit || Math.abs(z) > limit) return true;
    return isPointInsideAnyAabb(x, z, GAME_HITBOX_SPECS.hamsterRadius + 0.08, this.propAabbs);
  }

  private pickRandomWalkTarget(): void {
    for (let tries = 0; tries < 16; tries++) {
      const tx = (Math.random() - 0.5) * (GRID_SIZE - 1.1);
      const tz = (Math.random() - 0.5) * (GRID_SIZE - 1.1);
      if (!this.isPointBlocked(tx, tz)) {
        this.aiTarget.set(tx, 0, tz);
        return;
      }
    }
    this.aiTarget.set(0.2, 0, 0.2);
  }

  // ==================== REAL-TIME SIMULATION UPDATES ====================

  /**
   * Dramatic, physically believable sky-to-interior lighting and realistic warm tungsten lamps.
   */
  private updateDayNightCycle(dt: number): void {
    if (this.timeMode === 'auto') {
      const cycleSeconds = Math.max(60, this.dayDurationMinutes * 60);
      this.cyclePhase = (this.cyclePhase + dt / cycleSeconds) % 1;
    } else if (this.timeMode === 'morning') {
      this.cyclePhase = THREE.MathUtils.damp(this.cyclePhase, 0.2, 3.8, dt);
    } else if (this.timeMode === 'dusk') {
      this.cyclePhase = THREE.MathUtils.damp(this.cyclePhase, 0.56, 3.8, dt);
    } else {
      this.cyclePhase = THREE.MathUtils.damp(this.cyclePhase, 0.85, 3.8, dt);
    }

    const p = this.cyclePhase;
    let duskMix = 0;
    let nightMix = 0;
    let label = 'Sunlit Morning';

    if (p < 0.42) {
      duskMix = THREE.MathUtils.smoothstep(p, 0.28, 0.42);
      label = duskMix > 0.4 ? 'Afternoon Sun' : 'Sunlit Morning';
    } else if (p < 0.72) {
      duskMix = 1 - THREE.MathUtils.smoothstep(p, 0.56, 0.72);
      nightMix = THREE.MathUtils.smoothstep(p, 0.52, 0.72);
      label = nightMix > 0.55 ? 'Twilight Dusk' : 'Golden Hour';
    } else {
      nightMix = 1 - THREE.MathUtils.smoothstep(p, 0.91, 1.0);
      duskMix = THREE.MathUtils.smoothstep(p, 0.9, 1.0) * 0.45;
      label = nightMix > 0.45 ? 'Moonlit Night' : 'Early Dawn';
    }

    const isNight = nightMix > 0.42;
    if (label !== this.lastDayLabel || isNight !== this.lastNightFlag) {
      this.lastDayLabel = label;
      this.lastNightFlag = isNight;
      this.callbacks.onTimeOfDayLabel(label, isNight);
    }

    // 7 (computed first so active lamps & ceiling light gently lift interior bounce at night)
    const { ceilingLightOn } = this.lightingSettings;
    const t = this.clock.elapsedTime;
    let activeLampEnergy = 0;
    for (const entry of this.placedMap.values()) {
      if (!entry.build.lampLight && !entry.build.lampSpot) continue;
      const isLantern = entry.build.lampKind === 'lantern';
      const targetPower = entry.data.lampOn
        ? lampIntensityFromStep(entry.data.lampIntensityStep)
        : 0;
      entry.lampGlow = THREE.MathUtils.damp(entry.lampGlow, targetPower, 6.5, dt);
      activeLampEnergy += entry.lampGlow;

      const shimmer =
        entry.lampGlow > 0.02
          ? isLantern
            ? 1 + Math.sin(t * 7.2) * 0.055 + Math.sin(t * 13.7) * 0.03
            : 1 + Math.sin(t * 4.1) * 0.014
          : 0;
      const g = entry.lampGlow * shimmer;

      if (entry.build.lampLight) {
        entry.build.lampLight.intensity = g * (isLantern ? 5.2 : 6.2);
      }
      if (entry.build.lampSpot) {
        entry.build.lampSpot.intensity = g * 10.5;
      }
      if (entry.build.lampShadeMat) {
        entry.build.lampShadeMat.emissiveIntensity = g * (isLantern ? 1.45 : 1.25);
      }
      if (entry.build.lampBulbMat) {
        entry.build.lampBulbMat.emissiveIntensity = g * 2.6;
      }
      if (entry.build.lampHaloMat) {
        entry.build.lampHaloMat.opacity = g * 0.16;
      }
    }

    // 1. Dynamic scene environment IBL intensity: genuinely very dark at night unless a light is on!
    const targetEnvIntensity = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.6, 0.34, duskMix),
      0.025,
      nightMix
    );
    const interiorLightBoost =
      (ceilingLightOn ? 0.22 : 0) + Math.min(0.24, activeLampEnergy * 0.16);
    this.scene.environmentIntensity = targetEnvIntensity + interiorLightBoost;

    const isOutdoor = Boolean(this.roomShell?.outdoor);

    // 2. Sky Backdrop & Horizon Fog
    if (isOutdoor) {
      _colA
        .set('#A9D8F5')
        .lerp(_colB.set('#E59163'), duskMix)
        .lerp(_colB.set('#0D162B'), nightMix);
    } else {
      _colA
        .set('#E6E2D9')
        .lerp(_colB.set('#CE9D7F'), duskMix)
        .lerp(_colB.set('#0B101D'), nightMix);
    }
    (this.scene.background as THREE.Color).copy(_colA);
    if (this.scene.fog) (this.scene.fog as THREE.FogExp2).color.copy(_colA);

    // 3. Sweeping Sun / Moon Directional Key Light
    const sunElev = THREE.MathUtils.lerp(8.2, 3.2, duskMix);
    const sunSweepZ = THREE.MathUtils.lerp(-1.4, 4.4, THREE.MathUtils.clamp(p / 0.65, 0, 1));
    this.sunLight.position.set(
      -6.2,
      THREE.MathUtils.lerp(sunElev, 6.2, nightMix),
      THREE.MathUtils.lerp(sunSweepZ, 2.6, nightMix)
    );
    _colA
      .set('#FFF6E5')
      .lerp(_colB.set('#FF8B42'), duskMix)
      .lerp(_colB.set('#446296'), nightMix);
    this.sunLight.color.copy(_colA);
    this.sunLight.intensity = isOutdoor
      ? THREE.MathUtils.lerp(THREE.MathUtils.lerp(2.05, 1.72, duskMix), 0.24, nightMix)
      : THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.7, 1.5, duskMix), 0.12, nightMix);

    // 4. Sky-Colored Window Bounce SpotLight (indoor rooms only)
    if (isOutdoor) {
      this.windowBounceLight.intensity = 0;
    } else {
      _colA
        .set('#DCEEFF')
        .lerp(_colB.set('#FF9C54'), duskMix)
        .lerp(_colB.set('#263B66'), nightMix);
      this.windowBounceLight.color.copy(_colA);
      this.windowBounceLight.intensity = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(2.5, 3.0, duskMix),
        0.34,
        nightMix
      );
      this.windowBounceLight.target.position.set(
        THREE.MathUtils.lerp(0.8, 1.9, duskMix),
        0.1,
        THREE.MathUtils.lerp(-0.4, 0.9, duskMix)
      );
    }

    // 5. Sky/Ground Hemisphere Fill
    _colA
      .set('#CBE4FF')
      .lerp(_colB.set('#E89A6D'), duskMix)
      .lerp(_colB.set('#111A30'), nightMix);
    this.hemiLight.color.copy(_colA);
    _colA
      .set(isOutdoor ? '#789E5C' : '#B8906A')
      .lerp(_colB.set(isOutdoor ? '#5D6E42' : '#7A4D38'), duskMix)
      .lerp(_colB.set('#0B0D14'), nightMix);
    this.hemiLight.groundColor.copy(_colA);
    this.hemiLight.intensity = isOutdoor
      ? THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.76, 0.52, duskMix), 0.16, nightMix)
      : THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.55, 0.4, duskMix), 0.07, nightMix);

    this.rimLight.intensity = THREE.MathUtils.lerp(isOutdoor ? 0.28 : 0.2, 0.04, nightMix);

    // 6. Exterior Window Sky Dome, Crescent Moon & Sweeping Sunbeam Shaft
    _colA
      .set('#8CC8F2')
      .lerp(_colB.set('#EA7E4B'), duskMix)
      .lerp(_colB.set('#0D1429'), nightMix);
    if (this.roomShell?.windowSkyMat) {
      this.roomShell.windowSkyMat.color.copy(_colA);
    }
    if (this.roomShell?.windowStarGroup) {
      this.roomShell.windowStarGroup.visible = nightMix > 0.28;
    }

    if (this.roomShell?.sunbeam) {
      const beamOp =
        nightMix > 0.5
          ? 0.045 * nightMix
          : THREE.MathUtils.lerp(0.15, 0.24, duskMix) * (1 - nightMix * 0.7);
      this.roomShell.sunbeam.mat.opacity = beamOp;
      _colA
        .set('#FFF5D4')
        .lerp(_colB.set('#FFAD5E'), duskMix)
        .lerp(_colB.set('#6E91CF'), nightMix);
      this.roomShell.sunbeam.mat.color.copy(_colA);
      this.roomShell.sunbeam.mesh.rotation.z = THREE.MathUtils.lerp(-0.62, -0.82, duskMix);
      this.roomShell.sunbeam.mesh.position.x = THREE.MathUtils.lerp(-1.72, -1.45, duskMix);
    }

    // 8. Overhead Room Ceiling Light (indoor rooms only) & Hug Mode Soft Studio Key
    const targetCeiling = !isOutdoor && ceilingLightOn ? 6.2 : 0;
    this.ceilingCurrentGlow = THREE.MathUtils.damp(this.ceilingCurrentGlow, targetCeiling, 6, dt);
    this.ceilingLight.intensity = this.ceilingCurrentGlow;

    const targetHugLight = this.aiState === 'hug' ? 2.4 : 0;
    this.hugKeyLight.intensity = THREE.MathUtils.damp(
      this.hugKeyLight.intensity,
      targetHugLight,
      6,
      dt
    );
  }

  private updatePhysicsTreats(dt: number): void {
    for (const treat of this.activeTreats) {
      if (treat.settled) continue;
      treat.vel.y -= 9.8 * dt;
      treat.pos.addScaledVector(treat.vel, dt);
      treat.mesh.rotation.x += treat.rotSpeed.x * dt;
      treat.mesh.rotation.y += treat.rotSpeed.y * dt;
      treat.mesh.rotation.z += treat.rotSpeed.z * dt;

      if (treat.pos.y <= 0.06) {
        treat.pos.y = 0.06;
        if (Math.abs(treat.vel.y) > 0.65) {
          treat.vel.y = -treat.vel.y * 0.42;
          treat.vel.x *= 0.65;
          treat.vel.z *= 0.65;
          treat.rotSpeed.multiplyScalar(0.6);
          cozyAudio.playWoodTap(1.65);
        } else {
          treat.vel.set(0, 0, 0);
          treat.settled = true;
          treat.mesh.rotation.x = 0;
          treat.mesh.rotation.z = 0;
          if (treat.ignored) {
            this.scene.remove(treat.mesh);
            this.disposeObject3D(treat.mesh);
            this.activeTreats = this.activeTreats.filter((t) => t.id !== treat.id);
            this.callbacks.onFoodIgnoredOnFloor?.(treat.treatId, treat.pos.x, treat.pos.z);
            continue;
          }
          const settleLimit = GRID_SIZE / 2 - 0.52;
          treat.pos.x = THREE.MathUtils.clamp(treat.pos.x, -settleLimit, settleLimit);
          treat.pos.z = THREE.MathUtils.clamp(treat.pos.z, -settleLimit, settleLimit);
          const settledHit = resolveCircleVsAabbs(
            treat.pos.x,
            treat.pos.z,
            GAME_HITBOX_SPECS.hamsterRadius + 0.05,
            this.propAabbs
          );
          treat.pos.x = THREE.MathUtils.clamp(settledHit.x, -settleLimit, settleLimit);
          treat.pos.z = THREE.MathUtils.clamp(settledHit.z, -settleLimit, settleLimit);
          treat.mesh.position.copy(treat.pos);
          continue;
        }
      }
      const wallLim = GRID_SIZE / 2 - 0.35;
      if (Math.abs(treat.pos.x) > wallLim) {
        treat.pos.x = Math.sign(treat.pos.x) * wallLim;
        treat.vel.x *= -0.5;
      }
      if (Math.abs(treat.pos.z) > wallLim) {
        treat.pos.z = Math.sign(treat.pos.z) * wallLim;
        treat.vel.z *= -0.5;
      }
      if (treat.pos.y < 0.7) {
        const hit = resolveCircleVsAabbs(
          treat.pos.x,
          treat.pos.z,
          GAME_HITBOX_SPECS.treatRadius,
          this.propAabbs
        );
        if (hit.collided) {
          treat.pos.x = hit.x;
          treat.pos.z = hit.z;
          const vn = treat.vel.x * hit.hitNormalX + treat.vel.z * hit.hitNormalZ;
          if (vn < 0) {
            treat.vel.x -= 1.45 * vn * hit.hitNormalX;
            treat.vel.z -= 1.45 * vn * hit.hitNormalZ;
          }
        }
      }
      treat.mesh.position.copy(treat.pos);
    }
  }

  private updateInteractiveToys(dt: number): void {
    for (const entry of this.placedMap.values()) {
      if (entry.build.wheelDrum || entry.build.carouselPlatter) {
        if (this.aiState === 'wheel_game') {
          const targetVel =
            this.wheelWipeoutPhase === 'rolling'
              ? 16.5
              : this.wheelWipeoutPhase === 'thrown'
              ? 0
              : (this.currentWheelSpeed / 100) * 14.5;
          const dampK = this.wheelWipeoutPhase === 'thrown' ? 1.8 : 6;
          this.wheelAngularVel = THREE.MathUtils.damp(this.wheelAngularVel, targetVel, dampK, dt);
        } else if (this.aiState === 'auto_wheel') {
          const targetVel = 8.4 + Math.sin(this.clock.elapsedTime * 1.8) * 1.6;
          this.wheelAngularVel = THREE.MathUtils.damp(this.wheelAngularVel, targetVel, 4.5, dt);
        } else {
          this.wheelAngularVel = THREE.MathUtils.damp(this.wheelAngularVel, 0, 2.8, dt);
        }
        if (entry.build.wheelDrum) {
          entry.build.wheelDrum.rotation.z -= this.wheelAngularVel * dt;
        }
        if (entry.build.carouselPlatter) {
          entry.build.carouselPlatter.rotation.y -= this.wheelAngularVel * dt;
        }
      }

      if (entry.build.hingedDoor) {
        entry.doorAngle = THREE.MathUtils.damp(
          entry.doorAngle,
          entry.doorOpen ? 1.48 : 0,
          10,
          dt
        );
        entry.build.hingedDoor.rotation.y = entry.doorAngle;
      }

      if (entry.build.turntablePlatter) {
        if (this.vinylPlaying && !cozyAudio.isVinylPlaying()) {
          this.vinylPlaying = false;
        }
        if (this.vinylPlaying) {
          entry.build.turntablePlatter.rotation.y -= dt * 3.4;
          this.vinylParticleTimer -= dt;
          if (this.vinylParticleTimer <= 0) {
            this.vinylParticleTimer = 0.85;
            const p = entry.build.group.position;
            this.spawnParticles(p.x - 0.15, 0.94, p.z, 'sparkle', 1);
          }
        }
      }

      if (entry.tunnelWiggle > 0.005) {
        entry.tunnelWiggle = Math.max(0, entry.tunnelWiggle - dt * 2.6);
        entry.build.group.rotation.z =
          Math.sin(this.clock.elapsedTime * 28) * 0.045 * entry.tunnelWiggle;
      } else if (entry.build.group.rotation.z !== 0) {
        entry.build.group.rotation.z = 0;
      }

      if (entry.build.seesawPlank || entry.build.swingPendulum) {
        const distToHam = Math.hypot(
          this.hamsterPos.x - entry.build.group.position.x,
          this.hamsterPos.z - entry.build.group.position.z
        );
        if (
          (distToHam < 0.72 && this.aiState === 'wander') ||
          (this.aiState === 'playing_seesaw' && this.activeToyInstanceId === entry.data.instanceId)
        ) {
          entry.seesawVel += Math.sin(this.clock.elapsedTime * 6.5) * 6.0 * dt;
        }
        const acc = -16 * entry.seesawAngle - 3.2 * entry.seesawVel;
        entry.seesawVel += acc * dt;
        entry.seesawAngle = THREE.MathUtils.clamp(entry.seesawAngle + entry.seesawVel * dt, -0.34, 0.34);
        if (entry.build.seesawPlank) {
          entry.build.seesawPlank.rotation.z = entry.seesawAngle;
        }
        if (entry.build.swingPendulum) {
          entry.build.swingPendulum.rotation.x = entry.seesawAngle * 1.45;
        }
      }

      if (entry.build.rollingBall) {
        const dx = entry.ballPos.x - this.hamsterPos.x;
        const dz = entry.ballPos.z - this.hamsterPos.z;
        const dist = Math.hypot(dx, dz);
        if (
          dist > 0.001 &&
          dist < 0.56 &&
          this.aiState !== 'wheel_game' &&
          this.aiState !== 'hug'
        ) {
          const push = (0.56 - dist) * 5.2;
          entry.ballVel.x += (dx / dist) * push;
          entry.ballVel.z += (dz / dist) * push;
        }

        const speed = entry.ballVel.length();
        if (speed > 0.01) {
          entry.ballPos.addScaledVector(entry.ballVel, dt);
          entry.ballVel.multiplyScalar(Math.exp(-2.1 * dt));

          const hit = resolveCircleVsAabbs(
            entry.ballPos.x,
            entry.ballPos.z,
            GAME_HITBOX_SPECS.ballRadius,
            this.propAabbs,
            { ignoreInstanceId: entry.data.instanceId }
          );
          if (hit.collided) {
            entry.ballPos.x = hit.x;
            entry.ballPos.z = hit.z;
            const vn = entry.ballVel.x * hit.hitNormalX + entry.ballVel.z * hit.hitNormalZ;
            if (vn < 0) {
              entry.ballVel.x -= 1.72 * vn * hit.hitNormalX;
              entry.ballVel.z -= 1.72 * vn * hit.hitNormalZ;
              const nowMs = performance.now();
              if (-vn > 0.45 && nowMs - this.lastBallSoundAt > 140) {
                this.lastBallSoundAt = nowMs;
                cozyAudio.playWoodTap(1.4);
              }
            }
          }

          entry.build.group.position.set(entry.ballPos.x, 0, entry.ballPos.z);
          _axis.set(entry.ballVel.z, 0, -entry.ballVel.x).normalize();
          _quat.setFromAxisAngle(_axis, (speed * dt) / 0.21);
          entry.build.rollingBall.quaternion.premultiply(_quat);
        }
      }
    }
  }

  /**
   * Briefly freezes the hamster upright in an alert, curious "meerkat" posture facing a stimulus.
   */
  private triggerMeerkatAlert(lookAt?: THREE.Vector3, duration = 1.65): void {
    if (
      this.aiState !== 'idle' &&
      this.aiState !== 'wander' &&
      this.aiState !== 'grooming' &&
      this.aiState !== 'pancake_lounge'
    ) {
      return;
    }
    if (lookAt) {
      const dx = lookAt.x - this.hamsterPos.x;
      const dz = lookAt.z - this.hamsterPos.z;
      if (dx * dx + dz * dz > 0.01) {
        this.hamsterYaw = Math.atan2(dx, dz);
      }
    }
    this.hamster.resetRelaxation();
    this.aiState = 'meerkat';
    this.aiTimer = duration;
    cozyAudio.playCuriousSqueak();
  }

  /**
   * Decides the hamster's next autonomous activity based on its live needs, breed quirks,
   * circadian time-of-day rhythm, and cozy room toys!
   */
  private chooseNextAutonomousActivity(): void {
    const s = this.latestStats;
    const auto = this.autoCareEnabled;
    const breedProfile = getBreedBehaviorProfile(this.breedId);
    const circadian = getCircadianActivityProfile(this.timeMode, this.cyclePhase);

    // 1. Sleepiness check -> curl up in hideout bed naturally (weighted by breed & morning rhythm)
    const bed = this.findPlacedByRole('bed');
    const voluntaryNapChance = 0.075 * breedProfile.napBias * circadian.napChanceScale;
    if (bed && (s.sleepiness > (auto ? 46 : 68) || Math.random() < voluntaryNapChance)) {
      const p = bed.build.group.position;
      this.aiTarget.set(p.x, 0, p.z + 0.08);
      this.aiState = 'to_bed';
      return;
    }

    // 2. Thirst check -> trot to glass water stand (autonomous whenever tank has water)
    const water = this.findPlacedByRole('water');
    if (water && this.waterTankLevel > 0.5 && s.thirst < 60) {
      const p = water.build.group.position;
      this.aiTarget.set(p.x, 0, p.z + 0.55);
      this.clampToRoom(this.aiTarget);
      this.aiState = 'to_water';
      return;
    }

    // 3a. House stash snack -> if hungry and treats are stored in the house, snack on one!
    if (bed && this.storedHouseFood.length > 0 && s.hunger < 40) {
      const p = bed.build.group.position;
      this.aiTarget.set(p.x, 0, p.z + 0.35);
      this.clampToRoom(this.aiTarget);
      this.aiState = 'to_house_snack';
      return;
    }

    // 3b. Hunger check -> trot to ceramic food bowl for a cozy grain snack
    const bowl = this.findPlacedByRole('food');
    if (bowl && this.foodBowlLevel > 0.5 && s.hunger < 40) {
      const p = bowl.build.group.position;
      this.aiTarget.set(p.x, 0, p.z + 0.42);
      this.clampToRoom(this.aiTarget);
      this.aiState = 'to_bowl';
      return;
    }

    // 3c. Leftover floor food -> if hungry (especially when bowl/stash are empty), eat leftover food on the floor
    if (this.ignoredFloorFood.length > 0 && s.hunger < 45) {
      const nearest = findNearestFloorFood(
        this.ignoredFloorFood,
        this.hamsterPos.x,
        this.hamsterPos.z
      );
      if (nearest) {
        this.activeFloorFoodId = nearest.id;
        this.activeFloorFoodMode = 'eat';
        this.aiTarget.set(nearest.x, 0, nearest.z);
        this.clampToRoom(this.aiTarget);
        this.aiState = 'to_floor_food';
        this.aiTimer = 10.0;
        return;
      }
    }

    // 4. Autonomous playful & expressive activities!
    const roll = Math.random();
    const wheel = this.findPlacedByRole('wheel');
    const ball = this.findPlacedByRole('ball');
    const activePlayBoost = breedProfile.zoomieFactor * circadian.activePlayScale;

    // Hop onto the exercise wheel for a voluntary joyful jog (peaks at dusk/night & for Roborovskis)
    const wheelChance = Math.min(0.48, (auto ? 0.34 : 0.24) * activePlayBoost);
    if (wheel && s.sleepiness < 68 && roll < wheelChance) {
      const wp = wheel.build.group.position;
      this.aiTarget.set(
        THREE.MathUtils.clamp(wp.x, -2.4, 2.4),
        0,
        THREE.MathUtils.clamp(wp.z + 0.55, -2.4, 2.4)
      );
      this.aiState = 'to_wheel';
      return;
    }

    // Playfully chase & nudge the rolling jingle ball
    const ballThreshold = wheelChance + Math.min(0.24, 0.16 * activePlayBoost);
    if (ball && roll < ballThreshold) {
      this.aiTarget.set(ball.ballPos.x, 0, ball.ballPos.z);
      this.aiState = 'to_ball';
      this.aiTimer = 3.5;
      return;
    }

    // Autonomous sand bath roll (Roborovskis especially adore sand bathing!)
    const sandBath = this.findPlacedByRole('sand_bath');
    const sandBias = this.breedId === 'roborovski' ? 0.16 : 0.1;
    if (sandBath && this.sandBathDirtiness < 85 && Math.random() < sandBias) {
      this.activeToyInstanceId = sandBath.data.instanceId;
      const p = sandBath.build.group.position;
      this.aiTarget.set(p.x, 0, p.z);
      this.aiState = 'to_sand_bath';
      this.aiTimer = 5.0;
      return;
    }

    // Autonomous deep bedding dig box burrowing!
    const digBox = this.findPlacedByRole('dig_box');
    if (digBox && Math.random() < 0.12 * circadian.activePlayScale) {
      this.activeToyInstanceId = digBox.data.instanceId;
      const p = digBox.build.group.position;
      this.aiTarget.set(p.x, 0, p.z);
      this.aiState = 'to_dig_box';
      this.aiTimer = 5.0;
      return;
    }

    // Autonomous millet & applewood gnawing!
    const chew = this.findPlacedByRole('chew');
    if (chew && Math.random() < 0.11) {
      this.activeToyInstanceId = chew.data.instanceId;
      const p = chew.build.group.position;
      this.aiTarget.set(p.x, 0, p.z + 0.42);
      this.clampToRoom(this.aiTarget);
      this.aiState = 'to_chew';
      this.aiTimer = 5.0;
      return;
    }

    // Groove to the vinyl turntable when lo-fi music is playing!
    if (this.vinylPlaying && Math.random() < 0.24) {
      this.aiState = 'grooving';
      this.aiTimer = 4.2 + Math.random() * 2.0;
      this.hamster.triggerHappyHop(0.75);
      return;
    }

    // Autonomous perch on Lookout Play Loft or Lounge Sofa!
    const perch = this.findPlacedByRole('perch');
    if (perch && Math.random() < 0.11) {
      this.activeToyInstanceId = perch.data.instanceId;
      const p = perch.build.group.position;
      this.aiTarget.set(p.x, 0, p.z);
      this.perchPoseMode = Math.random() < 0.55 ? 'meerkat' : 'pancake';
      this.aiState = 'to_perch';
      this.aiTimer = 5.0;
      return;
    }

    // Dramatic face-wash grooming session (finishes with a full-body fur shake!)
    const groomThreshold = ballThreshold + 0.12;
    if (roll < groomThreshold) {
      this.aiState = 'grooming';
      this.aiTimer = 2.6 + Math.random() * 0.9;
      this.groomSoundTimer = 0.2;
      return;
    }

    // Relaxed "pancake splat" floor lounge when content & well-fed (more common in morning / Syrians)
    const pancakeChance = 0.1 * breedProfile.pancakeRate * circadian.loungeScale;
    if (s.happiness > 60 && s.hunger > 45 && roll < groomThreshold + pancakeChance) {
      this.aiState = 'pancake_lounge';
      this.aiTimer = 4.2 + Math.random() * 2.4;
      cozyAudio.playSoftPurr();
      return;
    }

    // Spontaneous joyful "popcorn" zoomie hop during dusk/night!
    if (circadian.activePlayScale > 1.1 && s.happiness > 65 && Math.random() < 0.22 * breedProfile.zoomieFactor) {
      this.hamster.triggerHappyHop(0.95);
      cozyAudio.playHappyChirp(2);
    }

    // Otherwise explore the cozy room
    this.pickRandomWalkTarget();
    this.aiState = 'wander';
    this.aiTimer = 4.2;
  }

  public setSicknessPhase(phase: SicknessPhase): void {
    const prev = this.sicknessPhase;
    this.sicknessPhase = phase;

    if (phase === 'sick') {
      if (this.aiState === 'sleeping') {
        this.callbacks.onSleepChanged(false);
      }
      if (this.interactionMode === 'hug') this.exitHugMode();
      if (this.interactionMode === 'wheel_game') this.exitWheelGame();
      if (this.interactionMode === 'forage_game') this.exitForageGame();
      this.clearScatterMorsels();
      if (this.interactionMode === 'decorate') {
        this.cancelPlacing();
        this.setInteractionMode('care');
      }
      this.ambulancePhase = 'idle';
      if (this.ambulance) this.ambulance.root.visible = false;
      this.hamster.root.visible = true;
      this.hamster.root.scale.setScalar(1);
      this.hamsterPos.y = 0;
      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.quaternion.setFromAxisAngle(_axis.set(0, 1, 0), this.hamsterYaw);
      this.aiState = 'sick';
      this.hamsterPose = 'sick';
      return;
    }

    if (phase === 'waiting_room') {
      this.ambulancePhase = 'idle';
      if (this.ambulance) this.ambulance.root.visible = false;
      this.hamster.root.visible = false;
      this.aiState = 'at_doctor';
      return;
    }

    if (phase === 'none') {
      this.ambulancePhase = 'idle';
      if (this.ambulance) this.ambulance.root.visible = false;
      this.hamster.root.visible = true;
      this.hamster.root.scale.setScalar(1);
      if (prev !== 'none' || this.aiState === 'sick' || this.aiState === 'at_doctor' || this.aiState === 'ambulance_boarding') {
        const spot = findClearAmbulanceSpot(this.propAabbs, GRID_SIZE);
        this.hamsterPos.set(spot.x, 0, spot.z);
        this.hamsterYaw = 0.45;
        this.hamster.root.position.copy(this.hamsterPos);
        this.hamster.root.quaternion.setFromAxisAngle(_axis.set(0, 1, 0), this.hamsterYaw);
        this.aiState = 'idle';
        this.aiTimer = 1.4;
        this.hamsterPose = 'idle';
        this.hamster.triggerHappyHop(1.3);
        this.spawnParticles(this.hamsterPos.x, 0.36, this.hamsterPos.z, 'sparkle', 8);
      }
    }
  }

  public startAmbulancePickup(): void {
    if (this.aiState === 'sleeping') {
      this.callbacks.onSleepChanged(false);
    }
    if (this.interactionMode === 'hug') this.exitHugMode();
    if (this.interactionMode === 'wheel_game') this.exitWheelGame();
    if (this.interactionMode === 'forage_game') this.exitForageGame();
    if (this.interactionMode === 'decorate') {
      this.cancelPlacing();
      this.setInteractionMode('care');
    }

    this.sicknessPhase = 'ambulance_pickup';
    this.setCameraMode('room');

    if (!this.ambulance) {
      this.ambulance = new CuteAmbulance(this.shadowTex);
      this.scene.add(this.ambulance.root);
    }

    const spot = findClearAmbulanceSpot(this.propAabbs, GRID_SIZE);
    this.ambulanceStopPos.set(spot.x, 0, spot.z);
    // Enter from the open right side (+X), heading toward -X
    this.ambulancePos.set(5.6, 0, spot.z);
    this.ambulanceYaw = -Math.PI / 2;
    this.ambulance.root.position.copy(this.ambulancePos);
    this.ambulance.root.rotation.set(0, this.ambulanceYaw, 0);
    this.ambulance.root.visible = true;

    this.hamster.root.visible = true;
    this.hamster.root.scale.setScalar(1);
    this.hamsterPos.y = 0;
    this.aiState = 'ambulance_boarding';
    this.ambulancePhase = 'drive_in';
    this.ambulanceTimer = 0;
    this.ambulanceSirenTimer = 0;
    cozyAudio.playAmbulanceChime();
  }

  private updateAmbulanceSequence(dt: number): void {
    if (!this.ambulance || this.ambulancePhase === 'idle') return;

    this.ambulanceTimer += dt;
    this.ambulanceSirenTimer += dt;

    let forwardSpeed = 0;
    let targetDoorOpen = 0;
    const sirenActive =
      this.ambulancePhase === 'drive_in' ||
      this.ambulancePhase === 'drive_out' ||
      this.ambulancePhase === 'open_doors';

    if (this.ambulancePhase === 'drive_in') {
      const distRemaining = this.ambulancePos.x - this.ambulanceStopPos.x;
      if (this.ambulanceSirenTimer >= 1.15) {
        this.ambulanceSirenTimer = 0;
        cozyAudio.playAmbulanceChime();
      }
      if (distRemaining > 0.04) {
        forwardSpeed = THREE.MathUtils.clamp(distRemaining * 1.45, 0.55, 2.75);
        this.ambulancePos.x = Math.max(
          this.ambulanceStopPos.x,
          this.ambulancePos.x - forwardSpeed * dt
        );
      } else {
        this.ambulancePos.x = this.ambulanceStopPos.x;
        this.ambulancePhase = 'open_doors';
        this.ambulanceTimer = 0;
        cozyAudio.playWoodTap(1.1);
      }
    } else if (this.ambulancePhase === 'open_doors') {
      targetDoorOpen = 1;
      if (this.ambulanceTimer >= 0.6) {
        this.ambulancePhase = 'hamster_walk';
        this.ambulanceTimer = 0;
      }
    } else if (this.ambulancePhase === 'hamster_walk') {
      targetDoorOpen = 1;
      this.ambulance.getRearEntryWorldPos(_v1, 0.78);
      const dx = _v1.x - this.hamsterPos.x;
      const dz = _v1.z - this.hamsterPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.16 && this.ambulanceTimer < 4.2) {
        const walkSpeed = 1.45;
        const step = Math.min(dist, walkSpeed * dt);
        this.hamsterPos.x += (dx / dist) * step;
        this.hamsterPos.z += (dz / dist) * step;
        const clamped = resolveCircleVsAabbs(
          this.hamsterPos.x,
          this.hamsterPos.z,
          0.22,
          this.propAabbs
        );
        this.hamsterPos.x = clamped.x;
        this.hamsterPos.z = clamped.z;
        const desiredYaw = Math.atan2(dx, dz);
        const diff = Math.atan2(
          Math.sin(desiredYaw - this.hamsterYaw),
          Math.cos(desiredYaw - this.hamsterYaw)
        );
        this.hamsterYaw += diff * Math.min(1, dt * 8);
        this.hamster.root.position.copy(this.hamsterPos);
        this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
        this.hamster.update(dt, 'walk', walkSpeed, 0);
      } else {
        this.ambulanceHopStart.copy(this.hamsterPos);
        this.ambulance.getCabinWorldPos(this.ambulanceHopEnd);
        this.ambulancePhase = 'hamster_hop_in';
        this.ambulanceTimer = 0;
        cozyAudio.playTossPop();
      }
    } else if (this.ambulancePhase === 'hamster_hop_in') {
      targetDoorOpen = 1;
      const duration = 0.55;
      const t = Math.min(1, this.ambulanceTimer / duration);
      const ease = 1 - Math.pow(1 - t, 2);
      this.hamsterPos.lerpVectors(this.ambulanceHopStart, this.ambulanceHopEnd, ease);
      this.hamsterPos.y += Math.sin(t * Math.PI) * 0.34;
      const scale = 1 - t * 0.25;
      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.scale.setScalar(scale);
      this.hamster.update(dt, 'walk', 1.1, 0);

      if (t >= 1) {
        this.hamster.root.visible = false;
        this.hamster.root.scale.setScalar(1);
        this.ambulancePhase = 'close_doors';
        this.ambulanceTimer = 0;
        cozyAudio.playWoodTap(0.95);
      }
    } else if (this.ambulancePhase === 'close_doors') {
      targetDoorOpen = 0;
      if (this.ambulanceTimer >= 0.55) {
        this.ambulancePhase = 'drive_out';
        this.ambulanceTimer = 0;
        this.ambulanceSirenTimer = 0;
        cozyAudio.playAmbulanceChime();
      }
    } else if (this.ambulancePhase === 'drive_out') {
      targetDoorOpen = 0;
      if (this.ambulanceSirenTimer >= 1.05) {
        this.ambulanceSirenTimer = 0;
        cozyAudio.playAmbulanceChime();
      }
      // Smoothly turn left from -X (-PI/2) toward +Z (0) and drive cleanly out the open front edge
      const targetYaw = 0;
      this.ambulanceYaw = THREE.MathUtils.damp(this.ambulanceYaw, targetYaw, 3.2, dt);
      forwardSpeed = THREE.MathUtils.clamp(0.75 + this.ambulanceTimer * 2.1, 0.75, 2.95);
      this.ambulancePos.x += Math.sin(this.ambulanceYaw) * forwardSpeed * dt;
      this.ambulancePos.z += Math.cos(this.ambulanceYaw) * forwardSpeed * dt;

      if (this.ambulancePos.z > 5.4 || this.ambulancePos.x > 5.8 || this.ambulanceTimer > 4.2) {
        this.ambulance.root.visible = false;
        this.ambulancePhase = 'idle';
        this.aiState = 'at_doctor';
        this.callbacks.onAmbulanceDeparted?.();
        return;
      }
    }

    this.ambulance.root.position.copy(this.ambulancePos);
    this.ambulance.root.rotation.set(0, this.ambulanceYaw, 0);
    this.ambulance.update(dt, forwardSpeed, targetDoorOpen, sirenActive);
  }

  private updateHamsterAI(dt: number): void {
    if (this.petSoundCooldown > 0) this.petSoundCooldown -= dt;
    let moveSpeed = 0;

    if (this.roomShell?.room === 'gym') {
      if (this.interactionMode === 'gym_run') {
        if (this.gymRunFinished) {
          this.hamster.root.position.copy(this.hamsterPos);
          this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
          this.hamster.update(dt, 'idle', 0, 0);
        }
        return;
      }
      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
      this.hamster.update(dt, 'idle', 0, 0);
      return;
    }

    if (this.aiState === 'at_doctor') {
      this.hamster.root.visible = false;
      return;
    }

    if (this.aiState === 'ambulance_boarding') {
      if (
        this.ambulancePhase === 'drive_in' ||
        this.ambulancePhase === 'open_doors'
      ) {
        // Watch the arriving ambulance while shivering slightly
        this.hamsterPos.y = 0;
        this.hamster.root.position.copy(this.hamsterPos);
        this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
        this.hamsterPose = 'sick';
        this.hamster.update(dt, 'sick', 0, 0);
      }
      return;
    }

    if (this.aiState === 'sick') {
      this.hamsterPos.y = 0;
      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
      this.hamsterPose = 'sick';
      this.hamster.update(dt, 'sick', 0, 0);
      return;
    }

    // Close-Up Hug Mode: smoothly lift hamster into the cozy center stage
    if (this.aiState === 'hug') {
      this.hamsterPos.set(
        THREE.MathUtils.damp(this.hamsterPos.x, 0, 7, dt),
        THREE.MathUtils.damp(this.hamsterPos.y, 1.44, 7, dt),
        THREE.MathUtils.damp(this.hamsterPos.z, 0, 7, dt)
      );
      this.hamsterYaw = THREE.MathUtils.damp(this.hamsterYaw, 0.35, 6, dt);

      if (this.hugTreat) {
        const ht = this.hugTreat;
        ht.timer -= dt;
        ht.nibbleSoundTimer -= dt;

        const fwdX = Math.sin(this.hamsterYaw);
        const fwdZ = Math.cos(this.hamsterYaw);
        const progress = 1 - THREE.MathUtils.clamp(ht.timer / ht.duration, 0, 1);
        const snoutX = this.hamsterPos.x + fwdX * 0.42;
        const snoutY = this.hamsterPos.y + 0.31 + Math.sin(progress * 28) * 0.012;
        const snoutZ = this.hamsterPos.z + fwdZ * 0.42;
        ht.mesh.position.set(snoutX, snoutY, snoutZ);
        ht.mesh.rotation.y += dt * 2.4;

        const shrink = THREE.MathUtils.clamp(ht.timer / ht.duration, 0.12, 1.0);
        ht.mesh.scale.setScalar(shrink);
        this.hamster.triggerCheekPuff(0.45 + 0.55 * progress);

        if (ht.nibbleSoundTimer <= 0) {
          ht.nibbleSoundTimer = 0.22;
          cozyAudio.playNibbleCrunch();
          this.spawnParticles(snoutX, snoutY, snoutZ, 'crumb', 2);
        }

        if (ht.timer <= 0) {
          const eatenId = ht.treatId;
          this.clearHugTreat();
          this.hamster.triggerCheekPuff(0.32);
          this.hamster.applyPetImpulse(0, 0, 0.68);
          cozyAudio.playHappyChirp(3);
          this.spawnParticles(
            this.hamsterPos.x,
            this.hamsterPos.y + 0.52,
            this.hamsterPos.z + 0.1,
            'heart',
            4
          );
          this.callbacks.onTreatEaten(eatenId);
          this.hamsterPose = 'hug';
        } else {
          this.hamsterPose = 'eat';
        }
      } else {
        this.hamsterPose = 'hug';
      }

      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.rotation.y = this.hamsterYaw;
      this.hamster.update(dt, this.hamsterPose, 0, 0);
      return;
    }

    if (this.aiState === 'wheel_game') {
      const wheel = this.findPlacedByRole('wheel');

      if (this.wheelWipeoutPhase === 'rolling' && wheel) {
        this.wheelWipeoutTimer += dt;
        this.wheelRollAngle -= this.wheelAngularVel * dt;

        const wp = wheel.build.group.position;
        const rotY = wheel.build.group.rotation.y;
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);

        if (wheel.build.carouselPlatter) {
          const r = 0.24;
          const ox = r * Math.cos(this.wheelRollAngle);
          const oz = r * Math.sin(this.wheelRollAngle);
          this.hamsterPos.set(wp.x + ox, 0.15, wp.z + oz);
          this.hamster.root.position.copy(this.hamsterPos);
          this.hamster.root.rotation.set(0, -this.wheelRollAngle, 0);
        } else {
          const r = 0.66;
          const lx = r * Math.cos(this.wheelRollAngle);
          const ly = 0.88 + r * Math.sin(this.wheelRollAngle);
          const lz = 0.06 + Math.min(0.22, this.wheelWipeoutTimer * 0.16);

          this.hamsterPos.set(
            wp.x + lx * cosY + lz * sinY,
            ly,
            wp.z - lx * sinY + lz * cosY
          );
          this.hamster.root.position.copy(this.hamsterPos);

          const deltaAngle = this.wheelRollAngle + Math.PI / 2;
          _quat.setFromAxisAngle(_axis.set(0, 1, 0), rotY);
          _quat2.setFromAxisAngle(_axis.set(0, 0, 1), deltaAngle);
          _quat3.setFromAxisAngle(_axis.set(0, 1, 0), Math.PI / 2);
          this.hamster.root.quaternion.copy(_quat).multiply(_quat2).multiply(_quat3);
        }

        if (Math.random() < 0.25) {
          this.spawnParticles(this.hamsterPos.x, this.hamsterPos.y, this.hamsterPos.z, 'sparkle', 1);
        }
        this.hamsterPose = 'wheel_run';
        this.hamster.update(dt, 'wheel_run', 0, 1.0);

        if (this.wheelWipeoutTimer >= 1.15) {
          this.wheelWipeoutPhase = 'thrown';
          this.wheelWipeoutTimer = 0;
          const localZVel = 2.4;
          const localXVel = -Math.sin(this.wheelRollAngle) * 1.45;
          this.wheelThrowVel.set(
            localXVel * cosY + localZVel * sinY,
            2.65,
            -localXVel * sinY + localZVel * cosY
          );
          this.wheelThrowSpin.set(6.5, 4.2, -8.0);
          cozyAudio.playTossPop();
          cozyAudio.playHappyChirp(2);
          this.spawnParticles(this.hamsterPos.x, this.hamsterPos.y, this.hamsterPos.z, 'sparkle', 6);
          this.callbacks.onWheelOverspeedPhase?.('thrown');
        }
        return;
      }

      if (this.wheelWipeoutPhase === 'thrown') {
        this.wheelWipeoutTimer += dt;
        const wallLim = GRID_SIZE / 2 - 0.38;

        if (!this.wheelThrowSettled) {
          this.wheelThrowVel.y -= 11.8 * dt;
          this.hamsterPos.addScaledVector(this.wheelThrowVel, dt);

          _quat.setFromAxisAngle(_axis.set(1, 0, 0), this.wheelThrowSpin.x * dt);
          _quat2.setFromAxisAngle(_axis.set(0, 0, 1), this.wheelThrowSpin.z * dt);
          this.hamster.root.quaternion.premultiply(_quat).premultiply(_quat2);

          if (Math.abs(this.hamsterPos.x) > wallLim) {
            this.hamsterPos.x = Math.sign(this.hamsterPos.x) * wallLim;
            this.wheelThrowVel.x *= -0.45;
          }
          if (Math.abs(this.hamsterPos.z) > wallLim) {
            this.hamsterPos.z = Math.sign(this.hamsterPos.z) * wallLim;
            this.wheelThrowVel.z *= -0.45;
          }

          if (this.hamsterPos.y <= 0) {
            this.hamsterPos.y = 0;
            if (Math.abs(this.wheelThrowVel.y) > 0.85) {
              this.wheelThrowVel.y = -this.wheelThrowVel.y * 0.36;
              this.wheelThrowVel.x *= 0.52;
              this.wheelThrowVel.z *= 0.52;
              this.wheelThrowSpin.multiplyScalar(0.45);
              cozyAudio.playWoodTap(0.9);
              this.spawnParticles(this.hamsterPos.x, 0.12, this.hamsterPos.z, 'crumb', 4);
            } else {
              this.wheelThrowSettled = true;
              this.wheelThrowVel.set(0, 0, 0);
              this.hamster.triggerHappyHop(0.45);
              cozyAudio.playWoodTap(1.1);
            }
          }
        } else {
          // Smoothly right the hamster upright on the floor
          _quat.setFromAxisAngle(_axis.set(0, 1, 0), this.hamsterYaw);
          this.hamster.root.quaternion.slerp(_quat, 1 - Math.exp(-9 * dt));
          if (this.wheelWipeoutTimer >= 1.35 && !this.wheelThrowNotified) {
            this.wheelThrowNotified = true;
            this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
            this.callbacks.onWheelThrowComplete?.();
          }
        }

        this.hamster.root.position.copy(this.hamsterPos);
        this.hamsterPose = this.wheelThrowSettled ? 'idle' : 'wheel_run';
        this.hamster.update(dt, this.hamsterPose, 0, this.wheelThrowSettled ? 0 : 0.7);
        return;
      }

      if (wheel) {
        this.placeHamsterInWheel(wheel);
      }
      this.hamsterPose = 'wheel_run';
      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.rotation.set(0, this.hamsterYaw, 0);
      this.hamster.update(dt, 'wheel_run', 0, this.currentWheelSpeed / 100);
      return;
    }

    if (this.aiState === 'forage_game') {
      this.foragePhase += dt;

      // Animate bobbing forage treats & pulsing target highlight
      for (const item of this.forageItems) {
        item.treatMesh.position.y = 0.16 + Math.sin(this.foragePhase * 3.8 + item.bobOffset) * 0.045;
        item.treatMesh.rotation.y += dt * (item.isGolden ? 2.4 : 1.4);
        const isSelected = item.id === this.forageTargetId;
        const pulse = isSelected ? 1.18 + Math.sin(this.foragePhase * 9) * 0.14 : 1.0 + Math.sin(this.foragePhase * 3 + item.bobOffset) * 0.07;
        item.ringMesh.scale.setScalar(pulse);
      }

      // Pulse the hideout banking beacon brightly when carrying treats
      if (this.forageBeacon && this.forageBeaconMat) {
        const hasLoot = this.forageCarrying > 0;
        const isFull = this.forageCarrying >= this.forageMaxCarry;
        const pulse = hasLoot ? 1.0 + Math.sin(this.foragePhase * (isFull ? 9 : 5)) * 0.16 : 0.88;
        this.forageBeacon.scale.setScalar(pulse);
        this.forageBeaconMat.opacity = hasLoot ? (isFull ? 0.92 : 0.68) : 0.22;
      }

      // Weight-scaled scurry speed: fuller cheeks feel adorably heavier!
      const scurrySpeed = Math.max(1.55, 2.75 - this.forageCarrying * 0.2);

      if (this.forageHeadingToBank && this.forageCarrying > 0) {
        this.aiTarget.copy(this.forageBankPos);
        const bed = this.findPlacedByRole('bed');
        const reached = this.steerTowardTarget(dt, scurrySpeed, bed?.data.instanceId ?? null);
        moveSpeed = scurrySpeed;
        this.hamsterPose = 'walk';
        if (reached) {
          const mult = calculateForageMultiplier(this.forageCarrying);
          const bankedPoints = Math.round(this.forageCarriedPoints * mult);
          const bankedCount = this.forageCarrying;
          this.forageCarrying = 0;
          this.forageCarriedPoints = 0;
          this.forageHeadingToBank = false;
          this.hamster.triggerCheekPuff(0);
          this.hamster.triggerHappyHop(1.05);
          cozyAudio.playCoinChime(bankedCount >= 3);
          this.spawnParticles(this.hamsterPos.x, 0.45, this.hamsterPos.z, 'heart', 3);
          this.spawnParticles(this.hamsterPos.x, 0.35, this.hamsterPos.z, 'sparkle', 5);
          this.callbacks.onForageBanked?.(bankedPoints, bankedCount);
        }
      } else {
        const target =
          this.forageTargetId !== null
            ? this.forageItems.find((i) => i.id === this.forageTargetId) ?? null
            : null;
        if (target) {
          this.aiTarget.copy(target.pos);
          const reached = this.steerTowardTarget(dt, scurrySpeed);
          moveSpeed = scurrySpeed;
          this.hamsterPose = 'walk';
          if (reached) {
            this.forageGroup.remove(target.group);
            this.disposeObject3D(target.group);
            this.forageItems = this.forageItems.filter((i) => i.id !== target.id);
            this.forageTargetId = null;

            this.forageCarrying = Math.min(this.forageMaxCarry, this.forageCarrying + 1);
            this.forageCarriedPoints += target.points;
            this.hamster.triggerCheekPuff(this.forageCarrying / this.forageMaxCarry);
            this.hamster.applyPetImpulse(0, 0, 0.45);
            if (target.isGolden) {
              cozyAudio.playCoinChime(false);
              this.spawnParticles(target.pos.x, 0.35, target.pos.z, 'sparkle', 6);
            } else {
              cozyAudio.playNibbleCrunch();
              this.spawnParticles(target.pos.x, 0.25, target.pos.z, 'crumb', 4);
            }
            this.callbacks.onForageCollected?.(
              target.points,
              target.isGolden,
              this.forageCarrying,
              this.forageMaxCarry
            );
            this.refillForageTreats(5);

            // Auto-head to bank if cheeks are completely stuffed!
            if (this.forageCarrying >= this.forageMaxCarry) {
              this.forageHeadingToBank = true;
            }
          }
        } else {
          this.hamsterPose = 'idle';
        }
      }

      this.hamster.root.position.copy(this.hamsterPos);
      this.hamster.root.rotation.y = this.hamsterYaw;
      this.hamster.update(dt, this.hamsterPose, moveSpeed, 0);
      return;
    }

    if (
      this.activeTreatTarget &&
      this.aiState !== 'to_treat' &&
      this.aiState !== 'to_stash_treat' &&
      this.aiState !== 'eating'
    ) {
      this.activeTreatTarget = null;
    }

    const canResumeTreatOrScatter =
      this.aiState === 'idle' ||
      this.aiState === 'wander' ||
      this.aiState === 'grooming' ||
      this.aiState === 'pancake_lounge' ||
      this.aiState === 'stretching' ||
      this.aiState === 'meerkat' ||
      this.aiState === 'auto_wheel';

    const nextCollectibleTreat = this.activeTreats.find((t) => !t.ignored);
    if (
      !this.activeTreatTarget &&
      nextCollectibleTreat &&
      canResumeTreatOrScatter &&
      !this.isPettingDrag &&
      !this.isPullSqueezeDrag
    ) {
      if (this.aiState === 'auto_wheel') this.hamsterPos.y = 0;
      this.activeTreatTarget = nextCollectibleTreat;
      this.treatStuckTimer = 0;
      this.treatLastTargetKey = '';
      this.aiState = nextCollectibleTreat.forStorage ? 'to_stash_treat' : 'to_treat';
    } else if (
      this.scatterMorsels.length > 0 &&
      this.aiState !== 'scent_hunting' &&
      canResumeTreatOrScatter &&
      !this.isPettingDrag &&
      !this.isPullSqueezeDrag
    ) {
      if (this.aiState === 'auto_wheel') this.hamsterPos.y = 0;
      this.aiState = 'scent_hunting';
      this.aiTimer = Math.max(this.aiTimer, 18.0);
      this.scatterActiveMorselId = null;
      this.scatterMunchTimer = 0;
      this.treatStuckTimer = 0;
      this.treatLastTargetKey = '';
    }

    if (this.aiState === 'to_stash_treat' && this.activeTreatTarget) {
      this.aiTarget.set(
        this.activeTreatTarget.pos.x,
        0,
        this.activeTreatTarget.pos.z
      );
      const reached = this.steerTowardTarget(dt, 2.0);
      moveSpeed = 1.65;
      this.hamsterPose = 'walk';
      if (
        !reached &&
        this.activeTreatTarget.settled &&
        this.updateTreatStuckCheck(
          dt,
          `treat:${this.activeTreatTarget.id}`,
          this.activeTreatTarget.pos.x,
          this.activeTreatTarget.pos.z
        )
      ) {
        this.activeTreatTarget.ignored = true;
        this.activeTreatTarget = null;
        this.aiState = 'idle';
        this.aiTimer = 1.2;
      } else if (reached && this.activeTreatTarget.settled) {
        this.carryingStashTreatId = this.activeTreatTarget.treatId;
        this.scene.remove(this.activeTreatTarget.mesh);
        this.disposeObject3D(this.activeTreatTarget.mesh);
        this.activeTreats = this.activeTreats.filter((t) => t.id !== this.activeTreatTarget!.id);
        this.activeTreatTarget = null;
        this.hamster.triggerCheekPuff(0.98, (Math.random() - 0.5) * 0.9);
        cozyAudio.playWoodTap(1.3);
        const bed = this.findPlacedByRole('bed');
        if (bed) {
          const bp = bed.build.group.position;
          this.aiTarget.set(bp.x, 0, bp.z + 0.32);
          this.clampToRoom(this.aiTarget);
          this.aiState = 'carry_to_house';
        } else {
          this.carryingStashTreatId = null;
          this.hamster.triggerCheekPuff(0);
          this.aiState = 'idle';
        }
      }
    } else if (this.aiState === 'carry_to_house') {
      const bed = this.findPlacedByRole('bed');
      const reached = this.steerTowardTarget(dt, 1.75, bed?.data.instanceId ?? null);
      moveSpeed = 1.4;
      this.hamsterPose = 'walk';
      if (reached) {
        this.aiState = 'unloading_stash';
        this.aiTimer = 1.1;
        this.groomSoundTimer = 0.15;
        this.hamster.triggerCheekPuff(0.45);
      }
    } else if (this.aiState === 'unloading_stash') {
      // Paw-pushing cheek unload animation into the hideout stash
      this.hamsterPose = 'groom';
      this.aiTimer -= dt;
      this.groomSoundTimer -= dt;
      if (this.groomSoundTimer <= 0) {
        this.groomSoundTimer = 0.35;
        cozyAudio.playGroomRustle();
        this.hamster.triggerCheekPuff(Math.max(0, this.aiTimer * 0.6));
      }
      if (this.aiTimer <= 0) {
        const storedId = this.carryingStashTreatId ?? 'sunflower_seed';
        const carriedFloorId = this.carryingFloorFoodId;
        this.carryingStashTreatId = null;
        this.carryingFloorFoodId = null;
        this.hamster.triggerCheekPuff(0);
        this.hamster.triggerHappyHop(0.75);
        cozyAudio.playHappyChirp(2);
        this.spawnParticles(this.hamsterPos.x, 0.35, this.hamsterPos.z, 'sparkle', 4);
        if (carriedFloorId) {
          this.callbacks.onFloorFoodStashed?.(carriedFloorId, storedId);
        } else {
          this.callbacks.onFoodStoredInHouse?.(storedId);
        }
        this.aiState = 'idle';
        this.aiTimer = 1.6;
      }
    } else if (this.aiState === 'to_house_snack') {
      const bed = this.findPlacedByRole('bed');
      const reached = this.steerTowardTarget(dt, 1.5, bed?.data.instanceId ?? null);
      moveSpeed = 1.25;
      this.hamsterPose = 'walk';
      if (reached) {
        this.hamster.triggerCheekPuff(0.8);
        cozyAudio.playNibbleCrunch();
        this.spawnParticles(this.hamsterPos.x, 0.32, this.hamsterPos.z, 'crumb', 3);
        this.callbacks.onAteHouseStash?.();
        this.aiState = 'idle';
        this.aiTimer = 2.0;
      }
    } else if (this.aiState === 'to_floor_food') {
      const targetItem = this.activeFloorFoodId
        ? this.ignoredFloorFood.find((f) => f.id === this.activeFloorFoodId) ?? null
        : null;
      if (!targetItem) {
        this.activeFloorFoodId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.2;
      } else {
        this.aiTarget.set(targetItem.x, 0, targetItem.z);
        const reached = this.steerTowardTarget(dt, 1.85);
        moveSpeed = 1.5;
        this.hamsterPose = 'walk';
        this.aiTimer -= dt;
        if (reached) {
          if (this.activeFloorFoodMode === 'stash') {
            const bed = this.findPlacedByRole('bed');
            if (bed && this.storedHouseFood.length < 4) {
              this.carryingStashTreatId = targetItem.treatId;
              this.carryingFloorFoodId = targetItem.id;
              this.activeFloorFoodId = null;
              this.rebuildIgnoredFoodVisuals();
              this.hamster.triggerCheekPuff(0.98, (Math.random() - 0.5) * 0.9);
              cozyAudio.playWoodTap(1.3);
              const bp = bed.build.group.position;
              this.aiTarget.set(bp.x, 0, bp.z + 0.32);
              this.clampToRoom(this.aiTarget);
              this.aiState = 'carry_to_house';
            } else {
              this.activeFloorFoodId = null;
              this.aiState = 'idle';
              this.aiTimer = 1.4;
            }
          } else {
            this.aiState = 'eating_floor_food';
            this.aiTimer = 1.9;
            this.hamster.triggerCheekPuff(0.95);
            this.nibbleSoundTimer = 0.05;
          }
        } else if (this.aiTimer <= 0) {
          this.activeFloorFoodId = null;
          this.aiState = 'idle';
          this.aiTimer = 1.4;
        }
      }
    } else if (this.aiState === 'eating_floor_food') {
      const targetItem = this.activeFloorFoodId
        ? this.ignoredFloorFood.find((f) => f.id === this.activeFloorFoodId) ?? null
        : null;
      if (!targetItem) {
        this.activeFloorFoodId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.2;
      } else {
        this.hamsterPose = 'eat';
        this.aiTimer -= dt;
        this.nibbleSoundTimer -= dt;
        if (this.nibbleSoundTimer <= 0) {
          this.nibbleSoundTimer = 0.24;
          cozyAudio.playNibbleCrunch();
          this.spawnParticles(this.hamsterPos.x, 0.3, this.hamsterPos.z, 'crumb', 2);
        }
        const mesh = this.floorFoodMeshes.get(targetItem.id);
        if (mesh) {
          const shrink = THREE.MathUtils.clamp(this.aiTimer / 1.9, 0.1, 1);
          mesh.scale.setScalar(shrink);
        }
        if (this.aiTimer <= 0) {
          const eatenId = targetItem.id;
          const eatenTreatId = targetItem.treatId;
          this.activeFloorFoodId = null;
          this.hamster.triggerCheekPuff(0.25);
          this.hamster.applyPetImpulse(0, 0, 0.55);
          this.hamster.triggerHappyHop(0.85);
          cozyAudio.playHappyChirp(3);
          this.spawnParticles(this.hamsterPos.x, 0.48, this.hamsterPos.z, 'heart', 3);
          this.callbacks.onAteFloorFood?.(eatenId, eatenTreatId);
          this.aiState = 'idle';
          this.aiTimer = 1.8;
        }
      }
    } else if (this.aiState === 'to_treat' && this.activeTreatTarget) {
      this.aiTarget.set(
        this.activeTreatTarget.pos.x,
        0,
        this.activeTreatTarget.pos.z
      );
      const reached = this.steerTowardTarget(dt, 2.05);
      moveSpeed = 1.6;
      this.hamsterPose = 'walk';
      if (
        !reached &&
        this.activeTreatTarget.settled &&
        this.updateTreatStuckCheck(
          dt,
          `treat:${this.activeTreatTarget.id}`,
          this.activeTreatTarget.pos.x,
          this.activeTreatTarget.pos.z
        )
      ) {
        this.activeTreatTarget.ignored = true;
        this.activeTreatTarget = null;
        this.aiState = 'idle';
        this.aiTimer = 1.2;
      } else if (reached && this.activeTreatTarget.settled) {
        this.aiState = 'eating';
        this.aiTimer = 2.25;
        this.activeTreatTarget.beingEaten = true;
        this.hamster.triggerCheekPuff(1.0);
        this.nibbleSoundTimer = 0.05;
      }
    } else if (this.aiState === 'eating') {
      this.hamsterPose = 'eat';
      this.aiTimer -= dt;
      this.nibbleSoundTimer -= dt;
      if (this.nibbleSoundTimer <= 0) {
        this.nibbleSoundTimer = 0.24;
        cozyAudio.playNibbleCrunch();
        this.spawnParticles(this.hamsterPos.x, 0.32, this.hamsterPos.z, 'crumb', 2);
      }
      if (this.activeTreatTarget) {
        const shrink = THREE.MathUtils.clamp(this.aiTimer / 2.25, 0.1, 1);
        this.activeTreatTarget.mesh.scale.setScalar(shrink);
      }
      if (this.aiTimer <= 0) {
        const eatenId = this.activeTreatTarget?.treatId ?? 'sunflower_seed';
        if (this.activeTreatTarget) {
          this.scene.remove(this.activeTreatTarget.mesh);
          this.disposeObject3D(this.activeTreatTarget.mesh);
          this.activeTreats = this.activeTreats.filter(
            (t) => t.id !== this.activeTreatTarget!.id
          );
          this.activeTreatTarget = null;
        }
        this.hamster.triggerCheekPuff(0.25);
        this.hamster.applyPetImpulse(0, 0, 0.65);
        this.hamster.triggerHappyHop(0.95);
        cozyAudio.playHappyChirp(3);
        this.spawnParticles(this.hamsterPos.x, 0.5, this.hamsterPos.z, 'heart', 3);
        this.callbacks.onTreatEaten(eatenId);
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      }
    } else if (this.aiState === 'to_bowl') {
      const bowl = this.findPlacedByRole('food');
      const reached = this.steerTowardTarget(dt, 1.4, bowl?.data.instanceId ?? null);
      moveSpeed = 1.15;
      this.hamsterPose = 'walk';
      if (reached) {
        this.aiState = 'eating_bowl';
        this.aiTimer = 2.4;
        this.hamster.triggerCheekPuff(0.85);
        this.nibbleSoundTimer = 0.08;
      }
    } else if (this.aiState === 'eating_bowl') {
      this.hamsterPose = 'eat';
      this.aiTimer -= dt;
      this.nibbleSoundTimer -= dt;
      if (this.nibbleSoundTimer <= 0) {
        this.nibbleSoundTimer = 0.28;
        cozyAudio.playNibbleCrunch();
        this.spawnParticles(this.hamsterPos.x, 0.3, this.hamsterPos.z, 'crumb', 1);
      }
      if (this.aiTimer <= 0) {
        this.foodBowlLevel = Math.max(0, this.foodBowlLevel - 20);
        this.syncFoodBowlMesh();
        this.callbacks.onFoodBowlLevelChanged?.(Math.round(this.foodBowlLevel), false);
        this.hamster.triggerCheekPuff(0.15);
        this.callbacks.onBowlSnackEaten();
        this.aiState = 'idle';
        this.aiTimer = 2.0;
      }
    } else if (this.aiState === 'to_water') {
      const water = this.findPlacedByRole('water');
      const reached = this.steerTowardTarget(dt, 1.5, water?.data.instanceId ?? null);
      moveSpeed = 1.2;
      this.hamsterPose = 'walk';
      if (reached) {
        this.aiState = 'drinking';
        this.aiTimer = 2.0;
        this.nibbleSoundTimer = 0.1;
      }
    } else if (this.aiState === 'drinking') {
      this.hamsterPose = 'drink';
      this.aiTimer -= dt;
      this.nibbleSoundTimer -= dt;
      if (this.nibbleSoundTimer <= 0) {
        this.nibbleSoundTimer = 0.38;
        cozyAudio.playWaterSip();
        this.spawnParticles(this.hamsterPos.x, 0.42, this.hamsterPos.z, 'drop', 2);
      }
      if (this.aiTimer <= 0) {
        this.waterTankLevel = Math.max(0, this.waterTankLevel - 15);
        this.syncWaterTankMesh();
        this.callbacks.onWaterTankLevelChanged?.(Math.round(this.waterTankLevel), false);
        this.callbacks.onDrankWater();
        cozyAudio.playHappyChirp(1);
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      }
    } else if (this.aiState === 'to_bed') {
      const bed = this.findPlacedByRole('bed');
      const reached = this.steerTowardTarget(dt, 1.25, bed?.data.instanceId ?? null);
      moveSpeed = 1.0;
      this.hamsterPose = 'walk';
      if (reached) {
        this.sleepPetCount = 0;
        this.aiState = 'sleeping';
        this.aiTimer = 8.0 + Math.random() * 5.0; // voluntary nap length if not drowsy
        this.hamster.triggerCheekPuff(0);
        cozyAudio.playSleepySigh();
        this.callbacks.onSleepChanged(true);
      }
    } else if (this.aiState === 'sleeping') {
      this.hamsterPose = 'sleep';
      this.sleepZTimer -= dt;
      this.aiTimer -= dt;
      if (this.sleepZTimer <= 0) {
        this.sleepZTimer = 1.35;
        this.spawnParticles(this.hamsterPos.x, 0.45, this.hamsterPos.z, 'zzz', 1);
      }
      // Wake up autonomously once well-rested with a cozy stretch & yawn!
      if (this.latestStats.sleepiness < 14 && this.aiTimer <= 0) {
        this.sleepPetCount = 0;
        this.aiState = 'stretching';
        this.aiTimer = 1.75;
        cozyAudio.playYawnSigh();
        this.callbacks.onSleepChanged(false);
      }
    } else if (this.aiState === 'to_wheel') {
      const wheel =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('wheel');
      if (!wheel) {
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
      } else {
        const reached = this.steerTowardTarget(dt, 1.55, wheel.data.instanceId);
        moveSpeed = 1.25;
        this.hamsterPose = 'walk';
        if (reached) {
          this.activeToyInstanceId = wheel.data.instanceId;
          this.placeHamsterInWheel(wheel);
          this.aiState = 'auto_wheel';
          this.aiTimer = 5.5 + Math.random() * 3.5;
          this.wheelClickTimer = 0.2;
          cozyAudio.playHappyChirp(2);
          this.spawnParticles(this.hamsterPos.x, 0.5, this.hamsterPos.z, 'heart', 2);
          this.callbacks.onToyPlayed?.(wheel.data.itemId, 'wheel');
        }
      }
    } else if (this.aiState === 'auto_wheel') {
      const wheel =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('wheel');
      if (!wheel) {
        this.hamsterPos.y = 0;
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
      } else {
        this.placeHamsterInWheel(wheel);
        this.hamsterPose = 'wheel_run';
        this.aiTimer -= dt;
        this.wheelClickTimer -= dt;
        if (this.wheelClickTimer <= 0) {
          this.wheelClickTimer = 0.42;
          cozyAudio.playWoodTap(1.2);
        }
        if (this.aiTimer <= 0) {
          // Hop cheerfully out the open front of the wheel!
          this.placeHamsterExitingWheel(wheel);
          this.hamster.applyPetImpulse(0, 0, 0.55);
          this.spawnParticles(this.hamsterPos.x, 0.45, this.hamsterPos.z, 'heart', 2);
          this.callbacks.onAutonomousWheelComplete();
          this.activeToyInstanceId = null;
          this.aiState = 'idle';
          this.aiTimer = 2.2;
        }
      }
    } else if (this.aiState === 'to_ball') {
      const ball =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('ball');
      this.aiTimer -= dt;
      if (!ball || this.aiTimer <= 0) {
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        this.aiTarget.set(ball.ballPos.x, 0, ball.ballPos.z);
        const reached = this.steerTowardTarget(dt, 1.75, ball.data.instanceId);
        moveSpeed = 1.4;
        this.hamsterPose = 'walk';
        if (reached || this.hamsterPos.distanceTo(ball.ballPos) < 0.5) {
          const ang = Math.atan2(
            ball.ballPos.z - this.hamsterPos.z,
            ball.ballPos.x - this.hamsterPos.x
          );
          ball.ballVel.set(Math.cos(ang) * 2.5, 0, Math.sin(ang) * 2.5);
          this.hamster.triggerHappyHop(0.8);
          cozyAudio.playHappyChirp(2);
          this.spawnParticles(this.hamsterPos.x, 0.48, this.hamsterPos.z, 'heart', 3);
          this.callbacks.onToyPlayed?.(ball.data.itemId, 'ball');
          this.activeToyInstanceId = null;
          this.aiState = 'idle';
          this.aiTimer = 2.0;
        }
      }
    } else if (this.aiState === 'to_seesaw') {
      const seesaw =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('seesaw');
      this.aiTimer -= dt;
      if (!seesaw || this.aiTimer <= 0) {
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        const sp = seesaw.build.group.position;
        this.aiTarget.set(sp.x, 0, sp.z);
        const reached = this.steerTowardTarget(dt, 1.6, seesaw.data.instanceId);
        moveSpeed = 1.3;
        this.hamsterPose = 'walk';
        if (reached || Math.hypot(this.hamsterPos.x - sp.x, this.hamsterPos.z - sp.z) < 0.45) {
          this.activeToyInstanceId = seesaw.data.instanceId;
          this.aiState = 'playing_seesaw';
          this.aiTimer = 3.2;
          seesaw.seesawVel += 4.5;
          this.hamster.triggerHappyHop(0.75);
          cozyAudio.playHappyChirp(2);
          this.spawnParticles(sp.x, 0.5, sp.z, 'heart', 3);
          this.callbacks.onToyPlayed?.(seesaw.data.itemId, 'seesaw');
        }
      }
    } else if (this.aiState === 'playing_seesaw') {
      const seesaw =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('seesaw');
      this.aiTimer -= dt;
      if (!seesaw || this.aiTimer <= 0) {
        this.hamsterPos.y = 0;
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 2.0;
      } else {
        const sp = seesaw.build.group.position;
        const rotY = seesaw.build.group.rotation.y;
        const sway = Math.sin(this.clock.elapsedTime * 3.8) * 0.32;
        this.hamsterPos.set(
          sp.x + Math.cos(rotY) * sway,
          0.22 + Math.abs(Math.sin(seesaw.seesawAngle)) * 0.14,
          sp.z - Math.sin(rotY) * sway
        );
        this.hamsterYaw = rotY + (sway >= 0 ? Math.PI / 2 : -Math.PI / 2);
        this.hamsterPose = 'walk';
        moveSpeed = 1.1;
      }
    } else if (this.aiState === 'to_tunnel') {
      const tunnel =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('tunnel');
      this.aiTimer -= dt;
      if (!tunnel || this.aiTimer <= 0) {
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        const tp = tunnel.build.group.position;
        this.aiTarget.set(tp.x, 0, tp.z);
        const reached = this.steerTowardTarget(dt, 1.65, tunnel.data.instanceId);
        moveSpeed = 1.35;
        this.hamsterPose = 'walk';
        if (reached || Math.hypot(this.hamsterPos.x - tp.x, this.hamsterPos.z - tp.z) < 0.5) {
          this.activeToyInstanceId = tunnel.data.instanceId;
          this.aiState = 'playing_tunnel';
          this.aiTimer = 3.2;
          tunnel.tunnelWiggle = 0.85;
          this.hamster.triggerHappyHop(0.7);
          cozyAudio.playHappyChirp(2);
          this.spawnParticles(tp.x, 0.52, tp.z, 'heart', 3);
          this.callbacks.onToyPlayed?.(tunnel.data.itemId, 'tunnel');
        }
      }
    } else if (this.aiState === 'playing_tunnel') {
      const tunnel =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('tunnel');
      this.aiTimer -= dt;
      if (!tunnel || this.aiTimer <= 0) {
        this.hamsterPos.y = 0;
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 2.0;
      } else {
        const tp = tunnel.build.group.position;
        const rotY = tunnel.build.group.rotation.y;
        const isBridge = tunnel.data.itemId === 'climbing_bridge';
        const isCorkPeeking =
          tunnel.data.itemId === 'cork_tunnel' && this.aiTimer > 1.05 && this.aiTimer < 2.05;
        if (isCorkPeeking) {
          this.hamsterPos.set(tp.x, 0.24, tp.z);
          this.hamsterPose = 'meerkat';
          moveSpeed = 0;
        } else {
          const pass = Math.sin(this.clock.elapsedTime * 3.4) * 0.55;
          const archY = isBridge ? Math.max(0, Math.cos(pass * 2.2) * 0.28) : 0.02;
          this.hamsterPos.set(
            tp.x + Math.cos(rotY) * pass,
            archY,
            tp.z - Math.sin(rotY) * pass
          );
          this.hamsterYaw = rotY + (Math.cos(this.clock.elapsedTime * 3.4) >= 0 ? Math.PI / 2 : -Math.PI / 2);
          this.hamsterPose = 'walk';
          moveSpeed = 1.45;
        }
      }
    } else if (this.aiState === 'to_sand_bath') {
      const bath =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('sand_bath');
      this.aiTimer -= dt;
      if (!bath || this.aiTimer <= 0) {
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        const bp = bath.build.group.position;
        this.aiTarget.set(bp.x, 0, bp.z);
        const reached = this.steerTowardTarget(dt, 1.65, bath.data.instanceId);
        moveSpeed = 1.35;
        this.hamsterPose = 'walk';
        if (reached || Math.hypot(this.hamsterPos.x - bp.x, this.hamsterPos.z - bp.z) < 0.45) {
          this.activeToyInstanceId = bath.data.instanceId;
          this.aiState = 'sand_bathing';
          this.aiTimer = 3.2;
          this.enrichmentSoundTimer = 0.1;
          this.hamsterPos.set(bp.x, 0.18, bp.z);
          cozyAudio.playSandRoll();
        }
      }
    } else if (this.aiState === 'sand_bathing') {
      const bath =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('sand_bath');
      this.aiTimer -= dt;
      this.enrichmentSoundTimer -= dt;
      if (!bath || this.aiTimer <= 0) {
        this.hamsterPos.y = 0;
        if (bath) {
          const bp = bath.build.group.position;
          this.hamsterPos.set(
            THREE.MathUtils.clamp(bp.x, -2.35, 2.35),
            0,
            THREE.MathUtils.clamp(bp.z + 0.62, -2.35, 2.35)
          );
          this.sandBathDirtiness = Math.min(100, this.sandBathDirtiness + 18);
          this.syncSandBathMesh();
          this.callbacks.onSandBathDirtinessChanged?.(Math.round(this.sandBathDirtiness), false);
          this.callbacks.onSandBathCompleted?.();
        }
        this.hamster.triggerFullFurRuffle();
        this.hamster.triggerHappyHop(0.8);
        cozyAudio.playHappyChirp(2);
        this.spawnParticles(this.hamsterPos.x, 0.42, this.hamsterPos.z, 'sparkle', 4);
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 2.0;
      } else {
        const bp = bath.build.group.position;
        this.hamsterPos.set(bp.x, 0.18, bp.z);
        this.hamsterPose = 'sand_roll';
        if (this.enrichmentSoundTimer <= 0) {
          this.enrichmentSoundTimer = 0.45;
          cozyAudio.playSandRoll();
          this.spawnParticles(bp.x, 0.28, bp.z, 'crumb', 3);
        }
      }
    } else if (this.aiState === 'to_dig_box') {
      const box =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('dig_box');
      this.aiTimer -= dt;
      if (!box || this.aiTimer <= 0) {
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        const dp = box.build.group.position;
        this.aiTarget.set(dp.x, 0, dp.z);
        const reached = this.steerTowardTarget(dt, 1.65, box.data.instanceId);
        moveSpeed = 1.35;
        this.hamsterPose = 'walk';
        if (reached || Math.hypot(this.hamsterPos.x - dp.x, this.hamsterPos.z - dp.z) < 0.55) {
          this.activeToyInstanceId = box.data.instanceId;
          this.aiState = 'digging';
          this.aiTimer = 3.8;
          this.enrichmentSoundTimer = 0.1;
          this.hamsterPos.set(dp.x, 0.22, dp.z);
          this.callbacks.onToyPlayed?.(box.data.itemId, 'dig_box');
        }
      }
    } else if (this.aiState === 'digging') {
      const box =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('dig_box');
      this.aiTimer -= dt;
      this.enrichmentSoundTimer -= dt;
      if (!box || this.aiTimer <= 0) {
        if (box) {
          const dp = box.build.group.position;
          this.hamsterPos.set(
            THREE.MathUtils.clamp(dp.x, -2.35, 2.35),
            0,
            THREE.MathUtils.clamp(dp.z + 0.68, -2.35, 2.35)
          );
          if (Math.random() < 0.45) {
            cozyAudio.playCoinChime(false);
            this.spawnParticles(dp.x, 0.55, dp.z, 'sparkle', 5);
            this.callbacks.onDigBoxTreasure?.(4);
          } else {
            cozyAudio.playHappyChirp(1);
          }
        }
        this.hamsterPos.y = 0;
        this.hamster.triggerHappyHop(0.75);
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 2.0;
      } else {
        const dp = box.build.group.position;
        // Alternate between furious burrowing dig and a cute periscope Meerkat peek!
        const isPeeking = this.aiTimer < 1.35 && this.aiTimer > 0.35;
        this.hamsterPos.set(
          dp.x + Math.sin(this.clock.elapsedTime * 1.4) * 0.22,
          isPeeking ? 0.26 : 0.16,
          dp.z
        );
        this.hamsterPose = isPeeking ? 'meerkat' : 'dig';
        if (!isPeeking && this.enrichmentSoundTimer <= 0) {
          this.enrichmentSoundTimer = 0.32;
          cozyAudio.playSandRoll();
          this.spawnParticles(this.hamsterPos.x, 0.34, this.hamsterPos.z, 'crumb', 3);
        }
      }
    } else if (this.aiState === 'to_chew') {
      const chew =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('chew');
      this.aiTimer -= dt;
      if (!chew || this.aiTimer <= 0) {
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        const cp = chew.build.group.position;
        this.aiTarget.set(cp.x, 0, cp.z + 0.42);
        this.clampToRoom(this.aiTarget);
        const reached = this.steerTowardTarget(dt, 1.5, chew.data.instanceId);
        moveSpeed = 1.2;
        this.hamsterPose = 'walk';
        if (reached || Math.hypot(this.hamsterPos.x - cp.x, this.hamsterPos.z - cp.z) < 0.56) {
          this.activeToyInstanceId = chew.data.instanceId;
          this.hamsterYaw = Math.atan2(cp.x - this.hamsterPos.x, cp.z - this.hamsterPos.z);
          this.aiState = 'chewing';
          this.aiTimer = 3.0;
          this.enrichmentSoundTimer = 0.12;
          this.callbacks.onToyPlayed?.(chew.data.itemId, 'chew');
        }
      }
    } else if (this.aiState === 'chewing') {
      const chew =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('chew');
      this.aiTimer -= dt;
      this.enrichmentSoundTimer -= dt;
      if (!chew || this.aiTimer <= 0) {
        if (chew?.build.chewSpraysGroup) {
          chew.build.chewSpraysGroup.rotation.z = 0;
        }
        this.hamster.triggerHappyHop(0.65);
        cozyAudio.playHappyChirp(2);
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        this.hamsterPose = 'eat';
        if (chew.build.chewSpraysGroup) {
          chew.build.chewSpraysGroup.rotation.z = Math.sin(this.clock.elapsedTime * 18) * 0.08;
        }
        if (this.enrichmentSoundTimer <= 0) {
          this.enrichmentSoundTimer = 0.28;
          cozyAudio.playGnawCrunch();
          const cp = chew.build.group.position;
          this.spawnParticles(cp.x, 0.42, cp.z, 'crumb', 2);
        }
      }
    } else if (this.aiState === 'grooving') {
      this.hamsterPose = 'groove';
      this.aiTimer -= dt;
      if (!this.vinylPlaying || this.aiTimer <= 0) {
        this.aiState = 'idle';
        this.aiTimer = 1.6;
      }
    } else if (this.aiState === 'to_perch') {
      const perch =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('perch');
      this.aiTimer -= dt;
      if (!perch || this.aiTimer <= 0) {
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        const pp = perch.build.group.position;
        this.aiTarget.set(pp.x, 0, pp.z);
        const reached = this.steerTowardTarget(dt, 1.55, perch.data.instanceId);
        moveSpeed = 1.25;
        this.hamsterPose = 'walk';
        if (reached || Math.hypot(this.hamsterPos.x - pp.x, this.hamsterPos.z - pp.z) < 0.62) {
          this.activeToyInstanceId = perch.data.instanceId;
          const perchY =
            perch.build.perchHeight ?? (perch.data.itemId === 'wooden_loft' ? 0.62 : 0.36);
          const rotY = perch.build.group.rotation.y;
          const offX = perch.build.perchOffsetX ?? 0;
          const px = pp.x + Math.cos(rotY) * offX;
          const pz = pp.z - Math.sin(rotY) * offX;
          this.hamsterPos.set(px, perchY, pz);
          this.hamsterYaw = rotY;
          this.hamster.triggerHappyHop(0.7);
          this.aiState = 'perching';
          this.aiTimer = 4.2 + Math.random() * 2.0;
          cozyAudio.playHappyChirp(2);
          this.spawnParticles(px, perchY + 0.35, pz, 'sparkle', 3);
        }
      }
    } else if (this.aiState === 'perching') {
      const perch =
        (this.activeToyInstanceId ? this.placedMap.get(this.activeToyInstanceId) : null) ??
        this.findPlacedByRole('perch');
      this.aiTimer -= dt;
      if (!perch || this.aiTimer <= 0) {
        if (perch) {
          const pp = perch.build.group.position;
          this.hamsterPos.set(
            THREE.MathUtils.clamp(pp.x, -2.35, 2.35),
            0,
            THREE.MathUtils.clamp(pp.z + 0.68, -2.35, 2.35)
          );
        }
        this.hamsterPos.y = 0;
        this.hamster.resetRelaxation();
        this.hamster.triggerHappyHop(0.65);
        this.activeToyInstanceId = null;
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      } else {
        const pp = perch.build.group.position;
        const perchY = perch.data.itemId === 'wooden_loft' ? 0.62 : 0.36;
        this.hamsterPos.set(pp.x, perchY, pp.z);
        this.hamsterPose = this.perchPoseMode;
      }
    } else if (this.aiState === 'grooming') {
      this.hamsterPose = 'groom';
      this.aiTimer -= dt;
      this.groomSoundTimer -= dt;
      if (this.groomSoundTimer <= 0) {
        this.groomSoundTimer = 0.65;
        cozyAudio.playGroomRustle();
      }
      if (this.aiTimer <= 0) {
        this.hamster.triggerFullFurRuffle();
        this.spawnParticles(this.hamsterPos.x, 0.36, this.hamsterPos.z, 'sparkle', 2);
        this.aiState = 'idle';
        this.aiTimer = 1.6 + Math.random() * 1.4;
      }
    } else if (this.aiState === 'stretching') {
      this.hamsterPose = 'stretch_yawn';
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        this.hamster.applyPetImpulse(0, 0, 0.4);
        this.aiState = 'idle';
        this.aiTimer = 1.4;
      }
    } else if (this.aiState === 'meerkat') {
      this.hamsterPose = 'meerkat';
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        this.aiState = 'idle';
        this.aiTimer = 1.2 + Math.random() * 1.0;
      }
    } else if (this.aiState === 'pancake_lounge') {
      this.hamsterPose = 'pancake';
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        this.hamster.resetRelaxation();
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      }
    } else if (this.aiState === 'called_to_spot') {
      const breedSpeed = getBreedBehaviorProfile(this.breedId).speedMultiplier;
      const reached = this.steerTowardTarget(dt, 1.85 * breedSpeed);
      moveSpeed = 1.55 * breedSpeed;
      this.hamsterPose = 'walk';
      this.aiTimer -= dt;
      if (reached || this.aiTimer <= 0) {
        if (reached) {
          this.hamster.triggerHappyHop(0.75);
          cozyAudio.playHappyChirp(2);
          this.spawnParticles(this.hamsterPos.x, 0.45, this.hamsterPos.z, 'sparkle', 3);
        }
        this.aiState = 'idle';
        this.aiTimer = 1.8;
      }
    } else if (this.aiState === 'scent_hunting') {
      this.aiTimer -= dt;
      if (this.scatterMorsels.length === 0 || this.aiTimer <= 0) {
        const finishedTreatId = this.scatterTreatId ?? 'sunflower_seed';
        const hadEaten = this.scatterEatenCount > 0;
        this.clearScatterMorsels();
        if (hadEaten) {
          this.callbacks.onScatterComplete?.(finishedTreatId);
        }
        this.aiState = 'idle';
        this.aiTimer = 1.6;
      } else if (this.scatterMunchTimer > 0) {
        this.hamsterPose = 'eat';
        this.scatterMunchTimer -= dt;
        this.nibbleSoundTimer -= dt;
        const activeMorsel = this.scatterMorsels.find(
          (m) => m.id === this.scatterActiveMorselId
        );
        if (activeMorsel) {
          const shrink = THREE.MathUtils.clamp(this.scatterMunchTimer / 0.72, 0.12, 1.0);
          activeMorsel.treatMesh.scale.setScalar(0.62 * shrink);
        }
        if (this.nibbleSoundTimer <= 0) {
          this.nibbleSoundTimer = 0.2;
          cozyAudio.playNibbleCrunch();
          this.spawnParticles(this.hamsterPos.x, 0.28, this.hamsterPos.z, 'crumb', 2);
        }
        if (this.scatterMunchTimer <= 0) {
          if (activeMorsel) {
            this.scene.remove(activeMorsel.group);
            this.disposeObject3D(activeMorsel.group);
            this.scatterMorsels = this.scatterMorsels.filter((m) => m.id !== activeMorsel.id);
          }
          this.scatterActiveMorselId = null;
          this.scatterEatenCount += 1;
          this.hamster.triggerCheekPuff(Math.min(1.0, 0.3 + this.scatterEatenCount * 0.16));

          if (this.scatterMorsels.length === 0) {
            const finishedTreatId = this.scatterTreatId ?? 'sunflower_seed';
            this.scatterTreatId = null;
            this.scatterEatenCount = 0;
            this.hamster.triggerCheekPuff(0.28);
            this.hamster.triggerHappyHop(1.0);
            cozyAudio.playHappyChirp(4);
            this.spawnParticles(this.hamsterPos.x, 0.5, this.hamsterPos.z, 'heart', 4);
            this.spawnParticles(this.hamsterPos.x, 0.38, this.hamsterPos.z, 'sparkle', 5);
            this.callbacks.onScatterComplete?.(finishedTreatId);
            this.aiState = 'idle';
            this.aiTimer = 1.8;
          }
        }
      } else {
        // Sniff out the nearest remaining reachable scatter morsel
        const candidates = this.scatterMorsels.filter(
          (m) => !this.unreachableScatterMorselIds.has(m.id)
        );
        if (candidates.length === 0) {
          const finishedTreatId = this.scatterTreatId ?? 'sunflower_seed';
          const hadEaten = this.scatterEatenCount > 0;
          this.clearScatterMorsels();
          if (hadEaten) {
            this.callbacks.onScatterComplete?.(finishedTreatId);
          }
          this.aiState = 'idle';
          this.aiTimer = 1.6;
        } else {
          let nearest = candidates[0];
          let bestDist = Infinity;
          for (const m of candidates) {
            const d = Math.hypot(m.pos.x - this.hamsterPos.x, m.pos.z - this.hamsterPos.z);
            if (d < bestDist) {
              bestDist = d;
              nearest = m;
            }
          }
          this.aiTarget.set(nearest.pos.x, 0, nearest.pos.z);
          const breedSpeed = getBreedBehaviorProfile(this.breedId).speedMultiplier;
          const reached = this.steerTowardTarget(dt, 1.75 * breedSpeed);
          moveSpeed = 1.45 * breedSpeed;
          this.hamsterPose = 'walk';
          if (
            !reached &&
            nearest.settled &&
            this.updateTreatStuckCheck(
              dt,
              `morsel:${nearest.id}`,
              nearest.pos.x,
              nearest.pos.z
            )
          ) {
            this.unreachableScatterMorselIds.add(nearest.id);
            this.treatStuckTimer = 0;
            this.treatLastTargetKey = '';
          } else if (reached && nearest.settled) {
            this.scatterActiveMorselId = nearest.id;
            this.scatterMunchTimer = 0.72;
            this.nibbleSoundTimer = 0.04;
            this.hamster.triggerCheekPuff(Math.min(1.0, 0.35 + this.scatterEatenCount * 0.15));
            cozyAudio.playNibbleCrunch();
            this.spawnParticles(nearest.pos.x, 0.25, nearest.pos.z, 'crumb', 2);
          }
        }
      }
    } else if (this.aiState === 'wander') {
      const breedSpeed = getBreedBehaviorProfile(this.breedId).speedMultiplier;
      const reached = this.steerTowardTarget(dt, 1.15 * breedSpeed);
      moveSpeed = 1.0 * breedSpeed;
      this.hamsterPose = 'walk';
      this.aiTimer -= dt;
      if (reached || this.aiTimer <= 0) {
        this.aiState = 'idle';
        this.aiTimer = 1.8 + Math.random() * 2.2;
      }
    } else {
      this.hamsterPose = 'idle';
      this.hamster.triggerCheekPuff(0);
      this.aiTimer -= dt;
      if (this.aiTimer <= 0 && !this.isPettingDrag && !this.isPullSqueezeDrag) {
        this.chooseNextAutonomousActivity();
      }
    }

    // Abort a climb if the current activity stopped steering mid-scramble
    if (this.climbBox && !this.steeredThisFrame) {
      this.climbBox = null;
      this.hamsterPos.y = 0;
    }
    this.steeredThisFrame = false;
    this.hamster.root.position.copy(this.hamsterPos);
    this.hamster.root.rotation.y = this.hamsterYaw;
    const wheelRpm = this.aiState === 'auto_wheel' ? 0.65 : 0;
    this.hamster.update(dt, this.hamsterPose, moveSpeed, wheelRpm);
  }

  private navPath: PathPoint[] = [];
  private navReachable = true;
  private navBlocker: WorldAabb | null = null;
  private navKey = '';
  private navAge = 0;
  private navAabbs: WorldAabb[] | null = null;
  private climbBox: WorldAabb | null = null;
  private steeredThisFrame = false;

  /** Tallest prop the hamster can scramble over when completely walled in. */
  private static readonly MAX_CLIMB_HEIGHT = 1.0;

  private refreshNavPath(ignoreInstanceId: string | null, force = false): void {
    const key = `${this.aiTarget.x.toFixed(1)},${this.aiTarget.z.toFixed(1)},${ignoreInstanceId ?? ''}`;
    if (
      !force &&
      key === this.navKey &&
      this.navAabbs === this.propAabbs &&
      this.navAge < 1.5
    ) {
      return;
    }
    const res = findPath(
      { x: this.hamsterPos.x, z: this.hamsterPos.z },
      { x: this.aiTarget.x, z: this.aiTarget.z },
      this.propAabbs,
      { radius: GAME_HITBOX_SPECS.hamsterRadius + 0.02, ignoreInstanceId }
    );
    this.navKey = key;
    this.navAabbs = this.propAabbs;
    this.navAge = 0;
    this.navPath = res.points;
    this.navReachable = res.reachable;
    this.navBlocker = res.blocker;
  }

  /** Picks the low solid prop to scramble over when no walkable route exists. */
  private pickClimbBox(ignoreInstanceId: string | null): WorldAabb | null {
    let box = this.navBlocker;
    if (!box || box.maxY > HamsterRoomEngine.MAX_CLIMB_HEIGHT) {
      // Fall back to the nearest climbable solid prop toward the target
      let best = Infinity;
      box = null;
      for (const b of this.propAabbs) {
        if (!b.solid || b.instanceId === ignoreInstanceId) continue;
        if (b.maxY > HamsterRoomEngine.MAX_CLIMB_HEIGHT) continue;
        const d = Math.hypot(b.centerX - this.hamsterPos.x, b.centerZ - this.hamsterPos.z);
        if (d < best) {
          best = d;
          box = b;
        }
      }
    }
    return box;
  }

  private updateTreatStuckCheck(
    dt: number,
    targetKey: string,
    targetX: number,
    targetZ: number
  ): boolean {
    const dist = Math.hypot(targetX - this.hamsterPos.x, targetZ - this.hamsterPos.z);
    if (targetKey !== this.treatLastTargetKey) {
      this.treatLastTargetKey = targetKey;
      this.treatLastProgressDist = dist;
      this.treatStuckTimer = 0;
      return false;
    }
    if (dist < this.treatLastProgressDist - 0.08) {
      this.treatLastProgressDist = dist;
      this.treatStuckTimer = 0;
      return false;
    }
    if (!this.climbBox && !this.navReachable && !this.pickClimbBox(null)) {
      this.treatStuckTimer += dt * 3.5;
    } else if (this.navPath.length <= 1) {
      this.treatStuckTimer += dt;
    } else {
      this.treatStuckTimer += dt * 0.25;
    }
    return this.treatStuckTimer >= 2.0;
  }

  private steerTowardTarget(
    dt: number,
    speed: number,
    ignoreInstanceId: string | null = null
  ): boolean {
    this.steeredThisFrame = true;
    this.navAge += dt;
    _v2.subVectors(this.aiTarget, this.hamsterPos);
    _v2.y = 0;
    const dist = _v2.length();
    const radius = GAME_HITBOX_SPECS.hamsterRadius;

    // ---- Active climb: walk straight over the chosen prop ----
    let climbing = this.climbBox;
    if (climbing) {
      const pad = radius + 0.06;
      const inside =
        this.hamsterPos.x > climbing.minX - pad &&
        this.hamsterPos.x < climbing.maxX + pad &&
        this.hamsterPos.z > climbing.minZ - pad &&
        this.hamsterPos.z < climbing.maxZ + pad;
      const goalY = inside ? climbing.maxY : 0;
      this.hamsterPos.y += (goalY - this.hamsterPos.y) * (1 - Math.exp(-10 * dt));
      if (!inside && this.hamsterPos.y < 0.03) {
        this.hamsterPos.y = 0;
        this.climbBox = null;
        climbing = null;
        this.refreshNavPath(ignoreInstanceId, true);
      }
    }

    if (dist < 0.14 && !climbing) return true;

    if (!climbing) {
      this.refreshNavPath(ignoreInstanceId);
      if (!this.navReachable) {
        const box = this.pickClimbBox(ignoreInstanceId);
        if (box && box.maxY <= HamsterRoomEngine.MAX_CLIMB_HEIGHT) {
          this.climbBox = box;
          climbing = box;
        }
      }
    }

    // Choose where to head: the next waypoint, or straight at the target while climbing.
    let hx = this.aiTarget.x;
    let hz = this.aiTarget.z;
    if (!climbing && this.navReachable) {
      while (
        this.navPath.length > 1 &&
        Math.hypot(this.navPath[0].x - this.hamsterPos.x, this.navPath[0].z - this.hamsterPos.z) < 0.16
      ) {
        this.navPath.shift();
      }
      if (this.navPath.length > 0) {
        hx = this.navPath[0].x;
        hz = this.navPath[0].z;
      }
    }
    _v2.set(hx - this.hamsterPos.x, 0, hz - this.hamsterPos.z);
    const legDist = _v2.length();
    if (legDist < 1e-4) return dist < 0.14;

    const desiredYaw = Math.atan2(_v2.x, _v2.z);
    let deltaYaw = desiredYaw - this.hamsterYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.hamsterYaw += deltaYaw * (1 - Math.exp(-9 * dt));

    const step = Math.min(legDist, speed * (climbing ? 0.7 : 1) * dt);
    _v3.copy(this.hamsterPos).addScaledVector(_v2.normalize(), step);

    // Resolve floor movement against solid prop hitboxes (the climbed prop is passable)
    const colliders = climbing
      ? this.propAabbs.filter((b) => b.instanceId !== climbing!.instanceId)
      : this.propAabbs;
    const resolved = resolveCircleVsAabbs(_v3.x, _v3.z, radius, colliders, { ignoreInstanceId });
    _v3.x = resolved.x;
    _v3.z = resolved.z;

    this.clampToRoom(_v3);
    const y = this.hamsterPos.y;
    this.hamsterPos.copy(_v3);
    this.hamsterPos.y = y;
    return false;
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.scene.remove(p.mesh);
        p.mesh.visible = false;
        this.particles.splice(i, 1);
        if (this.particlePool.length < 64) {
          this.particlePool.push(p);
        } else {
          p.mat.dispose();
        }
        continue;
      }
      if (p.kind === 'crumb') {
        p.vel.y -= 5.2 * dt;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.quaternion.copy(this.camera.quaternion);
      const t = p.age / p.maxAge;
      const fade = 1 - t;
      p.mat.opacity = fade;
      p.mesh.scale.setScalar(p.startScale * (0.65 + Math.sin(t * Math.PI) * 0.55));
    }
  }

  private updateCameraFollow(dt: number): void {
    if (this.cameraMode === 'hamster' && !this.isPettingDrag && !this.isPullSqueezeDrag) {
      this.camGoalTarget.set(this.hamsterPos.x, 0.36, this.hamsterPos.z);
      this.controls.target.lerp(this.camGoalTarget, 1 - Math.exp(-5 * dt));
    } else if (this.aiState === 'wheel_game' && this.wheelWipeoutPhase === 'thrown') {
      this.camGoalTarget.set(this.hamsterPos.x, Math.max(0.28, this.hamsterPos.y + 0.2), this.hamsterPos.z);
      this.controls.target.lerp(this.camGoalTarget, 1 - Math.exp(-6.5 * dt));
    }

    if (this.cameraTransitionActive) {
      const k = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(this.camGoalPos, k);
      this.controls.target.lerp(this.camGoalTarget, k);
      if (
        this.camera.position.distanceToSquared(this.camGoalPos) < 0.002 &&
        this.controls.target.distanceToSquared(this.camGoalTarget) < 0.002
      ) {
        this.cameraTransitionActive = false;
      }
    }
    this.controls.update();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateLongPress(dt: number): void {
    const lp = this.longPressTarget;
    if (!lp) return;
    const heldMs = performance.now() - lp.startedAt;

    if (lp.role === 'water' && heldMs >= 260) {
      lp.fired = true;
      if (this.waterTankLevel < 100) {
        this.waterTankLevel = Math.min(100, this.waterTankLevel + 48 * dt);
        this.syncWaterTankMesh();
        this.waterFillSoundTimer -= dt;
        if (this.waterFillSoundTimer <= 0) {
          this.waterFillSoundTimer = 0.22;
          cozyAudio.playWaterSip();
          const water = this.findPlacedByRole('water');
          if (water) {
            const p = water.build.group.position;
            this.spawnParticles(p.x, 0.72, p.z + 0.04, 'drop', 2);
          }
        }
        this.callbacks.onWaterTankLevelChanged?.(Math.round(this.waterTankLevel), true);
      }
    } else if (lp.role === 'food' && heldMs >= 260) {
      lp.fired = true;
      if (this.foodBowlLevel < 100) {
        this.foodBowlLevel = Math.min(100, this.foodBowlLevel + 48 * dt);
        this.syncFoodBowlMesh();
        this.foodFillSoundTimer -= dt;
        if (this.foodFillSoundTimer <= 0) {
          this.foodFillSoundTimer = 0.22;
          cozyAudio.playWoodTap(1.35);
          const bowl = this.findPlacedByRole('food');
          if (bowl) {
            const p = bowl.build.group.position;
            this.spawnParticles(p.x, 0.34, p.z, 'crumb', 2);
          }
        }
        this.callbacks.onFoodBowlLevelChanged?.(Math.round(this.foodBowlLevel), true);
      }
    } else if (lp.role === 'bed' && heldMs >= 260) {
      if (!lp.fired && this.storedHouseFood.length > 0 && !this.bedStashAlerted) {
        const bed = this.findPlacedByRole('bed');
        if (bed) {
          this.bedStashAlerted = true;
          this.triggerMeerkatAlert(bed.build.group.position, 2.1);
        }
      }
      lp.fired = true;
      if (this.bedDirtiness > 0) {
        const prevBucket = Math.floor(this.bedDirtiness / 12);
        this.bedDirtiness = Math.max(0, this.bedDirtiness - 55 * dt);
        const nextBucket = Math.floor(this.bedDirtiness / 12);
        if (prevBucket !== nextBucket || this.bedDirtiness <= 0) {
          this.rebuildBedDirtVisuals();
        }
        this.bedCleanSoundTimer -= dt;
        if (this.bedCleanSoundTimer <= 0) {
          this.bedCleanSoundTimer = 0.24;
          cozyAudio.playWoodTap(1.65);
          const bed = this.findPlacedByRole('bed');
          if (bed) {
            const p = bed.build.group.position;
            this.spawnParticles(p.x, 0.42, p.z, 'sparkle', 3);
          }
        }
        if (this.bedDirtiness <= 0) {
          cozyAudio.playHappyChirp(2);
        }
        this.callbacks.onBedDirtinessChanged?.(Math.round(this.bedDirtiness), true);
      }
    } else if (lp.role === 'sand_bath' && heldMs >= 260) {
      lp.fired = true;
      if (this.sandBathDirtiness > 0) {
        this.sandBathDirtiness = Math.max(0, this.sandBathDirtiness - 60 * dt);
        this.syncSandBathMesh();
        this.sandSiftSoundTimer -= dt;
        if (this.sandSiftSoundTimer <= 0) {
          this.sandSiftSoundTimer = 0.22;
          cozyAudio.playSandRoll();
          const bath = this.findPlacedByRole('sand_bath');
          if (bath) {
            const p = bath.build.group.position;
            this.spawnParticles(p.x, 0.34, p.z, 'sparkle', 3);
          }
        }
        if (this.sandBathDirtiness <= 0) {
          cozyAudio.playHappyChirp(2);
        }
        this.callbacks.onSandBathDirtinessChanged?.(Math.round(this.sandBathDirtiness), true);
      }
    } else if (lp.role === 'lamp' && heldMs >= 420 && !lp.fired) {
      lp.fired = true;
      const obj = this.placedMap.get(lp.instanceId);
      if (obj) {
        const curStep = obj.data.lampIntensityStep ?? 2;
        const nextStep = ((curStep + 1) % 3) as 0 | 1 | 2;
        obj.data = { ...obj.data, lampOn: true, lampIntensityStep: nextStep };
        cozyAudio.playWoodTap(1.25 + nextStep * 0.2);
        this.callbacks.onLampUpdated?.(lp.instanceId, true, nextStep, true);
      }
    } else if (lp.role === 'floor_food' && heldMs >= 260 && !lp.fired) {
      lp.fired = true;
      const item = this.ignoredFloorFood.find((f) => f.id === lp.instanceId);
      if (item) {
        this.spawnParticles(item.x, 0.2, item.z, 'sparkle', 5);
        cozyAudio.playWoodTap(1.65);
        cozyAudio.playHappyChirp(1);
        if (this.activeFloorFoodId === item.id) {
          this.activeFloorFoodId = null;
          if (this.aiState === 'to_floor_food' || this.aiState === 'eating_floor_food') {
            this.aiState = 'idle';
            this.aiTimer = 1.2;
          }
        }
        this.callbacks.onCleanedFloorFood?.(item.id, item.treatId);
      }
    }
  }

  private updateBedDirtParticles(dt: number): void {
    if (this.bedDirtiness <= 70) return;
    const bed = this.findPlacedByRole('bed');
    if (!bed) return;
    this.bedStinkTimer -= dt;
    if (this.bedStinkTimer <= 0) {
      this.bedStinkTimer = 1.1;
      const p = bed.build.group.position;
      this.spawnParticles(p.x, 0.42, p.z, 'crumb', 1);
    }
  }

  private emitWaterTankOverlay(): void {
    if (!this.callbacks.onWaterTankOverlay) return;
    const now = performance.now();
    if (now - this.lastWaterOverlayEmit < 65) return;
    this.lastWaterOverlayEmit = now;

    const water = this.findPlacedByRole('water');
    const level = Math.round(this.waterTankLevel);
    if (!water || this.interactionMode === 'hug' || this.interactionMode === 'wheel_game') {
      const key = `0|0|0|${level}|0`;
      if (key !== this.lastWaterOverlayKey) {
        this.lastWaterOverlayKey = key;
        this.callbacks.onWaterTankOverlay({
          visible: false,
          x: 0,
          y: 0,
          level,
          filling: false,
        });
      }
      return;
    }

    const p = water.build.group.position;
    _v1.set(p.x + 0.34, 0.62, p.z + 0.04);
    _v1.project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const sx = Math.round((_v1.x * 0.5 + 0.5) * w);
    const sy = Math.round((-_v1.y * 0.5 + 0.5) * h);
    const visible = _v1.z < 1 && sx > 16 && sx < w - 16 && sy > 16 && sy < h - 16;
    const filling = Boolean(this.longPressTarget?.role === 'water' && this.longPressTarget.fired);
    const key = `${visible ? 1 : 0}|${sx}|${sy}|${level}|${filling ? 1 : 0}`;
    if (key !== this.lastWaterOverlayKey) {
      this.lastWaterOverlayKey = key;
      this.callbacks.onWaterTankOverlay({
        visible,
        x: sx,
        y: sy,
        level,
        filling,
      });
    }
  }

  private emitFoodBowlOverlay(): void {
    if (!this.callbacks.onFoodBowlOverlay) return;
    const now = performance.now();
    if (now - this.lastFoodOverlayEmit < 65) return;
    this.lastFoodOverlayEmit = now;

    const bowl = this.findPlacedByRole('food');
    const level = Math.round(this.foodBowlLevel);
    if (!bowl || this.interactionMode === 'hug' || this.interactionMode === 'wheel_game') {
      const key = `0|0|0|${level}|0`;
      if (key !== this.lastFoodOverlayKey) {
        this.lastFoodOverlayKey = key;
        this.callbacks.onFoodBowlOverlay({
          visible: false,
          x: 0,
          y: 0,
          level,
          filling: false,
        });
      }
      return;
    }

    const p = bowl.build.group.position;
    _v1.set(p.x + 0.32, 0.34, p.z + 0.04);
    _v1.project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const sx = Math.round((_v1.x * 0.5 + 0.5) * w);
    const sy = Math.round((-_v1.y * 0.5 + 0.5) * h);
    const visible = _v1.z < 1 && sx > 16 && sx < w - 16 && sy > 16 && sy < h - 16;
    const filling = Boolean(this.longPressTarget?.role === 'food' && this.longPressTarget.fired);
    const key = `${visible ? 1 : 0}|${sx}|${sy}|${level}|${filling ? 1 : 0}`;
    if (key !== this.lastFoodOverlayKey) {
      this.lastFoodOverlayKey = key;
      this.callbacks.onFoodBowlOverlay({
        visible,
        x: sx,
        y: sy,
        level,
        filling,
      });
    }
  }

  private emitBedOverlay(): void {
    if (!this.callbacks.onBedOverlay) return;
    const now = performance.now();
    if (now - this.lastBedOverlayEmit < 65) return;
    this.lastBedOverlayEmit = now;

    const bed = this.findPlacedByRole('bed');
    const cleaning = Boolean(this.longPressTarget?.role === 'bed' && this.longPressTarget.fired);
    const dirtiness = Math.round(this.bedDirtiness);
    if (
      !bed ||
      this.interactionMode === 'hug' ||
      this.interactionMode === 'wheel_game' ||
      (this.bedDirtiness < 20 && !cleaning)
    ) {
      const key = `0|0|0|${dirtiness}|0`;
      if (key !== this.lastBedOverlayKey) {
        this.lastBedOverlayKey = key;
        this.callbacks.onBedOverlay({
          visible: false,
          x: 0,
          y: 0,
          dirtiness,
          cleaning: false,
        });
      }
      return;
    }

    const p = bed.build.group.position;
    _v1.set(p.x + 0.42, 0.58, p.z + 0.08);
    _v1.project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const sx = Math.round((_v1.x * 0.5 + 0.5) * w);
    const sy = Math.round((-_v1.y * 0.5 + 0.5) * h);
    const visible = _v1.z < 1 && sx > 16 && sx < w - 16 && sy > 16 && sy < h - 16;
    const key = `${visible ? 1 : 0}|${sx}|${sy}|${dirtiness}|${cleaning ? 1 : 0}`;
    if (key !== this.lastBedOverlayKey) {
      this.lastBedOverlayKey = key;
      this.callbacks.onBedOverlay({
        visible,
        x: sx,
        y: sy,
        dirtiness,
        cleaning,
      });
    }
  }

  private emitSandBathOverlay(): void {
    if (!this.callbacks.onSandBathOverlay) return;
    const now = performance.now();
    if (now - this.lastSandBathOverlayEmit < 65) return;
    this.lastSandBathOverlayEmit = now;

    const bath = this.findPlacedByRole('sand_bath');
    const sifting = Boolean(this.longPressTarget?.role === 'sand_bath' && this.longPressTarget.fired);
    const dirtiness = Math.round(this.sandBathDirtiness);
    if (
      !bath ||
      this.interactionMode === 'hug' ||
      this.interactionMode === 'wheel_game' ||
      (this.sandBathDirtiness < 20 && !sifting)
    ) {
      const key = `0|0|0|${dirtiness}|0`;
      if (key !== this.lastSandBathOverlayKey) {
        this.lastSandBathOverlayKey = key;
        this.callbacks.onSandBathOverlay({
          visible: false,
          x: 0,
          y: 0,
          dirtiness,
          sifting: false,
        });
      }
      return;
    }

    const p = bath.build.group.position;
    _v1.set(p.x + 0.36, 0.42, p.z + 0.06);
    _v1.project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const sx = Math.round((_v1.x * 0.5 + 0.5) * w);
    const sy = Math.round((-_v1.y * 0.5 + 0.5) * h);
    const visible = _v1.z < 1 && sx > 16 && sx < w - 16 && sy > 16 && sy < h - 16;
    const key = `${visible ? 1 : 0}|${sx}|${sy}|${dirtiness}|${sifting ? 1 : 0}`;
    if (key !== this.lastSandBathOverlayKey) {
      this.lastSandBathOverlayKey = key;
      this.callbacks.onSandBathOverlay({
        visible,
        x: sx,
        y: sy,
        dirtiness,
        sifting,
      });
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    if (typeof document !== 'undefined' && document.hidden) {
      this.clock.getDelta();
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }

    const nowMs = performance.now();
    const targetFps = this.qualityProfile.targetFps;
    if (targetFps > 0 && this.lastRenderTimeMs > 0) {
      const minFrameMs = 1000 / targetFps;
      if (nowMs - this.lastRenderTimeMs < minFrameMs * 0.92) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderTimeMs = nowMs;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.08);

    if (this.graphicsQuality === 'auto') {
      const downgraded = this.fpsMonitor.recordFrame(rawDt);
      if (downgraded) {
        this.applyQualityTier(downgraded, true);
      }
    }

    this.updateLongPress(dt);
    this.updateDayNightCycle(dt);
    this.updatePhysicsTreats(dt);
    this.updateScatterMorsels(dt);
    this.updateInteractiveToys(dt);
    this.updateAmbulanceSequence(dt);
    this.updateGymScene(dt, this.clock.elapsedTime);
    this.updateHamsterAI(dt);
    this.updateBedDirtParticles(dt);
    this.updateFloorTapRings(dt);
    this.updateParticles(dt);
    this.updateCameraFollow(dt);
    this.emitWaterTankOverlay();
    this.emitFoodBowlOverlay();
    this.emitBedOverlay();
    this.emitSandBathOverlay();

    if (this.qualityProfile.shadowsEnabled && this.qualityProfile.shadowUpdateInterval > 1) {
      this.shadowFrameCounter += 1;
      if (this.shadowFrameCounter >= this.qualityProfile.shadowUpdateInterval) {
        this.shadowFrameCounter = 0;
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private disposeObject3D(root: THREE.Object3D): void {
    root.userData.disposed = true;
    const textureProps = [
      'map',
      'alphaMap',
      'bumpMap',
      'normalMap',
      'roughnessMap',
      'metalnessMap',
      'emissiveMap',
    ] as const;

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (!mesh.geometry.userData?.sharedAsset) {
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const rec = m as unknown as Record<string, unknown>;
          for (const prop of textureProps) {
            const tex = rec[prop];
            if (tex instanceof THREE.Texture && tex !== this.shadowTex && !tex.userData?.sharedAsset) {
              tex.dispose();
            }
          }
          m.dispose();
        });
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    cozyAudio.stopVinylMusic();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerup', this.onPointerUp);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
      this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }

    this.controls?.dispose();
    this.hamster?.dispose();
    if (this.ambulance) {
      this.disposeObject3D(this.ambulance.root);
      this.ambulance = null;
    }
    this.roomShell?.dispose();
    this.shadowTex?.dispose();
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.heartGeo?.dispose();
    this.crumbGeo?.dispose();
    this.dropGeo?.dispose();
    this.tapRingGeo?.dispose();

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    this.particles = [];
    for (const p of this.particlePool) {
      p.mat.dispose();
    }
    this.particlePool = [];

    this.clearHugTreat();
    this.clearScatterMorsels();
    for (const r of this.floorTapRings) {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    }
    this.floorTapRings = [];
    this.clearForageArena();
    this.clearGymGhost();
    for (const entry of this.gymPieceMap.values()) {
      this.disposeObject3D(entry.build.group);
    }
    this.gymPieceMap.clear();
    this.clearGroupChildren(this.gymSupportsGroup);
    this.clearGroupChildren(this.gymPortRingsGroup);
    this.clearGroupChildren(this.gymGridGroup);
    this.clearGroupChildren(this.houseStashGroup);
    this.clearGroupChildren(this.ignoredFoodGroup);
    this.clearGroupChildren(this.bedDirtGroup);
    for (const entry of this.placedMap.values()) {
      this.disposeObject3D(entry.build.group);
    }
    this.placedMap.clear();
    this.placedByRole.clear();
    this.placedHitBoxes = [];

    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
    }
  }
}
