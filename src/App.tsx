import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Coins,
  Flame,
  Gamepad2,
  Globe,
  HelpCircle,
  Info,
  Keyboard,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  Plus,
  Settings,
  ShoppingBag,
  Trophy,
  User,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  exitAppFullscreen,
  getNativeFullscreenElement,
  requestAppFullscreen,
} from './utils/fullscreen';
import { soundEngine } from './audio/soundEngine';
import { AboutUsModal } from './components/AboutUsModal';
import { CrazyBanner } from './components/CrazyBanner';
import { GarageCanvas } from './components/GarageCanvas';
import { ImportCarModal, ImportMapModal } from './components/ImportModals';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LoadingScreen } from './components/LoadingScreen';
import {
  AchievementsModal,
  CollectionModal,
  HowToPlayModal,
  ProfileModal,
  ScreenMode,
  SettingsModal,
  StatBar,
  WelcomeDriverScreen,
} from './components/MenuPanels';
import { MultiplayerModal } from './components/MultiplayerModal';
import {
  MobileControlInput,
  RaceCanvas,
  RaceFinishPayload,
  RaceTelemetry,
} from './components/RaceCanvas';
import { CosmeticItem, ShopModal } from './components/ShopModal';
import { TrackSelectModal } from './components/TrackSelectModal';
import {
  BUILT_IN_MAPS,
  CAR_CATALOG,
  CarSpec,
  CHAMPIONSHIP_SERIES_MAPS,
  CircuitWeather,
  CustomMapSpec,
  DRIVER_NAMES,
  GARAGE_PAINT_SWATCHES,
  getAllCars,
  getBuiltInMap,
  getCarSpec,
  getEnginePowerHp,
  MapSpec,
  RACE_MODE_LIST,
  RaceMode,
} from './data/carCatalog';
import {
  ACHIEVEMENT_DEFS,
  formatRaceTime,
  getPerformanceLevel,
  levelFromXp,
  loadMergedCloudSave,
  loadSaveData,
  persistSaveData,
  SaveData,
  UPGRADE_STAGE_LABELS,
} from './data/saveManager';
import { RoomState, useMultiplayerClient } from './net/multiplayerClient';
import { audioAdController, AudioAdStateSnapshot } from './platform/AudioAdController';
import { platformSDKManager } from './platform/PlatformSDKManager';
import { PlatformSnapshot } from './platform/types';

const UPGRADE_COST = 250;
const COIN_PER_TRACK_PICKUP = 25;
const REWARD_AD_COIN_BONUS = 150;

function createInitialTelemetry(totalLaps = 3, raceMode: RaceMode = 'quick'): RaceTelemetry {
  return {
    countdownText: '4',
    raceStarted: false,
    speedKmh: 0,
    gear: 1,
    rpm01: 0.18,
    nitro01: 1,
    boosting: false,
    currentLap: 1,
    totalLaps,
    trackCoinsCollected: 0,
    position: 1,
    totalRacers: 4,
    elapsedSeconds: 0,
    currentLapTime: 0,
    bestLapTime: 0,
    lastLapTime: 0,
    distanceMeters: 0,
    raceMode,
    courseProgress01: 0,
    stuntScore: 0,
    airTime: 0,
    jumpDistance: 0,
    activeStuntText: null,
    comboCount: 1,
    landingBanner: null,
    inLoop: false,
    nitroPickupToast: null,
    nameplates: [],
    minimapTrack: [],
    minimapDots: [],
  };
}

export function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const pendingInviteRef = useRef<boolean>(
    Boolean(new URLSearchParams(window.location.search).get('room')),
  );
  const [screen, setScreen] = useState<ScreenMode>(() => {
    const hasInvite = Boolean(new URLSearchParams(window.location.search).get('room'));
    const initialSave = loadSaveData();
    if (hasInvite && initialSave.hasConfirmedName) return 'multiplayer';
    return 'welcome';
  });
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [collectionInspectIdx, setCollectionInspectIdx] = useState(0);
  const [settingsReturnTo, setSettingsReturnTo] = useState<'garage' | 'pause'>('garage');
  const [unlockedToast, setUnlockedToast] = useState<string | null>(null);
  const [showImportCar, setShowImportCar] = useState(false);
  const [showImportMap, setShowImportMap] = useState(false);
  const [hasTouchDevice, setHasTouchDevice] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(() =>
    Boolean(getNativeFullscreenElement()),
  );
  const [expandedViewport, setExpandedViewport] = useState(false);

  // Dual-Platform SDK (CrazyGames v3 / GameDistribution / Standalone) + Boot Loading + Audio Mute State
  const [sdkSnapshot, setSdkSnapshot] = useState<PlatformSnapshot>(() =>
    platformSDKManager.getSnapshot(),
  );
  const [audioState, setAudioState] = useState<AudioAdStateSnapshot>(() =>
    audioAdController.getState(),
  );
  const [bootLoading, setBootLoading] = useState(true);
  const [bootProgress, setBootProgress] = useState(18);
  const [bootStatus, setBootStatus] = useState('Initializing 3D Showroom...');
  const [trialCarIds, setTrialCarIds] = useState<string[]>([]);
  const [adBusy, setAdBusy] = useState(false);
  const [resultBonusDoubled, setResultBonusDoubled] = useState(false);
  const [garageTopOffset, setGarageTopOffset] = useState(56);
  const [garageBottomOffset, setGarageBottomOffset] = useState(195);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024,
  );
  const headerRef = useRef<HTMLElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  // Race state
  const [raceRunId, setRaceRunId] = useState(1);
  const [racePaused, setRacePaused] = useState(false);
  const [raceResult, setRaceResult] = useState<RaceFinishPayload | null>(null);
  const [autoReturnSec, setAutoReturnSec] = useState<number | null>(null);
  const [activeMpRoom, setActiveMpRoom] = useState<RoomState | null>(null);
  const [activeRaceMode, setActiveRaceMode] = useState<RaceMode>(
    () => save.settings.preferredRaceMode,
  );
  const quickStartPendingRef = useRef(false);

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const racePausedRef = useRef(racePaused);
  racePausedRef.current = racePaused;
  const raceResultRef = useRef(raceResult);
  raceResultRef.current = raceResult;
  const activeMpRoomRef = useRef(activeMpRoom);
  activeMpRoomRef.current = activeMpRoom;

  const [telemetry, setTelemetry] = useState<RaceTelemetry>(() =>
    createInitialTelemetry(3, save.settings.preferredRaceMode),
  );

  const mobileInputRef = useRef<MobileControlInput>({
    steer: 0,
    throttle: 0,
    brake: false,
    boost: false,
  });
  const steerPointersRef = useRef<{ left: Set<number>; right: Set<number> }>({
    left: new Set(),
    right: new Set(),
  });

  useEffect(() => {
    const detectTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touchPoints = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
      setHasTouchDevice(coarse || touchPoints);
      setViewportWidth(window.innerWidth);
    };
    detectTouch();
    window.addEventListener('resize', detectTouch);
    return () => window.removeEventListener('resize', detectTouch);
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      const isNative = Boolean(getNativeFullscreenElement());
      setNativeFullscreen(isNative);
      if (isNative) {
        setExpandedViewport(false);
      }
      window.dispatchEvent(new Event('resize'));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    document.addEventListener('mozfullscreenchange', syncFullscreen);
    document.addEventListener('MSFullscreenChange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
      document.removeEventListener('mozfullscreenchange', syncFullscreen);
      document.removeEventListener('MSFullscreenChange', syncFullscreen);
    };
  }, []);

  const isFullscreen = nativeFullscreen || expandedViewport;

  const handleToggleFullscreen = useCallback(async () => {
    soundEngine.playUi('click');
    if (getNativeFullscreenElement()) {
      await exitAppFullscreen();
      setExpandedViewport(false);
      window.dispatchEvent(new Event('resize'));
      return;
    }
    if (expandedViewport) {
      setExpandedViewport(false);
      window.dispatchEvent(new Event('resize'));
      return;
    }
    const ok = await requestAppFullscreen(document.documentElement);
    if (!ok || !getNativeFullscreenElement()) {
      // Fallback for iOS Safari / restricted iframe sandboxes
      setExpandedViewport(true);
      window.scrollTo({ top: 1, behavior: 'instant' as ScrollBehavior });
    }
    window.dispatchEvent(new Event('resize'));
  }, [expandedViewport]);

  // Boot Loading + Platform SDK initialization + AudioAdController + Cloud save merge
  useEffect(() => {
    let cancelled = false;
    platformSDKManager.loadingStart();
    const unsubSdk = platformSDKManager.subscribe((snap) => {
      if (!cancelled) setSdkSnapshot(snap);
    });
    const unsubAudio = audioAdController.subscribe((snap) => {
      if (!cancelled) setAudioState(snap);
    });

    audioAdController.registerGameHooks({
      isRaceActive: () => screenRef.current === 'race' && !raceResultRef.current,
      isSoloRace: () =>
        screenRef.current === 'race' &&
        !raceResultRef.current &&
        !activeMpRoomRef.current,
      isRacePaused: () => racePausedRef.current,
      setRacePaused: (paused) => setRacePaused(paused),
    });

    (async () => {
      if (cancelled) return;
      setBootProgress(44);
      const platform = platformSDKManager.getPlatform();
      setBootStatus(
        platform === 'android'
          ? 'Initializing Android Engine...'
          : platform === 'gamemonetize'
            ? 'Connecting GameMonetize SDK...'
            : platform === 'gamedistribution'
              ? 'Connecting GameDistribution SDK...'
              : platform === 'crazygames'
                ? 'Connecting CrazyGames SDK...'
                : 'Preparing WebGL Engine...',
      );
      await platformSDKManager.init();
      if (cancelled) return;

      setBootProgress(78);
      setBootStatus('Syncing Profile & Circuit Tracks...');
      const { merged, syncedFromCloud } = loadMergedCloudSave(loadSaveData());
      if (syncedFromCloud && !cancelled) {
        setSave(merged);
        persistSaveData(merged);
      }

      if (cancelled) return;
      setBootProgress(100);
      setBootStatus('Ready for Grid');
      platformSDKManager.loadingStop();
      window.setTimeout(() => {
        if (!cancelled) setBootLoading(false);
      }, 180);
    })();

    return () => {
      cancelled = true;
      unsubSdk();
      unsubAudio();
    };
  }, []);

  // Auto-pause & mute on browser tab hide / window blur (independent from ad mute state)
  useEffect(() => {
    const onVisibility = () => {
      audioAdController.handleVisibilityChange(document.hidden);
    };
    const onBlur = () => {
      audioAdController.handleWindowBlur();
    };
    const onFocus = () => {
      audioAdController.handleWindowFocus(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // Sync Platform gameplayStart / gameplayStop lifecycle & native Android bottom banner visibility
  useEffect(() => {
    const showAndroidBanner = screen !== 'race' && !bootLoading;
    platformSDKManager.setAndroidBannerVisible(showAndroidBanner);

    if (screen !== 'race' || racePaused || Boolean(raceResult) || adBusy) {
      platformSDKManager.gameplayStop();
    } else if (telemetry.raceStarted) {
      platformSDKManager.gameplayStart();
    }
  }, [screen, bootLoading, racePaused, raceResult, adBusy, telemetry.raceStarted]);

  // Android hardware/gesture Back button bridge
  useEffect(() => {
    window.CCR_HANDLE_BACK = () => {
      if (showImportCar) {
        setShowImportCar(false);
        return true;
      }
      if (showImportMap) {
        setShowImportMap(false);
        return true;
      }
      if (screenRef.current === 'race') {
        if (raceResultRef.current) {
          setRaceResult(null);
          setAutoReturnSec(null);
          setScreen('garage');
          return true;
        }
        setRacePaused((p) => !p);
        return true;
      }
      if (screenRef.current !== 'garage' && screenRef.current !== 'welcome') {
        setScreen(screenRef.current === 'settings' && settingsReturnTo === 'pause' ? 'race' : 'garage');
        return true;
      }
      return false;
    };
    return () => {
      delete window.CCR_HANDLE_BACK;
    };
  }, [showImportCar, showImportMap, settingsReturnTo]);

  // Track exact rendered heights of compact Garage header and dock so 3D car auto-frames unobstructed
  useEffect(() => {
    if (screen === 'race') return;
    const measure = () => {
      const topH = headerRef.current ? headerRef.current.getBoundingClientRect().height + 12 : 48;
      const bottomH =
        screen === 'garage' && dockRef.current
          ? hudCollapsed
            ? 40
            : dockRef.current.getBoundingClientRect().height + 12
          : 28;
      setGarageTopOffset(Math.round(topH));
      setGarageBottomOffset(Math.round(bottomH));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (headerRef.current) ro?.observe(headerRef.current);
    if (dockRef.current) ro?.observe(dockRef.current);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [screen, hudCollapsed]);

  const handleRemoteRaceStart = useCallback((startedRoom: RoomState) => {
    soundEngine.playUi('confirm');
    setActiveMpRoom(startedRoom);
    setActiveRaceMode('quick');
    setRaceResult(null);
    setResultBonusDoubled(false);
    setAutoReturnSec(null);
    setRacePaused(false);
    setTelemetry(createInitialTelemetry(startedRoom.laps, 'quick'));
    setRaceRunId((n) => n + 1);
    setScreen('race');
  }, []);

  const mp = useMultiplayerClient(handleRemoteRaceStart);
  const finishOrderRef = useRef(mp.finishOrder);
  useEffect(() => {
    finishOrderRef.current = mp.finishOrder;
  }, [mp.finishOrder]);

  // Trigger quick start once the server confirms room creation
  useEffect(() => {
    if (
      quickStartPendingRef.current &&
      mp.room &&
      mp.room.hostPeerId === mp.peerId &&
      !mp.room.raceStarted
    ) {
      quickStartPendingRef.current = false;
      mp.startMultiplayerRace();
    }
  }, [mp]);

  useEffect(() => {
    soundEngine.setVolumes(save.settings.musicVolume, save.settings.sfxVolume);
  }, [save.settings.musicVolume, save.settings.sfxVolume]);

  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (!unlockedToast) return;
    const t = window.setTimeout(() => setUnlockedToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [unlockedToast]);

  // ESC key pauses/resumes during race
  useEffect(() => {
    if (screen !== 'race') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !raceResult) {
        setRacePaused((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, raceResult]);

  // Clear held touch steering/pedals if race pauses (e.g. SDK_GAME_PAUSE) or exits
  useEffect(() => {
    if (screen !== 'race' || racePaused || Boolean(raceResult)) {
      steerPointersRef.current.left.clear();
      steerPointersRef.current.right.clear();
      mobileInputRef.current.steer = 0;
      mobileInputRef.current.throttle = 0;
      mobileInputRef.current.brake = false;
      mobileInputRef.current.boost = false;
    }
  }, [screen, racePaused, raceResult]);

  // Auto-return to Garage after race completes (paused while rewarded ad plays)
  useEffect(() => {
    if (screen !== 'race' || !raceResult || autoReturnSec === null || adBusy) return;
    if (autoReturnSec <= 0) {
      const wasSolo = !activeMpRoom;
      setRaceResult(null);
      setResultBonusDoubled(false);
      setAutoReturnSec(null);
      if (activeMpRoom) {
        mp.resetLobby();
        setActiveMpRoom(null);
      }
      setScreen('garage');
      if (wasSolo && platformSDKManager.canShowAds('midgame')) {
        setAdBusy(true);
        void platformSDKManager.showAd('midgame').finally(() => setAdBusy(false));
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoReturnSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [screen, raceResult, autoReturnSec, adBusy, activeMpRoom, mp]);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      for (const a of next.achievements) {
        const old = prev.achievements.find((o) => o.id === a.id);
        if (a.unlocked && !old?.unlocked) {
          const def = ACHIEVEMENT_DEFS.find((d) => d.id === a.id);
          if (def) setUnlockedToast(`Achievement Unlocked: ${def.title}`);
        }
      }
      persistSaveData(next);
      return next;
    });
  }, []);

  // Preserves personal customName so player can switch back and forth anytime
  const selectDriverPreset = (idx: number) => {
    soundEngine.playUi('click');
    updateSave((prev) => ({
      ...prev,
      driverMode: 'preset',
      selectedPlayerIndex: idx,
      playerName: DRIVER_NAMES[idx],
    }));
  };

  const setCustomDriverName = (name: string) => {
    updateSave((prev) => {
      const trimmed = name.trim();
      const useCustom = trimmed.length > 0;
      return {
        ...prev,
        driverMode: useCustom ? 'custom' : 'preset',
        customName: name,
        playerName: useCustom ? trimmed : DRIVER_NAMES[prev.selectedPlayerIndex],
      };
    });
  };

  const useCustomDriverName = () => {
    soundEngine.playUi('click');
    updateSave((prev) => {
      const trimmed = prev.customName.trim();
      if (!trimmed) return prev;
      return {
        ...prev,
        driverMode: 'custom',
        playerName: trimmed,
      };
    });
  };

  const handleEnterGarageFromWelcome = () => {
    soundEngine.playUi('confirm');
    updateSave((prev) => {
      const useCustom = prev.driverMode === 'custom' && prev.customName.trim().length > 0;
      return {
        ...prev,
        hasConfirmedName: true,
        driverMode: useCustom ? 'custom' : 'preset',
        playerName: useCustom
          ? prev.customName.trim()
          : DRIVER_NAMES[prev.selectedPlayerIndex],
      };
    });
    if (pendingInviteRef.current) {
      pendingInviteRef.current = false;
      setScreen('multiplayer');
    } else {
      setScreen('garage');
    }
  };

  const stepUnlockedCar = (step: number) => {
    soundEngine.playUi('click');
    updateSave((prev) => {
      const all = getAllCars(prev.customCars);
      let candidate = prev.selectedCarIndex;
      for (let i = 0; i < all.length; i++) {
        candidate = (candidate + step + all.length) % all.length;
        const c = all[candidate];
        if (
          prev.unlockedCarIds.includes(c.id) ||
          Boolean(c.isCustomImport) ||
          trialCarIds.includes(c.id)
        ) {
          return { ...prev, selectedCarIndex: candidate };
        }
      }
      return prev;
    });
  };

  const handleUpgradeCar = () => {
    const car = getCarSpec(save.selectedCarIndex, save.customCars);
    const currentLvl = getPerformanceLevel(save, car.id);
    if (currentLvl >= 5 || save.coins < UPGRADE_COST) {
      soundEngine.playUi('error');
      return;
    }
    soundEngine.playUi('confirm');
    const nextLvl = Math.min(5, currentLvl + 1);
    updateSave((prev) => {
      const existing = prev.carUpgrades.find((u) => u.carId === car.id);
      const nextUpgrades = existing
        ? prev.carUpgrades.map((u) =>
            u.carId === car.id ? { ...u, performanceLevel: nextLvl } : u,
          )
        : [...prev.carUpgrades, { carId: car.id, performanceLevel: nextLvl }];

      const maxUpgrade = nextUpgrades.reduce(
        (acc, u) => Math.max(acc, u.performanceLevel),
        0,
      );
      const achievements = prev.achievements.map((a) =>
        a.id === 'master_tuner'
          ? {
              ...a,
              progress: Math.max(a.progress, maxUpgrade),
              unlocked: maxUpgrade >= 5,
            }
          : a,
      );

      return {
        ...prev,
        coins: prev.coins - UPGRADE_COST,
        carUpgrades: nextUpgrades,
        achievements,
      };
    });
  };

  const handlePurchaseCar = (carId: string, cost: number, idx: number) => {
    if (save.coins < cost || save.unlockedCarIds.includes(carId)) {
      soundEngine.playUi('error');
      return;
    }
    soundEngine.playUi('confirm');
    updateSave((prev) => {
      const unlocked = [...prev.unlockedCarIds, carId];
      const factoryUnlocked = unlocked.filter((id) =>
        CAR_CATALOG.some((c) => c.id === id),
      ).length;
      const achievements = prev.achievements.map((a) =>
        a.id === 'car_collector'
          ? {
              ...a,
              progress: Math.max(a.progress, factoryUnlocked),
              unlocked: factoryUnlocked >= CAR_CATALOG.length,
            }
          : a,
      );
      return {
        ...prev,
        coins: prev.coins - cost,
        unlockedCarIds: unlocked,
        selectedCarIndex: idx,
        achievements,
      };
    });
  };

  const handlePurchaseTrack = (trackId: string, coinCost: number, trackName: string) => {
    if (coinCost <= 0 || save.unlockedTrackIds.includes(trackId) || save.coins < coinCost) {
      soundEngine.playUi('error');
      return;
    }
    soundEngine.playUi('confirm');
    updateSave((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins - coinCost),
      unlockedTrackIds: prev.unlockedTrackIds.includes(trackId)
        ? prev.unlockedTrackIds
        : [...prev.unlockedTrackIds, trackId],
      settings: {
        ...prev.settings,
        preferredMapId: trackId,
      },
    }));
    setUnlockedToast(`Unlocked Track: ${trackName}`);
  };

  const handleImportCar = (car: CarSpec) => {
    soundEngine.playUi('confirm');
    updateSave((prev) => {
      const nextCustom = [...prev.customCars, car];
      const nextAll = getAllCars(nextCustom);
      const newIdx = nextAll.findIndex((c) => c.id === car.id);
      return {
        ...prev,
        customCars: nextCustom,
        unlockedCarIds: [...prev.unlockedCarIds, car.id],
        selectedCarIndex: newIdx >= 0 ? newIdx : prev.selectedCarIndex,
      };
    });
    setUnlockedToast(`Imported 3D Car: ${car.displayName}`);
  };

  const handleImportMap = (mapSpec: CustomMapSpec) => {
    soundEngine.playUi('confirm');
    updateSave((prev) => {
      const filtered = prev.customMaps.filter((m) => m.id !== mapSpec.id);
      return {
        ...prev,
        customMaps: [mapSpec, ...filtered].slice(0, 12),
        settings: {
          ...prev.settings,
          preferredMapId: mapSpec.id,
          preferredLaps: mapSpec.defaultLaps ?? prev.settings.preferredLaps,
        },
      };
    });
    if (mp.room && mp.room.hostPeerId === mp.peerId) {
      mp.updateRoomPlayer({
        mapId: mapSpec.id,
        customMap: mapSpec,
      });
    }
    setUnlockedToast(`Imported Circuit Map: ${mapSpec.name}`);
  };

  const handleClaimAchievement = (id: string) => {
    const def = ACHIEVEMENT_DEFS.find((d) => d.id === id);
    const reward = def?.rewardCoins ?? 0;
    soundEngine.playUi('confirm');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins + reward,
      xp: prev.xp + Math.floor(reward / 2),
      achievements: prev.achievements.map((a) =>
        a.id === id ? { ...a, rewardClaimed: true } : a,
      ),
    }));
  };

  const handleTrackCoin = useCallback(
    (pickedCount: number) => {
      if (pickedCount <= 0) return;
      updateSave((prev) => {
        const nextTrackCoins = prev.stats.trackCoinsTotal + pickedCount;
        const achievements = prev.achievements.map((a) =>
          a.id === 'coin_hunter'
            ? {
                ...a,
                progress: Math.max(a.progress, nextTrackCoins),
                unlocked: nextTrackCoins >= 25,
              }
            : a,
        );
        return {
          ...prev,
          coins: prev.coins + pickedCount * COIN_PER_TRACK_PICKUP,
          stats: {
            ...prev.stats,
            trackCoinsTotal: nextTrackCoins,
          },
          achievements,
        };
      });
    },
    [updateSave],
  );

  const handleApplyCosmeticPaint = useCallback(
    (carId: string, hex: string) => {
      soundEngine.playUi('click');
      updateSave((prev) => {
        const nextColors = { ...prev.carColors };
        if (!hex) {
          delete nextColors[carId];
        } else {
          nextColors[carId] = hex;
        }
        return { ...prev, carColors: nextColors };
      });
    },
    [updateSave],
  );

  const handleUnlockCosmeticWithCoins = useCallback(
    (item: CosmeticItem) => {
      if (save.coins < item.coinCost || save.unlockedCosmetics.includes(item.id)) {
        soundEngine.playUi('error');
        return;
      }
      soundEngine.playUi('confirm');
      const targetCarId = getCarSpec(save.selectedCarIndex, save.customCars).id;
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins - item.coinCost,
        unlockedCosmetics: [...prev.unlockedCosmetics, item.id],
        carColors: { ...prev.carColors, [targetCarId]: item.paintHex },
      }));
      setUnlockedToast(`Unlocked Livery: ${item.name}`);
    },
    [save.coins, save.unlockedCosmetics, save.selectedCarIndex, save.customCars, updateSave],
  );

  const handleRewardFreeCoins = useCallback(async () => {
    if (adBusy || !platformSDKManager.canShowRewardedAd()) return;
    setAdBusy(true);
    const outcome = await platformSDKManager.showAd('rewarded');
    setAdBusy(false);
    if (outcome === 'rewarded') {
      soundEngine.playUi('confirm');
      updateSave((prev) => ({ ...prev, coins: prev.coins + REWARD_AD_COIN_BONUS }));
      setUnlockedToast(`Rewarded Ad Bonus: +${REWARD_AD_COIN_BONUS} Coins!`);
    }
  }, [adBusy, updateSave]);

  const handleRewardTrialCar = useCallback(
    async (carId: string, idx: number) => {
      if (adBusy || !platformSDKManager.canShowRewardedAd()) return;
      setAdBusy(true);
      const outcome = await platformSDKManager.showAd('rewarded');
      setAdBusy(false);
      if (outcome === 'rewarded') {
        soundEngine.playUi('confirm');
        setTrialCarIds((prev) => (prev.includes(carId) ? prev : [...prev, carId]));
        updateSave((prev) => ({ ...prev, selectedCarIndex: idx }));
        setUnlockedToast('Car Trial Unlocked for This Session!');
      }
    },
    [adBusy, updateSave],
  );

  const handleRewardDoubleFinishBonus = useCallback(async () => {
    if (adBusy || !raceResult || resultBonusDoubled || !platformSDKManager.canShowRewardedAd()) {
      return;
    }
    setAdBusy(true);
    const outcome = await platformSDKManager.showAd('rewarded');
    setAdBusy(false);
    if (outcome === 'rewarded') {
      soundEngine.playUi('confirm');
      const baseBonus =
        raceResult.raceMode === 'practice'
          ? 60
          : raceResult.raceMode === 'trial'
            ? 240
            : raceResult.position === 1
              ? 500
              : raceResult.position === 2
                ? 320
                : raceResult.position === 3
                  ? 200
                  : 120;
      updateSave((prev) => ({ ...prev, coins: prev.coins + baseBonus }));
      setResultBonusDoubled(true);
      setUnlockedToast(`2x Finish Reward: +${baseBonus} Extra Coins!`);
    }
  }, [adBusy, raceResult, resultBonusDoubled, updateSave]);

  const handlePromptCrazyLogin = useCallback(async () => {
    const user = await platformSDKManager.promptLogin();
    if (user) {
      const { merged, syncedFromCloud } = loadMergedCloudSave(save);
      if (syncedFromCloud) {
        setSave(merged);
        persistSaveData(merged);
      }
      setUnlockedToast(`Signed in as ${user.username}`);
    }
  }, [save]);

  const launchLocalRace = useCallback(
    (overrideMode?: RaceMode) => {
      soundEngine.playUi('confirm');
      const mode = overrideMode ?? save.settings.preferredRaceMode;
      const laps =
        mode === 'circuit' ? 4 : mode === 'championship' ? 3 : save.settings.preferredLaps;

      let targetMapId = save.settings.preferredMapId;
      if (mode === 'championship') {
        const roundIdx = save.championship.roundIndex % CHAMPIONSHIP_SERIES_MAPS.length;
        targetMapId = CHAMPIONSHIP_SERIES_MAPS[roundIdx];
        updateSave((prev) => ({
          ...prev,
          settings: { ...prev.settings, preferredMapId: targetMapId },
        }));
      }

      setActiveMpRoom(null);
      setActiveRaceMode(mode);
      setRaceResult(null);
      setResultBonusDoubled(false);
      setAutoReturnSec(null);
      setRacePaused(false);
      setTelemetry(createInitialTelemetry(laps, mode));
      setRaceRunId((n) => n + 1);
      setScreen('race');
    },
    [
      save.settings.preferredRaceMode,
      save.settings.preferredLaps,
      save.settings.preferredMapId,
      save.championship.roundIndex,
      updateSave,
    ],
  );

  const handleQuickPeerRace = async () => {
    if (adBusy) return;
    const mode = save.settings.preferredRaceMode;
    if (platformSDKManager.canShowAds('preroll')) {
      setAdBusy(true);
      try {
        await platformSDKManager.showAd('preroll');
      } finally {
        setAdBusy(false);
      }
    }
    launchLocalRace(mode);
  };

  const handleRaceFinish = useCallback(
    (result: RaceFinishPayload) => {
      platformSDKManager.gameplayStop();
      platformSDKManager.recordRaceCompleted();
      setRaceResult(result);
      setResultBonusDoubled(false);
      setAutoReturnSec(6);
      const place = result.position;
      const isSolo = result.raceMode === 'trial' || result.raceMode === 'practice';
      const coins =
        result.raceMode === 'practice'
          ? 60
          : result.raceMode === 'trial'
            ? 240
            : place === 1
              ? 500
              : place === 2
                ? 320
                : place === 3
                  ? 200
                  : 120;
      const xp =
        result.raceMode === 'practice'
          ? 60
          : result.raceMode === 'trial'
            ? 180
            : place === 1
              ? 300
              : place === 2
                ? 200
                : place === 3
                  ? 130
                  : 85;
      const opponents = result.opponentList.join(', ');
      const carName = getCarSpec(save.selectedCarIndex, save.customCars).displayName;

      const prevBestMapLap = save.bestLapTimesByMap[result.mapId] ?? 0;
      const isNewLapRecord =
        result.bestLapTime > 0 && (prevBestMapLap <= 0 || result.bestLapTime < prevBestMapLap);

      let isChampWinCelebration = false;

      updateSave((prev) => {
        const totalRaces = prev.stats.totalRaces + 1;
        const wonRace = !isSolo && place === 1;
        const wins = prev.stats.wins + (wonRace ? 1 : 0);
        const losses = prev.stats.losses + (!isSolo && place !== 1 ? 1 : 0);
        const podiums = prev.stats.podiums + (!isSolo && place <= 3 ? 1 : 0);
        const bestRaceTime =
          prev.stats.bestRaceTime <= 0 || result.finishTime < prev.stats.bestRaceTime
            ? result.finishTime
            : prev.stats.bestRaceTime;
        const bestLapTime =
          result.bestLapTime > 0 &&
          (prev.stats.bestLapTime <= 0 || result.bestLapTime < prev.stats.bestLapTime)
            ? result.bestLapTime
            : prev.stats.bestLapTime;
        const topSpeedKmh = Math.max(prev.stats.topSpeedKmh, result.topSpeedKmh);
        const totalDistanceMeters = prev.stats.totalDistanceMeters + result.distanceMeters;
        const cleanLaps = prev.stats.cleanLaps + result.cleanLaps;
        const totalStuntScore = prev.stats.totalStuntScore + (result.stuntScore ?? 0);
        const bestStuntScore = Math.max(prev.stats.bestStuntScore, result.stuntScore ?? 0);
        const longestJumpMeters = Math.max(prev.stats.longestJumpMeters, result.longestJumpMeters ?? 0);
        const totalFlips = prev.stats.totalFlips + (result.totalFlips ?? 0);
        const loopsCompleted = prev.stats.loopsCompleted + (result.loopsCompleted ?? 0);
        const cratesBroken = prev.stats.cratesBroken + (result.cratesBroken ?? 0);
        const boostsUsed = prev.stats.boostsUsed + (result.boostsUsed ?? 0);

        const nextLapMap = { ...prev.bestLapTimesByMap };
        if (
          result.bestLapTime > 0 &&
          (!nextLapMap[result.mapId] || result.bestLapTime < nextLapMap[result.mapId])
        ) {
          nextLapMap[result.mapId] = result.bestLapTime;
        }
        const nextRaceMap = { ...prev.bestRaceTimesByMap };
        if (!nextRaceMap[result.mapId] || result.finishTime < nextRaceMap[result.mapId]) {
          nextRaceMap[result.mapId] = result.finishTime;
        }

        // Championship standings progression
        let nextChampionship = prev.championship;
        let championshipWins = prev.stats.championshipWins;
        if (result.raceMode === 'championship') {
          const ptsTable = [10, 6, 4, 2];
          const basePoints =
            prev.championship.roundIndex === 0 ? {} : { ...prev.championship.pointsByDriver };
          for (const row of result.standings) {
            const pts = ptsTable[row.position - 1] ?? 1;
            basePoints[row.name] = (basePoints[row.name] ?? 0) + pts;
          }
          const sortedStandings = Object.entries(basePoints)
            .map(([name, points]) => ({
              name,
              points,
              isPlayer: name === prev.playerName,
            }))
            .sort((a, b) => b.points - a.points);

          const finishedFinalRound = prev.championship.roundIndex >= 2;
          if (finishedFinalRound && sortedStandings[0]?.isPlayer) {
            championshipWins += 1;
            isChampWinCelebration = true;
          }
          nextChampionship = {
            active: !finishedFinalRound,
            roundIndex: finishedFinalRound ? 0 : prev.championship.roundIndex + 1,
            pointsByDriver: finishedFinalRound ? {} : basePoints,
            lastStandings: sortedStandings,
          };
        }

        const factoryUnlocked = prev.unlockedCarIds.filter((id) =>
          CAR_CATALOG.some((c) => c.id === id),
        ).length;

        const nextRecord = {
          raceId: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          playerName: prev.playerName,
          position: place,
          totalRacers: result.totalRacers,
          raceTime: result.finishTime,
          bestLapTime: result.bestLapTime,
          distanceMeters: result.distanceMeters,
          lapsCompleted: result.lapsCompleted,
          coinsAwarded: coins,
          trackCoinsCollected: result.trackCoinsCollected,
          xpAwarded: xp,
          opponents,
          carName,
          mapName: result.mapName,
          mode: activeMpRoom ? ('peer-room' as const) : result.raceMode,
          stuntScore: result.stuntScore ?? 0,
          dateUtc: new Date().toISOString(),
        };

        const achievements = prev.achievements.map((a) => {
          if (a.id === 'first_race') {
            return { ...a, progress: Math.max(a.progress, totalRaces), unlocked: totalRaces >= 1 };
          }
          if (a.id === 'first_win') {
            return { ...a, progress: Math.max(a.progress, wins), unlocked: wins >= 1 };
          }
          if (a.id === 'perfect_lap') {
            return { ...a, progress: Math.max(a.progress, cleanLaps), unlocked: cleanLaps >= 1 };
          }
          if (a.id === 'five_races') {
            return { ...a, progress: Math.max(a.progress, totalRaces), unlocked: totalRaces >= 5 };
          }
          if (a.id === 'ten_races') {
            return { ...a, progress: Math.max(a.progress, totalRaces), unlocked: totalRaces >= 10 };
          }
          if (a.id === 'fifty_races') {
            return { ...a, progress: Math.max(a.progress, totalRaces), unlocked: totalRaces >= 50 };
          }
          if (a.id === 'speed_demon') {
            const spd = Math.round(topSpeedKmh);
            return { ...a, progress: Math.max(a.progress, spd), unlocked: spd >= 220 };
          }
          if (a.id === 'racing_champion') {
            return {
              ...a,
              progress: Math.max(a.progress, championshipWins),
              unlocked: championshipWins >= 1,
            };
          }
          if (a.id === 'peer_racer' && activeMpRoom) {
            return { ...a, progress: Math.max(a.progress, 1), unlocked: true };
          }
          if (a.id === 'car_collector') {
            return {
              ...a,
              progress: Math.max(a.progress, factoryUnlocked),
              unlocked: factoryUnlocked >= CAR_CATALOG.length,
            };
          }
          if (a.id === 'first_jump') {
            return {
              ...a,
              progress: Math.max(a.progress, longestJumpMeters),
              unlocked: longestJumpMeters >= 25,
            };
          }
          if (a.id === 'loop_master') {
            return {
              ...a,
              progress: Math.max(a.progress, loopsCompleted),
              unlocked: loopsCompleted >= 1,
            };
          }
          if (a.id === 'stunt_legend') {
            return {
              ...a,
              progress: Math.max(a.progress, totalStuntScore),
              unlocked: totalStuntScore >= 2500,
            };
          }
          if (a.id === 'flip_artist') {
            return {
              ...a,
              progress: Math.max(a.progress, totalFlips),
              unlocked: totalFlips >= 5,
            };
          }
          if (a.id === 'crate_smasher') {
            return {
              ...a,
              progress: Math.max(a.progress, cratesBroken),
              unlocked: cratesBroken >= 10,
            };
          }
          if (a.id === 'boost_addict') {
            return {
              ...a,
              progress: Math.max(a.progress, boostsUsed),
              unlocked: boostsUsed >= 15,
            };
          }
          return a;
        });

        return {
          ...prev,
          coins: prev.coins + coins,
          xp: prev.xp + xp,
          stats: {
            ...prev.stats,
            totalRaces,
            wins,
            losses,
            podiums,
            bestRaceTime,
            bestLapTime,
            topSpeedKmh,
            totalDistanceMeters,
            cleanLaps,
            championshipWins,
            totalStuntScore,
            bestStuntScore,
            longestJumpMeters,
            totalFlips,
            loopsCompleted,
            cratesBroken,
            boostsUsed,
          },
          bestLapTimesByMap: nextLapMap,
          bestRaceTimesByMap: nextRaceMap,
          championship: nextChampionship,
          recentRaces: [nextRecord, ...prev.recentRaces].slice(0, 20),
          achievements,
        };
      });

      if ((!isSolo && place === 1) || isNewLapRecord || isChampWinCelebration) {
        platformSDKManager.happytime();
      }

      // Non-blocking leaderboard score submission when CrazyGames backend API is active
      if (platformSDKManager.getPlatform() === 'crazygames') {
        const submitPayload = (category: string, score: number) => {
          if (!Number.isFinite(score) || score <= 0) return;
          fetch('./api/leaderboards/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              category,
              playerName: sdkSnapshot.user?.username || save.playerName,
              score,
            }),
          }).catch(() => {
            // Ignore silently in static CDN or offline mode
          });
        };

        if (result.bestLapTime > 0) {
          submitPayload('fastest_lap', Math.round(result.bestLapTime * 1000));
        }
        submitPayload('best_race', Math.round(result.finishTime * 1000));
        if (!isSolo && place === 1) {
          submitPayload('total_wins', save.stats.wins + 1);
        }
        submitPayload('total_distance', Math.round(save.stats.totalDistanceMeters + result.distanceMeters));
      }
    },
    [
      save.selectedCarIndex,
      save.customCars,
      save.bestLapTimesByMap,
      save.playerName,
      save.stats.wins,
      save.stats.totalDistanceMeters,
      sdkSnapshot.user?.username,
      activeMpRoom,
      updateSave,
    ],
  );

  const mpConfig = useMemo(() => {
    if (!activeMpRoom) return null;
    return {
      room: activeMpRoom,
      localPeerId: mp.peerId,
      remotePeersRef: mp.remotePeersRef,
      aiPeersRef: mp.aiPeersRef,
      finishOrderRef,
      onEmitRaceState: mp.emitRaceState,
    };
  }, [activeMpRoom, mp.peerId, mp.remotePeersRef, mp.aiPeersRef, mp.emitRaceState]);

  const allCars = useMemo(() => getAllCars(save.customCars), [save.customCars]);
  const activeGarageCar =
    screen === 'collection'
      ? getCarSpec(collectionInspectIdx, save.customCars)
      : getCarSpec(save.selectedCarIndex, save.customCars);
  const perfLevel = getPerformanceLevel(save, activeGarageCar.id);
  const driverLevel = levelFromXp(save.xp);

  const activeMapSpecSummary = useMemo(() => {
    const custom = save.customMaps.find((m) => m.id === save.settings.preferredMapId);
    if (custom) return custom;
    return getBuiltInMap(save.settings.preferredMapId);
  }, [save.customMaps, save.settings.preferredMapId]);

  if (screen === 'race') {
    const playerCar = getCarSpec(save.selectedCarIndex, save.customCars);
    const upgradeLvl = getPerformanceLevel(save, playerCar.id);
    const effectiveWeather = activeMpRoom ? activeMpRoom.weather : save.settings.weather;
    const effectiveMode: RaceMode = activeMpRoom ? 'quick' : activeRaceMode;
    const effectiveLaps = activeMpRoom
      ? activeMpRoom.laps
      : effectiveMode === 'circuit'
        ? 4
        : effectiveMode === 'championship'
          ? 3
          : save.settings.preferredLaps;

    const activeMapSpec: MapSpec | CustomMapSpec =
      (activeMpRoom && activeMpRoom.customMap) ||
      save.customMaps.find((m) => m.id === (activeMpRoom?.mapId || save.settings.preferredMapId)) ||
      getBuiltInMap(activeMpRoom?.mapId || save.settings.preferredMapId);

    const showTouchControls =
      save.settings.controlScheme === 'touch' ||
      (save.settings.controlScheme === 'auto' && hasTouchDevice);

    const updateSteerFromSets = () => {
      const l = steerPointersRef.current.left.size > 0;
      const r = steerPointersRef.current.right.size > 0;
      mobileInputRef.current.steer = l && !r ? 1 : r && !l ? -1 : 0;
    };

    const resultCoins = raceResult
      ? raceResult.raceMode === 'practice'
        ? 60
        : raceResult.raceMode === 'trial'
          ? 240
          : raceResult.position === 1
            ? 500
            : raceResult.position === 2
              ? 320
              : raceResult.position === 3
                ? 200
                : 120
      : 0;
    const resultXp = raceResult
      ? raceResult.raceMode === 'practice'
        ? 60
        : raceResult.raceMode === 'trial'
          ? 180
          : raceResult.position === 1
            ? 300
            : raceResult.position === 2
              ? 200
              : raceResult.position === 3
                ? 130
                : 85
      : 0;
    const raceTrackCoinBonus = (raceResult?.trackCoinsCollected ?? 0) * COIN_PER_TRACK_PICKUP;
    const activeModeMeta = RACE_MODE_LIST.find((m) => m.id === effectiveMode);

    const minimapPathD =
      telemetry.minimapTrack.length > 2
        ? telemetry.minimapTrack
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.nx.toFixed(1)} ${p.ny.toFixed(1)}`)
            .join(' ') + ' Z'
        : '';

    return (
      <div
        className={`app-viewport overflow-hidden bg-[#060b10] select-none ${
          expandedViewport ? 'fixed inset-0 z-50 h-[100dvh] w-screen' : 'relative h-[100dvh] w-screen'
        }`}
      >
        <RaceCanvas
          playerCar={playerCar}
          upgradeLevel={upgradeLvl}
          customPaintHex={save.carColors[playerCar.id]}
          playerName={save.playerName}
          selectedDriverIndex={save.selectedPlayerIndex}
          mapSpec={activeMapSpec}
          totalLaps={effectiveLaps}
          weather={effectiveWeather}
          raceMode={effectiveMode}
          qualityLevel={save.settings.qualityLevel}
          cameraSensitivity={save.settings.cameraSensitivity}
          paused={racePaused}
          raceRunId={raceRunId}
          mobileInputRef={mobileInputRef}
          multiplayer={mpConfig}
          onRaceStart={() => platformSDKManager.gameplayStart()}
          onTrackCoin={handleTrackCoin}
          onTelemetry={setTelemetry}
          onFinish={handleRaceFinish}
        />

        {/* Projected 3D Driver Nameplates */}
        {!raceResult &&
          telemetry.nameplates.map(
            (np) =>
              np.visible && (
                <div
                  key={np.id}
                  style={{
                    transform: `translate3d(${Math.round(np.x)}px, ${Math.round(np.y)}px, 0) translate(-50%, -100%)`,
                  }}
                  className={`pointer-events-none absolute left-0 top-0 rounded px-2 py-0.5 text-[10px] sm:text-[11px] font-bold tracking-wide shadow ${
                    np.isPlayer
                      ? 'border border-red-500/80 bg-[#0b131d]/90 text-red-300'
                      : 'border border-slate-700/70 bg-[#0b131d]/82 text-slate-200'
                  }`}
                >
                  <span>{np.name}</span>
                  {np.sublabel && (
                    <span className="ml-1.5 font-mono text-[9px] text-amber-400">
                      {np.sublabel}
                    </span>
                  )}
                </div>
              ),
          )}

        {/* Top-Left Telemetry Card (compact on Android portrait so top-right controls never collide) */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 sm:left-4 sm:top-4 z-10 w-[192px] sm:w-76 rounded-2xl border border-slate-700/70 bg-[#080f17]/90 p-2.5 sm:p-3.5 shadow-xl">
          <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] font-semibold text-red-400">
            <span className="truncate">
              {activeMpRoom
                ? `Peer ${activeMpRoom.roomId} · ${activeMapSpec.name}`
                : `${activeModeMeta?.shortLabel ?? 'Race'} · ${activeMapSpec.name}`}
            </span>
            <span
              className={`uppercase shrink-0 ${
                effectiveWeather === 'cyberpunk' ? 'text-cyan-400' : 'text-slate-400'
              }`}
            >
              {effectiveWeather === 'cyberpunk' ? 'CYBER' : effectiveWeather}
            </span>
          </div>

          <div className="mt-1 flex items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1 sm:gap-2">
              <span className="text-2xl sm:text-4xl font-black tabular-nums text-white">
                {String(telemetry.speedKmh).padStart(3, '0')}
              </span>
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-400">KM/H</span>
              <span className="rounded bg-slate-800 px-1 sm:px-1.5 py-0.5 font-mono text-[10px] sm:text-xs font-black text-amber-400">
                G{telemetry.gear}
              </span>
            </div>
            <div className="text-right shrink-0">
              {effectiveMode === 'trial' || effectiveMode === 'practice' ? (
                <span className="rounded bg-red-600/20 px-1.5 py-0.5 text-[10px] sm:text-xs font-black text-red-300 uppercase">
                  {effectiveMode === 'trial' ? 'SOLO' : 'FREE'}
                </span>
              ) : (
                <>
                  <span className="text-lg sm:text-2xl font-black text-amber-400 tabular-nums">
                    {telemetry.position}
                  </span>
                  <span className="text-[11px] sm:text-sm font-bold text-slate-400">
                    /{telemetry.totalRacers}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* RPM Bar */}
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                telemetry.rpm01 > 0.85 ? 'bg-rose-500' : 'bg-amber-400'
              }`}
              style={{ width: `${Math.round(telemetry.rpm01 * 100)}%` }}
            />
          </div>

          {/* Nitrous Bar */}
          <div className="mt-1.5 flex items-center gap-1.5 sm:gap-2">
            <span className="flex items-center gap-0.5 sm:gap-1 text-[9px] sm:text-[10px] font-bold text-sky-400 shrink-0">
              <Flame className="h-3 w-3" /> NITRO
            </span>
            <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  telemetry.boosting ? 'bg-cyan-300' : 'bg-sky-500'
                }`}
                style={{ width: `${Math.round(telemetry.nitro01 * 100)}%` }}
              />
            </div>
            <span className="hidden sm:inline font-mono text-[10px] text-slate-400">Shift</span>
          </div>

          <div className="mt-1.5 sm:mt-2 flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-slate-200 tabular-nums">
            <span>
              LAP {telemetry.currentLap}/{telemetry.totalLaps}
            </span>
            <span className="flex items-center gap-0.5 text-amber-400">
              <Coins className="h-3 w-3" /> +{telemetry.trackCoinsCollected * COIN_PER_TRACK_PICKUP}c
            </span>
            <span className="text-slate-300">{formatRaceTime(telemetry.elapsedSeconds)}</span>
          </div>

          <div className="mt-1 flex items-center justify-between text-[9px] sm:text-[10px] font-semibold text-slate-400 tabular-nums">
            <span className="flex items-center gap-1">
              <Clock className="h-2.5 w-2.5 text-slate-500" />
              Lap: {formatRaceTime(telemetry.currentLapTime)}
            </span>
            <span>
              Best:{' '}
              {telemetry.bestLapTime > 0
                ? formatRaceTime(telemetry.bestLapTime)
                : '--:--'}
            </span>
            <span className="hidden sm:inline">
              {(telemetry.distanceMeters / 1000).toFixed(2)} km
            </span>
          </div>

          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-red-500 transition-all duration-100"
              style={{ width: `${Math.round(telemetry.courseProgress01 * 100)}%` }}
            />
          </div>
        </div>

        {/* Top-Right Minimap + Control Mode Toggle + Fullscreen + Pause */}
        <div className="absolute right-2.5 top-2.5 sm:right-4 sm:top-4 z-10 flex items-start gap-1.5 sm:gap-2">
          {minimapPathD && (
            <div className="pointer-events-none hidden sm:block h-24 w-24 sm:h-28 sm:w-28 rounded-2xl border border-slate-700/70 bg-[#080f17]/88 p-2 shadow-xl">
              <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
                <path
                  d={minimapPathD}
                  fill="none"
                  stroke="#334155"
                  strokeWidth="7"
                  strokeLinejoin="round"
                />
                <path
                  d={minimapPathD}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {telemetry.minimapDots.map((dot) => (
                  <circle
                    key={dot.id}
                    cx={dot.nx}
                    cy={dot.ny}
                    r={dot.isPlayer ? 4.4 : 3.4}
                    fill={dot.isPlayer ? '#f97316' : dot.isRemote ? '#38bdf8' : '#e2e8f0'}
                    stroke="#090d14"
                    strokeWidth="1.2"
                  />
                ))}
              </svg>
            </div>
          )}

          {!raceResult && (
            <div className="flex flex-row flex-wrap justify-end gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUi('click');
                  updateSave((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      controlScheme: showTouchControls ? 'keyboard' : 'touch',
                    },
                  }));
                }}
                title="Toggle Mobile Touch Controls / PC Keyboard"
                aria-label="Toggle Mobile Touch Controls or Keyboard"
                className="flex h-10 sm:h-auto items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0a121b]/90 px-2.5 sm:px-3 py-2 text-[11px] font-bold text-slate-200 uppercase shadow-lg hover:bg-slate-800 cursor-pointer"
              >
                {showTouchControls ? (
                  <Gamepad2 className="h-4 w-4 text-red-400" />
                ) : (
                  <Keyboard className="h-4 w-4 text-sky-400" />
                )}
                <span className="hidden sm:inline">
                  {showTouchControls ? 'Touch Pad' : 'Keys'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className={`flex h-10 sm:h-auto items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-2 text-[11px] font-bold uppercase shadow-lg cursor-pointer ${
                  isFullscreen
                    ? 'border-cyan-500/60 bg-cyan-950/80 text-cyan-200 hover:bg-cyan-900/80'
                    : 'border-slate-700 bg-[#0a121b]/90 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4 text-cyan-300" />
                ) : (
                  <Maximize2 className="h-4 w-4 text-slate-200" />
                )}
                <span className="hidden md:inline">
                  {isFullscreen ? 'Exit Full' : 'Fullscreen'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => audioAdController.toggleManualMute()}
                title={audioState.manualMuted ? 'Unmute Audio' : 'Mute Audio'}
                aria-label={audioState.manualMuted ? 'Unmute Audio' : 'Mute Audio'}
                className={`flex h-10 sm:h-auto items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-2 text-[11px] font-bold uppercase shadow-lg cursor-pointer ${
                  audioState.manualMuted
                    ? 'border-amber-500/60 bg-amber-950/80 text-amber-200'
                    : 'border-slate-700 bg-[#0a121b]/90 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {audioState.manualMuted ? (
                  <VolumeX className="h-4 w-4 text-amber-300" />
                ) : (
                  <Volume2 className="h-4 w-4 text-slate-200" />
                )}
                <span className="hidden lg:inline">
                  {audioState.manualMuted ? 'Muted' : 'Sound'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUi('click');
                  setRacePaused(true);
                }}
                aria-label="Pause Race"
                className="flex h-10 sm:h-auto items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0a121b]/90 px-2.5 sm:px-3.5 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-lg hover:bg-slate-800 cursor-pointer"
              >
                <Pause className="h-4 w-4 text-red-400" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            </div>
          )}
        </div>

        {/* Live Achievement Toast */}
        {unlockedToast && (
          <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 flex items-center gap-2 rounded-xl border border-amber-400/60 bg-[#0c141e]/95 px-4 py-2 text-xs font-bold text-amber-300 shadow-2xl">
            <Award className="h-4 w-4" />
            <span>{unlockedToast}</span>
          </div>
        )}

        {/* Compact Top-Center Live Stunt Score & Combo HUD */}
        {!raceResult &&
          !racePaused &&
          telemetry.raceStarted &&
          (telemetry.stuntScore > 0 ||
            telemetry.activeStuntText ||
            telemetry.landingBanner ||
            telemetry.nitroPickupToast) && (
            <div className="pointer-events-none absolute left-1/2 top-2.5 sm:top-4 z-10 -translate-x-1/2 flex flex-col items-center gap-1 max-w-[210px] sm:max-w-xs">
              {telemetry.stuntScore > 0 && (
                <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-[#080f17]/90 px-2.5 py-1 shadow-lg">
                  <span className="text-[10px] sm:text-xs font-black tracking-wide text-amber-400 tabular-nums">
                    {telemetry.stuntScore.toLocaleString()} STUNT
                  </span>
                  {telemetry.comboCount > 1 && (
                    <span className="rounded bg-fuchsia-600/85 px-1.5 py-0.5 text-[9px] font-black text-white tabular-nums">
                      x{telemetry.comboCount}
                    </span>
                  )}
                </div>
              )}

              {telemetry.activeStuntText && (
                <div className="rounded-lg border border-cyan-400/60 bg-cyan-950/90 px-2.5 py-0.5 text-[10px] sm:text-xs font-black uppercase tracking-wide text-cyan-200 shadow-lg">
                  {telemetry.activeStuntText}
                  {telemetry.airTime > 0.15 && !telemetry.inLoop && (
                    <span className="ml-1.5 font-mono text-amber-300 tabular-nums">
                      {telemetry.airTime.toFixed(1)}s · {Math.round(telemetry.jumpDistance)}m
                    </span>
                  )}
                </div>
              )}

              {telemetry.landingBanner && !telemetry.activeStuntText && (
                <div
                  className={`rounded-lg border px-2.5 py-0.5 text-[10px] sm:text-xs font-black uppercase tracking-wide shadow-lg ${
                    telemetry.landingBanner.quality === 'perfect'
                      ? 'border-emerald-400/70 bg-emerald-950/90 text-emerald-200'
                      : telemetry.landingBanner.quality === 'rough'
                        ? 'border-rose-400/70 bg-rose-950/90 text-rose-200'
                        : 'border-amber-400/70 bg-amber-950/90 text-amber-200'
                  }`}
                >
                  {telemetry.landingBanner.text} +{telemetry.landingBanner.points}
                </div>
              )}

              {telemetry.nitroPickupToast && (
                <div className="rounded-md border border-sky-400/60 bg-sky-950/90 px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-sky-200 shadow">
                  {telemetry.nitroPickupToast}
                </div>
              )}
            </div>
          )}

        {/* Center Countdown */}
        {telemetry.countdownText && !racePaused && !raceResult && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div className="rounded-2xl border border-amber-500/40 bg-[#070d14]/82 px-8 py-4 sm:px-10 sm:py-5 text-5xl sm:text-6xl font-black tracking-tight text-amber-400 shadow-2xl">
              {telemetry.countdownText}
            </div>
          </div>
        )}

        {/* Multi-Touch Mobile Driving Controls (responsive for Android portrait & landscape) */}
        {showTouchControls && !racePaused && !raceResult && (
          <div className="pointer-events-none absolute inset-x-2.5 sm:inset-x-5 bottom-3 sm:bottom-4 z-10 flex items-end justify-between touch-none">
            <div className="pointer-events-auto flex gap-2 sm:gap-2.5 touch-none">
              <button
                type="button"
                aria-label="Steer Left"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  steerPointersRef.current.left.add(e.pointerId);
                  updateSteerFromSets();
                }}
                onPointerUp={(e) => {
                  steerPointersRef.current.left.delete(e.pointerId);
                  updateSteerFromSets();
                }}
                onPointerCancel={(e) => {
                  steerPointersRef.current.left.delete(e.pointerId);
                  updateSteerFromSets();
                }}
                className="flex h-14 w-14 sm:h-18 sm:w-18 items-center justify-center rounded-2xl border border-slate-600/80 bg-[#0a121b]/88 text-white active:bg-red-600 touch-none select-none shadow-lg"
              >
                <ChevronLeft className="h-7 w-7 sm:h-8 sm:w-8" />
              </button>
              <button
                type="button"
                aria-label="Steer Right"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  steerPointersRef.current.right.add(e.pointerId);
                  updateSteerFromSets();
                }}
                onPointerUp={(e) => {
                  steerPointersRef.current.right.delete(e.pointerId);
                  updateSteerFromSets();
                }}
                onPointerCancel={(e) => {
                  steerPointersRef.current.right.delete(e.pointerId);
                  updateSteerFromSets();
                }}
                className="flex h-14 w-14 sm:h-18 sm:w-18 items-center justify-center rounded-2xl border border-slate-600/80 bg-[#0a121b]/88 text-white active:bg-red-600 touch-none select-none shadow-lg"
              >
                <ChevronRight className="h-7 w-7 sm:h-8 sm:w-8" />
              </button>
            </div>

            <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:flex-row sm:items-end sm:gap-2 touch-none">
              <button
                type="button"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  mobileInputRef.current.boost = true;
                }}
                onPointerUp={() => {
                  mobileInputRef.current.boost = false;
                }}
                onPointerCancel={() => {
                  mobileInputRef.current.boost = false;
                }}
                className="h-11 sm:h-16 rounded-2xl border border-sky-500/50 bg-[#0a121b]/88 px-3.5 sm:px-4 text-[11px] sm:text-xs font-extrabold tracking-wider text-sky-300 uppercase active:bg-sky-600 active:text-white touch-none select-none shadow-lg"
              >
                Nitro
              </button>
              <div className="flex items-end gap-2 touch-none">
                <button
                  type="button"
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    mobileInputRef.current.brake = true;
                  }}
                  onPointerUp={() => {
                    mobileInputRef.current.brake = false;
                  }}
                  onPointerCancel={() => {
                    mobileInputRef.current.brake = false;
                  }}
                  className="h-14 sm:h-18 rounded-2xl border border-rose-500/50 bg-[#0a121b]/88 px-3.5 sm:px-4 text-[11px] sm:text-xs font-extrabold tracking-wider text-rose-300 uppercase active:bg-rose-600 active:text-white touch-none select-none shadow-lg"
                >
                  Brake
                </button>
                <button
                  type="button"
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    mobileInputRef.current.throttle = 1;
                  }}
                  onPointerUp={() => {
                    mobileInputRef.current.throttle = 0;
                  }}
                  onPointerCancel={() => {
                    mobileInputRef.current.throttle = 0;
                  }}
                  className="h-16 sm:h-22 rounded-2xl border border-emerald-500/50 bg-[#0a121b]/88 px-5 sm:px-6 text-xs font-extrabold tracking-wider text-emerald-300 uppercase active:bg-emerald-600 active:text-white touch-none select-none shadow-lg"
                >
                  Gas
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pause Modal */}
        {racePaused && !raceResult && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#04080e]/85 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0c141e] p-6 shadow-2xl">
              <h2 className="text-center text-2xl font-black tracking-tight text-white">
                RACE PAUSED
              </h2>
              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUi('confirm');
                    setRacePaused(false);
                  }}
                  className="w-full rounded-xl bg-red-600 py-3 text-xs font-extrabold tracking-wider text-white uppercase hover:bg-red-500 cursor-pointer"
                >
                  Resume Race
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUi('click');
                    setSettingsReturnTo('pause');
                    setScreen('settings');
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-slate-800 py-3 text-xs font-bold tracking-wider text-slate-200 uppercase hover:bg-slate-700 cursor-pointer"
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUi('back');
                    setRacePaused(false);
                    if (activeMpRoom) {
                      mp.leaveRoom();
                      setActiveMpRoom(null);
                    }
                    setScreen('garage');
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-bold tracking-wider text-slate-300 uppercase hover:bg-slate-800 cursor-pointer"
                >
                  Exit to Garage
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Race Results Modal with Rewarded Double Bonus & Auto-Return */}
        {raceResult && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#04080e]/88 p-4">
            <div className="racing-scroll w-full max-w-md max-h-[92dvh] rounded-2xl border border-slate-700 bg-[#0c141e] p-5 sm:p-6 shadow-2xl">
              <p className="text-center text-xs font-bold text-red-400">
                {activeMpRoom
                  ? `Peer Room ${activeMpRoom.roomId} · ${raceResult.mapName}`
                  : `${activeModeMeta?.name ?? 'Race'} · ${raceResult.mapName}`}
              </p>
              <h2
                className={`mt-1 text-center text-3xl font-black tracking-tight ${
                  raceResult.position === 1 ? 'text-amber-400' : 'text-white'
                }`}
              >
                {raceResult.raceMode === 'practice'
                  ? 'PRACTICE COMPLETE'
                  : raceResult.raceMode === 'trial'
                    ? 'TIME TRIAL COMPLETE'
                    : raceResult.position === 1
                      ? 'YOU WIN!'
                      : `FINISHED #${raceResult.position}`}
              </h2>

              <div className="mt-4 space-y-2 rounded-xl border border-slate-800 bg-slate-900/80 p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Driver</span>
                  <span className="font-bold text-white">{save.playerName}</span>
                </div>
                {raceResult.raceMode !== 'trial' && raceResult.raceMode !== 'practice' && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Final Position</span>
                    <span className="font-extrabold text-white tabular-nums">
                      {raceResult.position} / {raceResult.totalRacers}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">Race Time</span>
                  <span className="font-bold text-white tabular-nums">
                    {formatRaceTime(raceResult.finishTime)}
                  </span>
                </div>
                {raceResult.bestLapTime > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Best Lap</span>
                    <span className="font-bold text-cyan-300 tabular-nums">
                      {formatRaceTime(raceResult.bestLapTime)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">Top Speed / Distance</span>
                  <span className="font-bold text-white tabular-nums">
                    {Math.round(raceResult.topSpeedKmh)} km/h ·{' '}
                    {(raceResult.distanceMeters / 1000).toFixed(2)} km
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Track Coins Picked</span>
                  <span className="font-bold text-amber-400 tabular-nums">
                    {raceResult.trackCoinsCollected} (+{raceTrackCoinBonus}c)
                  </span>
                </div>
                {(raceResult.stuntScore > 0 || raceResult.longestJumpMeters > 0) && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Stunts · Jump · Loops</span>
                    <span className="font-bold text-fuchsia-300 tabular-nums">
                      {raceResult.stuntScore.toLocaleString()} pts · {raceResult.longestJumpMeters}m ·{' '}
                      {raceResult.loopsCompleted}L / {raceResult.totalFlips}F
                    </span>
                  </div>
                )}
                {raceResult.opponentList.length > 0 && (
                  <div className="flex justify-between gap-4">
                    <span className="shrink-0 text-slate-400">Opponents</span>
                    <span className="truncate text-right text-slate-300">
                      {raceResult.opponentList.join(', ')}
                    </span>
                  </div>
                )}
                <div className="border-t border-slate-800 pt-2.5 flex justify-between font-extrabold">
                  <span className="text-slate-300">Finish Bonus + XP</span>
                  <span className="text-emerald-400 tabular-nums">
                    +{resultCoins * (resultBonusDoubled ? 2 : 1)} Coins · +{resultXp} XP
                  </span>
                </div>
              </div>

              {raceResult.raceMode === 'championship' &&
                save.championship.lastStandings.length > 0 && (
                  <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs">
                    <p className="mb-1.5 font-extrabold text-amber-300 uppercase">
                      {save.championship.active
                        ? `Championship Standings (Next: Round ${save.championship.roundIndex + 1}/3)`
                        : 'Final Championship Standings'}
                    </p>
                    <div className="space-y-1">
                      {save.championship.lastStandings.map((row, idx) => (
                        <div key={row.name} className="flex justify-between">
                          <span className={row.isPlayer ? 'font-bold text-white' : 'text-slate-300'}>
                            {idx + 1}. {row.name}
                          </span>
                          <span className="font-mono font-bold text-amber-400">{row.points} pts</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {!activeMpRoom && !resultBonusDoubled && sdkSnapshot.rewardedAdsAvailable && (
                <button
                  type="button"
                  disabled={adBusy}
                  onClick={() => void handleRewardDoubleFinishBonus()}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 py-2.5 text-xs font-extrabold tracking-wider text-amber-300 uppercase hover:bg-amber-500/25 cursor-pointer"
                >
                  <Video className="h-4 w-4" />
                  Watch Ad · 2x Finish Bonus (+{resultCoins} Coins)
                </button>
              )}

              {autoReturnSec !== null && (
                <p className="mt-3 text-center text-xs font-semibold text-slate-400">
                  {adBusy ? (
                    'Paused for Ad...'
                  ) : (
                    <>
                      Returning to Garage in{' '}
                      <span className="font-bold text-red-400 tabular-nums">{autoReturnSec}s</span>...
                    </>
                  )}
                </p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3">
                {activeMpRoom ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUi('confirm');
                      setRaceResult(null);
                      setAutoReturnSec(null);
                      mp.resetLobby();
                      setActiveMpRoom(null);
                      setScreen('multiplayer');
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-800 py-3 text-xs font-extrabold tracking-wider text-slate-200 uppercase hover:bg-slate-700 cursor-pointer"
                  >
                    Back to Room
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={adBusy}
                    onClick={() => {
                      const runNext = () => launchLocalRace(activeRaceMode);
                      if (platformSDKManager.canShowAds('midgame') && activeRaceMode !== 'practice') {
                        setAdBusy(true);
                        void platformSDKManager.showAd('midgame').finally(() => {
                          setAdBusy(false);
                          runNext();
                        });
                      } else {
                        runNext();
                      }
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-800 py-3 text-xs font-extrabold tracking-wider text-slate-200 uppercase hover:bg-slate-700 cursor-pointer"
                  >
                    {activeRaceMode === 'championship' && save.championship.active
                      ? `Round ${save.championship.roundIndex + 1}/3`
                      : 'Race Again'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={adBusy}
                  onClick={() => {
                    soundEngine.playUi('back');
                    const wasSolo = !activeMpRoom;
                    setRaceResult(null);
                    setResultBonusDoubled(false);
                    setAutoReturnSec(null);
                    if (activeMpRoom) {
                      mp.resetLobby();
                      setActiveMpRoom(null);
                    }
                    setScreen('garage');
                    if (wasSolo && platformSDKManager.canShowAds('midgame')) {
                      setAdBusy(true);
                      void platformSDKManager.showAd('midgame').finally(() => setAdBusy(false));
                    }
                  }}
                  className="rounded-xl bg-red-600 py-3 text-xs font-extrabold tracking-wider text-white uppercase hover:bg-red-500 cursor-pointer"
                >
                  Open Garage
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`app-viewport overflow-hidden bg-[#060b10] ${
        expandedViewport ? 'fixed inset-0 z-50 h-[100dvh] w-screen' : 'relative h-[100dvh] w-screen'
      }`}
    >
      {bootLoading && (
        <LoadingScreen
          progressPct={bootProgress}
          statusLabel={bootStatus}
          platform={sdkSnapshot.platform}
          environment={sdkSnapshot.environment}
        />
      )}

      {/* 3D Garage Showroom (auto-frames entire car inside open center band) */}
      <GarageCanvas
        car={activeGarageCar}
        upgradeLevel={perfLevel}
        customPaintHex={save.carColors[activeGarageCar.id]}
        qualityLevel={save.settings.qualityLevel}
        topOffsetPx={garageTopOffset}
        bottomOffsetPx={garageBottomOffset}
        leftOffsetPx={screen === 'collection' ? Math.min(390, Math.round(viewportWidth * 0.42)) : 0}
      />

      {/* Welcome screen Fullscreen control */}
      {screen === 'welcome' && (
        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          className="absolute right-3 top-3 sm:right-4 sm:top-4 z-40 flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0C10]/94 px-3 py-2 text-xs font-bold text-slate-200 shadow-lg hover:border-red-500/60 hover:text-white cursor-pointer"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4 text-cyan-400" />
          ) : (
            <Maximize2 className="h-4 w-4 text-red-400" />
          )}
          <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
        </button>
      )}

      {/* Driver selection screen */}
      {screen === 'welcome' && (
        <WelcomeDriverScreen
          driverMode={save.driverMode}
          selectedDriverIndex={save.selectedPlayerIndex}
          customName={save.customName}
          onSelectDriver={selectDriverPreset}
          onChangeCustomName={setCustomDriverName}
          onUseCustomName={useCustomDriverName}
          onEnterGarage={handleEnterGarageFromWelcome}
        />
      )}

      {/* Compact Single-Row Top Navigation Bar (scrollable on narrow phones, never covers car) */}
      {screen !== 'welcome' && (
        <header
          ref={headerRef}
          className="pointer-events-none absolute inset-x-2 top-2 sm:inset-x-3 sm:top-2.5 z-20 flex flex-col gap-1"
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0A0C10]/94 px-2 py-1 shadow-lg shrink-0">
              {sdkSnapshot.user?.profilePictureUrl ? (
                <img
                  src={sdkSnapshot.user.profilePictureUrl}
                  alt={sdkSnapshot.user.username}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-lg border border-red-500/60 object-cover shrink-0"
                />
              ) : (
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-red-600 text-white shadow shrink-0">
                  <Car className="h-3.5 w-3.5" />
                </div>
              )}
              <div className="min-w-0 leading-tight">
                <h1 className="font-display text-[11px] font-bold tracking-wide text-white whitespace-nowrap">
                  City Car Racing
                </h1>
                <p className="text-[9px] font-semibold text-slate-400 truncate max-w-[100px] sm:max-w-[180px]">
                  {sdkSnapshot.user ? sdkSnapshot.user.username : save.playerName} · Lv.{driverLevel}
                </p>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto max-w-full pb-0.5">
              <div className="flex h-7 items-center gap-1 rounded-lg border border-amber-500/30 bg-[#0A0C10]/94 px-2 text-[10px] font-extrabold text-amber-400 shadow tabular-nums shrink-0">
                <Coins className="h-3 w-3" />
                <span>{save.coins}</span>
              </div>

              {sdkSnapshot.rewardedAdsAvailable && (
                <button
                  type="button"
                  disabled={adBusy}
                  onClick={() => void handleRewardFreeCoins()}
                  title="Watch Rewarded Ad for +150 Coins"
                  className="flex h-7 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 text-[10px] font-extrabold text-amber-300 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Video className="h-3 w-3" />
                  <span>+{REWARD_AD_COIN_BONUS}c</span>
                </button>
              )}

              {[
                { id: 'tracks' as ScreenMode, label: 'Tracks', icon: MapIcon },
                { id: 'collection' as ScreenMode, label: 'Cars', icon: Car },
                { id: 'multiplayer' as ScreenMode, label: 'MP', icon: Users },
                { id: 'leaderboards' as ScreenMode, label: 'Ranks', icon: Globe },
                { id: 'shop' as ScreenMode, label: 'Shop', icon: ShoppingBag },
                { id: 'profile' as ScreenMode, label: 'Profile', icon: User },
                { id: 'achievements' as ScreenMode, label: 'Awards', icon: Trophy },
                { id: 'settings' as ScreenMode, label: 'Settings', icon: Settings },
                { id: 'howToPlay' as ScreenMode, label: 'Keys', icon: HelpCircle },
                { id: 'about' as ScreenMode, label: 'About', icon: Info },
              ].map((nav) => {
                const Icon = nav.icon;
                const active = screen === nav.id;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playUi('click');
                      if (nav.id === 'collection') {
                        setCollectionInspectIdx(save.selectedCarIndex);
                      }
                      if (nav.id === 'settings') {
                        setSettingsReturnTo('garage');
                      }
                      setScreen(nav.id);
                    }}
                    title={nav.label}
                    aria-label={nav.label}
                    className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-red-500 bg-red-600 text-white'
                        : 'border-white/10 bg-[#0A0C10]/94 text-slate-300 hover:border-red-500/60 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span className="hidden lg:inline">{nav.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => audioAdController.toggleManualMute()}
                title={audioState.manualMuted ? 'Unmute Audio' : 'Mute Audio'}
                aria-label={audioState.manualMuted ? 'Unmute Audio' : 'Mute Audio'}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border transition cursor-pointer shrink-0 ${
                  audioState.manualMuted
                    ? 'border-amber-500/60 bg-amber-950/85 text-amber-200'
                    : 'border-white/10 bg-[#0A0C10]/94 text-slate-300 hover:border-red-500/60 hover:text-white'
                }`}
              >
                {audioState.manualMuted ? (
                  <VolumeX className="h-3 w-3 text-amber-300" />
                ) : (
                  <Volume2 className="h-3 w-3" />
                )}
              </button>

              {sdkSnapshot.platform !== 'android' && (
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border transition cursor-pointer shrink-0 ${
                    isFullscreen
                      ? 'border-cyan-500/60 bg-cyan-950/85 text-cyan-200'
                      : 'border-white/10 bg-[#0A0C10]/94 text-slate-300 hover:border-red-500/60 hover:text-white'
                  }`}
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-3 w-3 text-cyan-300" />
                  ) : (
                    <Maximize2 className="h-3 w-3" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Non-overlapping web portal banner (hidden on Android since native AdView sits cleanly below WebView) */}
          {sdkSnapshot.platform !== 'android' && (
            <CrazyBanner
              containerId="cg-banner-garage"
              active={screen === 'garage' && !showImportCar && !showImportMap}
              className="mx-auto"
            />
          )}

          {/* Compact Achievement / Toast Notification */}
          {screen === 'garage' &&
            (unlockedToast || save.achievements.some((a) => a.unlocked && !a.rewardClaimed)) && (
              <div className="flex items-center justify-between gap-2">
                {save.achievements.some((a) => a.unlocked && !a.rewardClaimed) ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUi('click');
                      setScreen('achievements');
                    }}
                    className="pointer-events-auto flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-[#0b161d]/95 px-2.5 py-1 text-[10px] font-bold text-emerald-300 shadow cursor-pointer"
                  >
                    <Trophy className="h-3 w-3" />
                    Claim Reward
                  </button>
                ) : (
                  <span />
                )}

                {unlockedToast && (
                  <div className="pointer-events-none flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-[#0c141e]/95 px-2.5 py-1 text-[10px] font-bold text-amber-300 shadow-xl">
                    <Award className="h-3 w-3 shrink-0" />
                    <span className="truncate max-w-[200px] sm:max-w-none">{unlockedToast}</span>
                  </div>
                )}
              </div>
            )}
        </header>
      )}

      {/* Compact Mobile-First Garage Control Dock */}
      {screen === 'garage' && (
        <div
          ref={dockRef}
          className={`pointer-events-none absolute inset-x-0 bottom-1.5 sm:bottom-2.5 z-20 flex flex-col items-center px-2 sm:px-3 transition-transform duration-200 ${
            hudCollapsed ? 'translate-y-[calc(100%-22px)]' : 'translate-y-0'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.playUi('click');
              setHudCollapsed((c) => !c);
            }}
            className="pointer-events-auto mb-1 flex items-center gap-1 rounded-full border border-white/15 bg-[#0A0C10]/96 px-2.5 py-0.5 text-[9px] font-bold tracking-wider text-slate-300 uppercase shadow cursor-pointer"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="h-3 w-3 text-red-500" /> Controls
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3 text-red-500" /> Hide
              </>
            )}
          </button>

          <div className="racing-scroll pointer-events-auto w-full max-w-[980px] max-h-[46dvh] rounded-xl border border-white/10 bg-[#0A0C10]/95 p-2 sm:p-2.5 shadow-2xl">
            <div className="grid gap-2 md:grid-cols-[1.2fr_0.95fr_1.55fr] md:items-center">
              {/* Car Name, Specs, Paint Dots & Prev/Next/Upgrade */}
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[9px] font-semibold text-slate-400">
                      <span className="text-red-500">Class {activeGarageCar.classLetter}</span>
                      <span>·</span>
                      <span className="text-amber-400 tabular-nums">
                        {getEnginePowerHp(activeGarageCar, perfLevel)} HP
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {save.selectedCarIndex + 1}/{allCars.length}
                      </span>
                    </div>
                    <h2 className="font-display text-sm sm:text-base font-bold tracking-tight text-white truncate">
                      {activeGarageCar.displayName}
                    </h2>
                  </div>
                  <span className="shrink-0 text-[9px] font-bold text-red-400 uppercase">
                    {UPGRADE_STAGE_LABELS[perfLevel]}
                  </span>
                </div>

                <div className="mt-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    <Palette className="h-3 w-3 text-slate-400 shrink-0" />
                    {GARAGE_PAINT_SWATCHES.map((sw) => {
                      const activeSwatch = (save.carColors[activeGarageCar.id] || '') === sw.hex;
                      return (
                        <button
                          key={sw.name}
                          type="button"
                          title={sw.name}
                          aria-label={`Paint ${sw.name}`}
                          onClick={() => handleApplyCosmeticPaint(activeGarageCar.id, sw.hex)}
                          className={`h-3.5 w-3.5 shrink-0 rounded-full border cursor-pointer ${
                            activeSwatch ? 'border-white ring-1 ring-red-500' : 'border-white/25'
                          }`}
                          style={{ backgroundColor: sw.hex || activeGarageCar.primaryColor }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="mt-1.5 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepUnlockedCar(-1)}
                    className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    <ChevronLeft className="h-3 w-3" /> Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => stepUnlockedCar(1)}
                    className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    Next <ChevronRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleUpgradeCar}
                    disabled={perfLevel >= 5 || save.coins < UPGRADE_COST}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold truncate ${
                      perfLevel >= 5
                        ? 'border border-emerald-600/40 bg-emerald-950/50 text-emerald-400 cursor-default'
                        : save.coins >= UPGRADE_COST
                          ? 'border border-amber-500/50 bg-amber-500/15 text-amber-300 cursor-pointer'
                          : 'border border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Wrench className="h-3 w-3 shrink-0" />
                    {perfLevel >= 5 ? 'MAX' : `Stg ${perfLevel + 1} (${UPGRADE_COST}c)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUi('click');
                      setShowImportCar(true);
                    }}
                    title="Import 3D Car"
                    className="flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/90 px-2 py-1 text-[10px] font-bold text-red-300 hover:border-red-500 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Compact Spec Bars (shown on md+ or horizontal 4-col on phone) */}
              <div className="grid grid-cols-4 md:grid-cols-2 gap-x-2.5 gap-y-1 border-y md:border-x md:border-y-0 border-slate-800 py-1.5 md:px-2.5 md:py-0">
                <StatBar label="SPD" value={activeGarageCar.speed} bonus={perfLevel * 2} />
                <StatBar label="ACC" value={activeGarageCar.acceleration} bonus={perfLevel * 2} />
                <StatBar label="HND" value={activeGarageCar.handling} bonus={perfLevel} />
                <StatBar label="BRK" value={activeGarageCar.braking} bonus={perfLevel} />
              </div>

              {/* Mode, 30-Track Selector, Weather, Laps & Launch */}
              <div className="flex flex-col gap-1.5">
                <div className="grid grid-cols-5 gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-0.5">
                  {RACE_MODE_LIST.map((mode) => {
                    const selected = save.settings.preferredRaceMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        title={mode.description}
                        onClick={() => {
                          soundEngine.playUi('click');
                          updateSave((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, preferredRaceMode: mode.id },
                          }));
                        }}
                        className={`rounded px-0.5 py-0.5 text-[9px] font-bold truncate cursor-pointer ${
                          selected ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {mode.id === 'championship'
                          ? `R${save.championship.roundIndex + 1}`
                          : mode.id === 'quick'
                            ? 'Quick'
                            : mode.id === 'trial'
                              ? 'Trial'
                              : mode.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUi('click');
                      setScreen('tracks');
                    }}
                    className="flex flex-1 min-w-0 items-center justify-between gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-white hover:border-red-500 cursor-pointer"
                  >
                    <span className="flex items-center gap-1 min-w-0">
                      <MapIcon className="h-3 w-3 shrink-0 text-red-400" />
                      <span className="truncate">{activeMapSpecSummary.name}</span>
                    </span>
                    <span className="shrink-0 text-[9px] text-slate-400">
                      {BUILT_IN_MAPS.length} Tracks
                    </span>
                  </button>

                  <div className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-slate-900/90 p-0.5 shrink-0">
                    {[1, 2, 3, 4, 5].map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => {
                          soundEngine.playUi('click');
                          updateSave((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, preferredLaps: l },
                          }));
                        }}
                        className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold cursor-pointer ${
                          save.settings.preferredLaps === l
                            ? 'bg-red-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {l}L
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_auto] gap-1 items-center">
                  <div className="grid grid-cols-4 gap-0.5 rounded-lg border border-slate-800 bg-slate-900/90 p-0.5">
                    {(['day', 'night', 'overcast', 'cyberpunk'] as CircuitWeather[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          soundEngine.playUi('click');
                          updateSave((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, weather: w },
                          }));
                        }}
                        className={`rounded py-0.5 px-1 text-[9px] font-bold uppercase cursor-pointer truncate ${
                          save.settings.weather === w
                            ? w === 'cyberpunk'
                              ? 'bg-gradient-to-r from-cyan-600 to-fuchsia-600 text-white'
                              : 'bg-slate-700 text-white'
                            : w === 'cyberpunk'
                              ? 'text-cyan-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {w === 'cyberpunk' ? 'Cyber' : w}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUi('click');
                      setShowImportMap(true);
                    }}
                    title="Import Map"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[9px] font-bold text-red-300 hover:border-red-500 cursor-pointer shrink-0"
                  >
                    +Map
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={adBusy}
                    onClick={() => void handleQuickPeerRace()}
                    className="flex items-center justify-center gap-1 rounded-lg bg-red-600 py-2 text-[11px] font-black tracking-wide text-white uppercase shadow hover:bg-red-500 cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    {adBusy ? 'Loading...' : 'Race Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUi('confirm');
                      setScreen('multiplayer');
                    }}
                    className="flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#151821] py-2 text-[11px] font-extrabold tracking-wide text-slate-100 uppercase hover:border-red-500 cursor-pointer whitespace-nowrap"
                  >
                    <Users className="h-3 w-3 text-red-400" />
                    Peer Room
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Secondary Screens */}
      {screen === 'tracks' && (
        <TrackSelectModal
          save={save}
          onSelectTrack={(track) => {
            soundEngine.playUi('confirm');
            updateSave((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                preferredMapId: track.id,
                preferredLaps: track.defaultLaps ?? prev.settings.preferredLaps,
                weather:
                  'defaultWeather' in track && track.defaultWeather
                    ? track.defaultWeather
                    : track.isCyberpunk
                      ? 'cyberpunk'
                      : prev.settings.weather,
              },
            }));
          }}
          onStartTrack={(track) => {
            soundEngine.playUi('confirm');
            const laps = track.defaultLaps ?? save.settings.preferredLaps;
            updateSave((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                preferredMapId: track.id,
                preferredLaps: laps,
                weather:
                  'defaultWeather' in track && track.defaultWeather
                    ? track.defaultWeather
                    : track.isCyberpunk
                      ? 'cyberpunk'
                      : prev.settings.weather,
              },
            }));
            setActiveMpRoom(null);
            setActiveRaceMode(save.settings.preferredRaceMode);
            setRaceResult(null);
            setResultBonusDoubled(false);
            setAutoReturnSec(null);
            setRacePaused(false);
            setTelemetry(createInitialTelemetry(laps, save.settings.preferredRaceMode));
            setRaceRunId((n) => n + 1);
            setScreen('race');
          }}
          onPurchaseTrack={handlePurchaseTrack}
          onOpenImportMap={() => setShowImportMap(true)}
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {screen === 'multiplayer' && (
        <MultiplayerModal
          save={save}
          connected={mp.connected}
          peerId={mp.peerId}
          room={mp.room}
          openRooms={mp.openRooms}
          error={mp.error}
          onSelectCar={(idx) => {
            soundEngine.playUi('click');
            updateSave((prev) => ({ ...prev, selectedCarIndex: idx }));
          }}
          onSelectMap={(mapId) => {
            soundEngine.playUi('click');
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, preferredMapId: mapId },
            }));
          }}
          onSelectLaps={(laps) => {
            soundEngine.playUi('click');
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, preferredLaps: laps },
            }));
          }}
          onSelectWeather={(weather) => {
            soundEngine.playUi('click');
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, weather },
            }));
          }}
          onOpenImportMap={() => setShowImportMap(true)}
          onCreateRoom={mp.createRoom}
          onJoinRoom={mp.joinRoom}
          onUpdateRoom={(patch) => {
            if (patch.weather || patch.mapId || patch.laps) {
              updateSave((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  weather: patch.weather ?? prev.settings.weather,
                  preferredMapId: patch.mapId ?? prev.settings.preferredMapId,
                  preferredLaps: patch.laps ?? prev.settings.preferredLaps,
                },
              }));
            }
            mp.updateRoomPlayer(patch);
          }}
          onLeaveRoom={mp.leaveRoom}
          onStartRace={mp.startMultiplayerRace}
          onRefreshRooms={mp.fetchOpenRooms}
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {screen === 'collection' && (
        <CollectionModal
          save={save}
          inspectedIndex={collectionInspectIdx}
          trialCarIds={trialCarIds}
          adsAvailable={sdkSnapshot.rewardedAdsAvailable}
          onInspect={(idx) => {
            soundEngine.playUi('click');
            setCollectionInspectIdx(idx);
          }}
          onSelectCar={(idx) => {
            soundEngine.playUi('confirm');
            updateSave((prev) => ({ ...prev, selectedCarIndex: idx }));
          }}
          onPurchaseCar={handlePurchaseCar}
          onRewardTrialCar={(carId, idx) => void handleRewardTrialCar(carId, idx)}
          onOpenImportCar={() => setShowImportCar(true)}
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {screen === 'leaderboards' && (
        <LeaderboardModal
          save={save}
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {screen === 'shop' && (
        <ShopModal
          save={save}
          selectedCarId={activeGarageCar.id}
          onUnlockCosmeticWithCoins={handleUnlockCosmeticWithCoins}
          onApplyCosmeticPaint={handleApplyCosmeticPaint}
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {screen === 'profile' && (
        <ProfileModal
          save={save}
          sdk={sdkSnapshot}
          onPromptCrazyLogin={() => void handlePromptCrazyLogin()}
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {screen === 'achievements' && (
        <AchievementsModal
          save={save}
          onClaim={handleClaimAchievement}
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {screen === 'settings' && (
        <SettingsModal
          save={save}
          onUpdateSettings={(patch) =>
            updateSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, ...patch },
            }))
          }
          onClose={() => {
            soundEngine.playUi('back');
            setScreen(settingsReturnTo === 'pause' ? 'race' : 'garage');
          }}
        />
      )}

      {screen === 'howToPlay' && (
        <HowToPlayModal
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {screen === 'about' && (
        <AboutUsModal
          onClose={() => {
            soundEngine.playUi('back');
            setScreen('garage');
          }}
        />
      )}

      {showImportCar && (
        <ImportCarModal
          onImportCar={handleImportCar}
          onClose={() => setShowImportCar(false)}
        />
      )}

      {showImportMap && (
        <ImportMapModal
          onImportMap={handleImportMap}
          onClose={() => setShowImportMap(false)}
        />
      )}
    </div>
  );
}

export default App;
