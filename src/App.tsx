/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionDock } from './components/ActionDock';
import { AdoptionModal } from './components/AdoptionModal';
import { DecorateBar } from './components/DecorateBar';
import { ForageMiniGameHud } from './components/ForageMiniGameHud';
import { HugModeHud } from './components/HugModeHud';
import { BagTab, InventoryDrawer } from './components/InventoryDrawer';
import { SettingsModal } from './components/SettingsModal';
import { ShopDrawer } from './components/ShopDrawer';
import { SideLightingControls } from './components/SideLightingControls';
import { StatusHud } from './components/StatusHud';
import { WheelMiniGameHud } from './components/WheelMiniGameHud';
import { cozyAudio } from './game/audio';
import {
  CATALOG_BY_ID,
  CATALOG_ITEMS,
  calculateForageCoins,
  calculateWheelCoins,
  getItemVariant,
  pruneExpiredFloorFood,
} from './game/catalog';
import { loadGameSave, resetGameSave, saveGameData } from './game/storage';
import {
  CameraMode,
  CatalogItem,
  DayDurationMinutes,
  FloatingToast,
  ForageGameState,
  GameSaveData,
  HamsterBreedId,
  InteractionMode,
  PlacedItem,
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
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'shop' | 'inventory' | 'settings'>('none');
  const [inventoryInitialTab, setInventoryInitialTab] = useState<BagTab>('treats');
  const [cameraMode, setCameraMode] = useState<CameraMode>('room');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [waterOverlay, setWaterOverlay] = useState<WaterTankOverlayState>({
    visible: false,
    x: 0,
    y: 0,
    level: save.waterTankLevel,
    filling: false,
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

  // Stable refs for 3D engine lifecycle
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HamsterRoomEngine | null>(null);
  const petCoinCounterRef = useRef(0);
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
    save.storedHouseFood,
    save.ignoredFloorFood,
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
          const isAuto = saveRef.current.autoCare;
          petCoinCounterRef.current += 1;
          const awardCoin = !isAuto && petCoinCounterRef.current % 3 === 0;
          setSave((prev) => ({
            ...prev,
            coins: prev.coins + (awardCoin ? 3 : 0),
            petStreak: prev.petStreak + 1,
            stats: {
              ...prev.stats,
              happiness: Math.min(100, prev.stats.happiness + 4.5),
            },
          }));
          if (awardCoin) {
            cozyAudio.playCoinChime(false);
            showToast('+3 Sunflower Coins from happy petting!', 'amber');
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
          } else {
            showToast(`Tapped ${toyName} (${tapCount}/${needed})`, 'amber');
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
            `${saveRef.current.name} is full & house stash is full (4/4) — extra food fades in 2 days`,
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
        onWebGLFallback: () => {
          setWebglError(true);
        },
      },
      initial.activeFloor,
      initial.activeWallArt
    );

    engine.setTimeMode(initial.timeMode);
    engine.setDayDurationMinutes(initial.dayDurationMinutes);
    engine.setLightingSettings(initial.lighting);
    engine.setWaterTankLevel(initial.waterTankLevel);
    engine.syncFoodState(initial.storedHouseFood, initial.ignoredFloorFood);
    engine.updateStatsSnapshot(initial.stats, initial.autoCare);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  // Sync state slices into isolated Three.js engine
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
    engineRef.current?.setWaterTankLevel(save.waterTankLevel);
  }, [save.waterTankLevel]);

  useEffect(() => {
    engineRef.current?.syncFoodState(save.storedHouseFood, save.ignoredFloorFood);
  }, [save.storedHouseFood, save.ignoredFloorFood]);

  useEffect(() => {
    engineRef.current?.updateStatsSnapshot(save.stats, save.autoCare);
  }, [save.stats, save.autoCare]);

  // Real-time condition bars, playtime day counter & 2-day ignored food cleanup (every 500ms)
  useEffect(() => {
    if (!save.adopted) return;
    const interval = window.setInterval(() => {
      setSave((prev) => {
        const s = prev.stats;
        const sleeping = isSleeping;
        const inWheel = wheelGame.active && !wheelGame.finished;

        const dayDelta = 0.5 / (prev.dayDurationMinutes * 60);
        const nextPlaytimeDays = prev.playtimeDays + dayDelta;
        const nextIgnored = pruneExpiredFloorFood(prev.ignoredFloorFood, nextPlaytimeDays, 2);

        let nextHunger = Math.max(0, s.hunger - (inWheel ? 0.25 : sleeping ? 0.05 : 0.14));
        let nextThirst = Math.max(0, s.thirst - (inWheel ? 0.35 : sleeping ? 0.06 : 0.18));
        let nextSleepiness = sleeping
          ? Math.max(0, s.sleepiness - 1.35)
          : Math.min(100, s.sleepiness + (inWheel ? 0.45 : 0.12));

        const needsLow = nextHunger < 25 || nextThirst < 25 || nextSleepiness > 82;
        let nextHappiness = Math.max(
          0,
          Math.min(100, s.happiness + (needsLow ? -0.22 : sleeping ? 0.08 : -0.05))
        );

        // Auto Care Mode: smoothly maintains optimal cozy conditions while watching (0 coins earned)
        if (prev.autoCare) {
          if (nextHappiness < 92) nextHappiness = Math.min(96, nextHappiness + 0.45);
          if (nextHunger < 84) nextHunger = Math.min(92, nextHunger + 0.4);
          if (nextThirst < 84) nextThirst = Math.min(92, nextThirst + 0.4);
          if (!sleeping && nextSleepiness > 38) {
            nextSleepiness = Math.max(18, nextSleepiness - 0.35);
          }
        }

        return {
          ...prev,
          playtimeDays: nextPlaytimeDays,
          ignoredFloorFood: nextIgnored,
          stats: {
            happiness: nextHappiness,
            hunger: nextHunger,
            thirst: nextThirst,
            sleepiness: nextSleepiness,
          },
        };
      });
    }, 500);
    return () => window.clearInterval(interval);
  }, [save.adopted, isSleeping, wheelGame.active, wheelGame.finished]);

  // Wake automatically once completely rested
  useEffect(() => {
    if (isSleeping && save.stats.sleepiness <= 3) {
      engineRef.current?.commandToggleSleep();
      const coinsGain = save.autoCare ? 0 : 5;
      setSave((prev) => ({
        ...prev,
        coins: prev.coins + coinsGain,
        stats: { ...prev.stats, happiness: Math.min(100, prev.stats.happiness + 8) },
      }));
      if (coinsGain > 0) {
        cozyAudio.playCoinChime(false);
        showToast(`${save.name} woke up fully rested! +5 coins`, 'sage');
      }
    }
  }, [isSleeping, save.stats.sleepiness, save.name, save.autoCare, showToast]);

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
    if (!prev.active || prev.finished) return;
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

      const nextTime = Math.max(0, prev.timeLeft - dt);
      const decayedSpeed = Math.max(12, prev.speed - 28 * dt);
      const metersDelta = (decayedSpeed / 100) * 2.4 * dt;
      const nextDist = prev.distanceMeters + metersDelta;
      engineRef.current?.setWheelGameSpeed(decayedSpeed);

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

  const handleResetGame = useCallback(() => {
    engineRef.current?.exitHugMode();
    engineRef.current?.exitWheelGame();
    engineRef.current?.exitForageGame();
    engineRef.current?.cancelPlacing();
    engineRef.current?.setInteractionMode('care');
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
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
    handleWheelSprintTap,
    handleRotatePlacing,
    handleExitDecorate,
    handleExitWheelGame,
    handleExitForageGame,
    handleExitHug,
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
            onOpenSettings={() =>
              setActiveDrawer((d) => (d === 'settings' ? 'none' : 'settings'))
            }
          />

          {/* Floating Water Tank Capacity Droplet % Indicator right beside the 3D tank */}
          {waterOverlay.visible && (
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

          {/* Side Icon-Only Window Sky Light Button + Ceiling Light Switch underneath */}
          {interactionMode !== 'hug' && !wheelGame.active && (
            <SideLightingControls
              timeMode={save.timeMode}
              ceilingLightOn={save.lighting.ceilingLightOn}
              onCycleTimeMode={handleCycleTimeMode}
              onToggleCeilingLight={handleToggleCeilingLight}
            />
          )}

          {/* Subtle Top-Center Feedback Toast */}
          {toast && (
            <div
              key={toast.id}
              role="status"
              className="fixed top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-2 rounded-xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_8px_22px_rgba(44,34,30,0.14)] text-xs font-semibold text-[#2C221E] whitespace-nowrap"
            >
              {toast.text}
            </div>
          )}

          {/* Decorate Grid Toolbar */}
          {interactionMode === 'decorate' && activeDrawer === 'none' && (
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
          {activeDrawer === 'settings' && (
            <SettingsModal
              playtimeDays={save.playtimeDays}
              dayDurationMinutes={save.dayDurationMinutes}
              autoCare={save.autoCare}
              muted={save.muted}
              storedFoodCount={save.storedHouseFood.length}
              onChangeDayDuration={handleChangeDayDuration}
              onToggleAutoCare={handleToggleAutoCare}
              onToggleMute={() =>
                setSave((prev) => ({ ...prev, muted: !prev.muted }))
              }
              onResetGame={handleResetGame}
              onClose={() => setActiveDrawer('none')}
            />
          )}

          {/* Shop Drawer */}
          {activeDrawer === 'shop' && (
            <ShopDrawer
              coins={save.coins}
              inventory={save.inventory}
              ownedWallpapers={save.ownedWallpapers}
              ownedFloors={save.ownedFloors}
              ownedWallArt={save.ownedWallArt}
              onBuyItem={handleBuyItem}
              onClose={() => setActiveDrawer('none')}
            />
          )}

          {/* Inventory Drawer */}
          {activeDrawer === 'inventory' && (
            <InventoryDrawer
              initialTab={inventoryInitialTab}
              inventory={save.inventory}
              ownedWallpapers={save.ownedWallpapers}
              activeWallpaper={save.activeWallpaper}
              ownedFloors={save.ownedFloors}
              activeFloor={save.activeFloor}
              ownedWallArt={save.ownedWallArt}
              activeWallArt={save.activeWallArt}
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

          {/* Close-Up Hug Mode Bar, Mini-Game Overlays, OR Collapsible Bottom Dock */}
          {interactionMode === 'hug' ? (
            <HugModeHud
              hamsterName={save.name}
              autoCare={save.autoCare}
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
              cameraMode={cameraMode}
              muted={save.muted}
              onPet={() => engineRef.current?.triggerPetFromButton()}
              onEnterHug={handleEnterHug}
              onQuickTreat={handleQuickTreat}
              onStartWheelGame={startWheelGame}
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
              onToggleCamera={handleToggleCamera}
              onToggleMute={() =>
                setSave((prev) => ({ ...prev, muted: !prev.muted }))
              }
            />
          )}
        </>
      )}
    </div>
  );
}
