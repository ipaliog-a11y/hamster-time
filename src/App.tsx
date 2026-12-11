/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionDock } from './components/ActionDock';
import { AdoptionModal } from './components/AdoptionModal';
import { DecorateBar } from './components/DecorateBar';
import { DoctorCareModal } from './components/DoctorCareModal';
import { ForageMiniGameHud } from './components/ForageMiniGameHud';
import { GymBuilderHud } from './components/GymBuilderHud';
import { GymTracksModal } from './components/GymTracksModal';
import { HugModeHud } from './components/HugModeHud';
import { BagTab, InventoryDrawer } from './components/InventoryDrawer';
import {
  CapturedPhotoState,
  MomentsJournalModal,
  PolaroidPreviewModal,
} from './components/MomentsModal';
import { RoomTravelModal } from './components/RoomTravelModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopDrawer } from './components/ShopDrawer';
import { SideLightingControls } from './components/SideLightingControls';
import { StatusHud } from './components/StatusHud';
import { WheelMiniGameHud } from './components/WheelMiniGameHud';
import { cozyAudio } from './game/audio';
import {
  GYM_GRID_Y,
  GYM_MAX_SAVED_TRACKS,
  GYM_PIECES_BY_ID,
  canPlaceGymPiece,
  solveGymTrack,
} from './game/gymTrack';
import {
  HAMSTER_MOMENTS,
  HAMSTER_MOMENTS_BY_ID,
  detectActiveMoments,
  unlockMoments,
} from './game/moments';
import {
  BED_DIRTY_HAPPINESS_THRESHOLD,
  CATALOG_BY_ID,
  CATALOG_ITEMS,
  applyPetInteraction,
  calculateForageCoins,
  calculateNextBedDirtiness,
  calculateTickHappinessDelta,
  calculateVitalDecayForDayDelta,
  calculateWheelCoins,
  getItemVariant,
  pruneExpiredFloorFood,
} from './game/catalog';
import { ROOM_SPECS, advanceRoomProgress, travelToRoom } from './game/rooms';
import {
  advanceNeglectDays,
  applyDoctorRecovery,
  applySicknessOnset,
  completeAmbulanceDeparture,
} from './game/sickness';
import { loadGameSave, resetGameSave, saveGameData } from './game/storage';
import {
  BedOverlayState,
  CameraMode,
  CatalogItem,
  DayDurationMinutes,
  FloatingToast,
  FoodBowlOverlayState,
  ForageGameState,
  GameSaveData,
  GraphicsQualitySetting,
  GymPieceId,
  GymRunState,
  GymTrackPiece,
  HamsterBreedId,
  InteractionMode,
  PlacedItem,
  SavedGymTrack,
  QualityTier,
  RoomId,
  SandBathOverlayState,
  TimeMode,
  WaterTankOverlayState,
  WheelGameState,
} from './game/types';
import { HamsterRoomEngine } from './three/roomScene';

const WHEEL_GAME_DURATION = 18;
const FORAGE_GAME_DURATION = 25;

const INITIAL_WHEEL_STATE: WheelGameState = {
  active: false,
  timeLeft: WHEEL_GAME_DURATION,
  duration: WHEEL_GAME_DURATION,
  speed: 0,
  distanceMeters: 0,
  sweetSpotHits: 0,
  overspeedPhase: 'none',
  wipedOut: false,
  finished: false,
  coinsEarned: 0,
};

const INITIAL_FORAGE_STATE: ForageGameState = {
  active: false,
  timeLeft: FORAGE_GAME_DURATION,
  duration: FORAGE_GAME_DURATION,
  carrying: 0,
  maxCarry: 5,
  carriedPoints: 0,
  bankedScore: 0,
  treatsCollected: 0,
  goldenCollected: 0,
  finished: false,
  coinsEarned: 0,
};

export default function App() {
  const [save, setSave] = useState<GameSaveData>(() => loadGameSave());
  const [isSleeping, setIsSleeping] = useState(false);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('care');
  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'shop' | 'inventory' | 'settings' | 'rooms'
  >('none');
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedPhotoState | null>(null);
  const [momentsOpen, setMomentsOpen] = useState(false);
  const [photoFlash, setPhotoFlash] = useState(false);
  const [justUnlockedRoom, setJustUnlockedRoom] = useState<RoomId | null>(null);
  const [inventoryInitialTab, setInventoryInitialTab] = useState<BagTab>('treats');
  const [cameraMode, setCameraMode] = useState<CameraMode>('room');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [activeQualityTier, setActiveQualityTier] = useState<QualityTier>('high');
  const [detectedQualityTier, setDetectedQualityTier] = useState<QualityTier>('high');
  const [waterOverlay, setWaterOverlay] = useState<WaterTankOverlayState>({
    visible: false,
    x: 0,
    y: 0,
    level: save.waterTankLevel,
    filling: false,
  });
  const [foodOverlay, setFoodOverlay] = useState<FoodBowlOverlayState>({
    visible: false,
    x: 0,
    y: 0,
    level: save.foodBowlLevel,
    filling: false,
  });
  const [bedOverlay, setBedOverlay] = useState<BedOverlayState>({
    visible: false,
    x: 0,
    y: 0,
    dirtiness: save.bedDirtiness,
    cleaning: false,
  });
  const [sandBathOverlay, setSandBathOverlay] = useState<SandBathOverlayState>({
    visible: false,
    x: 0,
    y: 0,
    dirtiness: save.sandBathDirtiness,
    sifting: false,
  });

  // Decorate mode state
  const [placingItemId, setPlacingItemId] = useState<string | null>(null);
  const [placingRotation, setPlacingRotation] = useState<0 | 90 | 180 | 270>(0);
  const [placingVariantId, setPlacingVariantId] = useState<string | undefined>(undefined);
  const [selectedPlaced, setSelectedPlaced] = useState<PlacedItem | null>(null);

  // Wheel & Seed Rush mini-game state
  const [wheelGame, setWheelGame] = useState<WheelGameState>(INITIAL_WHEEL_STATE);
  const [forageGame, setForageGame] = useState<ForageGameState>(INITIAL_FORAGE_STATE);

  // Subtle floating toast feedback
  const [toast, setToast] = useState<FloatingToast | null>(null);
  const toastTimerRef = useRef<number>(0);

  // Gym 3D Track Builder & Runner state
  const [gymBuildLayer, setGymBuildLayer] = useState(0);
  const [gymPlacingPieceId, setGymPlacingPieceId] = useState<GymPieceId | null>(null);
  const [gymPlacingRotation, setGymPlacingRotation] = useState<0 | 90 | 180 | 270>(0);
  const [gymSelectedPieceId, setGymSelectedPieceId] = useState<string | null>(null);
  const [gymHoverInfo, setGymHoverInfo] = useState<{
    x: number;
    y: number;
    z: number;
    valid: boolean;
    snapped: boolean;
  } | null>(null);
  const [gymTracksModalOpen, setGymTracksModalOpen] = useState(false);
  const [gymRunState, setGymRunState] = useState<GymRunState>({
    active: false,
    elapsedSec: 0,
    progress: 0,
    activeEffect: 'none',
    finished: false,
    coinsEarned: 0,
    isNewBest: false,
  });

  const gymSolveResult = useMemo(
    () => solveGymTrack(save.gymActiveTrack),
    [save.gymActiveTrack]
  );

  // Stable refs for 3D engine lifecycle
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HamsterRoomEngine | null>(null);
  const petCoinCounterRef = useRef(0);
  const overPetCounterRef = useRef(0);
  const wheelOverspeedMeterRef = useRef(0);
  const saveRef = useRef(save);
  saveRef.current = save;
  const isSleepingRef = useRef(isSleeping);
  isSleepingRef.current = isSleeping;
  const wheelGameRef = useRef(wheelGame);
  wheelGameRef.current = wheelGame;
  const forageGameRef = useRef(forageGame);
  forageGameRef.current = forageGame;
  const lastSavedAtRef = useRef(0);

  const showToast = useCallback((text: string, tone: FloatingToast['tone'] = 'amber') => {
    window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    cozyAudio.setMuted(save.muted);
  }, [save.muted]);

  // Promptly persist meaningful non-stat changes (purchases, placement, settings)
  useEffect(() => {
    const t = window.setTimeout(() => {
      saveGameData(saveRef.current);
      lastSavedAtRef.current = Date.now();
    }, 350);
    return () => window.clearTimeout(t);
  }, [
    save.adopted,
    save.breed,
    save.name,
    save.coins,
    save.petStreak,
    save.bestWheelDistance,
    save.bestForageScore,
    save.dayDurationMinutes,
    save.waterTankLevel,
    save.foodBowlLevel,
    save.bedDirtiness,
    save.storedHouseFood,
    save.ignoredFloorFood,
    save.doctorVisits,
    save.sicknessPhase,
    save.sickReason,
    save.doctorReturnAtMs,
    save.activeWallpaper,
    save.activeFloor,
    save.activeWallArt,
    save.timeMode,
    save.lighting,
    save.autoCare,
    save.muted,
    save.inventory,
    save.ownedWallpapers,
    save.ownedFloors,
    save.ownedWallArt,
    save.placedItems,
    save.currentRoom,
    save.unlockedRooms,
    save.daysInNewestRoom,
    save.roomLayouts,
    save.gymActiveTrack,
    save.gymSavedTracks,
    save.gymActiveSavedTrackId,
  ]);

  // Throttle passive 500ms stat ticks to at most once every 5s, plus flush on page hide/unload
  useEffect(() => {
    const elapsed = Date.now() - lastSavedAtRef.current;
    const wait = elapsed >= 5000 ? 0 : 5000 - elapsed;
    const t = window.setTimeout(() => {
      saveGameData(saveRef.current);
      lastSavedAtRef.current = Date.now();
    }, wait);
    return () => window.clearTimeout(t);
  }, [save.stats]);

  useEffect(() => {
    const flushSave = () => {
      saveGameData(saveRef.current);
      lastSavedAtRef.current = Date.now();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushSave();
    };
    window.addEventListener('beforeunload', flushSave);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushSave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Mount isolated Three.js engine ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initial = saveRef.current;
    const engine = new HamsterRoomEngine(
      mount,
      initial.breed,
      initial.activeWallpaper,
      initial.placedItems,
      {
        onPetted: () => {
          if (isSleepingRef.current) return;
          const outcome = applyPetInteraction(
            saveRef.current.stats,
            petCoinCounterRef.current,
            saveRef.current.autoCare
          );
          petCoinCounterRef.current = outcome.nextPetCoinCounter;
          setSave((prev) => ({
            ...prev,
            coins: prev.coins + outcome.coinsEarned,
            petStreak: prev.petStreak + 1,
            stats: outcome.nextStats,
          }));
          if (outcome.wasOverPetted) {
            overPetCounterRef.current += 1;
            if (overPetCounterRef.current === 1 || overPetCounterRef.current % 5 === 0) {
              showToast(
                `${saveRef.current.name} is at 100% happiness — extra pets reduce energy!`,
                'sky'
              );
            }
          } else {
            overPetCounterRef.current = 0;
            if (outcome.coinsEarned > 0) {
              cozyAudio.playCoinChime(false);
              showToast('+3 Sunflower Coins from happy petting!', 'amber');
            }
          }
        },
        onSleepPetStirred: (count, needed) => {
          showToast(
            `${saveRef.current.name} stirred in their sleep... (${count}/${needed})`,
            'sky'
          );
        },
        onWokeFromPetting: () => {
          showToast(`${saveRef.current.name} woke up!`, 'amber');
        },
        onToyTapped: (itemId, tapCount, needed, startedPlaying, sleeping) => {
          const item = CATALOG_BY_ID[itemId];
          const toyName = item?.name ?? 'toy';
          if (sleeping) {
            showToast(
              `${saveRef.current.name} is asleep — pet 3 times to wake them up!`,
              'sky'
            );
            return;
          }
          if (startedPlaying) {
            showToast(
              `${saveRef.current.name} took interest in the ${toyName}!`,
              'sage'
            );
          }
        },
        onToyPlayed: (itemId) => {
          const item = CATALOG_BY_ID[itemId];
          setSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              happiness: Math.min(100, prev.stats.happiness + 10),
            },
          }));
          showToast(
            `${saveRef.current.name} is happily playing with the ${item?.name ?? 'toy'}!`,
            'sage'
          );
        },
        onWheelGameTap: () => {
          handleWheelSprintTapRef.current();
        },
        onTreatEaten: (treatId) => {
          const isAuto = saveRef.current.autoCare;
          const item = CATALOG_BY_ID[treatId];
          const hungerBoost = item?.hungerBoost ?? 18;
          const joyBoost = item?.happinessBoost ?? 10;
          const thirstBoost = item?.thirstBoost ?? 0;
          const coinsGain = isAuto ? 0 : 4;
          setSave((prev) => ({
            ...prev,
            coins: prev.coins + coinsGain,
            stats: {
              ...prev.stats,
              hunger: Math.min(100, prev.stats.hunger + hungerBoost),
              happiness: Math.min(100, prev.stats.happiness + joyBoost),
              thirst: Math.min(100, prev.stats.thirst + thirstBoost),
            },
          }));
          if (coinsGain > 0) cozyAudio.playCoinChime(false);
          showToast(
            coinsGain > 0
              ? `${saveRef.current.name} loved the ${item?.name ?? 'treat'}! +${coinsGain} coins`
              : `${saveRef.current.name} enjoyed the ${item?.name ?? 'treat'}!`,
            'sage'
          );
        },
        onScatterComplete: (treatId) => {
          const isAuto = saveRef.current.autoCare;
          const item = CATALOG_BY_ID[treatId];
          const hungerBoost = (item?.hungerBoost ?? 18) + 6;
          const joyBoost = (item?.happinessBoost ?? 10) + 8;
          const thirstBoost = item?.thirstBoost ?? 0;
          const coinsGain = isAuto ? 0 : 5;
          setSave((prev) => ({
            ...prev,
            coins: prev.coins + coinsGain,
            stats: {
              ...prev.stats,
              hunger: Math.min(100, prev.stats.hunger + hungerBoost),
              happiness: Math.min(100, prev.stats.happiness + joyBoost),
              thirst: Math.min(100, prev.stats.thirst + thirstBoost),
            },
          }));
          if (coinsGain > 0) cozyAudio.playCoinChime(false);
          showToast(
            coinsGain > 0
              ? `${saveRef.current.name} sniffed out every ${item?.name ?? 'treat'} morsel! +${coinsGain} coins`
              : `${saveRef.current.name} sniffed out every ${item?.name ?? 'treat'} morsel!`,
            'sage'
          );
        },
        onBowlSnackEaten: () => {
          setSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              hunger: Math.min(100, prev.stats.hunger + 22),
              happiness: Math.min(100, prev.stats.happiness + 5),
            },
          }));
        },
        onDrankWater: () => {
          const coinsGain = saveRef.current.autoCare ? 0 : 2;
          setSave((prev) => ({
            ...prev,
            coins: prev.coins + coinsGain,
            stats: {
              ...prev.stats,
              thirst: Math.min(100, prev.stats.thirst + 34),
              happiness: Math.min(100, prev.stats.happiness + 4),
            },
          }));
          if (coinsGain > 0) {
            showToast(`${saveRef.current.name} is refreshed! +2 coins`, 'sky');
          }
        },
        onSleepChanged: (sleeping) => {
          isSleepingRef.current = sleeping;
          setIsSleeping(sleeping);
          if (sleeping && saveRef.current.bedDirtiness > BED_DIRTY_HAPPINESS_THRESHOLD) {
            showToast(
              `${saveRef.current.name}'s bed is dirty (${Math.round(saveRef.current.bedDirtiness)}%)! Long-press to clean.`,
              'berry'
            );
          }
        },
        onAutonomousWheelComplete: () => {
          setSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              sleepiness: Math.min(100, prev.stats.sleepiness + 5),
              thirst: Math.max(0, prev.stats.thirst - 3),
            },
          }));
        },
        onClickedWheel: () => {
          startWheelGameRef.current();
        },
        onLampUpdated: (instanceId, lampOn, intensityStep, isIntensityChange) => {
          setSave((prev) => ({
            ...prev,
            placedItems: prev.placedItems.map((p) =>
              p.instanceId === instanceId ? { ...p, lampOn, lampIntensityStep: intensityStep } : p
            ),
          }));
          if (isIntensityChange) {
            const label = intensityStep === 0 ? 'Low' : intensityStep === 1 ? 'Medium' : 'High';
            showToast(`Lamp brightness: ${label}`, 'amber');
          } else {
            showToast(lampOn ? 'Lamp switched on' : 'Lamp switched off', 'amber');
          }
        },
        onWaterTankLevelChanged: (level, filling) => {
          setSave((prev) =>
            Math.round(prev.waterTankLevel) === level ? prev : { ...prev, waterTankLevel: level }
          );
          if (!filling && level <= 0) {
            showToast('Water tank is empty! Long-press the tank to refill.', 'sky');
          }
        },
        onWaterTankOverlay: (overlay) => {
          setWaterOverlay(overlay);
        },
        onFoodBowlLevelChanged: (level, filling) => {
          setSave((prev) =>
            Math.round(prev.foodBowlLevel) === level ? prev : { ...prev, foodBowlLevel: level }
          );
          if (!filling && level <= 0) {
            showToast('Food bowl is empty! Long-press the bowl to refill.', 'amber');
          }
        },
        onFoodBowlOverlay: (overlay) => {
          setFoodOverlay(overlay);
        },
        onFoodBowlEmptyClick: () => {
          showToast('Food bowl is empty! Long-press the bowl to refill.', 'amber');
        },
        onBedDirtinessChanged: (dirtiness, cleaning) => {
          setSave((prev) =>
            Math.round(prev.bedDirtiness) === dirtiness ? prev : { ...prev, bedDirtiness: dirtiness }
          );
          if (!cleaning && dirtiness <= 0) {
            const hasStash = saveRef.current.storedHouseFood.length > 0;
            showToast(
              hasStash
                ? `Bed cleaned — ${saveRef.current.name}'s secret snack stash is safe!`
                : `${saveRef.current.name}'s bed is sparkling clean!`,
              'sage'
            );
          }
        },
        onBedOverlay: (overlay) => {
          setBedOverlay(overlay);
        },
        onSandBathDirtinessChanged: (dirtiness, sifting) => {
          setSave((prev) =>
            Math.round(prev.sandBathDirtiness) === dirtiness
              ? prev
              : { ...prev, sandBathDirtiness: dirtiness }
          );
          if (!sifting && dirtiness <= 0) {
            showToast('Sand bath sifted fresh & fluffy!', 'sage');
          }
        },
        onSandBathOverlay: (overlay) => {
          setSandBathOverlay(overlay);
        },
        onSandBathCompleted: () => {
          setSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              happiness: Math.min(100, prev.stats.happiness + 8),
            },
          }));
          showToast(`${saveRef.current.name} rolled in the sand bath! Coat looks extra fluffy.`, 'sage');
        },
        onDigBoxTreasure: (coins) => {
          if (saveRef.current.autoCare) return;
          setSave((prev) => ({ ...prev, coins: prev.coins + coins }));
          showToast(`${saveRef.current.name} unearthed +${coins} Sunflower Coins in the dig box!`, 'amber');
        },
        onVinylToggled: (playing) => {
          showToast(
            playing
              ? `Vinyl Hi-Fi spinning! ${saveRef.current.name} loves the lo-fi groove.`
              : 'Vinyl Hi-Fi paused.',
            'amber'
          );
        },
        onWheelOverspeedPhase: (phase) => {
          const prev = wheelGameRef.current;
          if (!prev.active || prev.finished) return;
          const nextState: WheelGameState = {
            ...prev,
            overspeedPhase: phase,
          };
          wheelGameRef.current = nextState;
          setWheelGame(nextState);
        },
        onWheelThrowComplete: () => {
          const prev = wheelGameRef.current;
          if (!prev.active || prev.finished) return;
          const coinsEarned = calculateWheelCoins(
            prev.distanceMeters,
            prev.sweetSpotHits,
            saveRef.current.autoCare
          );
          if (coinsEarned > 0) cozyAudio.playCoinChime(false);
          const finishedState: WheelGameState = {
            ...prev,
            speed: 0,
            wipedOut: true,
            finished: true,
            coinsEarned,
          };
          wheelGameRef.current = finishedState;
          setWheelGame(finishedState);
          setSave((s) => ({
            ...s,
            coins: s.coins + coinsEarned,
            bestWheelDistance: Math.max(s.bestWheelDistance, prev.distanceMeters),
            stats: {
              ...s.stats,
              happiness: Math.min(100, s.stats.happiness + 8),
              sleepiness: Math.min(100, s.stats.sleepiness + 12),
            },
          }));
        },
        onFoodStoredInHouse: (treatId) => {
          const item = CATALOG_BY_ID[treatId];
          const nextCount = Math.min(4, saveRef.current.storedHouseFood.length + 1);
          setSave((prev) => ({
            ...prev,
            storedHouseFood:
              prev.storedHouseFood.length >= 4
                ? prev.storedHouseFood
                : [...prev.storedHouseFood, { id: `stash_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, treatId }],
          }));
          showToast(
            `${saveRef.current.name} stashed ${item?.name ?? 'food'} in the house (${nextCount}/4)`,
            'sage'
          );
        },
        onFoodIgnoredOnFloor: (treatId, x, z) => {
          setSave((prev) => ({
            ...prev,
            ignoredFloorFood: [
              ...prev.ignoredFloorFood,
              {
                id: `ign_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                treatId,
                x,
                z,
                droppedAtDay: prev.playtimeDays,
              },
            ],
          }));
          showToast(
            `${saveRef.current.name} is full & house stash is full (4/4) — tap to call later or long-press to clean`,
            'amber'
          );
        },
        onAteFloorFood: (foodId, treatId) => {
          const item = CATALOG_BY_ID[treatId];
          const hungerBoost = item?.hungerBoost ?? 18;
          const happyBoost = item?.happinessBoost ?? 8;
          const thirstBoost = item?.thirstBoost ?? 0;
          setSave((prev) => {
            const exists = prev.ignoredFloorFood.some((f) => f.id === foodId);
            if (!exists) return prev;
            return {
              ...prev,
              ignoredFloorFood: prev.ignoredFloorFood.filter((f) => f.id !== foodId),
              stats: {
                ...prev.stats,
                hunger: Math.min(100, prev.stats.hunger + hungerBoost),
                happiness: Math.min(100, prev.stats.happiness + happyBoost),
                thirst: Math.min(100, prev.stats.thirst + thirstBoost),
              },
            };
          });
          showToast(
            `${saveRef.current.name} snacked on a leftover ${item?.name ?? 'treat'} from the floor!`,
            'sage'
          );
        },
        onFloorFoodStashed: (foodId, treatId) => {
          const item = CATALOG_BY_ID[treatId];
          const nextCount = Math.min(4, saveRef.current.storedHouseFood.length + 1);
          setSave((prev) => ({
            ...prev,
            ignoredFloorFood: prev.ignoredFloorFood.filter((f) => f.id !== foodId),
            storedHouseFood:
              prev.storedHouseFood.length >= 4
                ? prev.storedHouseFood
                : [
                    ...prev.storedHouseFood,
                    { id: `stash_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, treatId },
                  ],
          }));
          showToast(
            `${saveRef.current.name} stashed the leftover ${item?.name ?? 'treat'} in the house (${nextCount}/4)`,
            'sage'
          );
        },
        onCleanedFloorFood: (foodId, treatId) => {
          const item = CATALOG_BY_ID[treatId];
          setSave((prev) => ({
            ...prev,
            ignoredFloorFood: prev.ignoredFloorFood.filter((f) => f.id !== foodId),
          }));
          showToast(`Cleaned up leftover ${item?.name ?? 'food'} from the floor.`, 'sage');
        },
        onFloorFoodStillFull: () => {
          showToast(
            `${saveRef.current.name} is still full! Long-press leftover food to clean it up.`,
            'amber'
          );
        },
        onAteHouseStash: () => {
          setSave((prev) => {
            if (prev.storedHouseFood.length === 0) return prev;
            const [, ...rest] = prev.storedHouseFood;
            return {
              ...prev,
              storedHouseFood: rest,
              stats: {
                ...prev.stats,
                hunger: Math.min(100, prev.stats.hunger + 22),
                happiness: Math.min(100, prev.stats.happiness + 8),
              },
            };
          });
          showToast(`${saveRef.current.name} nibbled a stashed treat from the house!`, 'sage');
        },
        onForageCollected: (points, isGolden, carrying, maxCarry) => {
          const prev = forageGameRef.current;
          if (!prev.active || prev.finished) return;
          const next: ForageGameState = {
            ...prev,
            carrying,
            maxCarry,
            carriedPoints: prev.carriedPoints + points,
            treatsCollected: prev.treatsCollected + 1,
            goldenCollected: prev.goldenCollected + (isGolden ? 1 : 0),
          };
          forageGameRef.current = next;
          setForageGame(next);
          if (isGolden) {
            showToast(`Golden snack! +${points} pts in cheeks!`, 'amber');
          }
        },
        onForageBanked: (bankedPoints, count) => {
          const prev = forageGameRef.current;
          if (!prev.active || prev.finished) return;
          const next: ForageGameState = {
            ...prev,
            carrying: 0,
            carriedPoints: 0,
            bankedScore: prev.bankedScore + bankedPoints,
          };
          forageGameRef.current = next;
          setForageGame(next);
          showToast(`Stashed ${count} treat${count === 1 ? '' : 's'} for +${bankedPoints} pts!`, 'sage');
        },
        onGridPlaceCommit: (itemId, gridX, gridZ, rotation, movingInstanceId, variantId) => {
          setSave((prev) => {
            if (movingInstanceId) {
              return {
                ...prev,
                placedItems: prev.placedItems.map((p) =>
                  p.instanceId === movingInstanceId
                    ? { ...p, gridX, gridZ, rotation, variantId: variantId ?? p.variantId }
                    : p
                ),
              };
            }
            const nextQty = Math.max(0, (prev.inventory[itemId] ?? 1) - 1);
            const newPlaced: PlacedItem = {
              instanceId: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              itemId,
              gridX,
              gridZ,
              rotation,
              variantId,
            };
            return {
              ...prev,
              inventory: { ...prev.inventory, [itemId]: nextQty },
              placedItems: [...prev.placedItems, newPlaced],
            };
          });
          setPlacingItemId(null);
          setPlacingVariantId(undefined);
          setSelectedPlaced(null);
          const item = CATALOG_BY_ID[itemId];
          showToast(`Placed ${item?.name ?? 'item'} in room`, 'sage');
        },
        onSelectPlacedItem: (placed) => {
          setSelectedPlaced(placed);
        },
        onTimeOfDayLabel: () => {
          // Handled visually via sky light & room atmosphere
        },
        onAmbulanceDeparted: () => {
          setSave((prev) => completeAmbulanceDeparture(prev, Date.now()));
        },
        onWebGLFallback: () => {
          setWebglError(true);
        },
        onQualityTierChanged: (activeTier, detectedTier, autoDowngraded) => {
          setActiveQualityTier(activeTier);
          setDetectedQualityTier(detectedTier);
          if (autoDowngraded) {
            showToast(`Switched to ${activeTier} graphics for smoother FPS`, 'sage');
          }
        },
        onGymPiecePlaceCommit: (pieceId, x, y, z, rotation, movingId) => {
          const def = GYM_PIECES_BY_ID[pieceId];
          setSave((prev) => {
            const baseList = prev.gymActiveTrack.filter((p) => {
              if (movingId && p.id === movingId) return false;
              if (def.unique && p.pieceId === pieceId) return false;
              return true;
            });
            const newPiece: GymTrackPiece = {
              id: movingId ?? `gym_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              pieceId,
              x,
              y,
              z,
              rotation,
            };
            if (!canPlaceGymPiece(baseList, newPiece)) return prev;
            return {
              ...prev,
              gymActiveTrack: [...baseList, newPiece],
            };
          });
          if (movingId || def.unique) {
            setGymPlacingPieceId(null);
            setGymHoverInfo(null);
          }
        },
        onGymPieceSelect: (piece) => {
          setGymSelectedPieceId(piece?.id ?? null);
        },
        onGymHoverChange: (info) => {
          setGymHoverInfo(info);
        },
        onGymRunUpdate: (state) => {
          setGymRunState(state);
        },
        onGymRunFinished: (elapsedSec, baseRewardCoins) => {
          const cur = saveRef.current;
          const coinsEarned = cur.autoCare ? 0 : baseRewardCoins;
          let isNewBest = false;
          setSave((prev) => {
            let nextSaved = prev.gymSavedTracks;
            if (prev.gymActiveSavedTrackId) {
              nextSaved = prev.gymSavedTracks.map((t) => {
                if (t.id !== prev.gymActiveSavedTrackId) return t;
                if (t.bestTimeSec === undefined || elapsedSec < t.bestTimeSec) {
                  isNewBest = true;
                  return { ...t, bestTimeSec: elapsedSec };
                }
                return t;
              });
            }
            return {
              ...prev,
              coins: prev.coins + coinsEarned,
              stats: {
                ...prev.stats,
                happiness: Math.min(100, prev.stats.happiness + 12),
              },
              gymSavedTracks: nextSaved,
            };
          });
          setGymRunState({
            active: true,
            elapsedSec,
            progress: 1,
            activeEffect: 'none',
            finished: true,
            coinsEarned,
            isNewBest,
          });
        },
      },
      initial.activeFloor,
      initial.activeWallArt,
      initial.graphicsQuality,
      initial.currentRoom
    );

    engine.setTimeMode(initial.timeMode);
    engine.setDayDurationMinutes(initial.dayDurationMinutes);
    engine.setLightingSettings(initial.lighting);
    engine.setWaterTankLevel(initial.waterTankLevel);
    engine.setFoodBowlLevel(initial.foodBowlLevel);
    engine.setBedDirtiness(initial.bedDirtiness);
    engine.setSandBathDirtiness(initial.sandBathDirtiness);
    engine.syncFoodState(initial.storedHouseFood, initial.ignoredFloorFood);
    engine.updateStatsSnapshot(initial.stats, initial.autoCare);
    engine.setSicknessPhase(initial.sicknessPhase);
    engine.syncGymTrack(initial.gymActiveTrack);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  // Sync state slices into isolated Three.js engine
  useEffect(() => {
    engineRef.current?.setRoom(
      save.currentRoom,
      save.activeWallpaper,
      save.activeFloor,
      save.activeWallArt
    );
    if (save.currentRoom === 'gym') {
      setInteractionMode('gym_build');
      engineRef.current?.syncGymTrack(saveRef.current.gymActiveTrack);
    } else if (interactionMode === 'gym_build' || interactionMode === 'gym_run') {
      setGymPlacingPieceId(null);
      setGymSelectedPieceId(null);
      setGymHoverInfo(null);
      setGymRunState({
        active: false,
        elapsedSec: 0,
        progress: 0,
        activeEffect: 'none',
        finished: false,
        coinsEarned: 0,
        isNewBest: false,
      });
      setInteractionMode('care');
    }
  }, [save.currentRoom]);

  useEffect(() => {
    engineRef.current?.syncGymTrack(save.gymActiveTrack);
  }, [save.gymActiveTrack]);

  useEffect(() => {
    engineRef.current?.setGymBuildLayer(gymBuildLayer);
  }, [gymBuildLayer]);

  useEffect(() => {
    engineRef.current?.setBreed(save.breed);
  }, [save.breed]);

  useEffect(() => {
    engineRef.current?.setWallpaper(save.activeWallpaper);
  }, [save.activeWallpaper]);

  useEffect(() => {
    engineRef.current?.setFloor(save.activeFloor);
  }, [save.activeFloor]);

  useEffect(() => {
    engineRef.current?.setWallArt(save.activeWallArt);
  }, [save.activeWallArt]);

  useEffect(() => {
    engineRef.current?.syncPlacedItems(save.placedItems);
  }, [save.placedItems]);

  useEffect(() => {
    engineRef.current?.setTimeMode(save.timeMode);
  }, [save.timeMode]);

  useEffect(() => {
    engineRef.current?.setDayDurationMinutes(save.dayDurationMinutes);
  }, [save.dayDurationMinutes]);

  useEffect(() => {
    engineRef.current?.setLightingSettings(save.lighting);
  }, [save.lighting]);

  useEffect(() => {
    engineRef.current?.setGraphicsQuality(save.graphicsQuality);
  }, [save.graphicsQuality]);

  useEffect(() => {
    engineRef.current?.setWaterTankLevel(save.waterTankLevel);
  }, [save.waterTankLevel]);

  useEffect(() => {
    engineRef.current?.setFoodBowlLevel(save.foodBowlLevel);
  }, [save.foodBowlLevel]);

  useEffect(() => {
    engineRef.current?.setBedDirtiness(save.bedDirtiness);
  }, [save.bedDirtiness]);

  useEffect(() => {
    engineRef.current?.setSandBathDirtiness(save.sandBathDirtiness);
  }, [save.sandBathDirtiness]);

  useEffect(() => {
    engineRef.current?.syncFoodState(save.storedHouseFood, save.ignoredFloorFood);
  }, [save.storedHouseFood, save.ignoredFloorFood]);

  useEffect(() => {
    engineRef.current?.updateStatsSnapshot(save.stats, save.autoCare);
  }, [save.stats, save.autoCare]);

  useEffect(() => {
    if (save.sicknessPhase !== 'ambulance_pickup') {
      engineRef.current?.setSicknessPhase(save.sicknessPhase);
    }
    if (save.sicknessPhase !== 'none') {
      setActiveDrawer('none');
      setPlacingItemId(null);
      setSelectedPlaced(null);
      setInteractionMode('care');
      setCameraMode('room');
      wheelGameRef.current = INITIAL_WHEEL_STATE;
      setWheelGame(INITIAL_WHEEL_STATE);
      forageGameRef.current = INITIAL_FORAGE_STATE;
      setForageGame(INITIAL_FORAGE_STATE);
    }
  }, [save.sicknessPhase]);

  // Real-time condition bars, playtime day counter, bed dirtiness, 2-day neglect sickness & ignored food cleanup (every 500ms)
  useEffect(() => {
    if (!save.adopted) return;
    const interval = window.setInterval(() => {
      setSave((prev) => {
        if (prev.sicknessPhase !== 'none') return prev;

        const s = prev.stats;
        const sleeping = isSleeping;
        const inWheel = wheelGame.active && !wheelGame.finished;

        const dayDelta = 0.5 / (prev.dayDurationMinutes * 60);
        const nextPlaytimeDays = prev.playtimeDays + dayDelta;
        const nextIgnored = pruneExpiredFloorFood(prev.ignoredFloorFood, nextPlaytimeDays, 2);

        const vitalDecay = calculateVitalDecayForDayDelta(dayDelta);
        let nextHunger = Math.max(0, s.hunger - vitalDecay);
        let nextThirst = Math.max(0, s.thirst - vitalDecay);
        let nextSleepiness = sleeping
          ? Math.max(0, s.sleepiness - 1.35)
          : Math.min(100, s.sleepiness + (inWheel ? 0.45 : 0.12));

        // Bed / house gets dirty only while the hamster is using (sleeping in) it
        const hasBed = prev.placedItems.some(
          (p) => CATALOG_BY_ID[p.itemId]?.interactiveRole === 'bed'
        );
        let nextBedDirtiness = calculateNextBedDirtiness(prev.bedDirtiness, hasBed, sleeping);

        const needsLow = nextHunger < 25 || nextThirst < 25 || nextSleepiness > 82;
        const happinessDelta = calculateTickHappinessDelta(
          sleeping,
          needsLow,
          nextBedDirtiness
        );
        let nextHappiness = Math.max(0, Math.min(100, s.happiness + happinessDelta));

        // Auto Care Mode: smoothly maintains optimal cozy conditions while watching (0 coins earned)
        if (prev.autoCare) {
          if (nextHappiness < 92) nextHappiness = Math.min(96, nextHappiness + 0.45);
          if (nextHunger < 84) nextHunger = Math.min(92, nextHunger + 0.4);
          if (nextThirst < 84) nextThirst = Math.min(92, nextThirst + 0.4);
          if (!sleeping && nextSleepiness > 38) {
            nextSleepiness = Math.max(18, nextSleepiness - 0.35);
          }
          if (nextBedDirtiness > 25) {
            nextBedDirtiness = Math.max(0, nextBedDirtiness - 0.5);
          }
        }

        const nextStats = {
          happiness: nextHappiness,
          hunger: nextHunger,
          thirst: nextThirst,
          sleepiness: nextSleepiness,
        };

        const { nextNeglect, triggeredMetric } = advanceNeglectDays(
          prev.neglectZeroDays,
          nextStats,
          dayDelta
        );

        const roomProg = advanceRoomProgress(prev, dayDelta);
        if (roomProg.justUnlocked) {
          const unlockedSpec = ROOM_SPECS[roomProg.justUnlocked];
          window.setTimeout(() => {
            cozyAudio.playCoinChime(true);
            setJustUnlockedRoom(roomProg.justUnlocked);
            showToast(`${unlockedSpec.emoji} ${unlockedSpec.name} unlocked!`, 'sage');
          }, 0);
        }

        const updated: GameSaveData = {
          ...prev,
          playtimeDays: nextPlaytimeDays,
          unlockedRooms: roomProg.unlockedRooms,
          daysInNewestRoom: roomProg.daysInNewestRoom,
          bedDirtiness: nextBedDirtiness,
          ignoredFloorFood: nextIgnored,
          neglectZeroDays: nextNeglect,
          stats: nextStats,
        };

        if (triggeredMetric !== null) {
          cozyAudio.playSickWhimper();
          return applySicknessOnset(updated, triggeredMetric);
        }

        return updated;
      });
    }, 500);
    return () => window.clearInterval(interval);
  }, [save.adopted, isSleeping, wheelGame.active, wheelGame.finished, showToast]);

  const handleTravelRoom = useCallback(
    (target: RoomId) => {
      if (interactionMode === 'decorate') {
        setInteractionMode('care');
        setPlacingItemId(null);
        setPlacingVariantId(undefined);
        setSelectedPlaced(null);
      }
      setSave((prev) => travelToRoom(prev, target));
      setActiveDrawer('none');
      setJustUnlockedRoom(null);
      const spec = ROOM_SPECS[target];
      cozyAudio.playWoodTap(1.2);
      showToast(`Arrived in ${spec.emoji} ${spec.name}!`, 'sage');
    },
    [interactionMode, showToast]
  );

  // Wake automatically once completely rested
  useEffect(() => {
    if (isSleeping && save.stats.sleepiness <= 3) {
      engineRef.current?.commandToggleSleep();
      const bedTooDirty = save.bedDirtiness > BED_DIRTY_HAPPINESS_THRESHOLD;
      const coinsGain = save.autoCare || bedTooDirty ? 0 : 5;
      setSave((prev) => ({
        ...prev,
        coins: prev.coins + coinsGain,
        stats: {
          ...prev.stats,
          happiness: bedTooDirty
            ? prev.stats.happiness
            : Math.min(100, prev.stats.happiness + 8),
        },
      }));
      if (bedTooDirty) {
        showToast(`${save.name}'s bed is too dirty! Long-press it to clean.`, 'berry');
      } else if (coinsGain > 0) {
        cozyAudio.playCoinChime(false);
        showToast(`${save.name} woke up fully rested! +5 coins`, 'sage');
      }
    }
  }, [isSleeping, save.stats.sleepiness, save.bedDirtiness, save.name, save.autoCare, showToast]);

  // ==================== WHEEL MINI-GAME LOGIC ====================

  const startWheelGame = useCallback(() => {
    const entered = engineRef.current?.enterWheelGame();
    if (!entered) {
      showToast('Place a Cedar Exercise Wheel in your room to sprint!', 'berry');
      return;
    }
    setActiveDrawer('none');
    setPlacingItemId(null);
    setSelectedPlaced(null);
    setInteractionMode('wheel_game');
    wheelOverspeedMeterRef.current = 0;
    const nextWheelState: WheelGameState = {
      ...INITIAL_WHEEL_STATE,
      active: true,
      speed: 35,
    };
    wheelGameRef.current = nextWheelState;
    setWheelGame(nextWheelState);
    cozyAudio.playHappyChirp(2);
  }, [showToast]);

  const startWheelGameRef = useRef(startWheelGame);
  startWheelGameRef.current = startWheelGame;

  const handleWheelSprintTap = useCallback(() => {
    const prev = wheelGameRef.current;
    if (!prev.active || prev.finished || prev.overspeedPhase !== 'none') return;
    const nextSpeed = Math.min(100, prev.speed + 15);
    const inSweet = nextSpeed >= 52 && nextSpeed <= 88;
    const nextState: WheelGameState = {
      ...prev,
      speed: nextSpeed,
      sweetSpotHits: prev.sweetSpotHits + (inSweet ? 1 : 0),
    };
    wheelGameRef.current = nextState;
    cozyAudio.playWoodTap(inSweet ? 1.35 : 1.0);
    engineRef.current?.setWheelGameSpeed(nextSpeed);
    setWheelGame(nextState);
  }, []);

  const handleWheelSprintTapRef = useRef(handleWheelSprintTap);
  handleWheelSprintTapRef.current = handleWheelSprintTap;

  const handleExitWheelGame = useCallback(() => {
    engineRef.current?.exitWheelGame();
    wheelOverspeedMeterRef.current = 0;
    wheelGameRef.current = INITIAL_WHEEL_STATE;
    setWheelGame(INITIAL_WHEEL_STATE);
    setInteractionMode('care');
    setCameraMode('room');
  }, []);

  useEffect(() => {
    if (!wheelGame.active || wheelGame.finished) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const prev = wheelGameRef.current;
      if (!prev.active || prev.finished) return;

      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      // Once overspeed wipeout starts, let the 3D rolling + throw animation play out until onWheelThrowComplete
      if (prev.overspeedPhase !== 'none') {
        return;
      }

      const nextTime = Math.max(0, prev.timeLeft - dt);
      const decayedSpeed = Math.max(12, prev.speed - 28 * dt);
      const metersDelta = (decayedSpeed / 100) * 2.4 * dt;
      const nextDist = prev.distanceMeters + metersDelta;
      engineRef.current?.setWheelGameSpeed(decayedSpeed);

      // Overspeed check: sustaining speed in the red zone (> 88) causes the hamster to roll with the wheel and get thrown out!
      if (decayedSpeed > 88) {
        wheelOverspeedMeterRef.current += dt * (decayedSpeed >= 95 ? 2.2 : 1.15);
        if (wheelOverspeedMeterRef.current >= 1.0) {
          wheelOverspeedMeterRef.current = 0;
          const rollingState: WheelGameState = {
            ...prev,
            timeLeft: nextTime,
            speed: decayedSpeed,
            distanceMeters: nextDist,
            overspeedPhase: 'rolling',
          };
          wheelGameRef.current = rollingState;
          setWheelGame(rollingState);
          engineRef.current?.triggerWheelOverspeed();
          return;
        }
      } else {
        wheelOverspeedMeterRef.current = Math.max(0, wheelOverspeedMeterRef.current - dt * 1.4);
      }

      if (nextTime <= 0) {
        const coinsEarned = calculateWheelCoins(
          nextDist,
          prev.sweetSpotHits,
          saveRef.current.autoCare
        );
        if (coinsEarned > 0) cozyAudio.playCoinChime(true);
        else cozyAudio.playHappyChirp(3);

        const finishedState: WheelGameState = {
          ...prev,
          timeLeft: 0,
          speed: 0,
          distanceMeters: nextDist,
          finished: true,
          coinsEarned,
        };
        wheelGameRef.current = finishedState;
        setWheelGame(finishedState);
        setSave((s) => ({
          ...s,
          coins: s.coins + coinsEarned,
          bestWheelDistance: Math.max(s.bestWheelDistance, nextDist),
          stats: {
            ...s.stats,
            happiness: Math.min(100, s.stats.happiness + 18),
            sleepiness: Math.min(100, s.stats.sleepiness + 10),
          },
        }));
        return;
      }

      const nextState: WheelGameState = {
        ...prev,
        timeLeft: nextTime,
        speed: decayedSpeed,
        distanceMeters: nextDist,
      };
      wheelGameRef.current = nextState;
      setWheelGame(nextState);
    }, 33);
    return () => window.clearInterval(id);
  }, [wheelGame.active, wheelGame.finished]);

  // ==================== SEED RUSH (FORAGING) MINI-GAME LOGIC ====================

  const startForageGame = useCallback(() => {
    setActiveDrawer('none');
    setPlacingItemId(null);
    setSelectedPlaced(null);
    setInteractionMode('forage_game');
    const nextForage: ForageGameState = {
      ...INITIAL_FORAGE_STATE,
      active: true,
    };
    forageGameRef.current = nextForage;
    setForageGame(nextForage);
    engineRef.current?.enterForageGame();
    cozyAudio.playHappyChirp(2);
  }, []);

  const handleExitForageGame = useCallback(() => {
    engineRef.current?.exitForageGame();
    forageGameRef.current = INITIAL_FORAGE_STATE;
    setForageGame(INITIAL_FORAGE_STATE);
    setInteractionMode('care');
    setCameraMode('room');
  }, []);

  useEffect(() => {
    if (!forageGame.active || forageGame.finished) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const prev = forageGameRef.current;
      if (!prev.active || prev.finished) return;

      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      const nextTime = Math.max(0, prev.timeLeft - dt);
      if (nextTime <= 0) {
        // Fair cozy finish: auto-bank any remaining cheek treats at 0.5x
        const partialBonus = Math.round(prev.carriedPoints * 0.5);
        const finalScore = prev.bankedScore + partialBonus;
        const coinsEarned = calculateForageCoins(
          finalScore,
          prev.treatsCollected,
          saveRef.current.autoCare
        );
        if (coinsEarned > 0) cozyAudio.playCoinChime(true);
        else cozyAudio.playHappyChirp(3);

        const finishedState: ForageGameState = {
          ...prev,
          timeLeft: 0,
          carrying: 0,
          carriedPoints: 0,
          bankedScore: finalScore,
          finished: true,
          coinsEarned,
        };
        forageGameRef.current = finishedState;
        setForageGame(finishedState);
        setSave((s) => ({
          ...s,
          coins: s.coins + coinsEarned,
          bestForageScore: Math.max(s.bestForageScore, finalScore),
          stats: {
            ...s.stats,
            happiness: Math.min(100, s.stats.happiness + 15),
            hunger: Math.min(100, s.stats.hunger + 12),
            sleepiness: Math.min(100, s.stats.sleepiness + 6),
          },
        }));
        return;
      }

      const nextState: ForageGameState = {
        ...prev,
        timeLeft: nextTime,
      };
      forageGameRef.current = nextState;
      setForageGame(nextState);
    }, 50);
    return () => window.clearInterval(id);
  }, [forageGame.active, forageGame.finished]);

  // ==================== HANDLERS ====================

  const totalTreats = useMemo(
    () =>
      CATALOG_ITEMS.filter((i) => i.category === 'treat').reduce(
        (sum, i) => sum + (save.inventory[i.id] ?? 0),
        0
      ),
    [save.inventory]
  );

  const handleEnterHug = useCallback(() => {
    setActiveDrawer('none');
    setPlacingItemId(null);
    setSelectedPlaced(null);
    setInteractionMode('hug');
    setCameraMode('hug');
    engineRef.current?.enterHugMode();
  }, []);

  const handleExitHug = useCallback(() => {
    engineRef.current?.exitHugMode();
    setInteractionMode('care');
    setCameraMode('room');
  }, []);

  const handleFeedTreat = useCallback(
    (treatId: string) => {
      if ((saveRef.current.inventory[treatId] ?? 0) <= 0) {
        showToast('Out of that treat — visit the Shop to stock up!', 'berry');
        return;
      }
      setSave((prev) => ({
        ...prev,
        inventory: {
          ...prev.inventory,
          [treatId]: Math.max(0, (prev.inventory[treatId] ?? 0) - 1),
        },
      }));
      setActiveDrawer('none');
      engineRef.current?.tossTreat(treatId);
    },
    [showToast]
  );

  const handleQuickTreat = useCallback(() => {
    const ownedTreat = CATALOG_ITEMS.find(
      (i) => i.category === 'treat' && (saveRef.current.inventory[i.id] ?? 0) > 0
    );
    if (!ownedTreat) {
      setActiveDrawer('shop');
      showToast('Your treat jar is empty — pick up fresh treats in the Shop!', 'amber');
      return;
    }
    handleFeedTreat(ownedTreat.id);
  }, [handleFeedTreat, showToast]);

  const handleFeedTreatInHug = useCallback(
    (treatId: string) => {
      if ((saveRef.current.inventory[treatId] ?? 0) <= 0) {
        showToast('Out of that treat — visit the Shop to stock up!', 'berry');
        return;
      }
      const started = engineRef.current?.feedTreatInHug(treatId);
      if (!started) return;
      setSave((prev) => ({
        ...prev,
        inventory: {
          ...prev.inventory,
          [treatId]: Math.max(0, (prev.inventory[treatId] ?? 0) - 1),
        },
      }));
    },
    [showToast]
  );

  const handleScatterFeed = useCallback(() => {
    const ownedTreat = CATALOG_ITEMS.find(
      (i) => i.category === 'treat' && (saveRef.current.inventory[i.id] ?? 0) > 0
    );
    if (!ownedTreat) {
      setActiveDrawer('shop');
      showToast('No treats left to scatter — pick up free treats in the Shop!', 'amber');
      return;
    }
    const started = engineRef.current?.scatterFeed(ownedTreat.id);
    if (!started) {
      showToast(`${saveRef.current.name} is already sniffing out scattered morsels!`, 'amber');
      return;
    }
    setActiveDrawer('none');
    setSave((prev) => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        [ownedTreat.id]: Math.max(0, (prev.inventory[ownedTreat.id] ?? 0) - 1),
      },
    }));
    showToast(`Scattered ${ownedTreat.name} morsels for a scent hunt!`, 'sage');
  }, [showToast]);

  const handleBuyItem = useCallback(
    (item: CatalogItem) => {
      if (saveRef.current.coins < item.price) return;
      cozyAudio.playCoinChime(false);

      if (item.category === 'wallpaper') {
        setSave((prev) => ({
          ...prev,
          coins: prev.coins - item.price,
          ownedWallpapers: Array.from(new Set([...prev.ownedWallpapers, item.id])),
          activeWallpaper: item.id,
        }));
        showToast(`Applied new wallpaper: ${item.name}`, 'sage');
        return;
      }

      if (item.category === 'floor') {
        setSave((prev) => ({
          ...prev,
          coins: prev.coins - item.price,
          ownedFloors: Array.from(new Set([...prev.ownedFloors, item.id])),
          activeFloor: item.id,
        }));
        showToast(`Installed new floor: ${item.name}`, 'sage');
        return;
      }

      if (item.category === 'wall_art') {
        setSave((prev) => ({
          ...prev,
          coins: prev.coins - item.price,
          ownedWallArt: Array.from(new Set([...prev.ownedWallArt, item.id])),
          activeWallArt: item.id,
        }));
        showToast(`Hung new wall art: ${item.name}`, 'sage');
        return;
      }

      setSave((prev) => ({
        ...prev,
        coins: prev.coins - item.price,
        inventory: {
          ...prev.inventory,
          [item.id]: (prev.inventory[item.id] ?? 0) + 1,
        },
      }));
      showToast(`Bought ${item.name} — added to Bag`, 'amber');
    },
    [showToast]
  );

  const handlePlaceFromInventory = useCallback((itemId: string) => {
    const cat = CATALOG_BY_ID[itemId];
    const defaultVariant = cat ? getItemVariant(cat)?.id : undefined;
    setActiveDrawer('none');
    setSelectedPlaced(null);
    setInteractionMode('decorate');
    setPlacingItemId(itemId);
    setPlacingRotation(0);
    setPlacingVariantId(defaultVariant);
    engineRef.current?.startPlacingItem(itemId, 0, null, defaultVariant);
  }, []);

  const handleRotatePlacing = useCallback(() => {
    if (!engineRef.current) return;
    const next = engineRef.current.rotatePlacingItem();
    setPlacingRotation(next);
  }, []);

  const handleSelectVariant = useCallback(
    (variantId: string) => {
      cozyAudio.playWoodTap(1.22);
      if (placingItemId) {
        setPlacingVariantId(variantId);
        engineRef.current?.setPlacingVariant(variantId);
        return;
      }
      if (selectedPlaced) {
        setSave((prev) => ({
          ...prev,
          placedItems: prev.placedItems.map((p) =>
            p.instanceId === selectedPlaced.instanceId ? { ...p, variantId } : p
          ),
        }));
        setSelectedPlaced((prev) => (prev ? { ...prev, variantId } : null));
      }
    },
    [placingItemId, selectedPlaced]
  );

  const handleMoveSelected = useCallback(() => {
    if (!selectedPlaced) return;
    setPlacingItemId(selectedPlaced.itemId);
    setPlacingRotation(selectedPlaced.rotation);
    setPlacingVariantId(selectedPlaced.variantId);
    engineRef.current?.startPlacingItem(
      selectedPlaced.itemId,
      selectedPlaced.rotation,
      selectedPlaced.instanceId,
      selectedPlaced.variantId
    );
  }, [selectedPlaced]);

  const handleStoreSelected = useCallback(() => {
    if (!selectedPlaced) return;
    const cat = CATALOG_BY_ID[selectedPlaced.itemId];
    setSave((prev) => ({
      ...prev,
      placedItems: prev.placedItems.filter(
        (p) => p.instanceId !== selectedPlaced.instanceId
      ),
      inventory: {
        ...prev.inventory,
        [selectedPlaced.itemId]: (prev.inventory[selectedPlaced.itemId] ?? 0) + 1,
      },
    }));
    setSelectedPlaced(null);
    cozyAudio.playWoodTap(0.8);
    showToast(`Stored ${cat?.name ?? 'item'} back in Bag`, 'amber');
  }, [selectedPlaced, showToast]);

  const handleExitDecorate = useCallback(() => {
    engineRef.current?.cancelPlacing();
    engineRef.current?.setInteractionMode('care');
    setInteractionMode('care');
    setPlacingItemId(null);
    setPlacingVariantId(undefined);
    setSelectedPlaced(null);
  }, []);

  const handleToggleDecorate = useCallback(() => {
    if (interactionMode === 'decorate') {
      handleExitDecorate();
    } else {
      setActiveDrawer('none');
      setInteractionMode('decorate');
      engineRef.current?.setInteractionMode('decorate');
    }
  }, [interactionMode, handleExitDecorate]);

  const handleToggleAutoCare = useCallback(() => {
    const next = !saveRef.current.autoCare;
    setSave((prev) => ({ ...prev, autoCare: next }));
    showToast(
      next
        ? 'Auto Care enabled — optimal cozy care (no coins earned)'
        : 'Auto Care off — back to manual care & coin rewards',
      next ? 'sage' : 'amber'
    );
  }, [showToast]);

  const handleToggleCamera = useCallback(() => {
    setCameraMode((prev) => {
      const next: CameraMode = prev === 'room' ? 'hamster' : 'room';
      engineRef.current?.setCameraMode(next);
      return next;
    });
  }, []);

  const handleCycleTimeMode = useCallback(() => {
    const order: TimeMode[] = ['auto', 'morning', 'dusk', 'night'];
    const curIdx = order.indexOf(saveRef.current.timeMode);
    const nextMode = order[(curIdx + 1) % order.length];
    cozyAudio.playWoodTap(1.2);
    setSave((prev) => ({ ...prev, timeMode: nextMode }));
  }, []);

  const handleToggleCeilingLight = useCallback(() => {
    const nextOn = !saveRef.current.lighting.ceilingLightOn;
    cozyAudio.playWoodTap(nextOn ? 1.45 : 0.95);
    setSave((prev) => ({
      ...prev,
      lighting: { ...prev.lighting, ceilingLightOn: nextOn },
    }));
  }, []);

  const handleChangeDayDuration = useCallback((minutes: DayDurationMinutes) => {
    setSave((prev) => ({ ...prev, dayDurationMinutes: minutes }));
  }, []);

  const handleCallDoctor = useCallback(() => {
    setActiveDrawer('none');
    setPlacingItemId(null);
    setSelectedPlaced(null);
    setInteractionMode('care');
    setCameraMode('room');
    setSave((prev) => ({ ...prev, sicknessPhase: 'ambulance_pickup' }));
    engineRef.current?.startAmbulancePickup();
  }, []);

  const handleBringHomeFromDoctor = useCallback(() => {
    cozyAudio.playHappyChirp(3);
    setSave((prev) => applyDoctorRecovery(prev));
    showToast(`Welcome home, ${saveRef.current.name}! Keep those care bars above 0%.`, 'sage');
  }, [showToast]);

  const handleResetGame = useCallback(() => {
    engineRef.current?.exitHugMode();
    engineRef.current?.exitWheelGame();
    engineRef.current?.exitForageGame();
    engineRef.current?.cancelPlacing();
    engineRef.current?.setInteractionMode('care');
    engineRef.current?.setSicknessPhase('none');
    const fresh = resetGameSave();
    setSave(fresh);
    setIsSleeping(false);
    setInteractionMode('care');
    setActiveDrawer('none');
    setCameraMode('room');
    setPlacingItemId(null);
    setSelectedPlaced(null);
    wheelGameRef.current = INITIAL_WHEEL_STATE;
    setWheelGame(INITIAL_WHEEL_STATE);
    forageGameRef.current = INITIAL_FORAGE_STATE;
    setForageGame(INITIAL_FORAGE_STATE);
    showToast('Game reset — adopt your new hamster!', 'amber');
  }, [showToast]);

  // ==================== GYM TRACK BUILDER & RUNNER HANDLERS ====================

  const handleGymSelectPalettePiece = useCallback(
    (pieceId: GymPieceId | null) => {
      setGymPlacingPieceId(pieceId);
      setGymSelectedPieceId(null);
      if (!pieceId) setGymHoverInfo(null);
      engineRef.current?.startPlacingGymPiece(pieceId, gymPlacingRotation, null);
    },
    [gymPlacingRotation]
  );

  const handleGymRotate = useCallback(() => {
    const nextRot = engineRef.current?.rotatePlacingGymPiece();
    if (nextRot !== undefined) {
      setGymPlacingRotation(nextRot);
    } else {
      setGymPlacingRotation((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270);
    }
  }, []);

  const handleGymMoveSelected = useCallback(() => {
    if (!gymSelectedPieceId) return;
    const found = save.gymActiveTrack.find((p) => p.id === gymSelectedPieceId);
    if (!found) return;
    setGymBuildLayer(found.y);
    setGymPlacingPieceId(found.pieceId);
    setGymPlacingRotation(found.rotation);
    setGymSelectedPieceId(null);
    engineRef.current?.startPlacingGymPiece(found.pieceId, found.rotation, found.id);
  }, [gymSelectedPieceId, save.gymActiveTrack]);

  const handleGymRotateSelected = useCallback(() => {
    if (!gymSelectedPieceId) return;
    setSave((prev) => {
      const idx = prev.gymActiveTrack.findIndex((p) => p.id === gymSelectedPieceId);
      if (idx < 0) return prev;
      const piece = prev.gymActiveTrack[idx];
      const nextRot = ((piece.rotation + 90) % 360) as 0 | 90 | 180 | 270;
      const rotated: GymTrackPiece = { ...piece, rotation: nextRot };
      if (!canPlaceGymPiece(prev.gymActiveTrack, rotated, piece.id)) {
        showToast('Not enough room to rotate this piece here', 'berry');
        return prev;
      }
      cozyAudio.playWoodTap(1.25);
      const next = [...prev.gymActiveTrack];
      next[idx] = rotated;
      return { ...prev, gymActiveTrack: next };
    });
  }, [gymSelectedPieceId, showToast]);

  const handleGymDeleteSelected = useCallback(() => {
    if (!gymSelectedPieceId) return;
    cozyAudio.playWoodTap(0.8);
    setSave((prev) => ({
      ...prev,
      gymActiveTrack: prev.gymActiveTrack.filter((p) => p.id !== gymSelectedPieceId),
    }));
    setGymSelectedPieceId(null);
    engineRef.current?.selectGymPiece(null);
  }, [gymSelectedPieceId]);

  const handleGymStartRun = useCallback(() => {
    const solved = solveGymTrack(saveRef.current.gymActiveTrack);
    if (!solved.valid) {
      showToast(solved.reason ?? 'Connect Start to Finish first!', 'amber');
      return;
    }
    setGymPlacingPieceId(null);
    setGymSelectedPieceId(null);
    setGymHoverInfo(null);
    setInteractionMode('gym_run');
    engineRef.current?.startGymRun(solved.waypoints, solved.rewardCoins);
  }, [showToast]);

  const handleGymStopRun = useCallback(() => {
    engineRef.current?.stopGymRun();
    setInteractionMode('gym_build');
    setGymRunState({
      active: false,
      elapsedSec: 0,
      progress: 0,
      activeEffect: 'none',
      finished: false,
      coinsEarned: 0,
      isNewBest: false,
    });
  }, []);

  const handleGymSaveTrack = useCallback(
    (name: string, overwriteId?: string) => {
      const trimmed = name.trim().slice(0, 32);
      if (!trimmed) return;
      const piecesCopy = saveRef.current.gymActiveTrack.map((p) => ({ ...p }));
      if (overwriteId) {
        setSave((prev) => ({
          ...prev,
          gymSavedTracks: prev.gymSavedTracks.map((t) =>
            t.id === overwriteId
              ? { ...t, name: trimmed, pieces: piecesCopy, updatedAtMs: Date.now() }
              : t
          ),
          gymActiveSavedTrackId: overwriteId,
        }));
        cozyAudio.playCoinChime(false);
        showToast(`Updated track "${trimmed}"`, 'sage');
        return;
      }
      if (saveRef.current.gymSavedTracks.length >= GYM_MAX_SAVED_TRACKS) {
        showToast(`Saved track limit (${GYM_MAX_SAVED_TRACKS}) reached`, 'berry');
        return;
      }
      const newTrack: SavedGymTrack = {
        id: `track_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        pieces: piecesCopy,
        updatedAtMs: Date.now(),
      };
      setSave((prev) => ({
        ...prev,
        gymSavedTracks: [newTrack, ...prev.gymSavedTracks],
        gymActiveSavedTrackId: newTrack.id,
      }));
      cozyAudio.playCoinChime(false);
      showToast(`Saved track "${trimmed}"`, 'sage');
    },
    [showToast]
  );

  const handleGymLoadTrack = useCallback(
    (pieces: GymTrackPiece[], savedId: string | null, label: string) => {
      engineRef.current?.stopGymRun();
      setGymPlacingPieceId(null);
      setGymSelectedPieceId(null);
      setGymHoverInfo(null);
      setGymRunState({
        active: false,
        elapsedSec: 0,
        progress: 0,
        activeEffect: 'none',
        finished: false,
        coinsEarned: 0,
        isNewBest: false,
      });
      setSave((prev) => ({
        ...prev,
        gymActiveTrack: pieces.map((p) => ({ ...p })),
        gymActiveSavedTrackId: savedId,
      }));
      setGymTracksModalOpen(false);
      cozyAudio.playWoodTap(1.15);
      showToast(`Loaded "${label}"`, 'sage');
    },
    [showToast]
  );

  const handleGymDeleteTrack = useCallback(
    (id: string) => {
      setSave((prev) => ({
        ...prev,
        gymSavedTracks: prev.gymSavedTracks.filter((t) => t.id !== id),
        gymActiveSavedTrackId: prev.gymActiveSavedTrackId === id ? null : prev.gymActiveSavedTrackId,
      }));
      cozyAudio.playWoodTap(0.85);
      showToast('Deleted saved track', 'amber');
    },
    [showToast]
  );

  const handleGymClearTrack = useCallback(() => {
    setGymPlacingPieceId(null);
    setGymSelectedPieceId(null);
    setGymHoverInfo(null);
    engineRef.current?.startPlacingGymPiece(null);
    engineRef.current?.selectGymPiece(null);
    setSave((prev) => ({
      ...prev,
      gymActiveTrack: [],
      gymActiveSavedTrackId: null,
    }));
    cozyAudio.playWoodTap(0.8);
    showToast('Cleared Gym arena', 'amber');
  }, [showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (saveRef.current.currentRoom === 'gym') {
        if (e.key === 'r' || e.key === 'R') {
          if (gymPlacingPieceId) {
            handleGymRotate();
          } else if (gymSelectedPieceId) {
            handleGymRotateSelected();
          }
          return;
        }
        if (e.key === 'e' || e.key === 'E') {
          setGymBuildLayer((l) => Math.min(GYM_GRID_Y - 1, l + 1));
          return;
        }
        if (e.key === 'q' || e.key === 'Q') {
          setGymBuildLayer((l) => Math.max(0, l - 1));
          return;
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && gymSelectedPieceId) {
          e.preventDefault();
          handleGymDeleteSelected();
          return;
        }
        if (e.key === 'Escape') {
          if (gymTracksModalOpen) {
            setGymTracksModalOpen(false);
          } else if (activeDrawer !== 'none') {
            setActiveDrawer('none');
          } else if (gymRunState.active) {
            handleGymStopRun();
          } else if (gymPlacingPieceId) {
            handleGymSelectPalettePiece(null);
          } else if (gymSelectedPieceId) {
            setGymSelectedPieceId(null);
            engineRef.current?.selectGymPiece(null);
          }
          return;
        }
      }

      if (e.code === 'Space' && wheelGame.active && !wheelGame.finished) {
        e.preventDefault();
        handleWheelSprintTap();
      } else if (e.code === 'Space' && forageGame.active && !forageGame.finished) {
        e.preventDefault();
        engineRef.current?.commandForageNearest();
      } else if ((e.key === 'b' || e.key === 'B') && forageGame.active && !forageGame.finished) {
        engineRef.current?.commandForageBank();
      } else if (e.key === 'r' || e.key === 'R') {
        if (interactionMode === 'decorate' && placingItemId) {
          handleRotatePlacing();
        }
      } else if (e.key === 'h' || e.key === 'H') {
        if (
          saveRef.current.adopted &&
          !wheelGame.active &&
          !forageGame.active &&
          interactionMode !== 'hug'
        ) {
          setDockCollapsed((c) => !c);
        }
      } else if (e.key === 'Escape') {
        if (activeDrawer !== 'none') {
          setActiveDrawer('none');
        } else if (interactionMode === 'hug') {
          handleExitHug();
        } else if (placingItemId) {
          engineRef.current?.cancelPlacing();
          setPlacingItemId(null);
        } else if (interactionMode === 'decorate') {
          handleExitDecorate();
        } else if (wheelGame.active) {
          handleExitWheelGame();
        } else if (forageGame.active) {
          handleExitForageGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    wheelGame.active,
    wheelGame.finished,
    forageGame.active,
    forageGame.finished,
    interactionMode,
    placingItemId,
    activeDrawer,
    gymPlacingPieceId,
    gymSelectedPieceId,
    gymTracksModalOpen,
    gymRunState.active,
    handleWheelSprintTap,
    handleRotatePlacing,
    handleExitDecorate,
    handleExitWheelGame,
    handleExitForageGame,
    handleExitHug,
    handleGymRotate,
    handleGymRotateSelected,
    handleGymDeleteSelected,
    handleGymStopRun,
    handleGymSelectPalettePiece,
  ]);

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {/* Isolated Full-Bleed Three.js Viewport */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* Graceful WebGL Fallback */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#EAE5DC] p-6 text-center">
          <div className="max-w-md rounded-2xl bg-[#FAF7F2] border border-[#DFD5C8] p-6 shadow-lg">
            <h1 className="font-display text-2xl font-bold text-[#2C221E]">Nibbles &amp; Nook</h1>
            <p className="mt-2 text-sm text-[#6B5749]">
              WebGL 3D rendering is currently unavailable in this browser context. Please enable hardware acceleration or open in a WebGL-capable browser to visit your cozy hamster room.
            </p>
          </div>
        </div>
      )}

      {/* Adoption Overlay on First Visit */}
      {!save.adopted && !webglError && (
        <AdoptionModal
          selectedBreed={save.breed}
          initialName={save.name}
          onSelectBreed={(breed: HamsterBreedId) => {
            cozyAudio.playHappyChirp(1);
            setSave((prev) => ({ ...prev, breed }));
          }}
          onConfirmAdopt={(breed, name) => {
            cozyAudio.playCoinChime(true);
            setSave((prev) => ({ ...prev, breed, name, adopted: true }));
            showToast(`Welcome home, ${name}! Stroke their fur or try Hug Mode.`, 'amber');
          }}
        />
      )}

      {/* Active Game HUD */}
      {save.adopted && !webglError && (
        <>
          <StatusHud
            coins={save.coins}
            stats={save.stats}
            isSleeping={isSleeping}
            autoCare={save.autoCare}
            playtimeDays={save.playtimeDays}
            currentRoom={save.currentRoom}
            unlockedRooms={save.unlockedRooms}
            daysInNewestRoom={save.daysInNewestRoom}
            neglectZeroDays={save.sicknessPhase === 'none' ? save.neglectZeroDays : undefined}
            onOpenSettings={() => {
              if (save.sicknessPhase !== 'none') return;
              setActiveDrawer((d) => (d === 'settings' ? 'none' : 'settings'));
            }}
            onOpenRooms={() => {
              if (save.sicknessPhase !== 'none') return;
              setActiveDrawer((d) => (d === 'rooms' ? 'none' : 'rooms'));
            }}
          />

          {justUnlockedRoom && save.sicknessPhase === 'none' && (
            <div className="fixed top-16 sm:top-[68px] left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-2xl bg-[rgba(250,247,242,0.97)] border border-[#B9D5BF] shadow-[0_14px_36px_rgba(44,34,30,0.2)] flex items-center gap-3 text-xs text-[#2C221E]">
              <span className="font-semibold">
                {ROOM_SPECS[justUnlockedRoom].emoji} {ROOM_SPECS[justUnlockedRoom].name} unlocked! Go there now?
              </span>
              <button
                type="button"
                onClick={() => handleTravelRoom(justUnlockedRoom)}
                className="px-3 py-1 rounded-lg bg-[#4A7C59] hover:bg-[#3C6849] text-white font-semibold transition-colors whitespace-nowrap"
              >
                Go Now
              </button>
              <button
                type="button"
                onClick={() => setJustUnlockedRoom(null)}
                className="px-2 py-1 rounded-lg text-[#6A5648] hover:bg-[#EDE4D8] font-semibold transition-colors"
              >
                Later
              </button>
            </div>
          )}

          {/* Floating Water Tank Capacity Droplet % Indicator right beside the 3D tank */}
          {save.sicknessPhase === 'none' && waterOverlay.visible && (
            <div
              className={`fixed z-15 pointer-events-none -translate-y-1/2 flex items-center gap-1 px-2 py-1 rounded-full border shadow-sm transition-transform duration-100 ${
                waterOverlay.filling
                  ? 'scale-110 bg-[#E6F5FC] border-[#4A7FA7] text-[#275A80]'
                  : waterOverlay.level <= 20
                  ? 'bg-[#FDF0EE] border-[#D9847E] text-[#A83832]'
                  : 'bg-[rgba(250,247,242,0.92)] border-[#DFD5C8] text-[#356385]'
              }`}
              style={{ left: `${Math.round(waterOverlay.x)}px`, top: `${Math.round(waterOverlay.y)}px` }}
              aria-hidden="true"
            >
              <svg width="14" height="16" viewBox="0 0 14 16" className="shrink-0">
                <defs>
                  <clipPath id="water-drop-clip">
                    <path d="M7 1 C7 1 1.5 7.4 1.5 10.6 A5.5 5.5 0 0 0 12.5 10.6 C12.5 7.4 7 1 7 1 Z" />
                  </clipPath>
                </defs>
                <path
                  d="M7 1 C7 1 1.5 7.4 1.5 10.6 A5.5 5.5 0 0 0 12.5 10.6 C12.5 7.4 7 1 7 1 Z"
                  fill="#DCEBF2"
                  stroke="#4A7FA7"
                  strokeWidth="1.2"
                />
                <rect
                  x="0"
                  y={16 - (15 * Math.max(0, Math.min(100, waterOverlay.level))) / 100}
                  width="14"
                  height="16"
                  fill={waterOverlay.level <= 20 ? '#C4514B' : '#4A9BC7'}
                  clipPath="url(#water-drop-clip)"
                />
              </svg>
              <span className="font-mono-num text-[11px] font-bold leading-none">
                {waterOverlay.level}%
              </span>
            </div>
          )}

          {/* Floating Food Bowl Capacity % Indicator right beside the 3D food bowl */}
          {save.sicknessPhase === 'none' && foodOverlay.visible && (
            <div
              className={`fixed z-15 pointer-events-none -translate-y-1/2 flex items-center gap-1 px-2 py-1 rounded-full border shadow-sm transition-transform duration-100 ${
                foodOverlay.filling
                  ? 'scale-110 bg-[#FFF3DF] border-[#C97A2B] text-[#8C5216]'
                  : foodOverlay.level <= 20
                  ? 'bg-[#FDF0EE] border-[#D9847E] text-[#A83832]'
                  : 'bg-[rgba(250,247,242,0.92)] border-[#DFD5C8] text-[#7D5224]'
              }`}
              style={{ left: `${Math.round(foodOverlay.x)}px`, top: `${Math.round(foodOverlay.y)}px` }}
              aria-hidden="true"
            >
              <svg width="16" height="14" viewBox="0 0 16 14" className="shrink-0">
                <defs>
                  <clipPath id="food-bowl-clip">
                    <path d="M2 5.5 C2 2.5 5 1 8 1 C11 1 14 2.5 14 5.5 L12.5 12 C12.2 12.8 11.4 13 10.6 13 L5.4 13 C4.6 13 3.8 12.8 3.5 12 Z" />
                  </clipPath>
                </defs>
                <path
                  d="M2 5.5 C2 2.5 5 1 8 1 C11 1 14 2.5 14 5.5 L12.5 12 C12.2 12.8 11.4 13 10.6 13 L5.4 13 C4.6 13 3.8 12.8 3.5 12 Z"
                  fill="#F3E7D3"
                  stroke="#B5742E"
                  strokeWidth="1.2"
                />
                <rect
                  x="0"
                  y={14 - (13 * Math.max(0, Math.min(100, foodOverlay.level))) / 100}
                  width="16"
                  height="14"
                  fill={foodOverlay.level <= 20 ? '#C4514B' : '#D49A4A'}
                  clipPath="url(#food-bowl-clip)"
                />
              </svg>
              <span className="font-mono-num text-[11px] font-bold leading-none">
                {foodOverlay.level}%
              </span>
            </div>
          )}

          {/* Floating Bed / House Dirtiness % Indicator (long-press to clean) */}
          {save.sicknessPhase === 'none' && bedOverlay.visible && (
            <div
              className={`fixed z-15 pointer-events-none -translate-y-1/2 flex items-center gap-1 px-2 py-1 rounded-full border shadow-sm transition-transform duration-100 ${
                bedOverlay.cleaning
                  ? 'scale-110 bg-[#E8F6EC] border-[#4A7C59] text-[#2F5D3D]'
                  : bedOverlay.dirtiness > BED_DIRTY_HAPPINESS_THRESHOLD
                  ? 'bg-[#FDF0EE] border-[#C4514B] text-[#A83832]'
                  : 'bg-[rgba(250,247,242,0.92)] border-[#DFD5C8] text-[#6B5749]'
              }`}
              style={{ left: `${Math.round(bedOverlay.x)}px`, top: `${Math.round(bedOverlay.y)}px` }}
              aria-hidden="true"
            >
              <span className="text-[11px] leading-none">
                {bedOverlay.cleaning ? '✨' : '🧹'}
              </span>
              <span className="font-mono-num text-[11px] font-bold leading-none">
                {bedOverlay.cleaning && bedOverlay.dirtiness <= 0
                  ? 'Clean!'
                  : `${bedOverlay.dirtiness}% dirty`}
              </span>
            </div>
          )}

          {/* Floating Sand Bath Sift Indicator (long-press to sift fresh) */}
          {sandBathOverlay.visible && (
            <div
              className={`fixed z-15 pointer-events-none -translate-y-1/2 flex items-center gap-1 px-2 py-1 rounded-full border shadow-sm transition-transform duration-100 ${
                sandBathOverlay.sifting
                  ? 'scale-110 bg-[#E8F6EC] border-[#4A7C59] text-[#2F5D3D]'
                  : sandBathOverlay.dirtiness >= 70
                  ? 'bg-[#FFF3DF] border-[#C97A2B] text-[#8C5216]'
                  : 'bg-[rgba(250,247,242,0.92)] border-[#DFD5C8] text-[#6B5749]'
              }`}
              style={{ left: `${Math.round(sandBathOverlay.x)}px`, top: `${Math.round(sandBathOverlay.y)}px` }}
              aria-hidden="true"
            >
              <span className="text-[11px] leading-none">
                {sandBathOverlay.sifting ? '✨' : '🏖️'}
              </span>
              <span className="font-mono-num text-[11px] font-bold leading-none">
                {sandBathOverlay.sifting && sandBathOverlay.dirtiness <= 0
                  ? 'Fresh!'
                  : `${sandBathOverlay.dirtiness}% sifting`}
              </span>
            </div>
          )}

          {/* Side Icon-Only Window Sky Light Button + Ceiling Light Switch underneath */}
          {save.sicknessPhase === 'none' &&
            interactionMode !== 'hug' &&
            !wheelGame.active &&
            activeDrawer === 'none' && (
            <SideLightingControls
              timeMode={save.timeMode}
              ceilingLightOn={save.lighting.ceilingLightOn}
              onCycleTimeMode={handleCycleTimeMode}
              onToggleCeilingLight={handleToggleCeilingLight}
            />
          )}

          {/* Subtle Top-Center Feedback Toast */}
          {toast && save.sicknessPhase === 'none' && (
            <div
              key={toast.id}
              role="status"
              className="fixed top-[122px] sm:top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[min(310px,92vw)] xl:max-w-[460px] px-3.5 sm:px-4 py-2 rounded-xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_8px_22px_rgba(44,34,30,0.14)] text-xs font-semibold text-[#2C221E] text-center leading-snug"
            >
              {toast.text}
            </div>
          )}

          {/* Sickness Prompt, Ambulance Banner & Vet Waiting Room Card */}
          <DoctorCareModal
            hamsterName={save.name}
            phase={save.sicknessPhase}
            sickReason={save.sickReason}
            doctorVisits={save.doctorVisits}
            doctorReturnAtMs={save.doctorReturnAtMs}
            onCallDoctor={handleCallDoctor}
            onBringHome={handleBringHomeFromDoctor}
            onResetGame={handleResetGame}
          />

          {/* Decorate Grid Toolbar */}
          {save.sicknessPhase === 'none' && interactionMode === 'decorate' && activeDrawer === 'none' && (
            <DecorateBar
              placingItemId={placingItemId}
              placingRotation={placingRotation}
              placingVariantId={placingVariantId}
              selectedPlaced={selectedPlaced}
              onRotate={handleRotatePlacing}
              onSelectVariant={handleSelectVariant}
              onMoveSelected={handleMoveSelected}
              onStoreSelected={handleStoreSelected}
              onCancelPlacing={() => {
                engineRef.current?.cancelPlacing();
                setPlacingItemId(null);
                setPlacingVariantId(undefined);
              }}
              onOpenSurfaceTab={(tab) => {
                setInventoryInitialTab(tab);
                setActiveDrawer('inventory');
              }}
              onExitDecorate={handleExitDecorate}
            />
          )}

          {/* Settings Menu Modal */}
          {save.sicknessPhase === 'none' && activeDrawer === 'settings' && (
            <SettingsModal
              playtimeDays={save.playtimeDays}
              dayDurationMinutes={save.dayDurationMinutes}
              graphicsQuality={save.graphicsQuality}
              activeQualityTier={activeQualityTier}
              detectedQualityTier={detectedQualityTier}
              autoCare={save.autoCare}
              muted={save.muted}
              storedFoodCount={save.storedHouseFood.length}
              doctorVisits={save.doctorVisits}
              onChangeDayDuration={handleChangeDayDuration}
              onChangeGraphicsQuality={(quality: GraphicsQualitySetting) =>
                setSave((prev) => ({ ...prev, graphicsQuality: quality }))
              }
              onToggleAutoCare={handleToggleAutoCare}
              onToggleMute={() =>
                setSave((prev) => ({ ...prev, muted: !prev.muted }))
              }
              onResetGame={handleResetGame}
              onClose={() => setActiveDrawer('none')}
            />
          )}

          {/* Room Travel Modal */}
          {save.sicknessPhase === 'none' && activeDrawer === 'rooms' && (
            <RoomTravelModal
              currentRoom={save.currentRoom}
              unlockedRooms={save.unlockedRooms}
              daysInNewestRoom={save.daysInNewestRoom}
              onTravel={handleTravelRoom}
              onClose={() => setActiveDrawer('none')}
            />
          )}

          {/* Gym Tracks Save/Load Modal */}
          {save.sicknessPhase === 'none' && save.currentRoom === 'gym' && gymTracksModalOpen && (
            <GymTracksModal
              savedTracks={save.gymSavedTracks}
              activeSavedTrackId={save.gymActiveSavedTrackId}
              currentPieceCount={save.gymActiveTrack.length}
              onSaveTrack={handleGymSaveTrack}
              onLoadTrack={handleGymLoadTrack}
              onDeleteTrack={handleGymDeleteTrack}
              onClose={() => setGymTracksModalOpen(false)}
            />
          )}

          {/* Shop Drawer */}
          {save.sicknessPhase === 'none' && activeDrawer === 'shop' && (
            <ShopDrawer
              coins={save.coins}
              inventory={save.inventory}
              ownedWallpapers={save.ownedWallpapers}
              ownedFloors={save.ownedFloors}
              ownedWallArt={save.ownedWallArt}
              unlockedRooms={save.unlockedRooms}
              onBuyItem={handleBuyItem}
              onClose={() => setActiveDrawer('none')}
            />
          )}

          {/* Inventory Drawer */}
          {save.sicknessPhase === 'none' && activeDrawer === 'inventory' && (
            <InventoryDrawer
              initialTab={inventoryInitialTab}
              inventory={save.inventory}
              ownedWallpapers={save.ownedWallpapers}
              activeWallpaper={save.activeWallpaper}
              ownedFloors={save.ownedFloors}
              activeFloor={save.activeFloor}
              ownedWallArt={save.ownedWallArt}
              activeWallArt={save.activeWallArt}
              isOutdoorRoom={ROOM_SPECS[save.currentRoom].outdoor}
              onFeedTreat={handleFeedTreat}
              onPlaceItem={handlePlaceFromInventory}
              onSelectWallpaper={(wpId) => {
                cozyAudio.playWoodTap(1.15);
                setSave((prev) => ({ ...prev, activeWallpaper: wpId }));
                const wp = CATALOG_BY_ID[wpId];
                showToast(`Wallpaper changed to ${wp?.name ?? 'new style'}`, 'sage');
              }}
              onSelectFloor={(floorId) => {
                cozyAudio.playWoodTap(1.05);
                setSave((prev) => ({ ...prev, activeFloor: floorId }));
                const fl = CATALOG_BY_ID[floorId];
                showToast(`Floor changed to ${fl?.name ?? 'new style'}`, 'sage');
              }}
              onSelectWallArt={(artId) => {
                cozyAudio.playWoodTap(1.25);
                setSave((prev) => ({ ...prev, activeWallArt: artId }));
                const art = CATALOG_BY_ID[artId];
                showToast(`Wall art changed to ${art?.name ?? 'new print'}`, 'sage');
              }}
              onOpenShop={() => setActiveDrawer('shop')}
              onClose={() => setActiveDrawer('none')}
            />
          )}

          {/* Close-Up Hug Mode Bar, Gym 3D Builder HUD, Mini-Game Overlays, OR Collapsible Bottom Dock */}
          {save.sicknessPhase !== 'none' ? null : save.currentRoom === 'gym' ? (
            <GymBuilderHud
              hamsterName={save.name}
              pieceCount={save.gymActiveTrack.length}
              solveResult={gymSolveResult}
              buildLayer={gymBuildLayer}
              placingPieceId={gymPlacingPieceId}
              placingRotation={gymPlacingRotation}
              selectedPiece={
                save.gymActiveTrack.find((p) => p.id === gymSelectedPieceId) ?? null
              }
              hoverInfo={gymHoverInfo}
              runState={gymRunState}
              activeTrackName={
                save.gymSavedTracks.find((t) => t.id === save.gymActiveSavedTrackId)?.name ?? null
              }
              autoCare={save.autoCare}
              onChangeLayer={setGymBuildLayer}
              onSelectPalettePiece={handleGymSelectPalettePiece}
              onRotate={handleGymRotate}
              onMoveSelected={handleGymMoveSelected}
              onRotateSelected={handleGymRotateSelected}
              onDeleteSelected={handleGymDeleteSelected}
              onStartRun={handleGymStartRun}
              onStopRun={handleGymStopRun}
              onOpenTracks={() => setGymTracksModalOpen(true)}
              onClearTrack={handleGymClearTrack}
              onOpenRooms={() => setActiveDrawer('rooms')}
            />
          ) : interactionMode === 'hug' ? (
            <HugModeHud
              hamsterName={save.name}
              autoCare={save.autoCare}
              inventory={save.inventory}
              onFeedTreat={handleFeedTreatInHug}
              onTakePhoto={() => {
                const res = engineRef.current?.captureSnapshot();
                if (!res) return;
                cozyAudio.playCameraShutter();
                setPhotoFlash(true);
                window.setTimeout(() => setPhotoFlash(false), 180);

                const matchedIds = detectActiveMoments(res.snapshot);
                const matchedMoments = matchedIds
                  .map((id) => HAMSTER_MOMENTS_BY_ID[id])
                  .filter(Boolean);
                const cur = saveRef.current;
                const { nextUnlocked, newlyUnlocked, coinsEarned } = unlockMoments(
                  cur.unlockedMoments,
                  matchedIds,
                  cur.autoCare
                );
                if (newlyUnlocked.length > 0) {
                  setSave((prev) => ({
                    ...prev,
                    unlockedMoments: nextUnlocked,
                    coins: prev.coins + coinsEarned,
                  }));
                  cozyAudio.playCoinChime(true);
                  const names = newlyUnlocked.map((m) => m.title).join(', ');
                  showToast(
                    coinsEarned > 0
                      ? `New Moment: ${names}! +${coinsEarned} coins`
                      : `New Moment discovered: ${names}!`,
                    'amber'
                  );
                }
                setCapturedPhoto({
                  dataUrl: res.dataUrl,
                  hamsterName: cur.name,
                  matchedMoments,
                  newlyUnlocked,
                  coinsEarned,
                  capturedAtLabel: `Day ${Math.floor(cur.playtimeDays) + 1}`,
                });
              }}
              onTickle={() => engineRef.current?.triggerHugTickle()}
              onResetAngle={() => engineRef.current?.resetHugCamera()}
              onPutDown={handleExitHug}
            />
          ) : wheelGame.active ? (
            <WheelMiniGameHud
              hamsterName={save.name}
              game={wheelGame}
              bestDistance={save.bestWheelDistance}
              autoCare={save.autoCare}
              onSprintTap={handleWheelSprintTap}
              onPlayAgain={startWheelGame}
              onExit={handleExitWheelGame}
            />
          ) : forageGame.active ? (
            <ForageMiniGameHud
              hamsterName={save.name}
              game={forageGame}
              bestScore={save.bestForageScore}
              autoCare={save.autoCare}
              onNearestTreat={() => engineRef.current?.commandForageNearest()}
              onBankStash={() => engineRef.current?.commandForageBank()}
              onPlayAgain={startForageGame}
              onExit={handleExitForageGame}
            />
          ) : (
            <ActionDock
              collapsed={dockCollapsed}
              onToggleCollapse={() => setDockCollapsed((c) => !c)}
              interactionMode={interactionMode}
              activeDrawer={activeDrawer}
              autoCare={save.autoCare}
              totalTreats={totalTreats}
              unlockedMomentsCount={save.unlockedMoments.length}
              totalMomentsCount={HAMSTER_MOMENTS.length}
              cameraMode={cameraMode}
              muted={save.muted}
              onEnterHug={handleEnterHug}
              onQuickTreat={handleQuickTreat}
              onScatterFeed={handleScatterFeed}
              onStartForageGame={startForageGame}
              onToggleAutoCare={handleToggleAutoCare}
              onToggleDecorate={handleToggleDecorate}
              onToggleShop={() => {
                if (interactionMode === 'decorate') handleExitDecorate();
                setActiveDrawer((d) => (d === 'shop' ? 'none' : 'shop'));
              }}
              onToggleInventory={() => {
                setActiveDrawer((d) => (d === 'inventory' ? 'none' : 'inventory'));
              }}
              onTakePhoto={() => {
                const res = engineRef.current?.captureSnapshot();
                if (!res) return;
                cozyAudio.playCameraShutter();
                setPhotoFlash(true);
                window.setTimeout(() => setPhotoFlash(false), 180);

                const matchedIds = detectActiveMoments(res.snapshot);
                const matchedMoments = matchedIds
                  .map((id) => HAMSTER_MOMENTS_BY_ID[id])
                  .filter(Boolean);
                const cur = saveRef.current;
                const { nextUnlocked, newlyUnlocked, coinsEarned } = unlockMoments(
                  cur.unlockedMoments,
                  matchedIds,
                  cur.autoCare
                );
                if (newlyUnlocked.length > 0) {
                  setSave((prev) => ({
                    ...prev,
                    unlockedMoments: nextUnlocked,
                    coins: prev.coins + coinsEarned,
                  }));
                  cozyAudio.playCoinChime(true);
                  const names = newlyUnlocked.map((m) => m.title).join(', ');
                  showToast(
                    coinsEarned > 0
                      ? `New Moment: ${names}! +${coinsEarned} coins`
                      : `New Moment discovered: ${names}!`,
                    'amber'
                  );
                }
                setCapturedPhoto({
                  dataUrl: res.dataUrl,
                  hamsterName: cur.name,
                  matchedMoments,
                  newlyUnlocked,
                  coinsEarned,
                  capturedAtLabel: `Day ${Math.floor(cur.playtimeDays) + 1}`,
                });
              }}
              onOpenMoments={() => {
                setActiveDrawer('none');
                setMomentsOpen(true);
              }}
              onToggleRooms={() => {
                setActiveDrawer((d) => (d === 'rooms' ? 'none' : 'rooms'));
              }}
              onToggleCamera={handleToggleCamera}
              onToggleMute={() =>
                setSave((prev) => ({ ...prev, muted: !prev.muted }))
              }
            />
          )}

          {/* Brief Camera Shutter Flash */}
          {photoFlash && (
            <div
              className="fixed inset-0 z-50 bg-white/75 pointer-events-none transition-opacity duration-150"
              aria-hidden="true"
            />
          )}

          {/* Polaroid Snapshot Preview Modal */}
          {capturedPhoto && (
            <PolaroidPreviewModal
              photo={capturedPhoto}
              onClose={() => setCapturedPhoto(null)}
              onOpenJournal={() => {
                setCapturedPhoto(null);
                setMomentsOpen(true);
              }}
            />
          )}

          {/* Hamster Moments Discovery Journal Modal */}
          {momentsOpen && (
            <MomentsJournalModal
              hamsterName={save.name}
              unlockedMoments={save.unlockedMoments}
              onClose={() => setMomentsOpen(false)}
            />
          )}
        </>
      )}
    </div>
  );
}
