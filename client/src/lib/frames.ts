/* Rendered Möbius "A" sequence (149 frames = one 360° revolution),
   gradient-mapped to the brand colours (#141414 → #3B2F2B).
   Frames are decoded up-front into ImageBitmaps so drawing never
   stalls the main thread mid-animation. */
import { asset } from './env';

export const FRAME_COUNT = 149;
const frames: (CanvasImageSource | null)[] = new Array(FRAME_COUNT).fill(null);
let loading: Promise<void> | null = null;

const url = (i: number) => asset(`seq/a_${String(i).padStart(3, '0')}.webp`);

async function decode(i: number) {
  try {
    if ('createImageBitmap' in window) {
      const res = await fetch(url(i));
      frames[i] = await createImageBitmap(await res.blob());
    } else {
      const im = new Image(); im.src = url(i); await im.decode(); frames[i] = im;
    }
  } catch { frames[i] = null; }
}

export function loadFrames() {
  if (!loading) loading = decode(0).then(() => Promise.all(Array.from({ length: FRAME_COUNT - 1 }, (_, i) => decode(i + 1)))).then(() => undefined);
  return loading;
}
export const firstFrameReady = () => !!frames[0];

/** Draw frame i (wrapped) centred & contained in the canvas. */
export function drawFrame(canvas: HTMLCanvasElement, i: number, pad = 0) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const idx = ((Math.round(i) % FRAME_COUNT) + FRAME_COUNT) % FRAME_COUNT;
  const im = frames[idx] ?? frames[0];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!im) return;
  ctx.imageSmoothingQuality = 'high';
  const s = Math.min(canvas.width, canvas.height) * (1 - pad * 2);
  ctx.drawImage(im, (canvas.width - s) / 2, (canvas.height - s) / 2, s, s);
}

/** Keep a canvas' backing store matched to its CSS size × DPR. Returns a disconnect fn. */
export function autoSizeCanvas(canvas: HTMLCanvasElement, onResize: () => void) {
  const fit = () => {
    const r = canvas.getBoundingClientRect(); const d = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; onResize(); }
  };
  const ro = new ResizeObserver(fit); ro.observe(canvas); fit();
  return () => ro.disconnect();
}
