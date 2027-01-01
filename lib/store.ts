import { create } from 'zustand';
import { dateToDays } from './kepler';
import { Scene, sceneDays } from './scenes';
import { canLand } from './surface';
import { moonParent } from './moonSites';

export type CameraMode = 'UNIVERSE' | 'ORBIT' | 'LANDING' | 'FOCUS' | 'SKY';
export type Lang = 'mn' | 'en';

/** Time rates in simulated days per real second (NASA Eyes style) */
export const TIME_RATES: { days: number; label: string }[] = [
    { days: 1 / 86400, label: 'Real time' },
    { days: 1 / 1440, label: '1 min / sec' },
    { days: 1 / 96, label: '15 min / sec' },
    { days: 1 / 24, label: '1 hour / sec' },
    { days: 0.25, label: '6 hours / sec' },
    { days: 1, label: '1 day / sec' },
    { days: 7, label: '1 week / sec' },
    { days: 30.44, label: '1 month / sec' },
    { days: 365.25, label: '1 year / sec' },
];
const DEFAULT_RATE = 1; // 1-based index → real time (LIVE)

const rateToSpeed = (idx: number) => Math.sign(idx) * TIME_RATES[Math.abs(idx) - 1].days;

/** How a landing opens, when a link asks for something special */
export interface LandingStart { night?: boolean; figure?: string; deep?: boolean }

interface AppState {
    time: number;          // Simulation time (days since J2000)
    speed: number;         // Simulated days per real second (signed)
    rateIndex: number;     // ±1..TIME_RATES.length
    isPlaying: boolean;

    cameraMode: CameraMode;
    selectedObject: string | null;
    activePlanet: string | null;
    flightId: number;      // bump to (re)start a camera flight
    cameraDistanceKm: number;
    /** SKY mode: bodies to frame, as seen from Earth */
    skyTargets: string[] | null;
    /** jump instead of flying (used when rendering post images) */
    instantCamera: boolean;
    /** extra framing from the active scene */
    sceneOpts: Pick<Scene, 'surface' | 'fov'> | null;
    lang: Lang;
    /** id of the feed item / post currently shown in the 3D view */
    activeStory: string | null;
    /** Landing: first the camera dives at the planet, then the surface view opens */
    landing: { id: string; phase: 'approach' | 'fade' | 'surface'; live: boolean; trip: boolean; start?: LandingStart } | null;
    /** The camera has reached the chosen planet: its moons and spacecraft can appear */
    arrived: boolean;
    /** The moon or spacecraft being looked at */
    orbiter: string | null;
    /** The close view of a planet with its moons covers the map, so the map can rest */
    covered: boolean;
    /** The opening shot, before the visitor starts exploring */
    intro: boolean;
    /** This browser cannot draw 3D: still pictures instead, and no landing */
    no3D: boolean;
    newsOpen: boolean;

    actions: {
        setTime: (t: number) => void;
        setSpeed: (s: number) => void;
        setRateIndex: (i: number) => void;
        faster: () => void;
        slower: () => void;
        goLive: () => void;
        togglePlay: () => void;
        setIsPlaying: (isPlaying: boolean) => void;
        selectObject: (id: string | null) => void;
        exitFocus: () => void;
        setCameraMode: (mode: CameraMode) => void;
        landOn: (id: string, opts?: { direct?: boolean; trip?: boolean; start?: LandingStart }) => void;
        arrive: () => void;
        setOrbiter: (id: string | null) => void;
        setCovered: (v: boolean) => void;
        setNewsOpen: (open: boolean) => void;
        startIntro: () => void;
        endIntro: () => void;
        setNo3D: () => void;
        fadeOut: () => void;
        touchDown: () => void;
        takeOff: () => void;
        setCameraDistanceKm: (km: number) => void;
        setLang: (l: Lang) => void;
        applyScene: (scene: Scene, opts?: { instant?: boolean; storyId?: string | null; play?: boolean }) => void;
    }
}

const N = TIME_RATES.length;

export const useAppStore = create<AppState>((set, get) => ({
    time: dateToDays(Date.now()),
    speed: rateToSpeed(DEFAULT_RATE),
    rateIndex: DEFAULT_RATE,
    isPlaying: true,
    cameraMode: 'UNIVERSE',
    selectedObject: null,
    activePlanet: null,
    flightId: 0,
    cameraDistanceKm: 0,
    skyTargets: null,
    instantCamera: false,
    sceneOpts: null,
    lang: 'mn',
    activeStory: null,
    landing: null,
    arrived: false,
    orbiter: null,
    covered: false,
    intro: false,
    no3D: false,
    newsOpen: false,

    actions: {
        setTime: (time) => set({ time }),
        setSpeed: (speed) => set({ speed }),
        setRateIndex: (i) => {
            const idx = Math.max(-N, Math.min(N, Math.round(i))) || 1;
            set({ rateIndex: idx, speed: rateToSpeed(idx), isPlaying: true });
        },
        // Stepping through the signed scale: … -2, -1, +1, +2 …
        faster: () => {
            const i = get().rateIndex;
            get().actions.setRateIndex(i === -1 ? 1 : i + 1);
        },
        slower: () => {
            const i = get().rateIndex;
            get().actions.setRateIndex(i === 1 ? -1 : i - 1);
        },
        goLive: () => set({ time: dateToDays(Date.now()), rateIndex: 1, speed: rateToSpeed(1), isPlaying: true }),
        togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),
        setIsPlaying: (isPlaying) => set({ isPlaying }),
        arrive: () => set((s) => (s.arrived ? {} : { arrived: true })),
        setOrbiter: (orbiter) => set({ orbiter }),
        setCovered: (covered) => set({ covered }),
        selectObject: (id) => set((s) => ({
            arrived: false, orbiter: null,
            skyTargets: null, instantCamera: false, activeStory: null, sceneOpts: null, landing: null,
            selectedObject: id,
            activePlanet: id,
            cameraMode: id ? 'FOCUS' : 'UNIVERSE',
            flightId: s.flightId + 1,
            ...(s.landing?.live ? { time: dateToDays(Date.now()) } : {}),
        })),
        exitFocus: () => set((s) => ({
            arrived: false, orbiter: null,
            skyTargets: null, instantCamera: false, activeStory: null, sceneOpts: null, landing: null,
            selectedObject: null,
            activePlanet: null,
            cameraMode: 'UNIVERSE',
            flightId: s.flightId + 1,
        })),
        setCameraMode: (cameraMode) => set((s) => {
            const base = { arrived: false, orbiter: null, skyTargets: null, instantCamera: false, activeStory: null, sceneOpts: null, landing: null };
            if (cameraMode === 'UNIVERSE') {
                return { ...base, cameraMode, selectedObject: null, activePlanet: null, flightId: s.flightId + 1 };
            }
            // Focus / landing need a target; default to Earth
            const target = s.selectedObject ?? 'earth';
            return { ...base, cameraMode, selectedObject: target, activePlanet: target, flightId: s.flightId + 1 };
        }),
        landOn: (id, opts = {}) => {
            const home = moonParent(id) ?? id;                 // a moon belongs to its planet's page
            if (!canLand(home)) return;
            if (get().no3D) { get().actions.selectObject(home); return; }
            set((s) => ({
                skyTargets: null, instantCamera: !!opts.direct, activeStory: null, sceneOpts: null,
                selectedObject: home, activePlanet: home, cameraMode: 'FOCUS', flightId: s.flightId + 1, arrived: false,
                landing: {
                    start: opts.start,
                    id, phase: opts.direct ? 'surface' : 'fade', trip: opts.trip ?? (!opts.direct && home === id),
                    live: s.isPlaying && s.rateIndex === 1 && Math.abs(s.time - dateToDays(Date.now())) < 60 / 86400,
                },
            }));
            // The trip starts far out in space: fade the map out, then open the cockpit
            if (!opts.direct) setTimeout(() => useAppStore.getState().actions.touchDown(), 520);
        },
        setNewsOpen: (newsOpen) => set({ newsOpen }),
        startIntro: () => set({ intro: true }),
        endIntro: () => { set({ intro: false }); useAppStore.getState().actions.selectObject(null); },
        setNo3D: () => set({ no3D: true, landing: null }),
        fadeOut: () => set((s) => (s.landing?.phase === 'approach' ? { landing: { ...s.landing, phase: 'fade' } } : {})),
        touchDown: () => set((s) => (s.landing ? { landing: { ...s.landing, phase: 'surface' } } : {})),
        takeOff: () => set((s) => ({
            landing: null, instantCamera: false, cameraMode: 'FOCUS', flightId: s.flightId + 1,
            // The solar system was paused while we were down there: catch up if it was live
            ...(s.landing?.live ? { time: dateToDays(Date.now()) } : {}),
        })),
        setCameraDistanceKm: (cameraDistanceKm) => set({ cameraDistanceKm }),
        setLang: (lang) => set({ lang }),
        applyScene: (scene, opts = {}) => set((s) => {
            const days = sceneDays(scene);
            const sky = scene.mode === 'SKY';
            return {
                ...(days !== undefined ? { time: days } : {}),
                isPlaying: opts.play ?? (days === undefined ? s.isPlaying : false),
                cameraMode: scene.mode,
                selectedObject: sky ? null : scene.focus ?? null,
                activePlanet: sky ? null : scene.focus ?? null,
                skyTargets: sky ? scene.targets ?? null : null,
                instantCamera: !!opts.instant,
                sceneOpts: { surface: scene.surface, fov: scene.fov },
                activeStory: opts.storyId ?? null,
                landing: null, arrived: false, orbiter: null,
                flightId: s.flightId + 1,
            };
        }),
    }
}));
