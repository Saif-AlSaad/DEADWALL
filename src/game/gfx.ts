// Shared low-level canvas drawing helpers used by every art module.
export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

export function srand(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shadeCache = new Map<string, string>();
/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. Cached. */
export function shade(hex: string, amt: number): string {
  if (hex[0] !== '#') return hex;
  const key = hex + amt;
  let v = shadeCache.get(key);
  if (v) return v;
  const n = parseInt(hex.slice(1), 16);
  const cl = (x: number) => (x < 0 ? 0 : x > 255 ? 255 : Math.round(x));
  v = `rgb(${cl((n >> 16) + amt)},${cl(((n >> 8) & 255) + amt)},${cl((n & 255) + amt)})`;
  shadeCache.set(key, v);
  return v;
}

export function line(c: Ctx, x0: number, y0: number, x1: number, y1: number) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}
export function circle(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  c.fill();
}
export function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
  c.fill();
}
export function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + q, y);
  c.arcTo(x + w, y, x + w, y + h, q);
  c.arcTo(x + w, y + h, x, y + h, q);
  c.arcTo(x, y + h, x, y, q);
  c.arcTo(x, y, x + w, y, q);
  c.closePath();
  c.fill();
}
export function poly(c: Ctx, pts: number[]) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
}

/** Vertical linear gradient helper. */
export function vgrad(c: Ctx, y0: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [o, s] of stops) g.addColorStop(o, s);
  return g;
}
/** Horizontal linear gradient helper (cylinder shading). */
export function hgrad(c: Ctx, x0: number, x1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  for (const [o, s] of stops) g.addColorStop(o, s);
  return g;
}
/** Brushed metal fill for a rectangle-ish part spanning y0..y1. */
export function metal(c: Ctx, y0: number, y1: number, base: string) {
  return vgrad(c, y0, y1, [
    [0, shade(base, 55)],
    [0.18, shade(base, 22)],
    [0.55, base],
    [1, shade(base, -38)],
  ]);
}

const glowCache = new Map<string, HTMLCanvasElement>();
/** Cached offscreen radial gradient sprite to avoid per-frame gradient allocations. */
export function glowSprite(inner: string, mid?: string, outer = 'rgba(0,0,0,0)', size = 64): HTMLCanvasElement {
  const key = `${inner}|${mid ?? ''}|${outer}|${size}`;
  const hit = glowCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  const r = size / 2;
  const gr = g.createRadialGradient(r, r, r * 0.04, r, r, r);
  gr.addColorStop(0, inner);
  if (mid) gr.addColorStop(0.48, mid);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  glowCache.set(key, cv);
  return cv;
}
