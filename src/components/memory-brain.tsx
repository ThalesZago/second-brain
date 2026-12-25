"use client";

import { useCallback, useEffect, useRef } from "react";
import { Memory } from "@/lib/mock-data";

/* ═══════════════════════════════════════════════════════════════
   MEMORY BRAIN — an animated 3D point-cloud brain.

   The brain is a parametric surface (deformed ellipsoid + gyral ridges +
   a longitudinal fissure) sampled on a (u,v) grid into ~100k points. The
   grid sampling is deliberate: the dots land in flow-line rows, which is
   what reads as engraved tissue rather than a fuzzy blob.

   Rendered on two stacked canvases:
     · cloud   — the particle field, written straight into an ImageData
                 buffer. Touching ~100k typed-array slots per frame is far
                 cheaper than ~100k canvas draw calls, and additive
                 accumulation gives overlapping dots a natural bloom. Kept
                 at CSS resolution (DPR 1) since putImageData cost scales
                 with pixel count.
     · overlay — relations, memory nodes and labels, at full DPR so text
                 and rings stay crisp on retina displays.

   The user's memories are anchored to points on the surface, so they
   rotate with the model and stay legible as interactive nodes.
═══════════════════════════════════════════════════════════════ */

const TAU = Math.PI * 2;

const TYPE_COLOR: Record<string, string> = {
  fact:       "#60a5fa",
  event:      "#c084fc",
  preference: "#fb923c",
  contact:    "#34d399",
  note:       "#fbbf24",
};

/* Canvas can't resolve CSS custom properties, so the visualization palette
   is mirrored here. Kept in step with the --mem-* tokens in globals.css. */
const ACCENT = "#9370ff";
const BRIGHT = "#e2d9ff";

function hashSeed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── the brain surface ── */
function brainPoint(u: number, v: number, out: Float32Array | number[]) {
  const cu = Math.cos(u), su = Math.sin(u);
  const cv = Math.cos(v), sv = Math.sin(v);

  let x = sv * cu, y = cv, z = sv * su;

  // two interfering wave systems → convoluted, worm-like gyri
  const g =
    0.135 * Math.sin(6.0 * u + 2.4 * Math.sin(3.0 * v)) * Math.sin(5.0 * v) +
    0.070 * Math.sin(9.0 * u - 3.0 * v) * Math.sin(7.0 * v + 1.6 * Math.sin(4.0 * u)) +
    0.030 * Math.sin(14.0 * u + 5.0 * v);

  let r = 1 + g;

  // longitudinal fissure: a deep groove on the midline, deepest up top
  r -= 0.20 * Math.exp(-(z * z) / 0.010) * Math.max(0, y * 0.5 + 0.5);
  // tuck the lower front so the mass isn't a plain ball
  r -= 0.08 * Math.max(0, -y) * Math.max(0, cu);

  x *= r; y *= r; z *= r;

  out[0] = x * 1.22;
  out[1] = y * 0.94;
  out[2] = z * 0.98;
}

type Projected = { id: string; x: number; y: number; depth: number };

export function MemoryBrain({
  memories,
  links,
  selectedId,
  hoveredId,
  onHover,
  onSelect,
}: {
  memories: Memory[];
  links: [string, string][];
  selectedId: string | null;
  hoveredId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (m: Memory) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cloudRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);

  /* live values the animation loop reads without being torn down */
  const memoriesRef = useRef(memories);
  const linksRef = useRef(links);
  const selectedRef = useRef(selectedId);
  const hoveredRef = useRef(hoveredId);
  const projectedRef = useRef<Projected[]>([]);

  useEffect(() => { memoriesRef.current = memories; }, [memories]);
  useEffect(() => { linksRef.current = links; }, [links]);
  useEffect(() => { selectedRef.current = selectedId; }, [selectedId]);
  useEffect(() => { hoveredRef.current = hoveredId; }, [hoveredId]);

  /* nearest projected node under the pointer, or null */
  const pick = useCallback((ev: React.MouseEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
    let best: Projected | null = null;
    let bestD = 26;
    for (const p of projectedRef.current) {
      const d = Math.hypot(p.x - mx, p.y - my);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }, []);

  const handleMove = useCallback((ev: React.MouseEvent<HTMLDivElement>) => {
    const hit = pick(ev);
    const id = hit ? hit.id : null;
    if (wrapRef.current) wrapRef.current.style.cursor = id ? "pointer" : "default";
    if (id !== hoveredRef.current) onHover(id);
  }, [pick, onHover]);

  const handleClick = useCallback((ev: React.MouseEvent<HTMLDivElement>) => {
    const hit = pick(ev);
    if (!hit) return;
    const m = memoriesRef.current.find((x) => x.id === hit.id);
    if (m) onSelect(m);
  }, [pick, onSelect]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const cloudCanvas = cloudRef.current;
    const overlayCanvas = overlayRef.current;
    if (!wrap || !cloudCanvas || !overlayCanvas) return;

    const cloudCtx = cloudCanvas.getContext("2d");
    const overlayCtx = overlayCanvas.getContext("2d");
    if (!cloudCtx || !overlayCtx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, dpr = 1;
    let img: ImageData | null = null;
    let data: Uint8ClampedArray | null = null;
    let touched = new Int32Array(0);
    let touchedCount = 0;

    /* ── build the cloud once; density scales with the viewport so small
       windows don't pay for points they can't resolve ── */
    let N = 0;
    let px = new Float32Array(0), py = new Float32Array(0), pz = new Float32Array(0);
    let jit = new Uint8Array(0);
    const PUFF_STEPS = 64;
    const puffTable = new Float32Array(PUFF_STEPS);

    const buildCloud = (area: number) => {
      const target = Math.round(Math.min(150_000, Math.max(38_000, area * 0.16)));
      const rows = Math.max(120, Math.round(Math.sqrt(target * 0.77)));
      const cols = Math.max(150, Math.round(target / rows));
      N = rows * cols;
      px = new Float32Array(N); py = new Float32Array(N); pz = new Float32Array(N);
      jit = new Uint8Array(N);
      touched = new Int32Array(N);
      const tmp = new Float32Array(3);
      const r = rng(0x9e3779b9);
      let i = 0;
      for (let a = 0; a < rows; a++) {
        // cosine-spaced latitudes give even area coverage, no polar bunching
        const v = Math.acos(1 - 2 * ((a + 0.5) / rows));
        for (let b = 0; b < cols; b++) {
          brainPoint((b / cols) * TAU, v, tmp);
          px[i] = tmp[0]; py[i] = tmp[1]; pz[i] = tmp[2];
          /* phase bucket rather than a raw float: the breathing pulse is then
             a table lookup per point instead of a Math.sin call, which at
             ~150k points per frame is the difference between 45 and 60fps */
          jit[i] = (r() * PUFF_STEPS) | 0;
          i++;
        }
      }
    };

    /* ── anchor each memory to a surface point, spread apart, deterministic ── */
    let anchors = new Map<string, { x: number; y: number; z: number }>();
    const placeMemories = (ms: Memory[]) => {
      anchors = new Map();
      const placed: { x: number; y: number; z: number }[] = [];
      const tmp = new Float32Array(3);
      for (const m of ms) {
        const r = rng(hashSeed(m.id));
        let best: { x: number; y: number; z: number } | null = null;
        let bestScore = -Infinity;
        // a few hashed candidates; keep whichever sits farthest from the rest
        for (let k = 0; k < 24; k++) {
          const u = r() * TAU;
          /* keep off the poles: a node capping the very top or bottom reads as
             detached from the mass, and its label collides with the silhouette */
          const v = Math.acos((1 - 2 * r()) * 0.78);
          brainPoint(u, v, tmp);
          // just under the surface so the node nestles into the tissue
          const c = { x: tmp[0] * 0.96, y: tmp[1] * 0.96, z: tmp[2] * 0.96 };
          let score = 0;
          for (const p of placed) {
            score -= 1 / (0.05 + Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z));
          }
          if (score > bestScore) { bestScore = score; best = c; }
        }
        if (best) { anchors.set(m.id, best); placed.push(best); }
      }
    };
    placeMemories(memories);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      W = Math.max(1, Math.round(rect.width));
      H = Math.max(1, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);

      // cloud stays at CSS resolution: putImageData cost scales with pixels
      cloudCanvas.width = W;
      cloudCanvas.height = H;
      cloudCanvas.style.width = `${W}px`;
      cloudCanvas.style.height = `${H}px`;
      img = cloudCtx.createImageData(W, H);
      data = img.data;
      touchedCount = 0;

      overlayCanvas.width = Math.round(W * dpr);
      overlayCanvas.height = Math.round(H * dpr);
      overlayCanvas.style.width = `${W}px`;
      overlayCanvas.style.height = `${H}px`;

      buildCloud(W * H);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    /* Pre-rendered halo sprite. Building a radial gradient per node per frame
       (and leaning on ctx.shadowBlur) is expensive enough to cost real frames;
       stamping one cached sprite is close to free. */
    const HALO_PX = 128;
    const haloSprite = document.createElement("canvas");
    haloSprite.width = haloSprite.height = HALO_PX;
    {
      const hc = haloSprite.getContext("2d");
      if (hc) {
        const g = hc.createRadialGradient(HALO_PX / 2, HALO_PX / 2, 0, HALO_PX / 2, HALO_PX / 2, HALO_PX / 2);
        g.addColorStop(0, "rgba(255,255,255,0.95)");
        g.addColorStop(0.22, "rgba(214,199,255,0.45)");
        g.addColorStop(0.5, "rgba(147,112,255,0.18)");
        g.addColorStop(1, "rgba(147,112,255,0)");
        hc.fillStyle = g;
        hc.fillRect(0, 0, HALO_PX, HALO_PX);
      }
    }

    let raf = 0;
    const start = performance.now();
    let last = start;

    /* per-node activation eased toward 0/1 so hover and selection grow in
       rather than snapping between two sizes */
    const activation = new Map<string, number>();

    /* Angles are accumulated rather than derived from absolute time so the
       spin can ease without the model jumping. While a node is focused the
       rotation settles to a crawl — otherwise the thing you are pointing at
       slides out from under the cursor and hover becomes unusable. */
    let yaw = 0;
    let bob = 0;
    let spin = 1;

    /* previous frame's drawn bounds, for the dirty-rect blit */
    let prevMinX = 0, prevMinY = 0, prevMaxX = 0, prevMaxY = 0;

    /* Pointing at a memory kicks the whole mass outward, then it settles —
       the brain reacting to being touched. Decays rather than latching, so
       it reads as a pulse instead of a permanent zoom. */
    let impulse = 0;
    let prevFocus: string | null = null;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!img || !data) return;

      const time = reduced ? 6 : (now - start) * 0.001;
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      const cx = W / 2, cy = H / 2;
      const scale = Math.min(W, H) * 0.36;
      const DIST = 4.2;

      const focus = hoveredRef.current ?? selectedRef.current;

      // landing on a memory (or moving between them) kicks off the expansion
      if (focus && focus !== prevFocus) impulse = 1;
      prevFocus = focus;

      if (reduced) {
        yaw = 1.2; bob = 6;
      } else {
        spin += ((focus ? 0.08 : 1) - spin) * (1 - Math.exp(-dt * 3.5));
        yaw += dt * 0.20 * spin;
        bob += dt * spin;
        // slow enough that the expansion and its return are actually readable
        impulse *= Math.exp(-dt * 1.15);
      }

      /* The mass breathes continuously, and the hover impulse rides on top of
         that. Both the cloud and the memory anchors use this same factor, so
         nodes stay locked to the surface as it moves. */
      const globalScale = reduced
        ? 1
        : 1 + 0.05 * Math.sin(time * 1.45) + 0.13 * impulse;
      const rx = Math.sin(bob * 0.15) * 0.20 - 0.08;
      const cyr = Math.cos(yaw), syr = Math.sin(yaw);
      const cxr = Math.cos(rx), sxr = Math.sin(rx);

      /* ── particle field ── */
      for (let k = 0; k < touchedCount; k++) {
        const o = touched[k] << 2;
        data[o] = 0; data[o + 1] = 0; data[o + 2] = 0; data[o + 3] = 0;
      }
      touchedCount = 0;

      /* one sin per phase bucket, not one per point; the global breathe/impulse
         scale is folded in here so it costs nothing extra per point */
      for (let b = 0; b < PUFF_STEPS; b++) {
        puffTable[b] = reduced
          ? 1
          : globalScale * (1 + 0.02 * Math.sin(time * 1.1 + (b / PUFF_STEPS) * TAU));
      }

      /* Track the drawn region so the frame can be blitted with a dirty rect.
         The cloud only ever covers part of a wide canvas, and putImageData
         cost scales with the area copied, not the number of points. */
      let minX = W, minY = H, maxX = 0, maxY = 0;

      for (let i = 0; i < N; i++) {
        const puff = puffTable[jit[i]];
        const x = px[i] * puff, y = py[i] * puff, z = pz[i] * puff;

        const x1 = x * cyr + z * syr;
        const z1 = -x * syr + z * cyr;
        const y2 = y * cxr - z1 * sxr;
        const z2 = y * sxr + z1 * cxr;

        const persp = DIST / (DIST - z2);
        const ix = (cx + x1 * scale * persp) | 0;
        const iy = (cy + y2 * scale * persp) | 0;
        if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;

        let dd = (z2 + 1.3) / 2.6;
        dd = dd < 0 ? 0 : dd > 1 ? 1 : dd;

        const idx = iy * W + ix;
        const o = idx << 2;
        if (data[o + 3] === 0) touched[touchedCount++] = idx;

        if (ix < minX) minX = ix;
        if (ix > maxX) maxX = ix;
        if (iy < minY) minY = iy;
        if (iy > maxY) maxY = iy;

        const a = 52 + 168 * dd * dd;
        const na = data[o + 3] + a;
        data[o]     = Math.min(255, data[o] + (118 + 137 * dd) * 0.55) | 0;
        data[o + 1] = Math.min(255, data[o + 1] + (82 + 110 * dd) * 0.55) | 0;
        data[o + 2] = Math.min(255, data[o + 2] + (200 + 55 * dd) * 0.55) | 0;
        data[o + 3] = na > 255 ? 255 : na;
      }

      /* blit the union of this frame's region and the last one, so pixels
         cleared at the trailing edge are actually pushed to the canvas */
      if (maxX >= minX) {
        const bx = Math.max(0, Math.min(minX, prevMinX) - 1);
        const by = Math.max(0, Math.min(minY, prevMinY) - 1);
        const bw = Math.min(W - bx, Math.max(maxX, prevMaxX) - bx + 2);
        const bh = Math.min(H - by, Math.max(maxY, prevMaxY) - by + 2);
        cloudCtx.putImageData(img, 0, 0, bx, by, bw, bh);
        prevMinX = minX; prevMinY = minY; prevMaxX = maxX; prevMaxY = maxY;
      }

      /* ── overlay: relations, nodes, labels ── */
      const ms = memoriesRef.current;
      const ctx = overlayCtx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const proj = new Map<string, Projected>();
      for (const m of ms) {
        const a = anchors.get(m.id);
        if (!a) continue;
        // same factor the cloud uses, so nodes ride the surface as it pulses
        const x = a.x * globalScale, y = a.y * globalScale, z = a.z * globalScale;
        const x1 = x * cyr + z * syr;
        const z1 = -x * syr + z * cyr;
        const y2 = y * cxr - z1 * sxr;
        const z2 = y * sxr + z1 * cxr;
        const persp = DIST / (DIST - z2);
        let dd = (z2 + 1.3) / 2.6;
        dd = dd < 0 ? 0 : dd > 1 ? 1 : dd;
        proj.set(m.id, {
          id: m.id,
          x: cx + x1 * scale * persp,
          y: cy + y2 * scale * persp,
          depth: dd,
        });
      }
      projectedRef.current = [...proj.values()];

      const activeLinks = linksRef.current;
      const lit = focus
        ? new Set<string>([focus, ...activeLinks.flatMap(([a, b]) => (a === focus ? [b] : b === focus ? [a] : []))])
        : null;

      // relations
      for (const [aId, bId] of activeLinks) {
        const A = proj.get(aId), B = proj.get(bId);
        if (!A || !B) continue;
        const on = !!focus && (aId === focus || bId === focus);
        const off = !!lit && !on;
        const depth = (A.depth + B.depth) / 2;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);

        /* Two passes instead of a blurred shadow: a wide soft stroke for the
           glow, then a narrow bright core. The particle field behind these
           lines is busy, so a relation needs that weight to stay legible. */
        ctx.globalAlpha = off ? 0.05 : (on ? 0.4 : 0.22 + depth * 0.12);
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = on ? 9 : 6;
        ctx.stroke();

        ctx.globalAlpha = off ? 0.16 : (on ? 1 : 0.62 + depth * 0.3);
        ctx.strokeStyle = on ? "#ffffff" : BRIGHT;
        ctx.lineWidth = on ? 3 : 1.9;
        ctx.stroke();

        // a signal travelling along the synapse
        if (!off && !reduced) {
          const t = (time * 0.5 + hashSeed(aId + bId) / 4294967296) % 1;
          const sx = A.x + (B.x - A.x) * t, sy = A.y + (B.y - A.y) * t;
          const sr = on ? 3.6 : 2.6;
          ctx.globalAlpha = (on ? 1 : 0.85) * 0.5;
          ctx.drawImage(haloSprite, sx - sr * 4, sy - sr * 4, sr * 8, sr * 8);
          ctx.globalAlpha = on ? 1 : 0.85;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      // nodes — far ones first so near ones sit on top
      const ordered = ms
        .map((m) => ({ m, p: proj.get(m.id) }))
        .filter((e): e is { m: Memory; p: Projected } => !!e.p)
        .sort((a, b) => a.p.depth - b.p.depth);

      for (const { m, p } of ordered) {
        const isActive = focus === m.id;
        const off = !!lit && !lit.has(m.id);
        const color = TYPE_COLOR[m.type] ?? ACCENT;

        // ease this node's activation toward its target (frame-rate independent)
        const prev = activation.get(m.id) ?? 0;
        const act = reduced
          ? (isActive ? 1 : 0)
          : prev + ((isActive ? 1 : 0) - prev) * (1 - Math.exp(-dt * 11));
        activation.set(m.id, act);

        const base = 5.0 + 3.0 * p.depth;
        const r = base * (1 + 0.6 * act);
        const ringR = r * (2.0 + 0.5 * act);
        const alpha = off ? 0.3 : 0.78 + 0.22 * p.depth;

        ctx.save();
        ctx.globalAlpha = alpha;

        /* punch the node out of the particle field behind it, otherwise a
           bright patch of cloud swallows it */
        ctx.fillStyle = "rgba(6,5,14,0.62)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR * 1.25, 0, TAU);
        ctx.fill();

        // halo — cached sprite, scaled to the node's current size
        const haloR = r * (5 + 2 * act);
        ctx.globalAlpha = alpha * (0.55 + 0.4 * act);
        ctx.drawImage(haloSprite, p.x - haloR, p.y - haloR, haloR * 2, haloR * 2);
        ctx.globalAlpha = alpha;

        // firing rings, only while activated
        if (act > 0.01 && !reduced) {
          for (const off2 of [0, 0.5]) {
            const pulse = (time * 0.75 + off2) % 1;
            ctx.globalAlpha = (1 - pulse) * 0.65 * act;
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r + pulse * r * 4.5, 0, TAU);
            ctx.stroke();
          }
          ctx.globalAlpha = alpha;
        }

        // category ring
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4 + 1.2 * act;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR, 0, TAU);
        ctx.stroke();

        // core
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.fill();
        ctx.restore();

        // label — drawn twice (dark backing, then bright) rather than using a
        // shadow, so it stays readable over the cloud without the blur cost
        ctx.save();
        ctx.globalAlpha = off ? 0.22 : Math.min(1, 0.62 + 0.25 * p.depth + 0.4 * act);
        ctx.font = `${act > 0.5 ? 600 : 500} ${11.5 + 1.5 * act}px var(--font-geist-sans), system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        const label = m.title.length > 20 ? m.title.slice(0, 18) + "…" : m.title;
        const ly = p.y + ringR + 8;
        ctx.fillStyle = "rgba(4,4,10,0.85)";
        ctx.fillText(label, p.x + 1, ly + 1);
        ctx.fillStyle = act > 0.5 ? "#ffffff" : "#cfc8e8";
        ctx.fillText(label, p.x, ly);
        ctx.restore();
      }
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // memories/links are read through refs inside the loop; only a change in
    // the memory set needs a rebuild (anchors are derived from it)
  }, [memories]);

  return (
    <div
      ref={wrapRef}
      className="brain-stage"
      onMouseMove={handleMove}
      onMouseLeave={() => onHover(null)}
      onClick={handleClick}
    >
      <canvas ref={cloudRef} className="brain-layer" />
      <canvas ref={overlayRef} className="brain-layer brain-layer--overlay" />
    </div>
  );
}
