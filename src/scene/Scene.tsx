// MIT — 3-D wind-tunnel test section (wind frame) and free-flight view (Earth frame).
import { useEffect, useMemo, useRef, type RefObject } from 'react';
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

/** Teaching overlay: body triad at the CG. glTF axes: +X aft, +Y up, +Z left wing, so xb = −X, yb = −Z, zb = −Y. */
function TeachTriad() {
  return (
    <group>
      <Line points={[[0, 0, 0], [-1.7, 0, 0]]} color="#E8EDF2" lineWidth={2.2} />
      <Line points={[[-1.55, 0.06, 0], [-1.7, 0, 0], [-1.55, -0.06, 0]]} color="#E8EDF2" lineWidth={2.2} />
      <Line points={[[0, 0, 0], [0, 0, -1.15]]} color="#7FA3C8" lineWidth={2.2} />
      <Line points={[[0.06, 0, -1.02], [0, 0, -1.15], [-0.06, 0, -1.02]]} color="#7FA3C8" lineWidth={2.2} />
      <Line points={[[0, 0, 0], [0, -0.85, 0]]} color="#C9A13B" lineWidth={2.2} />
      <Line points={[[0.06, -0.72, 0], [0, -0.85, 0], [-0.06, -0.72, 0]]} color="#C9A13B" lineWidth={2.2} />
      <Html position={[-1.82, 0.08, 0]} center className="lbl3d">x<sub>b</sub></Html>
      <Html position={[0.08, 0.06, -1.22]} center className="lbl3d">y<sub>b</sub></Html>
      <Html position={[0.1, -0.95, 0]} center className="lbl3d">z<sub>b</sub></Html>
    </group>
  );
}

/** Freestream / velocity arrow in the tunnel: horizontal, independent of body pitch, so α is the angle to x_b. */
function TeachVelocity() {
  return (
    <group>
      <Line points={[[0.15, 0, 0.18], [-1.85, 0, 0.18]]} color="#4ECDC4" lineWidth={2.4} />
      <Line points={[[-1.68, 0.07, 0.18], [-1.85, 0, 0.18], [-1.68, -0.07, 0.18]]} color="#4ECDC4" lineWidth={2.4} />
      <Html position={[-1.95, 0.12, 0.18]} center className="lbl3d">V</Html>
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
  const deRef = useRef(0), aRef = useRef(0), clRef = useRef(0.5), zero = useRef(0), hlRef = useRef(0);
  useFrame(() => {
    const ui2 = useUI.getState();
    const d = ui2.data; if (!d) return;
    const k = ui2.visGain, tr = d.point.trim;
    const s = sampleAt(d.playback, clock.t);
    // visual magnification applies only to deviations from trim (display only; the smoke and α arc follow the drawn model)
    const aVis = visAngle(tr.alphaDeg, s.alpha, k, VIS_LIMIT.angle);
    aRef.current = aVis; deRef.current = visAngle(tr.de, s.de, k, VIS_LIMIT.elevator); clRef.current = s.CL;
    hlRef.current = elevatorHighlight(s.de, tr.de);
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
        {ui.vectors && <TeachTriad />}
      </group>
      {showGhosts && ui.ghostSP && <group ref={ghostSP}><Aircraft deRef={zero} tint={SP} /></group>}
      {showGhosts && ui.ghostPH && <group ref={ghostPH}><Aircraft deRef={zero} tint={PH} /></group>}
      {ui.axes && <AlphaArc alphaRef={aRef} />}
      {ui.vectors && <TeachVelocity />}
    </>
  );
}

function FreeScene() {
  const ac = useRef<THREE.Group>(null), vel = useRef<THREE.Group>(null);
  const deRef = useRef(0), hlRef = useRef(0);
  const data = useUI((st) => st.data);
  const vectors = useUI((st) => st.vectors);
  // vertical scale chosen so the whole Δh history fits (shown on screen); the horizontal compression is set by the
  // trail each frame (at most 1:60, zoomed out so the full path since t = 0 fits right of the aircraft) and labelled
  const scaleLbl = useRef<HTMLSpanElement>(null);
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
      <Html position={[-3.3, -2.1, -0.5]} className="lbl3d small">Δh in metres (vertical axis) · horizontal distance compressed <span ref={scaleLbl}>1:60</span> · aircraft size not to scale</Html>
      <Trail SY={SY} scaleLbl={scaleLbl} />
      <group ref={ac} scale={0.55}><Aircraft deRef={deRef} hlRef={hlRef} />{vectors && <TeachTriad />}</group>
      <group ref={vel}><Line points={[[0, 0, 0], [-1.3, 0, 0]]} color={vectors ? '#4ECDC4' : '#E8EDF2'} lineWidth={vectors ? 2.4 : 1.5} /><Html position={[-1.45, 0.05, 0]} className="lbl3d small">V (at γ)</Html></group>
    </>
  );
}


/**
 * Flight-path trail behind the aircraft (free-flight view): crisp light teal, wide enough to read on video, no glow.
 * The whole t = 0 … t_end path is uploaded once per run into a fixed-size LineGeometry; each frame only the
 * drawn segment count (instanceCount) and the line's x offset change, so the visible part is exactly t = 0 … t_now,
 * trailing to the right of the aircraft (it flies nose-left), with no per-frame allocation.
 * (Calling setPositions every frame does not work: WebGL caches the instance count of the first draw, so a trail
 * started with one segment stayed one segment long forever.)
 */
function Trail({ SY, scaleLbl }: { SY: number; scaleLbl: RefObject<HTMLSpanElement | null> }) {
  const material = useMemo(() => new LineMaterial({ color: new THREE.Color('#8fe6df').getHex(), linewidth: 2.5 }), []);
  const data = useUI((st) => st.data);
  const line = useMemo(() => {
    const geo = new LineGeometry();
    const pb = data?.playback;
    const n = pb ? Math.min(pb.xN.length, pb.h.length) : 0;
    if (pb && n >= 2) {
      // x in metres (−xN, scaled by line.scale.x); the line is shifted each frame so the aircraft (x = 0) sits at the tip
      const pts = new Float32Array(n * 3), h0 = pb.h[0];
      for (let k = 0; k < n; k++) { pts[3 * k] = -pb.xN[k]; pts[3 * k + 1] = (pb.h[k] - h0) * SY; pts[3 * k + 2] = -0.1; }
      geo.setPositions(pts);
    } else geo.setPositions([0, 0, -0.1, 0, 0, -0.1]);
    geo.instanceCount = 0;
    const l = new Line2Class(geo, material);
    l.frustumCulled = false;
    return l;
  }, [data, SY, material]);
  useEffect(() => () => line.geometry.dispose(), [line]);
  useEffect(() => () => material.dispose(), [material]);
  const shown = useRef(60);
  useFrame(({ camera, size }) => {
    material.resolution.set(size.width, size.height);
    const pb = useUI.getState().data?.playback;
    if (!pb || pb !== data?.playback) { line.geometry.instanceCount = 0; return; }
    const s = sampleAt(pb, clock.t);
    const segs = Math.min(pb.xN.length, pb.h.length) - 1;
    // segments 0 … i cover t = 0 … t_(i+1); include the one the aircraft is currently on
    line.geometry.instanceCount = Math.max(0, Math.min(segs, s.i + (s.f > 0 ? 1 : 0)));
    // horizontal compression: 1:60, or zoomed out just enough that the whole path since t = 0 fits right of the aircraft
    const c = camera as THREE.PerspectiveCamera;
    const halfW = Math.tan((c.fov * D2R) / 2) * Math.hypot(c.position.y, c.position.z) * c.aspect;
    const avail = Math.max(0.5, halfW - c.position.x - 0.25);
    const SX = Math.min(1 / 60, avail / Math.max(1e-6, s.xN));
    line.scale.x = SX;
    line.position.x = s.xN * SX;
    const ratio = niceRatio(1 / SX);
    if (ratio !== shown.current && scaleLbl.current) { shown.current = ratio; scaleLbl.current.textContent = '1:' + ratio; }
  });
  return <primitive object={line} />;
}

/** Compression ratio for the label, rounded to two significant figures. */
function niceRatio(r: number) {
  const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(r)) - 1));
  return Math.round(r / p) * p;
}

/** Body attitude in glTF axes (+X aft, +Y up, +Z left wing): body x = −X, y = −Z, z = −Y; ZYX Euler (ψ, θ, φ). */
function attitude(phi: number, th: number, psi: number) {
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, -1, 0), psi);
  const qp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, -1), th);
  const qr = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-1, 0, 0), phi);
  return qy.multiply(qp).multiply(qr);
}

/** Lateral view: free-flight attitude about the CG (not a tunnel rig), horizon/ground reference, relative-wind arrow (β), ground track. */
function LatScene() {
  const ac = useRef<THREE.Group>(null), wind = useRef<THREE.Group>(null);
  const deRef = useRef(0), hlRef = useRef(0);
  const track = useMemo(() => new THREE.BufferGeometry(), []);
  const cam = useUI((s) => s.cam);
  const vectors = useUI((s) => s.vectors);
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
      <group ref={ac} scale={0.62}><Aircraft deRef={deRef} hlRef={hlRef} />{vectors && <TeachTriad />}</group>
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
