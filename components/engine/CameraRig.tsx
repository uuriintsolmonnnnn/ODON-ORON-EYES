"use client";

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { MOUSE, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useAppStore } from '@/lib/store';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { hasOrbit } from '@/lib/orbit';
import { homeView, toMap } from '@/lib/globe';
import { daysToDate, KM_TO_UNITS, gmstDeg } from '@/lib/kepler';

/** Where the camera is, seen from the centre of the chosen body, in its radii */
export const viewFrom = new Vector3(0, 0, 4);
/** on the way to a body; `near`: it is in the middle of the picture and growing */
export const flying = { now: false, near: false, id: '' };
const UP = new Vector3(0, 1, 0);
export const DEFAULT_FOV = 45;
export const OVERVIEW_DISTANCE = 420;      // scene units (~4.2 AU): inner solar system
export const OVERVIEW_DIR = new Vector3(0, 0.55, 0.835).normalize();

const WORLDSET = new Set(['earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);

interface Flight {
    id: string;
    from: Vector3;
    fromDir: Vector3;
    endDir: Vector3;
    L0: number;
    L1: number;
    bump: number;
    t: number;
    duration: number;
}

/** 0→1 with level ends */
const soft = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (t * 6 - 15) + 10); };
/** starts gently, then brakes for a long time: the planet grows steadily instead of popping up at the end */
const arrive = (x: number) => { const t = Math.min(1, Math.max(0, x)), s = t * t * (2 - t); return 1 - Math.pow(1 - s, 2.6); };
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Give a direction a minimum elevation above the ecliptic */
function elevate(dir: Vector3, minY: number) {
    const d = dir.clone();
    if (d.y < minY) d.y = minY;
    return d.normalize();
}

/** A viewing direction that shows the body mostly lit (Sun behind the camera, a bit to the side) */
function litDirection(bodyPos: Vector3, elevation: number) {
    const sunDir = bodyPos.clone().negate().normalize();
    const side = new Vector3().crossVectors(UP, sunDir).normalize();
    return sunDir.multiplyScalar(0.55).addScaledVector(side, 0.8).addScaledVector(UP, elevation).normalize();
}

/** World direction from Earth's centre to a place on its surface at time `days` */
function earthSurfaceDirection(latDeg: number, lonDeg: number, days: number) {
    const D = Math.PI / 180;
    const v = new Vector3(Math.cos(latDeg * D) * Math.cos(lonDeg * D), Math.sin(latDeg * D), -Math.cos(latDeg * D) * Math.sin(lonDeg * D));
    v.applyAxisAngle(UP, (gmstDeg(days) * D) % (Math.PI * 2));            // Earth's spin (same as Planet.tsx)
    v.applyAxisAngle(new Vector3(1, 0, 0), -(SOLAR_SYSTEM_DATA.earth.tilt ?? 0) * D); // axial tilt
    return v.normalize();
}

/**
 * NASA-Eyes-style camera: click a body and the camera flies there
 * (zooming out mid-flight for long trips), then stays locked onto it
 * as it moves along its orbit. Mouse: drag to orbit, wheel to zoom.
 */
export function CameraRig() {
    const { camera } = useThree();
    const controls = useRef<OrbitControlsImpl>(null);
    const flight = useRef<Flight | null>(null);
    const followId = useRef('sun');
    const lastTarget = useRef(new Vector3());
    const lastReport = useRef(0);
    const flightId = useAppStore(s => s.flightId);
    const state0 = useThree(s => s.size);
    const sky = useRef<string[] | null>(null);
    const introT = useRef(0);
    const shift = useRef({ x: 0, y: 0 });
    const zoom = useRef(0); // log-distance still to travel

    // Mouse wheel / trackpad: collect the zoom and spread it over several frames
    const canvas = useThree(s => s.gl.domElement);
    useEffect(() => {
        const onWheel = (e: WheelEvent) => {
            if (e.target !== canvas) return;
            e.preventDefault();
            e.stopPropagation(); // OrbitControls would jump a whole step at once
            if (flight.current || sky.current || useAppStore.getState().intro) return;
            const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
            zoom.current = Math.max(-3, Math.min(3, zoom.current + Math.max(-240, Math.min(240, px)) * (e.ctrlKey ? 0.008 : 0.0016)));
        };
        window.addEventListener('wheel', onWheel, { capture: true, passive: false });
        return () => window.removeEventListener('wheel', onWheel, { capture: true });
    }, [canvas]);

    // Start a flight whenever the selection / mode changes
    useEffect(() => {
        const ctl = controls.current;
        if (!ctl || flightId === 0) return;
        const { selectedObject, cameraMode, time, skyTargets, instantCamera, sceneOpts, landing } = useAppStore.getState();
        const cam = camera as PerspectiveCamera;

        // SKY: stand on Earth and look toward the targets
        if (cameraMode === 'SKY' && skyTargets?.length) {
            sky.current = skyTargets;
            flight.current = null;
            followId.current = 'earth';
            ctl.enabled = false;
            return;
        }
        if (sky.current) {
            sky.current = null;
            cam.fov = DEFAULT_FOV;
            cam.updateProjectionMatrix();
        }

        // after the opening screen (behind the curtain): start above the solar system and settle down
        if (introT.current > 0 && !useAppStore.getState().intro) {
            introT.current = 0; ctl.target.set(0, 0, 0); camera.position.copy(OVERVIEW_DIR).multiplyScalar(OVERVIEW_DISTANCE * 1.5);
            shift.current = state0.width >= 768 ? { x: 0.17, y: 0 } : { x: 0, y: 0.19 };
        }
        zoom.current = 0;
        const id = selectedObject ?? 'sun';
        const body = SOLAR_SYSTEM_DATA[id];
        const target = getPositions(time)[id];

        const from = ctl.target.clone();
        const offset = camera.position.clone().sub(from);
        const d0 = Math.max(offset.length(), 1e-6);
        const fromDir = offset.normalize();

        let d1: number;
        let endDir: Vector3;
        if (!selectedObject) {
            d1 = OVERVIEW_DISTANCE;
            endDir = OVERVIEW_DIR.clone();
        } else if (id === 'sun') {
            d1 = body.radius * 9;
            endDir = elevate(fromDir, 0.25);
        } else if (cameraMode === 'LANDING') {
            d1 = body.radius * (landing ? 1.12 : 1.9);
            endDir = litDirection(target, 0.12);
        } else {
            const rings = body.ring ? 2.05 : body.rings ? 1.7 : 1;
            const portrait = state0.width < state0.height ? 1.3 : 1;
            d1 = body.radius * 4.2 * rings * portrait;
            endDir = sceneOpts?.surface && id === 'earth'
                ? earthSurfaceDirection(sceneOpts.surface.lat, sceneOpts.surface.lon, time)
                : litDirection(target, 0.3);
            // planets with moons: go straight to where the close view stands, so that it can take over unnoticed
            if (!sceneOpts?.surface && hasOrbit(id) && id !== 'moon' && WORLDSET.has(id)) { const h = homeView(id, daysToDate(time), state0.width < 768); d1 = body.radius * h.length(); endDir = toMap(h).normalize(); }
        }

        const L0 = Math.log(d0), L1 = Math.log(d1);
        const travel = from.distanceTo(target);
        // Pull back mid-flight so both start and destination fit in view
        const bump = Math.max(0, Math.log(Math.max(travel * 0.9, 1e-9)) - Math.max(L0, L1));
        const duration = instantCamera ? 1e-4 : Math.min(2.5, 1.7 + 0.04 * Math.abs(L1 - L0) + 0.12 * bump);

        flying.now = true; flying.near = false; flying.id = id;
        flight.current = { id, from, fromDir, endDir, L0, L1, bump, t: 0, duration };
        followId.current = id;
        ctl.enabled = false;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [flightId]);

    useFrame((state, delta) => {
        const ctl = controls.current;
        if (!ctl) return;
        const { time, actions } = useAppStore.getState();
        const id = followId.current;
        const target = getPositions(time)[id];
        const body = SOLAR_SYSTEM_DATA[id];
        const f = flight.current;

        // Leave room for the words: the chosen planet sits to the right (or higher, on a phone)
        {
            const { cameraMode, intro, landing, newsOpen } = useAppStore.getState();
            const { width: W, height: H } = state.size, cam = camera as PerspectiveCamera;
            const on = !intro && !landing && cameraMode !== 'SKY', wide = W >= 768;
            const k = 1 - Math.exp(-Math.min(delta, 0.1) * 2.6), sh = shift.current;
            sh.x += ((on && wide ? (newsOpen ? (W >= 1024 ? 0.03 : -0.2) : 0.17) : 0) - sh.x) * k;
            sh.y += ((on && !wide ? 0.19 : 0) - sh.y) * k;
            if (Math.abs(sh.x) + Math.abs(sh.y) > 0.0005) cam.setViewOffset(W, H, -sh.x * W, sh.y * H, W, H);
            else if (cam.view?.enabled) cam.clearViewOffset();
        }

        // Opening shot: just above the night side of Earth, the Sun coming up over the edge
        if (useAppStore.getState().intro) {
            const E = getPositions(time).earth, R = SOLAR_SYSTEM_DATA.earth.radius;
            const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            introT.current += Math.min(delta, 0.1);
            const u = still ? 1 : 1 - Math.exp(-introT.current / 5);
            const dist = 1.72, limb = Math.asin(1 / dist);
            const phi = limb - 0.075 + 0.135 * u;                          // the Sun clears the horizon
            const anti = E.clone().normalize(), side = new Vector3().crossVectors(UP, anti).normalize();
            const up = new Vector3().crossVectors(anti, side).normalize();
            const wideShot = state.size.width > state.size.height;
            const lean = up.clone().multiplyScalar(0.84).addScaledVector(side, wideShot ? 0.54 : 0.12).normalize(); // sunrise off to the right
            const dir = anti.clone().multiplyScalar(Math.cos(phi)).addScaledVector(lean, Math.sin(phi));
            camera.position.copy(E).addScaledVector(dir, R * dist);
            const portrait = state.size.width < state.size.height;
            const a = limb - (portrait ? 0.2 : 0.17), toE = dir.clone().negate();
            const perp = up.clone().addScaledVector(toE, -up.dot(toE)).normalize();
            const look = toE.multiplyScalar(Math.cos(a)).addScaledVector(perp, Math.sin(a));
            camera.up.copy(UP);
            camera.lookAt(camera.position.clone().add(look));
            ctl.enabled = false;
            ctl.target.copy(E);
            followId.current = 'earth';
            lastTarget.current.copy(E);
            return;
        }

        if (sky.current) {
            lastTarget.current.copy(target);
            return; // positioned in the sky-view frame callback below
        }

        if (f) {
            f.t += Math.min(delta, 0.05) / f.duration;         // a slow frame must not become a jump
            const k = Math.min(f.t, 1);
            if ((1 - k) * f.duration < 0.55) actions.fadeOut(); // only does something while landing
            // First turn and glide to the planet, so that it is in the middle of the picture; then come closer and closer
            const far = f.bump > 0.01, e = easeInOut(k), go = soft(k / 0.46);
            const tp = f.from.clone().lerp(target, go);
            const top = Math.max(f.L0, f.L1) + f.bump, rise = soft(k / 0.42);
            const dist = Math.exp(far ? f.L0 + (top - f.L0) * rise + (f.L1 - top) * arrive((k - 0.26) / 0.74) : f.L0 + (f.L1 - f.L0) * arrive(k));
            const dir = f.fromDir.clone().lerp(f.endDir, e);
            if (dir.lengthSq() < 1e-6) dir.copy(f.endDir);
            dir.normalize();

            ctl.target.copy(tp);
            camera.position.copy(tp).addScaledVector(dir, dist);
            camera.lookAt(tp);
            viewFrom.copy(camera.position).sub(target).divideScalar(body.radius);
            if (k > 0.46 && !flying.near) { flying.near = true; if (useAppStore.getState().selectedObject === id && useAppStore.getState().cameraMode === 'FOCUS') actions.arrive(); }
            if (k >= 1) {
                flying.now = false;
                flight.current = null;
                ctl.enabled = true;
                const phase = useAppStore.getState().landing?.phase;
                if (phase && phase !== 'surface') actions.touchDown();
            }
        } else {
            // Lock onto the target as it moves
            camera.position.add(target.clone().sub(lastTarget.current));
            ctl.target.copy(target);
            if (Math.abs(zoom.current) > 1e-4) {
                const step = zoom.current * (1 - Math.exp(-Math.min(delta, 0.1) * 9));
                zoom.current -= step;
                const off = camera.position.clone().sub(target);
                const min = body.radius * (id === 'sun' ? 1.6 : 1.04);
                const d = Math.min(8000, Math.max(min, off.length() * Math.exp(step)));
                camera.position.copy(target).addScaledVector(off.normalize(), d);
            }
        }
        if (!f) viewFrom.copy(camera.position).sub(target).divideScalar(body.radius);
        lastTarget.current.copy(target);
        ctl.minDistance = body.radius * (id === 'sun' ? 1.6 : 1.04);

        // Report distance to the HUD a few times per second
        if (state.clock.elapsedTime - lastReport.current > 0.2) {
            lastReport.current = state.clock.elapsedTime;
            const surface = camera.position.distanceTo(target) - body.radius;
            actions.setCameraDistanceKm(Math.max(0, surface) / KM_TO_UNITS);
        }
    }, -3); // after time (-4), before bodies (-2), OrbitControls.update (-1) and HTML labels (0)

    // Sky view runs after OrbitControls.update so nothing nudges the camera
    useFrame(() => {
        const targets = sky.current;
        const ctl = controls.current;
        if (!targets || !ctl) return;
        const P = getPositions(useAppStore.getState().time);
        const E = P.earth;
        const dirs = targets.map(t => P[t].clone().sub(E).normalize());
        const dir = dirs.reduce((a, d) => a.add(d), new Vector3()).normalize();
        let sep = 0;
        for (const d of dirs) sep = Math.max(sep, d.angleTo(dir) * 2 * 180 / Math.PI);
        const single: Record<string, number> = { moon: 2.6, sun: 3.2 };
        const fov = useAppStore.getState().sceneOpts?.fov
            ?? (targets.length === 1 ? (single[targets[0]] ?? 1.2) : Math.min(70, Math.max(2.8, sep * 1.5 + 1.1)));
        const cam = camera as PerspectiveCamera;
        if (Math.abs(cam.fov - fov) > 1e-4) { cam.fov = fov; cam.updateProjectionMatrix(); }
        camera.position.copy(E);
        ctl.target.copy(E).addScaledVector(dir, 0.05);
        camera.lookAt(ctl.target);
    }, -0.5);

    return (
        <OrbitControls
            ref={controls}
            makeDefault
            enableDamping
            dampingFactor={0.08}
            rotateSpeed={0.5}
            zoomSpeed={1.1}
            enablePan={false}
            maxDistance={8000}
            mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE }}
        />
    );
}
