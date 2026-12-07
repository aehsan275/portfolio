import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../useTheme';

// Stippled coastline behind the homepage, with an ASCII layer on the same 8×10 grid as
// DotBackground: rolling sea, wind through the pine, drifting mist. Homepage only.

const CELL = { width: 8, height: 10 };
const IMAGE = { width: 2000, height: 1333 };
const FPS = 12;
const REVEAL_MS = 900;
const SEA_GLYPHS = ['.', '-', '~', '=', '≈'];
const TREE_GLYPHS = ['*', '%', '#', '&'];
const MIST_GLYPHS = ['.', '·', ':'];
const GLYPHS = [...new Set([...SEA_GLYPHS, ...TREE_GLYPHS, ...MIST_GLYPHS])];

// Regions in image coordinates (0–1), measured from the artwork.
const HORIZON = 0.855;
const SEA_LEFT = 0.25;
const CANOPY = { left: 0.09, right: 0.26, top: 0.53, bottom: 0.68 };
const mistCenter = (u: number) => 0.3 + 0.47 * u;
const MIST_HALF_WIDTH = 0.09;

type Cell = { x: number; y: number; u: number; v: number; dark: number };
type Mote = { u: number; v: number; age: number; life: number; speed: number };
type Rect = { left: number; right: number; top: number; bottom: number };

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothstep = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
// Cheap deterministic per-cell flicker.
const hash = (a: number, b: number, c: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Top of the clifftop foliage, as a fraction of the image height. */
const FOLIAGE_TOP = 0.44;
/** Keep at least this much of the viewport height as visible sea when sliding the art down. */
const MIN_SEA = 0.035;

/**
 * Where the artwork lands on screen. It is anchored to the bottom, then slid
 * down (cropping some sea) so the clifftop sits below the last line of content,
 * but never so far that the sea disappears.
 */
function placement(width: number, height: number, contentBottom = 0) {
  let w: number;
  let h: number;
  if (width / height < 1) {
    w = width * 1.7;
    h = (w * IMAGE.height) / IMAGE.width;
  } else {
    const fit = Math.max(width / IMAGE.width, height / IMAGE.height);
    w = IMAGE.width * fit;
    h = IMAGE.height * fit;
  }
  const y = height - h;
  const wanted = contentBottom + 16 - (y + FOLIAGE_TOP * h);
  const room = (1 - HORIZON) * h - MIN_SEA * height;
  const drop = Math.max(0, Math.min(wanted, room));
  return { x: 0, y: y + drop, w, h };
}

/** Bottom of the last block of homepage content (including the raised footer), in CSS px. */
function contentBottom() {
  let max = 0;
  for (const element of document.querySelectorAll<HTMLElement>('main [data-reading], .site-footer')) {
    const rect = element.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom > max) max = rect.bottom;
  }
  return max;
}

export function CoastScene({ reduced, theme }: { reduced: boolean; theme: Theme }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const img = imageRef.current;
    if (img?.complete && img.naturalWidth) setReady(true);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const paintCanvas = paintRef.current;
    const img = imageRef.current;
    if (!ready || !canvas || !paintCanvas || !img) return;
    const ctx = canvas.getContext('2d');
    const paint = paintCanvas.getContext('2d');
    if (!ctx || !paint) return;

    const style = getComputedStyle(canvas);
    const ink = style.getPropertyValue('--coast-ink').trim() || '#4a4743';
    const font = style.getPropertyValue('--font-mono').trim() || 'monospace';
    const atlas = document.createElement('canvas');
    const atlasContext = atlas.getContext('2d')!;
    const base = document.createElement('canvas');
    const baseContext = base.getContext('2d')!;
    let seaTop = 0;
    let seaLeft = 0;
    const sampler = document.createElement('canvas');
    const samplerContext = sampler.getContext('2d', { willReadFrequently: true })!;

    let scale = 0;
    let cw = CELL.width;
    let ch = CELL.height;
    let width = 0;
    let height = 0;
    let place = placement(1, 1);
    let sea: Cell[] = [];
    let canopy: Cell[] = [];
    let haze: Cell[] = [];
    let masks: Rect[] = [];
    let motes: Mote[] = [];
    let pointer: { x: number; y: number } | null = null;
    let raf = 0;
    let last = 0;
    let start = performance.now();
    let frames = 0;

    const glyphIndex = new Map(GLYPHS.map((glyph, index) => [glyph, index]));

    const buildAtlas = () => {
      cw = Math.round(CELL.width * scale);
      ch = Math.round(CELL.height * scale);
      atlas.width = cw * GLYPHS.length;
      atlas.height = ch;
      atlasContext.clearRect(0, 0, atlas.width, atlas.height);
      atlasContext.font = `${Math.round(10 * scale)}px ${font}`;
      atlasContext.textAlign = 'center';
      atlasContext.textBaseline = 'alphabetic';
      atlasContext.fillStyle = ink;
      GLYPHS.forEach((glyph, index) =>
        atlasContext.fillText(glyph, index * cw + cw / 2, Math.round(ch * 0.8)),
      );
    };

    const masked = (x: number, y: number) =>
      masks.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);

    const layout = () => {
      width = paintCanvas.clientWidth || window.innerWidth;
      height = paintCanvas.clientHeight || window.innerHeight;
      const nextScale = window.devicePixelRatio || 1;
      for (const layer of [canvas, paintCanvas]) {
        layer.width = Math.round(width * nextScale);
        layer.height = Math.round(height * nextScale);
      }
      if (nextScale !== scale) {
        scale = nextScale;
        buildAtlas();
      }
      place = placement(width, height, contentBottom());

      // One luminance sample per grid cell.
      const cols = Math.ceil(width / CELL.width);
      const rows = Math.ceil(height / CELL.height);
      sampler.width = cols;
      sampler.height = rows;
      samplerContext.fillStyle = '#fff';
      samplerContext.fillRect(0, 0, cols, rows);
      samplerContext.drawImage(
        img,
        place.x / CELL.width,
        place.y / CELL.height,
        place.w / CELL.width,
        place.h / CELL.height,
      );
      const pixels = samplerContext.getImageData(0, 0, cols, rows).data;

      masks = Array.from(
        document.querySelectorAll<HTMLElement>('[data-reading], .home-section, .site-header, .site-footer'),
        (element) => {
          const rect = element.getBoundingClientRect();
          return { left: rect.left - 10, right: rect.right + 10, top: rect.top - 8, bottom: rect.bottom + 8 };
        },
      );

      // The art itself, at full strength. Where it doesn't reach the top (portrait or tall screens),
      // feather only its top edge so it melts into the page background without a seam.
      paint.clearRect(0, 0, paintCanvas.width, paintCanvas.height);
      paint.drawImage(img, place.x * scale, place.y * scale, place.w * scale, place.h * scale);
      if (place.y > 0) {
        const feather = Math.min(60, place.h * 0.12);
        paint.save();
        paint.globalCompositeOperation = 'destination-out';
        const gradient = paint.createLinearGradient(0, place.y * scale, 0, (place.y + feather) * scale);
        gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        paint.fillStyle = gradient;
        paint.fillRect(0, Math.floor(place.y * scale) - 1, paintCanvas.width, Math.ceil(feather * scale) + 2);
        paint.restore();
      }

      // Keep a still copy so the sea can be re-drawn with a ripple each frame.
      base.width = paintCanvas.width;
      base.height = paintCanvas.height;
      baseContext.drawImage(paintCanvas, 0, 0);
      seaTop = Math.max(0, (place.y + HORIZON * place.h) * scale);
      seaLeft = Math.max(0, (place.x + SEA_LEFT * place.w) * scale);

      sea = [];
      canopy = [];
      haze = [];
      const phone = width < 600;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = col * CELL.width;
          const y = row * CELL.height;
          const u = (x + CELL.width / 2 - place.x) / place.w;
          const v = (y + CELL.height / 2 - place.y) / place.h;
          if (u < 0 || u > 1 || v < 0 || v > 1 || masked(x + CELL.width / 2, y + CELL.height / 2)) continue;
          const dark = 1 - pixels[(row * cols + col) * 4] / 255;
          const cell = { x, y, u, v, dark };
          if (v > HORIZON && u > SEA_LEFT) {
            if (!phone || row % 2 === 0) sea.push(cell);
          } else if (
            u > CANOPY.left && u < CANOPY.right && v > CANOPY.top && v < CANOPY.bottom && dark > 0.4
          ) {
            canopy.push(cell);
          } else if (Math.abs(v - mistCenter(u)) < MIST_HALF_WIDTH && dark > 0.05 && dark < 0.45) {
            haze.push(cell);
          }
        }
      }
      const moteCount = phone ? 18 : 46;
      motes = Array.from({ length: moteCount }, () => spawn(Math.random()));
      canvas.dataset.cells = String(sea.length + canopy.length);
    };

    function spawn(age = 0): Mote {
      const u = Math.random() * 0.9;
      return {
        u,
        v: mistCenter(u) + (Math.random() - 0.5) * 2 * MIST_HALF_WIDTH,
        age,
        life: 3 + Math.random() * 4,
        speed: 0.006 + Math.random() * 0.01,
      };
    }

    const draw = (glyph: string, x: number, y: number, alpha: number) => {
      if (alpha <= 0.02) return;
      const index = glyphIndex.get(glyph)!;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(atlas, index * cw, 0, cw, ch, Math.round(x * scale), Math.round(y * scale), cw, ch);
    };

    const near = (x: number, y: number, radius: number) =>
      pointer ? smoothstep(1 - Math.hypot(x - pointer.x, y - pointer.y) / radius) : 0;

    // Ripple the drawn sea: each thin strip slides sideways on a travelling swell,
    // stronger toward the shore. Draws from the still copy, so nothing drifts over time.
    const waveSea = (t: number) => {
      const bottom = paintCanvas.height;
      if (seaTop >= bottom) return;
      const strip = Math.max(1, Math.round(2 * scale));
      const span = bottom - seaTop;
      const pad = Math.ceil(6 * scale);
      // Reset to the still sea first, so edges uncovered by a shifted strip show water, not paper.
      paint.drawImage(base, seaLeft, seaTop, paintCanvas.width - seaLeft, span, seaLeft, seaTop, paintCanvas.width - seaLeft, span);
      for (let y = seaTop; y < bottom; y += strip) {
        const depth = (y - seaTop) / span;
        const amp = (0.6 + 3.4 * depth * depth) * scale;
        const dx =
          amp * Math.sin(y / (9 * scale) - t * 1.8) +
          amp * 0.45 * Math.sin(y / (23 * scale) + t * 0.9);
        const h = Math.min(strip, bottom - y);
        paint.drawImage(
          base,
          seaLeft - pad, y, paintCanvas.width - seaLeft + pad, h,
          seaLeft - pad + dx, y, paintCanvas.width - seaLeft + pad, h,
        );
      }
      // Re-lay the shoreline edge so the ripple never tears the cliff base.
      paint.drawImage(base, seaLeft - pad, seaTop, pad * 2, span, seaLeft - pad, seaTop, pad * 2, span);
    };

    const render = (now: number) => {
      const t = (now - start) / 1000;
      if (!reduced) waveSea(t);
      const reveal = reduced ? 1 : clamp((now - start) / REVEAL_MS);
      const sweep = reveal * 1.15; // u-coordinate the reveal has reached
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Sea: wave bands rolling toward the right, denser where the water is dark.
      for (const cell of sea) {
        if (cell.u > sweep) continue;
        const roll = Math.sin(cell.u * 34 - t * 2.1 + Math.sin(cell.v * 46 + t * 0.6) * 1.1);
        const swell = Math.sin(cell.v * 120 - t * 1.4 + cell.u * 8);
        const lift = near(cell.x, cell.y, 130) * 0.45;
        const value = cell.dark * 0.55 + (roll * 0.5 + 0.5) * 0.32 + (swell * 0.5 + 0.5) * 0.16 + lift;
        if (value < 0.42) continue;
        const glyph = SEA_GLYPHS[Math.min(SEA_GLYPHS.length - 1, Math.floor((value - 0.42) * 8.5))];
        draw(glyph, cell.x, cell.y, 0.28 + value * 0.5);
      }

      // Pine canopy: a gust travels across and shoves glyphs one cell downwind.
      const gust = Math.sin(t * 0.9) * 0.5 + 0.5;
      for (const cell of canopy) {
        if (cell.u > sweep) continue;
        const wave = Math.sin(cell.u * 40 - t * 3.2) * gust;
        const height = clamp((CANOPY.bottom - cell.v) / (CANOPY.bottom - CANOPY.top));
        const shift = Math.round(wave * height * 1.4) * CELL.width;
        const flicker = hash(cell.x, cell.y, Math.floor(t * FPS * 0.5));
        const glyph = TREE_GLYPHS[Math.floor((cell.dark * 0.7 + flicker * 0.3) * TREE_GLYPHS.length) % TREE_GLYPHS.length];
        draw(glyph, cell.x + shift, cell.y, (0.2 + cell.dark * 0.45) * (0.65 + 0.35 * flicker));
      }

      // Haze: the stipple band twinkles faintly.
      for (const cell of haze) {
        if (cell.u > sweep) continue;
        const twinkle = hash(cell.x, cell.y, Math.floor(t * 3));
        if (twinkle < 0.82) continue;
        draw(MIST_GLYPHS[Math.floor(twinkle * 10) % MIST_GLYPHS.length], cell.x, cell.y, 0.22 + cell.dark);
      }

      // Mist motes drifting right and slightly up, pushed away from the cursor.
      const dt = reduced ? 0 : 1 / FPS;
      for (let i = 0; i < motes.length; i++) {
        const mote = motes[i];
        mote.age += dt;
        mote.u += mote.speed * dt * 4;
        mote.v -= mote.speed * dt * 0.8;
        let x = place.x + mote.u * place.w;
        let y = place.y + mote.v * place.h;
        const push = near(x, y, 110);
        if (push && pointer) {
          const angle = Math.atan2(y - pointer.y, x - pointer.x);
          x += Math.cos(angle) * push * 40;
          y += Math.sin(angle) * push * 40;
        }
        if (mote.age > mote.life || mote.u > 1) {
          motes[i] = spawn();
          continue;
        }
        const gx = Math.floor(x / CELL.width) * CELL.width;
        const gy = Math.floor(y / CELL.height) * CELL.height;
        if (mote.u > sweep || masked(gx + 4, gy + 5)) continue;
        const life = mote.age / mote.life;
        const fade = Math.min(smoothstep(life * 4), smoothstep((1 - life) * 3));
        draw(MIST_GLYPHS[Math.floor(life * 3) % MIST_GLYPHS.length], gx, gy, 0.55 * fade);
      }
      ctx.globalAlpha = 1;
      frames++;
      canvas.dataset.frames = String(frames);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      last = now;
      render(now);
    };

    const play = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (reduced) {
        render(performance.now());
        return;
      }
      if (!document.hidden) raf = requestAnimationFrame(loop);
    };

    let layoutFrame = 0;
    const relayout = () => {
      cancelAnimationFrame(layoutFrame);
      layoutFrame = requestAnimationFrame(() => {
        layout();
        if (reduced || !raf) render(performance.now());
      });
    };

    const listeners = new AbortController();
    const { signal } = listeners;
    window.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerType === 'mouse') pointer = { x: event.clientX, y: event.clientY };
      },
      { passive: true, signal },
    );
    document.documentElement.addEventListener('pointerleave', () => (pointer = null), { signal });
    document.addEventListener('visibilitychange', play, { signal });
    window.addEventListener('resize', relayout, { signal });
    const observer = new ResizeObserver(relayout);
    document.querySelectorAll('[data-reading], .home-section, .site-footer').forEach((element) => observer.observe(element));

    layout();
    start = performance.now();
    play();
    // Text positions move during the page's entrance transition and font swap; re-measure once settled.
    const settle = window.setTimeout(relayout, 600);
    document.fonts?.ready.then(relayout);

    return () => {
      window.clearTimeout(settle);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(layoutFrame);
      observer.disconnect();
      listeners.abort();
    };
  }, [ready, reduced, theme]);

  return (
    <div className="coast-scene" data-ready={ready || undefined} aria-hidden="true">
      <canvas ref={paintRef} className="coast-art" />
      <img
        ref={imageRef}
        className="coast-source"
        srcSet="/coast/coast-1000.jpg 1000w, /coast/coast-2000.webp 2000w"
        sizes="(max-aspect-ratio: 1/1) 170vw, 100vw"
        src="/coast/coast-2000.webp"
        width={IMAGE.width}
        height={IMAGE.height}
        alt=""
        decoding="async"
        onLoad={() => setReady(true)}
      />
      <canvas ref={canvasRef} className="coast-ascii" />
    </div>
  );
}
