// MIT — 3-D wind-tunnel test section (wind frame) and free-flight view (Earth frame).
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF, OrbitControls, Line, Html } from '@react-three/drei';
import { Line2 as Line2Class } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import * as THREE from 'three';
import { useUI, clock } from '../app/store';
import { sampleAt } from '../app/playback';
import { streamlines } from './flow';
import { D2R } from '../core/units';
import { latSample, DR as DRC } from '../app/latWidgets';
import { visAngle, elevatorHighlight, advanceClock, VIS_LIMIT } from './visualMotion';
import { multiAngleStep, angleIndex, ANGLE_CAMS } from '../app/multiAngle';

const MODEL_URL = `${import.meta.env.BASE_URL}models/gtm_t2.glb`;
const SP = '#E08A3C', PH = '#4ECDC4';
const TRIM_GHOST = '#c9d3dc'; // fixed trim-reference ghost (wireframe, low opacity)
/** Subtle test-section wall grid (0.5 unit pitch) on the 9 × 2.5 back wall. */
const wallGrid = (() => {
  const v: number[] = [];
  for (let x = -4.5; x <= 4.5 + 1e-9; x += 0.5) v.push(x, -1.25, 0, x, 1.25, 0);
  for (let y = -1.25; y <= 1.25 + 1e-9; y += 0.5) v.push(-4.5, y, 0, 4.5, y, 0);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
})();

function useModel(tint?: string) {
  const { scene } = useGLTF(MODEL_URL) as any;
  return useMemo(() => {
    const s = scene.clone(true) as THREE.Object3D;
    s.traverse((o: any) => {
      if (o.isMesh) {
        o.material = tint
          ? new THREE.MeshBasicMaterial({ color: tint, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false })
          : new THREE.MeshStandardMaterial({ color: o.material?.name === 'gtm_nozzle' || o.material?.name === 'gtm_fanface' ? '#3a3f45' : '#cfd3d7', roughness: 0.85, metalness: 0.0 });
        o.castShadow = !tint;
      }
    });
    return s;
  }, [scene, tint]);
}

const EL_BASE = new THREE.Color('#cfd3d7'), EL_HOT = new THREE.Color(SP);
/** Aircraft with its elevator hinges driven by δe (deg, +TE down). Pitch is set by the parent group.
 *  hlRef (main aircraft only): elevator highlight strength 0…1 — the elevator turns warm short-period orange
 *  while it is deflected away from trim, and returns to the matte aircraft grey at trim. */
function Aircraft({ deRef, tint, hlRef, onElevatorClick }: { deRef: React.MutableRefObject<number>; tint?: string; hlRef?: React.MutableRefObject<number>; onElevatorClick?: () => void }) {
  const model = useModel(tint);
  const elMats = useMemo(() => {
    if (!hlRef) return [] as THREE.MeshStandardMaterial[];
    const m: THREE.MeshStandardMaterial[] = [];
    for (const n of ['elevator_L', 'elevator_R']) model.getObjectByName(n)?.traverse((o: any) => { if (o.isMesh) m.push(o.material); });
    return m;
  }, [model, hlRef]);
  const hinges = useMemo(() => ['elevator_hinge_L', 'elevator_hinge_R'].map((n) => model.getObjectByName(n)!).filter(Boolean), [model]);
  const base = useMemo(() => hinges.map((h) => h.quaternion.clone()), [hinges]);
  useFrame(() => {
    hinges.forEach((h, i) => {
      // glTF local −Z corresponds to Blender local +Y (README: +angle about local Y = TE down)
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, -1), deRef.current * D2R);
      h.quaternion.copy(base[i]).multiply(q);
    });
    if (hlRef) for (const m of elMats) m.color.copy(EL_BASE).lerp(EL_HOT, hlRef.current);
  });
  return (
    <primitive object={model} onClick={(e: any) => { if (onElevatorClick && /elevator/.test(e.object.name)) { e.stopPropagation(); onElevatorClick(); } }} />
  );
}

function TunnelRoom() {
  // the ceiling is hidden in the planform (top) view, which looks down from above it
  const hideCeiling = useUI((s) => s.cam === 'top');
  const ticks = useMemo(() => {
    const t: [number, number, number][][] = [];
    for (let x = -4; x <= 4.001; x += 0.5) t.push([[x, -1.25, -1.5], [x, -1.15, -1.5]]);
    return t;
  }, []);
  return (
    <group>
      <mesh position={[0, -1.25, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[9, 3]} /><meshStandardMaterial color="#1b1f25" roughness={1} /></mesh>
      <mesh position={[0, 0, -1.5]}><planeGeometry args={[9, 2.5]} /><meshStandardMaterial color="#2c323a" roughness={1} /></mesh>
      {!hideCeiling && <mesh position={[0, 1.25, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[9, 3]} /><meshBasicMaterial color="#20252c" side={THREE.DoubleSide} /></mesh>}
      <gridHelper args={[9, 18, '#3c434c', '#2a3038']} position={[0, -1.249, 0]} />
      <lineSegments position={[0, 0, -1.499]} geometry={wallGrid}><lineBasicMaterial color="#363e48" /></lineSegments>
      {ticks.map((p, i) => <Line key={i} points={p} color="#5a636d" lineWidth={1} />)}
      {/* sting from the floor to the CG gimbal */}
      <mesh position={[0, -0.66, -0.0]}><cylinderGeometry args={[0.018, 0.03, 1.18, 16]} /><meshStandardMaterial color="#5f6770" roughness={0.6} /></mesh>
      <mesh position={[0, -0.05, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 0.14, 20]} /><meshStandardMaterial color="#9aa3ac" roughness={0.5} /></mesh>
    </group>
  );
}

function Smoke({ alphaRef, clRef }: { alphaRef: React.MutableRefObject<number>; clRef: React.MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const last = useRef({ a: NaN, cl: NaN });
  const seeds = useMemo(() => Array.from({ length: 15 }, (_, i) => -0.84 + i * 0.12), []);
  const geoms = useMemo(() => seeds.map(() => new THREE.BufferGeometry()), [seeds]);
  const mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), []);
  useFrame(() => {
    const a = alphaRef.current, cl = clRef.current;
    if (Math.abs(a - last.current.a) < 0.01 && Math.abs(cl - last.current.cl) < 0.002) return;
    last.current = { a, cl };
    const lines = streamlines({ alphaDeg: a, CL: cl, cbar: 0.279, gain: 3 }, seeds);
    lines.forEach((pts, i) => {
      const arr = new Float32Array((pts.length / 2) * 3);
      for (let k = 0; k < pts.length / 2; k++) { arr[3 * k] = pts[2 * k]; arr[3 * k + 1] = pts[2 * k + 1]; arr[3 * k + 2] = -0.32; }
      geoms[i].setAttribute('position', new THREE.BufferAttribute(arr, 3));
      geoms[i].computeBoundingSphere();
    });
  });
  return <group ref={group}>{geoms.map((g, i) => <primitive key={i} object={new THREE.Line(g, mat)} />)}</group>;
}

function AlphaArc({ alphaRef }: { alphaRef: React.MutableRefObject<number> }) {
  const ref = useRef<any>(null);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  useFrame(() => {
    const a = alphaRef.current * D2R, n = 24, R = 1.55, pts = new Float32Array((n + 1) * 3);
    for (let k = 0; k <= n; k++) { const s = (a * k) / n; pts[3 * k] = -R * Math.cos(s); pts[3 * k + 1] = R * Math.sin(s); pts[3 * k + 2] = 0.3; }
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  });
  return (
    <group>
      <primitive ref={ref} object={new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#E8EDF2' }))} />
      <Line points={[[-1.9, 0, 0.3], [0, 0, 0.3]]} color="#9AA5B1" lineWidth={1} dashed dashSize={0.06} gapSize={0.04} />
    </group>
  );
}

function BodyAxes() {
  return (
    <group position={[0, 0, 0.3]}>
      <Line points={[[0, 0, 0], [-1.9, 0, 0]]} color="#E8EDF2" lineWidth={1.2} />
      <Line points={[[0, 0, 0], [0, -0.45, 0]]} color="#E8EDF2" lineWidth={1.2} />
      <Html position={[-1.95, 0.02, 0]} center className="lbl3d">x<sub>b</sub></Html>
      <Html position={[0.04, -0.5, 0]} center className="lbl3d">z<sub>b</sub></Html>
    </group>
  );
}

function Player() {
  // advances the clock; one place for time
  const data = useUI((s) => s.data);
  useFrame((_, dt) => {
    const s = useUI.getState();
    if (!s.data) return;
    const pb = s.data.playback, T = pb.t[pb.t.length - 1];
    if (s.playing && s.view === 'room') {
      const base = [0.25, 0.5, 1, 2, 5, 10, 20][s.rateIdx];
      const r = pb.autoRate ? base * (1 + 9 * Math.min(1, Math.max(0, (clock.t - 6) / 4))) : base;
      if (s.multiAngle) {
        // multi-angle replay: advance, and at the end of the 3 s segment hop to the next camera from t = 0
        const m = multiAngleStep(clock.t + Math.min(dt, 0.05) * r, angleIndex(s.cam), T);
        clock.t = m.t;
        if (m.switched) useUI.getState().set({ cam: ANGLE_CAMS[m.idx], scene: 'tunnel', view: 'room' });
        return;
      }
      const nx = advanceClock(clock.t, Math.min(dt, 0.05), r, T, s.loop);
      clock.t = nx.t;
      if (nx.ended) useUI.getState().set({ playing: false });
    }
  });
  void data;
  return null;
}

function TunnelScene() {
  const ui = useUI();
  const pitch = useRef<THREE.Group>(null);
  const ghostSP = useRef<THREE.Group>(null), ghostPH = useRef<THREE.Group>(null);
  const deRef = useRef(0), aRef = useRef(0), clRef = useRef(0.5), zero = useRef(0), hlRef = useRef(0), trimDeRef = useRef(0);
  const trimGhost = useRef<THREE.Group>(null);
  useFrame(() => {
    const ui2 = useUI.getState();
    const d = ui2.data; if (!d) return;
    const k = ui2.visGain, tr = d.point.trim;
    const s = sampleAt(d.playback, clock.t);
    // visual magnification applies only to deviations from trim (display only; the smoke and α arc follow the drawn model)
    const aVis = visAngle(tr.alphaDeg, s.alpha, k, VIS_LIMIT.angle);
    aRef.current = aVis; deRef.current = visAngle(tr.de, s.de, k, VIS_LIMIT.elevator); clRef.current = s.CL;
    hlRef.current = elevatorHighlight(s.de, tr.de);
    trimDeRef.current = tr.de;
    if (trimGhost.current) trimGhost.current.rotation.z = -tr.alphaDeg * D2R;
    if (pitch.current) pitch.current.rotation.z = -aVis * D2R;
    const g = d.playback.ghosts;
    if (g) {
      const i = s.i, f = s.f;
      const lerp = (arr: Float64Array) => arr[i] + (arr[Math.min(i + 1, arr.length - 1)] - arr[i]) * f;
      // ghosts: trim + modal contribution (same visual scale as the main model)
      if (ghostSP.current) ghostSP.current.rotation.z = -visAngle(tr.alphaDeg, lerp(g.sp.alpha), k, VIS_LIMIT.angle) * D2R;
      if (ghostPH.current) ghostPH.current.rotation.z = -visAngle(tr.alphaDeg, lerp(g.ph.alpha), k, VIS_LIMIT.angle) * D2R;
    }
  });
  const showGhosts = !!ui.data?.ghostsAvailable;
  return (
    <>
      <TunnelRoom />
      {ui.smoke && <Smoke alphaRef={aRef} clRef={clRef} />}
      <group ref={pitch}>
        <Aircraft deRef={deRef} hlRef={hlRef} onElevatorClick={() => useUI.getState().set({ inspector: true })} />
        {ui.axes && <BodyAxes />}
      </group>
      {ui.trimGhost && <group ref={trimGhost}><Aircraft deRef={trimDeRef} tint={TRIM_GHOST} /></group>}
      {showGhosts && ui.ghostSP && <group ref={ghostSP}><Aircraft deRef={zero} tint={SP} /></group>}
      {showGhosts && ui.ghostPH && <group ref={ghostPH}><Aircraft deRef={zero} tint={PH} /></group>}
      {ui.axes && <AlphaArc alphaRef={aRef} />}
    </>
  );
}

function FreeScene() {
  const ac = useRef<THREE.Group>(null), vel = useRef<THREE.Group>(null);
  const deRef = useRef(0), hlRef = useRef(0);
  const path = useMemo(() => new THREE.BufferGeometry(), []);
  const data = useUI((st) => st.data);
  // horizontal compressed 1:60; vertical scale chosen so the whole Δh history fits (shown on screen)
  const SX = 1 / 60;
  const { SY, ticks } = useMemo(() => {
    const pb = data?.playback; const h0 = pb?.h[0] ?? 0;
    const m = pb ? Math.max(1, ...Array.from(pb.h, (h) => Math.abs(h - h0))) : 4;
    const step = [1, 2, 5, 10, 20, 50].find((st) => m / st <= 2.5) ?? 50;
    const top = Math.ceil(m / step) * step;
    const t: number[] = []; for (let v = -top; v <= top + 1e-9; v += step) t.push(v);
    return { SY: 1.7 / top, ticks: t };
  }, [data]);
  useFrame(() => {
    const d = useUI.getState().data; if (!d) return;
    const pb = d.playback, s = sampleAt(pb, clock.t), h0 = pb.h[0];
    const k = useUI.getState().visGain, tr = d.point.trim;
    deRef.current = visAngle(tr.de, s.de, k, VIS_LIMIT.elevator);
    hlRef.current = elevatorHighlight(s.de, tr.de);
    const y = (s.h - h0) * SY;
    const thVis = visAngle(tr.thetaDeg, s.theta, k, VIS_LIMIT.angle);
    if (ac.current) { ac.current.position.set(0, y, 0); ac.current.rotation.z = -thVis * D2R; }
    // velocity vector stays aligned with the drawn body: drawn pitch minus the drawn α (both magnified about trim)
    if (vel.current) { vel.current.position.set(0, y, 0.2); vel.current.rotation.z = -(thVis - visAngle(tr.alphaDeg, s.alpha, k, VIS_LIMIT.angle)) * D2R; }
    const n = s.i + 1, arr = new Float32Array(n * 3);
    // the aircraft flies to the left (nose left), so the past path trails to the right
    for (let k = 0; k < n; k++) { arr[3 * k] = (s.xN - pb.xN[k]) * SX; arr[3 * k + 1] = (pb.h[k] - h0) * SY; arr[3 * k + 2] = -0.1; }
    path.setAttribute('position', new THREE.BufferAttribute(arr, 3)); path.computeBoundingSphere();
  });
  return (
    <>
      <mesh position={[0, 0, -3]}><planeGeometry args={[40, 20]} /><meshBasicMaterial color="#11151a" /></mesh>
      <Line points={[[-12, 0, -0.6], [12, 0, -0.6]]} color="#4a525c" lineWidth={1} dashed dashSize={0.1} gapSize={0.08} />
      <Html position={[2.2, -0.05, -0.6]} className="lbl3d small">trim altitude (800 ft)</Html>
      {ticks.map((t) => (
        <group key={t}>
          <Line points={[[-2.95, t * SY, -0.5], [-2.75, t * SY, -0.5]]} color="#8a95a1" lineWidth={1} />
          <Html position={[-3.2, t * SY, -0.5]} center className="lbl3d small">{t > 0 ? `+${t}` : t} m</Html>
        </group>
      ))}
      <Html position={[-3.3, -2.1, -0.5]} className="lbl3d small">Δh in metres (vertical axis) · horizontal distance compressed 1:60 · aircraft size not to scale</Html>
      <Trail path={path} />
      <group ref={ac} scale={0.55}><Aircraft deRef={deRef} hlRef={hlRef} /></group>
      <group ref={vel}><Line points={[[0, 0, 0], [-1.3, 0, 0]]} color="#E8EDF2" lineWidth={1.5} /><Html position={[-1.45, 0.05, 0]} className="lbl3d small">V (at γ)</Html></group>
    </>
  );
}


/** Flight-path trail behind the aircraft (free-flight view): crisp light teal, wide enough to read on video, no glow. */
function Trail({ path }: { path: THREE.BufferGeometry }) {
  const line = useMemo(() => new Line2Class(new LineGeometry(), new LineMaterial({ color: new THREE.Color('#8fe6df').getHex(), linewidth: 2.5 })), []);
  const { size } = useThree();
  const last = useRef<THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null>(null);
  useFrame(() => {
    line.material.resolution.set(size.width, size.height);
    const a = path.getAttribute('position');
    if (!a || a === last.current) return;
    last.current = a;
    const src = a.array as Float32Array, n = a.count;
    // LineGeometry needs at least two points
    const pts = n >= 2 ? Array.from(src.subarray(0, n * 3)) : [src[0] ?? 0, src[1] ?? 0, -0.1, src[0] ?? 0, src[1] ?? 0, -0.1];
    line.geometry.setPositions(pts);
  });
  return <primitive object={line} />;
}

/** Body attitude in glTF axes (+X aft, +Y up, +Z left wing): body x = −X, y = −Z, z = −Y; ZYX Euler (ψ, θ, φ). */
function attitude(phi: number, th: number, psi: number) {
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, -1, 0), psi);
  const qp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, -1), th);
  const qr = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-1, 0, 0), phi);
  return qy.multiply(qp).multiply(qr);
}

/** Lateral view: free-flight attitude about the CG (not a tunnel rig), horizon/ground reference, relative-wind arrow (β), ground track. */
/** Lateral trim-reference ghost: fixed at the trim attitude (trim bank φ, pitch relative to trim = 0, heading = 0), elevator at trim. */
function LatTrimGhost() {
  const d = useUI((s) => s.data);
  const t0 = d?.lat?.point.trim;
  const deRef = useRef(t0?.de ?? 0);
  deRef.current = t0?.de ?? 0;
  if (!t0) return null;
  return <group scale={0.62} quaternion={attitude((t0.phiDeg ?? 0) * D2R, 0, 0)}><Aircraft deRef={deRef} tint={TRIM_GHOST} /></group>;
}

function LatScene() {
  const ac = useRef<THREE.Group>(null), wind = useRef<THREE.Group>(null);
  const deRef = useRef(0), hlRef = useRef(0);
  const trimGhost = useUI((s) => s.trimGhost);
  const track = useMemo(() => new THREE.BufferGeometry(), []);
  const cam = useUI((s) => s.cam);
  useFrame(() => {
    const d = useUI.getState().data; if (!d?.lat) return;
    const tr = d.lat.trace, s = latSample(tr, clock.t), t0 = d.lat.point.trim;
    const k = useUI.getState().visGain;
    deRef.current = visAngle(t0.de, s.de, k, VIS_LIMIT.elevator);
    hlRef.current = elevatorHighlight(s.de, t0.de);
    // attitude relative to the trim heading; pitch shown relative to trim so the roll/yaw motion reads clearly.
    // visual magnification scales only the deviations from trim (display only)
    const phi0 = t0.phiDeg ?? 0, L = VIS_LIMIT.angle;
    if (ac.current) ac.current.quaternion.copy(attitude(visAngle(phi0, s.phi, k, L) * D2R, visAngle(0, s.theta - t0.thetaDeg, k, L) * D2R, visAngle(0, s.psi, k, L) * D2R));
    // relative wind along the velocity azimuth ψ + β
    if (wind.current) wind.current.rotation.set(0, -(s.psi + s.beta) * D2R, 0);
    // ground track (top view): x north → −X (nose left), y east → −Z, both compressed 1:40
    const n = s.i + 1, arr = new Float32Array(n * 3), SX = 1 / 40;
    for (let k = 0; k < n; k++) { arr[3 * k] = -(tr.xN[k] - s.xN) * SX; arr[3 * k + 1] = -0.62; arr[3 * k + 2] = -(tr.yE[k] - s.yE) * SX; }
    track.setAttribute('position', new THREE.BufferAttribute(arr, 3)); track.computeBoundingSphere();
  });
  return (
    <>
      <mesh position={[0, -0.65, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[24, 24]} /><meshStandardMaterial color="#1b1f25" roughness={1} /></mesh>
      <gridHelper args={[24, 48, '#3c434c', '#2a3038']} position={[0, -0.649, 0]} />
      {cam === 'rear' && <><Line points={[[-0.2, 0, -6], [-0.2, 0, 6]]} color="#6e7884" lineWidth={1} dashed dashSize={0.08} gapSize={0.06} />
        <Html position={[0, 0.03, -0.75]} className="lbl3d small">horizon reference</Html></>}
      {cam === 'top' && <><primitive object={new THREE.Line(track, new THREE.LineBasicMaterial({ color: DRC }))} />
        <Html position={[0.8, -0.6, 1.2]} className="lbl3d small">ground track (distances 1:40)</Html></>}
      {cam === 'top' && <group ref={wind}><Line points={[[-1.75, 0.3, 0], [-1.15, 0.3, 0]]} color="#E8EDF2" lineWidth={2.5} /><Line points={[[-1.25, 0.3, 0.05], [-1.15, 0.3, 0], [-1.25, 0.3, -0.05]]} color="#E8EDF2" lineWidth={2.5} /><Html position={[-1.75, 0.3, 0.12]} className="lbl3d small">relative wind (β)</Html></group>}
      {trimGhost && <LatTrimGhost />}
      <group ref={ac} scale={0.62}><Aircraft deRef={deRef} hlRef={hlRef} /></group>
    </>
  );
}

/** Desktop monitor aspect (inner 1134 × 864 px). Narrower views (phones) widen the vertical field of view so the
 *  horizontal framing stays the same and the whole aircraft keeps fitting; desktop keeps fov 32°. */
const REF_ASPECT = 1134 / 864;
const fitFov = (aspect: number) => aspect >= REF_ASPECT || !(aspect > 0) ? 32 : (2 * Math.atan(Math.tan((16 * Math.PI) / 180) * REF_ASPECT / aspect) * 180) / Math.PI;

function CameraRig() {
  const { camera, size } = useThree();
  const aspect = size.height > 0 ? size.width / size.height : REF_ASPECT;
  const view = useUI((s) => s.view), cam = useUI((s) => s.cam), scene = useUI((s) => s.scene), lat = useUI((s) => !!s.data?.lat);
  useEffect(() => {
    if (view === 'tunnel') return;
    camera.up.set(0, 1, 0);
    // four engineering angles for every lesson (nose points to −X): 1 side, 2 front 3/4, 3 top, 4 rear 3/4
    if (cam === 'rear' && lat) { camera.position.set(3.9, 0.35, 0); camera.lookAt(0, 0, 0); }
    else if (cam === 'rear') { camera.position.set(4.3, 2.1, 3.9); camera.lookAt(0, 0, 0); }
    else if (cam === 'top') { camera.up.set(0, 0, -1); camera.position.set(0, lat ? 4.6 : 6.4, 0.001); camera.lookAt(0, 0, 0); }
    else if (cam === 'chase') { camera.position.set(-4.3, 1.9, 4.1); camera.lookAt(-0.1, 0, 0); }
    else if (scene === 'free') { camera.position.set(0, 0.2, 9); camera.lookAt(0, 0, 0); }
    else if (cam === 'side') { camera.position.set(0, 0.05, 6.2); camera.lookAt(0, 0, 0); }
    else { camera.position.set(3.6, 1.25, 3.4); camera.lookAt(-0.3, 0, 0); }
    (camera as THREE.PerspectiveCamera).fov = fitFov(aspect); camera.updateProjectionMatrix();
  }, [view, cam, scene, camera, lat, aspect]);
  return view === 'tunnel' ? <OrbitControls target={[0, 0, 0]} minDistance={2.2} maxDistance={9} enableDamping={false} /> : null;
}

export function SceneCanvas() {
  const scene = useUI((s) => s.scene), lat = useUI((s) => !!s.data?.lat);
  return (
    // resize.offsetSize: measure the container with offsetWidth/offsetHeight (layout px). The default uses
    // getBoundingClientRect, which returns the *scaled* size when an ancestor has a CSS transform — the app scales its
    // fixed 1920×1080 stage to fit the window, so on phones the canvas was drawn at scale² (tiny, top-left corner).
    <Canvas shadows dpr={[1, 2]} resize={{ offsetSize: true }} camera={{ position: [0, 0.05, 6.2], fov: 32 }} gl={{ antialias: true, preserveDrawingBuffer: true }} style={{ background: '#0f1216' }}>
      <ambientLight intensity={0.75} />
      <directionalLight position={[-2, 4, 3]} intensity={1.6} castShadow />
      <directionalLight position={[3, 1, 4]} intensity={0.4} />
      <Player />
      <CameraRig />
      {lat ? <LatScene /> : scene === 'tunnel' ? <TunnelScene /> : <FreeScene />}
    </Canvas>
  );
}
useGLTF.preload(MODEL_URL);
