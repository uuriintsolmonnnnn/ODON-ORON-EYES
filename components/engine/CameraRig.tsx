"use client";

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { MOUSE, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useAppStore } from '@/lib/store';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { moonAt, moonsOf, standOf } from '@/lib/moonOrbits';
import { KM_TO_UNITS, gmstDeg } from '@/lib/kepler';

const UP = new Vector3(0, 1, 0);
export const DEFAULT_FOV = 45;
export const OVERVIEW_DISTANCE = 420;      // scene units (~4.2 AU): inner solar system
export const OVERVIEW_DIR = new Vector3(0, 0.55, 0.835).normalize();

interface Flight {
    id: string;
    look: Quaternion;
    fromDir: Vector3;
    endDir: Vector3;
    L0: number;
    L1: number;
    t: number;
    duration: number;
}

/** Sets off gently and arrives slowly: a planet grows out of a dot instead of jumping onto the screen */
const JOIN = 0.3, EASE_A = 5 / (5 * JOIN + 2 * (1 - JOIN)) * JOIN;
const easeInOut = (t: number) => (t < JOIN ? EASE_A * (t / JOIN) ** 2 : 1 - (1 - EASE_A) * ((1 - t) / (1 - JOIN)) ** 5);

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

/** How far back all the moons fit in view, in planet radii */
const FAR: Record<string, number> = { jupiter: 1000, saturn: 950, uranus: 1900, neptune: 4600 };
const WIDE: Record<string, number> = { mars: 22, jupiter: 78, saturn: 58, uranus: 70, neptune: 46 };
/** From the sunny side and well above the plane the moons circle in, so their paths open up */
function aboveMoons(id: string, bodyPos: Vector3, days: number) {
    const sunDir = bodyPos.clone().negate().normalize(), pole = UP.clone().applyQuaternion(standOf(id, days, new Quaternion()));
    if (pole.dot(UP) < 0) pole.negate();
    const side = new Vector3().crossVectors(UP, sunDir).normalize();
    return sunDir.multiplyScalar(0.55).addScaledVector(side, 0.45).addScaledVector(pole, 0.5).normalize();
}

/** How far back a planet is first seen, in its own radii: far enough for its nearest moons to be there too */
const FIRST: Record<string, number> = { earth: 4.6, mars: 6.2, jupiter: 7.6, saturn: 9.4, uranus: 7.4, neptune: 9 };
const eye = new PerspectiveCamera(DEFAULT_FOV), mv = new Vector3();
/** The sunlit side from which most of its large moons can be seen beside the planet, clear of the text */
function withMoons(id: string, planet: Vector3, days: number, dist: number, W: number, H: number) {
    const R = SOLAR_SYSTEM_DATA[id].radius, sunDir = planet.clone().negate().normalize(), wide = W >= 768;
    const moons = id === 'earth' ? [getPositions(days).moon.clone().sub(planet)] : moonsOf(id).map(m => moonAt(id, m.id, days, new Vector3()));
    let best = litDirection(planet, 0.3), top = -1, chosen = dist; const far = dist;
    eye.aspect = W / H; eye.near = R * 0.01; eye.far = R * 1e4; eye.updateProjectionMatrix();
    // if every moon hides from there, stand a little further off
    for (const back of [1, 1.45, 2]) { if (top >= 1) break; dist = far * back; for (let a = -85; a <= 85; a += 5) for (const el of [-0.25, 0.08, 0.2, 0.32, 0.46]) {
        const dir = sunDir.clone().applyAxisAngle(UP, a * Math.PI / 180); dir.y += el; dir.normalize();
        eye.position.copy(dir).multiplyScalar(dist); eye.lookAt(0, 0, 0); eye.updateMatrixWorld();
        let score = 0.55 - Math.abs(Math.abs(a) - 48) / 75 - (el < 0 ? 0.15 : 0);                      // a half-lit look, like the photographs
        for (const m of moons) {
            mv.copy(m).project(eye); if (mv.z > 1) continue;
            const x = (mv.x + 1) / 2 * W + (wide ? 0.17 * W : 0), y = (1 - mv.y) / 2 * H - (wide ? 0 : 0.19 * H);
            const inside = wide ? x > Math.max(530, W * 0.4) && x < W - 110 && y > 100 && y < H - 150 : x > 24 && x < W - 90 && y > 84 && y < H * 0.44;
            const to = m.clone().sub(eye.position), clear = to.angleTo(eye.position.clone().negate()) > Math.asin(R / dist) * (id === 'saturn' ? 1.25 : 1.15) || to.length() < dist;
            if (inside && clear) score += 1;
        }
        if (score > top + (back > 1 ? 0.5 : 0)) { top = score; best = dir; chosen = dist; }
    } }
    return { dir: best, dist: chosen };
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
    const drift = useRef(0), touched = useRef(-1e9), calm = useRef(false);
    useEffect(() => { calm.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches; }, []);

    // Mouse wheel / trackpad: collect the zoom and spread it over several frames
    const canvas = useThree(s => s.gl.domElement);
    useEffect(() => {
        const onWheel = (e: WheelEvent) => {
            if (e.target !== canvas) return;
            e.preventDefault();
            e.stopPropagation(); // OrbitControls would jump a whole step at once
            if (flight.current || sky.current || useAppStore.getState().intro) return;
            const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
            touched.current = performance.now(); drift.current = 0;
            zoom.current = Math.max(-3, Math.min(3, zoom.current + Math.max(-240, Math.min(240, px)) * (e.ctrlKey ? 0.008 : 0.0016)));
        };
        window.addEventListener('wheel', onWheel, { capture: true, passive: false });
        return () => window.removeEventListener('wheel', onWheel, { capture: true });
    }, [canvas]);

    // Start a flight whenever the selection / mode changes
    useEffect(() => {
        const ctl = controls.current;
        if (!ctl || flightId === 0) return;
        const { selectedObject, cameraMode, time, skyTargets, instantCamera, sceneOpts, landing, wide } = useAppStore.getState();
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

        zoom.current = 0; drift.current = 0; touched.current = -1e9;
        const id = selectedObject ?? 'sun';
        const body = SOLAR_SYSTEM_DATA[id];
        const target = getPositions(time)[id];

        // measured from where we are going: it is kept in sight and only ever grows
        const offset = camera.position.clone().sub(target);
        const d0 = Math.max(offset.length(), 1e-6);
        const fromDir = offset.normalize();

        const first = selectedObject && FIRST[id] && !wide && !sceneOpts && !landing && cameraMode === 'FOCUS' ? withMoons(id, target, time, body.radius * FIRST[id] * (state0.width < state0.height ? 1.35 : 1), state0.width, state0.height) : null;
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
            d1 = wide && WIDE[id] ? body.radius * (wide === 2 && FAR[id] || WIDE[id]) * (portrait > 1 ? 1.75 : 1) : first ? first.dist : body.radius * 4.2 * rings * portrait;
            endDir = sceneOpts?.surface && id === 'earth'
                ? earthSurfaceDirection(sceneOpts.surface.lat, sceneOpts.surface.lon, time)
                : wide && WIDE[id] ? aboveMoons(id, target, time) : first ? first.dir : litDirection(target, 0.3);
        }

        const L0 = Math.log(d0), L1 = Math.log(d1);
        const duration = instantCamera ? 1e-4 : Math.min(5.2, Math.max(2.4, 2.6 + 0.2 * Math.abs(L1 - L0)));

        flight.current = { id, look: camera.quaternion.clone(), fromDir, endDir, L0, L1, t: 0, duration };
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
            f.t += Math.min(delta, 0.1) / f.duration;
            const k = Math.min(f.t, 1);
            if ((1 - k) * f.duration < 0.55) actions.fadeOut(); // only does something while landing
            const e = easeInOut(k);
            const dist = Math.exp(f.L0 + (f.L1 - f.L0) * e), ang = f.fromDir.angleTo(f.endDir);
            const dir = f.fromDir.clone();
            if (ang > 1e-4) { const axis = new Vector3().crossVectors(f.fromDir, f.endDir); if (axis.lengthSq() < 1e-8) axis.copy(UP); dir.applyAxisAngle(axis.normalize(), ang * e); }
            ctl.target.copy(target);
            camera.position.copy(target).addScaledVector(dir, dist);
            // turn to face it first, then travel
            camera.lookAt(target);
            const turn = Math.min(1, k / 0.34); if (turn < 1) camera.quaternion.slerpQuaternions(f.look, camera.quaternion.clone(), turn * turn * (3 - 2 * turn));
            if (k >= 1) {
                flight.current = null;
                ctl.enabled = true;
                const phase = useAppStore.getState().landing?.phase;
                if (phase && phase !== 'surface') actions.touchDown();
            }
        } else {
            // Lock onto the target as it moves
            camera.position.add(target.clone().sub(lastTarget.current));
            ctl.target.copy(target);
            // Left alone, the view drifts very slowly around, so the depth of space can be felt
            if (!calm.current && performance.now() - touched.current > 5000) {
                drift.current += Math.min(delta, 0.1);
                const chosen = useAppStore.getState().selectedObject, turn = chosen ? 0.0105 * Math.cos(drift.current * 0.1) : 0.0085;
                camera.position.sub(target).applyAxisAngle(UP, turn * Math.min(delta, 0.1) * Math.min(1, drift.current / 3)).add(target);
            }
            if (Math.abs(zoom.current) > 1e-4) {
                const step = zoom.current * (1 - Math.exp(-Math.min(delta, 0.1) * 9));
                zoom.current -= step;
                const off = camera.position.clone().sub(target);
                const min = body.radius * (id === 'sun' ? 1.6 : 1.04);
                const d = Math.min(8000, Math.max(min, off.length() * Math.exp(step)));
                camera.position.copy(target).addScaledVector(off.normalize(), d);
            }
        }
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
            onStart={() => { touched.current = 1e15; }} onEnd={() => { touched.current = performance.now(); drift.current = 0; }}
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
