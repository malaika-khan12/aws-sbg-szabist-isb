import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, MeshDistortMaterial, PerformanceMonitor, RoundedBox, Sparkles } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useLocation } from 'react-router-dom';
import { store } from './store.js';
import { useFx } from './quality.jsx';
import { useTheme } from './theme.jsx';
import { Aurora } from '../public/fx.jsx';

const BRAND = ['#5B21B6', '#7C3AED', '#8B5CF6', '#FF9900'];
const PALETTE = {
  home: ['#8B5CF6', '#8B5CF6'], events: ['#8B5CF6', '#10B981'], team: ['#5B21B6', '#EC4899'],
  sponsors: ['#FF9900', '#5B21B6'], community: ['#7C3AED', '#8B5CF6'], portal: ['#8B5CF6', '#6366F1'],
};
const PALETTE_DAY = {
  home: ['#8B5CF6', '#8B5CF6'], events: ['#A78BFA', '#10B981'], team: ['#F0476F', '#D946EF'],
  sponsors: ['#F59E0B', '#EF4444'], community: ['#22A06B', '#A78BFA'], portal: ['#7C3AED', '#6366F1'],
};
// Home page sections, in page order, and the palette each one gives the waves
const HOME_SECTIONS = [['events', 'events'], ['team', 'team'], ['sponsors', 'sponsors'], ['contact', 'portal']];
const modeOf = (p) => (p === '/' ? 'home' : p.startsWith('/events') ? 'events' : p.startsWith('/team') ? 'team' : p.startsWith('/sponsors') ? 'sponsors' : p.startsWith('/community') ? 'community' : 'portal');
const { damp, clamp } = THREE.MathUtils;
const ease = (t) => 1 - (1 - t) ** 4;
const tmp = new THREE.Color();

/* ================= PS5-style particle wave (floor + ceiling) ================= */
const waveVert = `
uniform float uTime; uniform float uFlip; uniform float uPx;
attribute float aRand; varying float vH; varying float vD;
void main(){
  vec3 p = position;
  float w = sin(p.x*.28+uTime*.55)*.7 + sin(p.z*.42+uTime*.42)*.6 + sin(p.x*.6+p.z*.35+uTime*.3)*.55;
  p.y = w*uFlip; vH = w;
  vec4 mv = modelViewMatrix*vec4(p,1.0);
  vD = -mv.z;
  gl_PointSize = (2.0+aRand*2.2)*uPx*(24.0/vD);
  gl_Position = projectionMatrix*mv;
}`;
const waveFrag = `
uniform vec3 uA; uniform vec3 uB; uniform float uDay; uniform float uAlpha; varying float vH; varying float vD;
void main(){
  float d = length(gl_PointCoord-.5); if(d>.5) discard;
  float a = smoothstep(.5,.05,d);
  vec3 col = mix(uA,uB,smoothstep(-1.2,1.4,vH));
  float fade = smoothstep(55.,14.,vD);
  col *= mix(.7+vH*.25, .95, uDay);
  gl_FragColor = vec4(col, a*fade*uAlpha);
}`;

function Waves({ colors, flip = 1, yOff = -3.4, follow = false }) {
  const { fx } = useFx();
  const day = useTheme().theme === 'day';
  const ref = useRef();
  const { geo, uniforms } = useMemo(() => {
    const nx = fx === 'high' ? 170 : 110; const nz = fx === 'high' ? 90 : 60;
    const pos = new Float32Array(nx * nz * 3); const rnd = new Float32Array(nx * nz);
    let i = 0;
    for (let ix = 0; ix < nx; ix += 1) for (let iz = 0; iz < nz; iz += 1) {
      pos[i * 3] = (ix / (nx - 1) - 0.5) * 70; pos[i * 3 + 2] = 6 - (iz / (nz - 1)) * 45; rnd[i] = Math.random(); i += 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    return { geo: g, uniforms: { uTime: { value: 0 }, uFlip: { value: flip }, uPx: { value: 1 }, uDay: { value: 0 }, uAlpha: { value: 0.7 }, uA: { value: new THREE.Color(colors[0]) }, uB: { value: new THREE.Color(colors[1]) } } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((s, dt) => {
    uniforms.uTime.value += dt * (1 + store.warp * 6);
    uniforms.uPx.value = s.viewport.dpr; uniforms.uDay.value = store.dayT; uniforms.uAlpha.value = 0.7 - 0.2 * store.dayT;
    // On the home page the waves take the colours of the section being read (Events, Team...), fading slowly between them
    const target = follow && store.section ? (store.dayT > 0.5 ? PALETTE_DAY : PALETTE)[store.section] || colors : colors;
    const k = Math.min(1, dt * (follow ? 1.3 : 2));
    uniforms.uA.value.lerp(tmp.set(target[0]), k); uniforms.uB.value.lerp(tmp.set(target[1]), k);
    ref.current.position.y = s.camera.position.y + yOff;
  });
  return <points ref={ref} geometry={geo} frustumCulled={false}><shaderMaterial vertexShader={waveVert} fragmentShader={waveFrag} uniforms={uniforms} transparent depthWrite={false} blending={day ? THREE.NormalBlending : THREE.AdditiveBlending} /></points>;
}

/* ================= HOME: the 3D AWS SBG mark ================= */
function HeroMark() {
  const g = useRef(); const ring = useRef(); const boxes = useRef([]);
  const vw = useThree((s) => s.viewport.width);
  const desktop = useThree((s) => s.size.width >= 1024);
  const day = useTheme().theme === 'day';
  const T = [[0, 0], [0, 0], [0, 0], [0, 0]]; // plate, die, pins across, pins down: they assemble into one chip
  useFrame((s, dt) => {
    const el = s.clock.elapsedTime;
    const t = store.readyAt ? performance.now() / 1000 - store.readyAt : -1;
    const narrow = vw < 9;
    const height = desktop ? 1.15 : narrow ? 1.4 : 1.9;
    const horizontalOffset = desktop ? 0.33 : 0.36;
    g.current.position.set(narrow ? 0 : vw * horizontalOffset, height, narrow ? -3 : -1);
    g.current.scale.setScalar(narrow ? 0.7 : 0.95 * Math.min(1.25, vw / 14));
    g.current.rotation.y = damp(g.current.rotation.y, Math.sin(el * 0.4) * 0.35 + store.px * 0.5, 3, dt);
    g.current.rotation.x = damp(g.current.rotation.x, -store.py * 0.3 + Math.sin(el * 0.3) * 0.1, 3, dt);
    ring.current.rotation.z += dt * 0.2; ring.current.rotation.x += dt * 0.1;
    boxes.current.forEach((b, i) => {
      if (!b) return;
      const e = ease(clamp((t - i * 0.12) / 1.3, 0, 1)); const k = 1 + (1 - e) * 6;
      b.position.set(T[i][0] * k, T[i][1] * k + Math.sin(el * 1.2 + i) * 0.08 * e, -(1 - e) * 4 + Math.sin(el + i * 1.7) * 0.15 * e);
      b.scale.setScalar(0.01 + e * 0.99);
      b.rotation.set((1 - e) * 2 + Math.sin(el * 0.7 + i) * 0.08, (1 - e) * -2.5 + Math.cos(el * 0.6 + i) * 0.08, 0);
    });
  });
  return (
    <group ref={g}>
      <group ref={(r) => { boxes.current[0] = r; }}>
        <RoundedBox args={[3, 3, 0.5]} radius={0.22} smoothness={4}>
          <meshPhysicalMaterial color={BRAND[1]} emissive={BRAND[1]} emissiveIntensity={day ? 0.05 : 0.12} roughness={0.28} metalness={0.15} clearcoat={1} clearcoatRoughness={0.2} />
        </RoundedBox>
      </group>
      <group ref={(r) => { boxes.current[1] = r; }}>
        <RoundedBox position={[0, 0, 0.4]} args={[1.7, 1.7, 0.5]} radius={0.12} smoothness={4}>
          <meshPhysicalMaterial color="#1B0F3B" emissive={BRAND[2]} emissiveIntensity={day ? 0.04 : 0.18} roughness={0.35} metalness={0.2} clearcoat={1} />
        </RoundedBox>
        <RoundedBox position={[0.95, 0.95, 0.4]} args={[0.32, 0.32, 0.56]} radius={0.06}>
          <meshPhysicalMaterial color={BRAND[3]} emissive={BRAND[3]} emissiveIntensity={0.35} roughness={0.3} />
        </RoundedBox>
      </group>
      <group ref={(r) => { boxes.current[2] = r; }}>
        {[-0.9, 0, 0.9].flatMap((x) => [1, -1].map((side) => (
          <RoundedBox key={`h${x}${side}`} position={[x, side * 1.85, 0]} args={[0.34, 0.7, 0.3]} radius={0.05}>
            <meshPhysicalMaterial color={BRAND[2]} emissive={BRAND[2]} emissiveIntensity={0.15} roughness={0.3} metalness={0.4} clearcoat={1} />
          </RoundedBox>
        )))}
      </group>
      <group ref={(r) => { boxes.current[3] = r; }}>
        {[-0.9, 0, 0.9].flatMap((y) => [1, -1].map((side) => (
          <RoundedBox key={`v${y}${side}`} position={[side * 1.85, y, 0]} args={[0.7, 0.34, 0.3]} radius={0.05}>
            <meshPhysicalMaterial color={BRAND[2]} emissive={BRAND[2]} emissiveIntensity={0.15} roughness={0.3} metalness={0.4} clearcoat={1} />
          </RoundedBox>
        )))}
      </group>
      <mesh ref={ring}><torusGeometry args={[3.1, 0.012, 8, 160]} /><meshBasicMaterial color={day ? '#5B21B6' : '#ffffff'} transparent opacity={day ? 0.4 : 0.3} /></mesh>
    </group>
  );
}

/* ================= HOME: shapes you fly past while scrolling ================= */
function HomeShapes() {
  const vw = useThree((s) => s.viewport.width);
  const x = Math.min(vw * 0.36, 6.5);
  const day = useTheme().theme === 'day';
  return (
    <>
      <Float speed={1.4} rotationIntensity={1.2} floatIntensity={1.4} position={[-x, -4.6, -2]}>
        <mesh><torusKnotGeometry args={[0.9, 0.28, 180, 24]} /><meshStandardMaterial color="#8B5CF6" metalness={0.75} roughness={0.2} emissive="#4c1d95" emissiveIntensity={0.6} /></mesh>
      </Float>
      <Float speed={1.2} rotationIntensity={0.8} floatIntensity={1.6} position={[x, -8.4, -3]}>
        <mesh><icosahedronGeometry args={[1.4, 3]} /><MeshDistortMaterial color="#8B5CF6" distort={0.45} speed={2} roughness={0.2} metalness={0.3} emissive="#4c1d95" emissiveIntensity={0.7} /></mesh>
      </Float>
      <Float speed={1.6} rotationIntensity={1.5} floatIntensity={1.2} position={[-x * 0.9, -11.8, -2.5]}>
        <mesh><octahedronGeometry args={[1.3, 0]} /><meshBasicMaterial color={day ? '#4D7C0F' : '#7C3AED'} wireframe /></mesh>
      </Float>
      <Float speed={1.1} rotationIntensity={1} floatIntensity={1.4} position={[x * 0.95, -14.8, -2]}>
        <group scale={0.55}>
          <RoundedBox args={[3, 3, 0.5]} radius={0.22}><meshPhysicalMaterial color={BRAND[1]} emissive={BRAND[1]} emissiveIntensity={0.3} roughness={0.3} clearcoat={1} /></RoundedBox>
          <RoundedBox position={[0, 0, 0.4]} args={[1.7, 1.7, 0.5]} radius={0.12}><meshPhysicalMaterial color="#1B0F3B" emissive={BRAND[2]} emissiveIntensity={0.3} roughness={0.35} clearcoat={1} /></RoundedBox>
        </group>
      </Float>
    </>
  );
}

/* ================= EVENTS: carousel of glowing tickets ================= */
function TicketRing() {
  const g = useRef(); const vw = useThree((s) => s.viewport.width);
  const N = 9;
  useFrame((s, dt) => {
    g.current.rotation.y += dt * (0.25 + store.warp * 2);
    g.current.rotation.x = damp(g.current.rotation.x, store.py * 0.2 - 0.12, 3, dt);
    g.current.position.set(Math.min(vw * 0.3, 5.5), 0.3, -3);
  });
  return (
    <group ref={g}>
      {Array.from({ length: N }).map((_, i) => (
        <group key={i} rotation-y={(i / N) * Math.PI * 2}>
          <RoundedBox position={[0, Math.sin(i * 1.7) * 0.4, 4]} args={[1.5, 2.1, 0.05]} radius={0.09}>
            <meshStandardMaterial color={BRAND[i % 4]} emissive={BRAND[i % 4]} emissiveIntensity={0.55} metalness={0.4} roughness={0.35} transparent opacity={0.88} />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}

/* ================= TEAM: a living network of people ================= */
function OrbitNetwork() {
  const g = useRef(); const vw = useThree((s) => s.viewport.width);
  const day = useTheme().theme === 'day';
  const { pts, lines } = useMemo(() => {
    const p = Array.from({ length: 38 }, () => {
      const r = 2 + Math.random() * 2.8; const th = Math.random() * Math.PI * 2; const ph = Math.acos(2 * Math.random() - 1);
      return new THREE.Vector3(r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph));
    });
    const arr = [];
    for (let i = 0; i < p.length; i += 1) for (let j = i + 1; j < p.length; j += 1) if (p[i].distanceTo(p[j]) < 2.5) arr.push(p[i].x, p[i].y, p[i].z, p[j].x, p[j].y, p[j].z);
    return { pts: p, lines: new Float32Array(arr) };
  }, []);
  useFrame((s, dt) => {
    g.current.rotation.y += dt * 0.12; g.current.rotation.x = damp(g.current.rotation.x, store.py * 0.3, 3, dt);
    g.current.position.set(Math.min(vw * 0.28, 5), 0, -2.5);
  });
  return (
    <group ref={g}>
      {pts.map((p, i) => <mesh key={i} position={p}><sphereGeometry args={[0.09 + (i % 5) * 0.03, 16, 16]} /><meshBasicMaterial color={BRAND[i % 4]} toneMapped={false} /></mesh>)}
      <lineSegments><bufferGeometry><bufferAttribute attach="attributes-position" args={[lines, 3]} /></bufferGeometry><lineBasicMaterial color={day ? '#2563EB' : '#7fcbff'} transparent opacity={day ? 0.4 : 0.3} /></lineSegments>
    </group>
  );
}

/* ================= SPONSORS: floating crystals ================= */
function Crystals() {
  const vw = useThree((s) => s.viewport.width);
  const items = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: 0.12 + ((i * 0.618) % 1) * 0.34, y: ((i * 0.37) % 1 - 0.5) * 7, z: -1 - (i % 4), r: 0.5 + (i % 3) * 0.35, c: BRAND[i % 4], geo: i % 2 })), []);
  return (
    <>{items.map((m, i) => (
      <Float key={i} speed={1 + (i % 3) * 0.4} rotationIntensity={1.5} floatIntensity={1.6} position={[m.x * vw, m.y, m.z]}>
        <mesh>{m.geo ? <octahedronGeometry args={[m.r, 0]} /> : <icosahedronGeometry args={[m.r, 0]} />}<meshPhysicalMaterial color={m.c} emissive={m.c} emissiveIntensity={0.25} metalness={0.6} roughness={0.12} clearcoat={1} flatShading /></mesh>
      </Float>
    ))}</>
  );
}

/* ================= COMMUNITY: a globe of connected people ================= */
function Globe() {
  const g = useRef(); const vw = useThree((s) => s.viewport.width);
  const day = useTheme().theme === 'day';
  const dots = useMemo(() => {
    const a = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i += 1) { const ph = Math.acos(2 * Math.random() - 1); const th = Math.random() * Math.PI * 2; a.set([2.5 * Math.sin(ph) * Math.cos(th), 2.5 * Math.cos(ph), 2.5 * Math.sin(ph) * Math.sin(th)], i * 3); }
    return a;
  }, []);
  const sats = useRef([]);
  useFrame((s, dt) => {
    g.current.rotation.y += dt * 0.15; g.current.rotation.x = damp(g.current.rotation.x, store.py * 0.25, 3, dt);
    g.current.position.set(Math.min(vw * 0.28, 5), 0, -2.5);
    sats.current.forEach((o, i) => { if (o) o.rotation.y += dt * (0.5 + i * 0.25); });
  });
  return (
    <group ref={g}>
      <mesh><sphereGeometry args={[2.4, 28, 20]} /><meshBasicMaterial color={day ? '#0F8A4C' : '#4ADE80'} wireframe transparent opacity={day ? 0.28 : 0.16} /></mesh>
      <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[dots, 3]} /></bufferGeometry><pointsMaterial color={day ? '#0369A1' : '#b9f6ca'} size={0.06} transparent opacity={0.9} blending={day ? THREE.NormalBlending : THREE.AdditiveBlending} depthWrite={false} /></points>
      {[0, 1, 2].map((i) => (
        <group key={i} rotation={[i * 1.05, 0, i * 0.7]}>
          <mesh><torusGeometry args={[3.1 + i * 0.25, 0.012, 8, 140]} /><meshBasicMaterial color={BRAND[i + 1]} transparent opacity={0.5} /></mesh>
          <group ref={(r) => { sats.current[i] = r; }}><mesh position={[3.1 + i * 0.25, 0, 0]}><sphereGeometry args={[0.13, 16, 16]} /><meshBasicMaterial color={BRAND[i + 1]} toneMapped={false} /></mesh></group>
        </group>
      ))}
    </group>
  );
}

/* ================= CONTACT / APPLY / others: portal rings ================= */
function Portal() {
  const g = useRef(); const vw = useThree((s) => s.viewport.width); const rings = useRef([]);
  const day = useTheme().theme === 'day';
  useFrame((s, dt) => {
    g.current.position.set(Math.min(vw * 0.28, 5), 0, -3);
    g.current.rotation.y = damp(g.current.rotation.y, store.px * 0.5, 3, dt);
    g.current.rotation.x = damp(g.current.rotation.x, store.py * 0.4, 3, dt);
    rings.current.forEach((r, i) => { if (r) { r.rotation.x += dt * (0.15 + i * 0.07); r.rotation.y += dt * (0.1 + i * 0.05); } });
  });
  return (
    <group ref={g}>
      <mesh><icosahedronGeometry args={[0.8, 1]} /><meshBasicMaterial color={day ? '#5B21B6' : '#C4B5FD'} wireframe /></mesh>
      {[1.6, 2.2, 2.8, 3.4, 4].map((r, i) => (
        <mesh key={r} ref={(m) => { rings.current[i] = m; }}><torusGeometry args={[r, 0.018, 8, 120]} /><meshBasicMaterial color={BRAND[i % 4]} toneMapped={false} /></mesh>
      ))}
    </group>
  );
}

/* ================= scene root ================= */
function ModeGroup({ active, children }) {
  const ref = useRef();
  useFrame((s, dt) => {
    const sc = damp(ref.current.scale.x, active ? 1 : 0, 4, dt);
    ref.current.scale.setScalar(Math.max(sc, 0.0001)); ref.current.visible = sc > 0.01;
  });
  return <group ref={ref} scale={0.0001} visible={false}>{children}</group>;
}

const NIGHT_BG = new THREE.Color('#0E0524'); const DAY_BG = new THREE.Color('#E6F1FD');
const SKY = { nTop: new THREE.Color('#04081A'), nBot: new THREE.Color('#0C1738'), dTop: new THREE.Color('#A9CFF6'), dBot: new THREE.Color('#F3F9FF') };
const MOON = new THREE.Color('#BCD6FF'); const SUN = new THREE.Color('#FFB020');

const skyVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const skyFrag = `uniform vec3 uTop; uniform vec3 uBot; varying vec2 vUv; void main(){ gl_FragColor = vec4(mix(uBot,uTop,smoothstep(0.,1.,vUv.y)),1.0); }`;
const celFrag = `uniform vec3 uCol; varying vec2 vUv;
void main(){
  vec2 p = vUv-.5; float d = length(p)*2.;
  float core = smoothstep(.2,.16,d); float glow = exp(-d*3.4)*.85;
  float a = clamp(core+glow*(1.-core),0.,1.)*(1.-smoothstep(.85,1.,d));
  gl_FragColor = vec4(mix(uCol,vec3(1.),core*.55), a);
}`;

/** gradient sky that cross-fades between night and day */
function Sky() {
  const ref = useRef();
  const u = useMemo(() => ({ uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() } }), []);
  useFrame((s) => {
    u.uTop.value.copy(SKY.nTop).lerp(SKY.dTop, store.dayT); u.uBot.value.copy(SKY.nBot).lerp(SKY.dBot, store.dayT);
    ref.current.position.set(s.camera.position.x, s.camera.position.y, -46);
  });
  return <mesh ref={ref} renderOrder={-10} frustumCulled={false}><planeGeometry args={[240, 140]} /><shaderMaterial vertexShader={skyVert} fragmentShader={skyFrag} uniforms={u} depthWrite={false} depthTest={false} /></mesh>;
}

/** a glowing moon at night that becomes a warm sun by day */
function Celestial() {
  const day = useTheme().theme === 'day';
  const ref = useRef();
  const u = useMemo(() => ({ uCol: { value: new THREE.Color() } }), []);
  useFrame((s) => {
    const t = store.dayT; u.uCol.value.copy(MOON).lerp(SUN, t);
    const dist = 43; const h = 2 * Math.tan(THREE.MathUtils.degToRad(25)) * dist; const w = h * s.camera.aspect;
    ref.current.position.set(s.camera.position.x * 0.9 - w * 0.3, s.camera.position.y * 0.92 + h * 0.29, -34);
    ref.current.scale.setScalar(0.75 + 0.85 * t);
  });
  return <mesh ref={ref} renderOrder={-9} frustumCulled={false}><planeGeometry args={[26, 26]} /><shaderMaterial vertexShader={skyVert} fragmentShader={celFrag} uniforms={u} transparent depthWrite={false} depthTest={false} blending={day ? THREE.NormalBlending : THREE.AdditiveBlending} /></mesh>;
}

function Scene() {
  const { pathname } = useLocation();
  const mode = modeOf(pathname);
  const { fx, lowerForPerformance } = useFx();
  const day = useTheme().theme === 'day';
  const vw = useThree((s) => s.viewport.width);
  const booted = useRef(false);
  if (!booted.current) { store.dayT = day ? 1 : 0; booted.current = true; }
  useEffect(() => { store.warp = 1; }, [pathname]); // "hyperspace" dolly on every page change

  useFrame((s, dt) => {
    store.dayT = damp(store.dayT, day ? 1 : 0, 3.5, dt);
    if (s.scene.background) s.scene.background.copy(NIGHT_BG).lerp(DAY_BG, store.dayT);
    if (s.scene.fog) s.scene.fog.color.copy(NIGHT_BG).lerp(DAY_BG, store.dayT);
    const cam = s.camera; const depth = mode === 'home' ? 16 : 7;
    cam.position.y = damp(cam.position.y, -store.progress * depth, 3.5, dt);
    cam.position.x = damp(cam.position.x, store.px * 0.5, 2, dt);
    cam.position.z = damp(cam.position.z, 9 - store.warp * 3.2, 5, dt);
    cam.lookAt(cam.position.x * 0.15, cam.position.y, 0);
    store.warp = Math.max(0, store.warp - dt * 1.4);
  });

  const colors = (day ? PALETTE_DAY : PALETTE)[mode];
  return (
    <>
      <color attach="background" args={['#0E0524']} />
      <fog attach="fog" args={['#0E0524', 14, 46]} />
      <ambientLight intensity={day ? 1.15 : 0.6} />
      <directionalLight position={[3, 5, 6]} intensity={day ? 2.8 : 2.2} color={day ? '#fff1da' : '#ffffff'} />
      <pointLight position={[-4, -2, 5]} intensity={day ? 18 : 60} color="#8B5CF6" />
      <pointLight position={[5, 3, 3]} intensity={day ? 10 : 35} color="#FF9900" />
      {fx === 'high' && !window.__mlsaNoPerf && <PerformanceMonitor onDecline={lowerForPerformance} />}

      <Sky />
      <Celestial />
      <Waves colors={colors} follow={mode === 'home'} />
      {fx === 'high' && <Waves colors={colors} flip={-1} yOff={3.8} follow={mode === 'home'} />}
      <Sparkles count={fx === 'high' ? 240 : 110} scale={[Math.max(vw * 1.4, 10), 26, 10]} position={[0, -8, -1]} size={day ? 4 : 3.2} speed={0.35} opacity={day ? 0.85 : 0.7} color={day ? '#2F6FDD' : '#9ad8ff'} />

      <ModeGroup active={mode === 'home'}><HeroMark /><HomeShapes /></ModeGroup>
      <ModeGroup active={mode === 'events'}><TicketRing /></ModeGroup>
      <ModeGroup active={mode === 'team'}><OrbitNetwork /></ModeGroup>
      <ModeGroup active={mode === 'sponsors'}><Crystals /></ModeGroup>
      <ModeGroup active={mode === 'community'}><Globe /></ModeGroup>
      <ModeGroup active={mode === 'portal'}><Portal /></ModeGroup>

      {fx === 'high' && !day && (
        <EffectComposer multisampling={0} disableNormalPass>
          <Bloom intensity={0.7} luminanceThreshold={0.3} luminanceSmoothing={0.85} mipmapBlur />
          <Vignette offset={0.25} darkness={0.7} />
        </EffectComposer>
      )}
    </>
  );
}

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { console.warn('3D scene disabled:', e.message); }
  render() { return this.state.failed ? <Aurora /> : this.props.children; }
}

export default function Experience() {
  const { fx } = useFx();
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      store.scrollY = window.scrollY; store.progress = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
      // Home page: which section is in the middle of the screen (the waves follow its colours)
      let section = null;
      if (window.location.pathname === '/') {
        for (const [id, palette] of HOME_SECTIONS) {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top < window.innerHeight * 0.5) section = palette;
        }
      }
      store.section = section;
    };
    // Scroll and resize can fire several times per frame; read the layout once per frame instead
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const onMove = (e) => { store.px = (e.clientX / window.innerWidth - 0.5) * 2; store.py = (e.clientY / window.innerHeight - 0.5) * 2; };
    const onVis = () => setHidden(document.hidden);
    measure();
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll);
    window.addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('visibilitychange', onVis);
    const ro = new ResizeObserver(onScroll); ro.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll);
      window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis); ro.disconnect();
    };
  }, []);

  return (
    <Boundary>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <Canvas key={fx === 'high' ? 'hi' : 'lo'} frameloop={hidden ? 'never' : 'always'} dpr={fx === 'high' ? [1, 1.6] : 1}
          gl={{ antialias: fx === 'high', powerPreference: 'high-performance' }} camera={{ fov: 50, position: [0, 0, 9], near: 0.1, far: 80 }} style={{ pointerEvents: 'none' }}>
          <Scene />
        </Canvas>
      </div>
    </Boundary>
  );
}
