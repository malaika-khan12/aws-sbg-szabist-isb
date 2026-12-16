import { useEffect, useRef } from 'react';
import { useTheme } from '../three/theme.jsx';
import { useFx } from '../three/quality.jsx';

/* Page background: a slowly drifting cloud-architecture diagram.
   Small service nodes sit on a loose grid and are joined by right-angle connectors, the way a system diagram is drawn.
   Tiny packets travel along the connectors, hub nodes pulse, and soft aurora light drifts behind everything.
   One 2D canvas, no libraries. It stops when the tab is hidden and draws a single still frame when motion is reduced. */

const PALETTE = {
  night: {
    bgTop: '#0E0524', bgBottom: '#1A0B3D',
    aurora: [[124, 58, 237, 0.34], [167, 139, 250, 0.2], [255, 153, 0, 0.07]],
    line: 'rgba(167,139,250,0.2)', lineHot: 'rgba(196,181,253,0.5)',
    nodeFill: 'rgba(124,58,237,0.16)', nodeStroke: 'rgba(196,181,253,0.55)', nodeCore: 'rgba(221,214,254,0.9)',
    packet: '196,181,253', packetAlt: '255,153,0',
  },
  day: {
    bgTop: '#F6F2FF', bgBottom: '#E7DEFF',
    aurora: [[167, 139, 250, 0.4], [124, 58, 237, 0.16], [255, 153, 0, 0.1]],
    line: 'rgba(91,33,182,0.2)', lineHot: 'rgba(91,33,182,0.5)',
    nodeFill: 'rgba(255,255,255,0.8)', nodeStroke: 'rgba(109,40,217,0.55)', nodeCore: 'rgba(109,40,217,0.9)',
    packet: '109,40,217', packetAlt: '234,120,0',
  },
};

// Same layout on every visit: a small seeded random generator
function seeded(seed) {
  let a = seed;
  return () => { a += 0x6d2b79f5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function hexagon(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) { const a = (Math.PI / 3) * i + Math.PI / 6; const px = x + Math.cos(a) * r; const py = y + Math.sin(a) * r; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
  ctx.closePath();
}

export default function CloudField() {
  const ref = useRef(null);
  const { theme } = useTheme();
  const { fx, lowerForPerformance } = useFx();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const still = fx === 'off';
    const light = fx === 'low';
    let w = 0; let h = 0; let dpr = 1; let raf = 0; let hidden = false;
    let nodes = []; let edges = []; let packets = []; let period = 1;
    const cellW = light ? 260 : 210; const cellH = light ? 230 : 180;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let scrollY = window.scrollY; let last = performance.now(); let slow = 0; let frames = 0;

    const build = () => {
      const rand = seeded(42);
      const cols = Math.ceil(w / cellW) + 1; const rows = Math.ceil((h + 360) / cellH);
      period = rows * cellH;
      const grid = new Map(); nodes = []; edges = []; packets = [];
      for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
        if (rand() > 0.62) continue;
        const kind = rand() < 0.12 ? 'hub' : rand() < 0.3 ? 'circle' : 'square';
        const n = { x: c * cellW + 30 + rand() * (cellW - 60), y: r * cellH + 30 + rand() * (cellH - 60), kind, size: kind === 'hub' ? 15 : 7 + rand() * 4, phase: rand() * 6.28, depth: 0.6 + rand() * 0.6 };
        grid.set(`${c},${r}`, n); nodes.push(n);
      }
      const link = (a, b) => {
        if (!a || !b) return;
        const mx = (a.x + b.x) / 2;
        const pts = [[a.x, a.y], [mx, a.y], [mx, b.y], [b.x, b.y]];
        let len = 0; for (let i = 1; i < pts.length; i += 1) len += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]);
        edges.push({ a, b, pts, len });
      };
      grid.forEach((n, key) => {
        const [c, r] = key.split(',').map(Number);
        if (rand() < 0.85) link(n, grid.get(`${c + 1},${r}`));
        if (rand() < 0.6) link(n, grid.get(`${c},${r + 1}`));
      });
      const count = Math.min(edges.length, light ? 8 : 22);
      for (let i = 0; i < count; i += 1) packets.push({ e: edges[Math.floor(rand() * edges.length)], t: rand(), v: 0.05 + rand() * 0.07, alt: rand() < 0.18 });
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, light ? 1 : 1.5);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };

    // Position of a point after scroll drift and pointer parallax, wrapped so the diagram repeats top to bottom
    const place = (x, y, depth) => {
      const oy = (scrollY * 0.12 * depth + pointer.y * 10 * depth);
      let py = (y - oy) % period; if (py < 0) py += period;
      return [x + pointer.x * 14 * depth - 40, py - 120];
    };

    const draw = (time) => {
      const P = PALETTE[themeRef.current === 'day' ? 'day' : 'night'];
      const t = time / 1000;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, P.bgTop); g.addColorStop(1, P.bgBottom);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

      // Aurora light
      P.aurora.forEach(([r, gg, b, a], i) => {
        const cx = w * (0.2 + 0.3 * i) + Math.sin(t * 0.07 + i * 2.1) * w * 0.12 + pointer.x * 20;
        const cy = h * (0.25 + 0.25 * i) + Math.cos(t * 0.06 + i) * h * 0.1;
        const rad = Math.max(w, h) * (0.5 - i * 0.05);
        const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        rg.addColorStop(0, `rgba(${r},${gg},${b},${a})`); rg.addColorStop(1, `rgba(${r},${gg},${b},0)`);
        ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
      });

      // Connectors
      ctx.lineWidth = 1; ctx.lineJoin = 'round';
      ctx.strokeStyle = P.line;
      ctx.beginPath();
      edges.forEach((e) => {
        const d = (e.a.depth + e.b.depth) / 2;
        const p = e.pts.map(([x, y]) => place(x, y, d));
        if (Math.abs(p[0][1] - p[3][1]) > cellH * 2.2) return; // an edge that crosses the wrap point
        if (p[0][1] < -60 && p[3][1] < -60) return;
        if (p[0][1] > h + 60 && p[3][1] > h + 60) return;
        ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i += 1) ctx.lineTo(p[i][0], p[i][1]);
      });
      ctx.stroke();

      // Packets
      packets.forEach((k) => {
        const e = k.e; const d = (e.a.depth + e.b.depth) / 2;
        const p = e.pts.map(([x, y]) => place(x, y, d));
        if (Math.abs(p[0][1] - p[3][1]) > cellH * 2.2) return;
        let dist = k.t * e.len; let x = p[0][0]; let y = p[0][1];
        for (let i = 1; i < p.length; i += 1) {
          const seg = Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]);
          if (dist <= seg || i === p.length - 1) { const f = seg ? Math.min(1, dist / seg) : 0; x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f; y = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f; break; }
          dist -= seg;
        }
        if (y < -20 || y > h + 20) return;
        const rgb = k.alt ? P.packetAlt : P.packet;
        ctx.fillStyle = `rgba(${rgb},0.22)`; ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.283); ctx.fill();
        ctx.fillStyle = `rgba(${rgb},0.95)`; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.283); ctx.fill();
      });

      // Nodes
      nodes.forEach((n) => {
        const [x, y] = place(n.x, n.y, n.depth);
        if (y < -30 || y > h + 30 || x < -30 || x > w + 30) return;
        const s = n.size;
        ctx.fillStyle = P.nodeFill; ctx.strokeStyle = P.nodeStroke; ctx.lineWidth = 1.2;
        if (n.kind === 'hub') {
          const pulse = (Math.sin(t * 1.4 + n.phase) + 1) / 2;
          ctx.strokeStyle = P.lineHot; ctx.globalAlpha = 0.5 * (1 - pulse); ctx.beginPath(); ctx.arc(x, y, s + 4 + pulse * 20, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
          ctx.strokeStyle = P.nodeStroke; hexagon(ctx, x, y, s); ctx.fill(); ctx.stroke();
          ctx.fillStyle = P.nodeCore; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.283); ctx.fill();
        } else if (n.kind === 'circle') {
          ctx.beginPath(); ctx.arc(x, y, s * 0.8, 0, 6.283); ctx.fill(); ctx.stroke();
        } else {
          roundRect(ctx, x - s, y - s, s * 2, s * 2, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = P.nodeCore; ctx.globalAlpha = 0.7; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); ctx.globalAlpha = 1;
        }
      });

      // Soft vignette so text stays readable
      const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.8);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, themeRef.current === 'day' ? 'rgba(231,222,255,0.55)' : 'rgba(8,2,22,0.55)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      pointer.x += (pointer.tx - pointer.x) * 0.05; pointer.y += (pointer.ty - pointer.y) * 0.05;
      packets.forEach((k) => { k.t += k.v * dt; if (k.t > 1) { k.t = 0; k.e = edges[Math.floor(Math.random() * edges.length)] || k.e; } });
      draw(now);
      // If the machine struggles, fall back to the lighter version
      frames += 1; if (dt > 0.034) slow += 1;
      if (frames === 90) { if (slow > 55 && !light) lowerForPerformance(); frames = 0; slow = 0; }
    };

    const onScroll = () => { scrollY = window.scrollY; if (still) draw(performance.now()); };
    const onMove = (e) => { pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2; pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2; };
    const onVis = () => { hidden = document.hidden; };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { passive: true });
    if (still) { draw(performance.now()); } else {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('visibilitychange', onVis);
      raf = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize); window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis);
    };
  }, [fx, lowerForPerformance]);

  // Re-draw a still frame when the theme flips and motion is off
  useEffect(() => { if (fx === 'off') window.dispatchEvent(new Event('scroll')); }, [theme, fx]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-full w-full" />;
}
