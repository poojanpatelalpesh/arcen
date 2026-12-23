/* =========================================================
   Motion core — ONE clock for everything.
   Lenis (smooth scroll), ScrollTrigger, the WebGL hero and the
   logo sequence all run off gsap.ticker, so there is a single
   requestAnimationFrame per frame and no loops fighting each other.
   ========================================================= */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
gsap.ticker.lagSmoothing(0);

export { gsap, ScrollTrigger };

export const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches;

/** Frame-rate independent exponential smoothing (same feel at 60/120/144 Hz). */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

/** Subscribe to the shared clock. dt in seconds (clamped), t in seconds. */
export function onFrame(fn: (dt: number, t: number) => void) {
  const cb = (t: number, dtMs: number) => fn(Math.min(dtMs / 1000, 1 / 20), t);
  gsap.ticker.add(cb);
  return () => gsap.ticker.remove(cb);
}

let lenis: Lenis | null = null;

export function initSmoothScroll() {
  if (lenis || reducedMotion) return lenis;
  lenis = new Lenis({
    lerp: 0.072,            // lower = silkier glide (frame-rate independent inside Lenis)
    smoothWheel: true,
    wheelMultiplier: 0.9,
    touchMultiplier: 1.3,
    syncTouch: false,       // native momentum on touch devices feels best
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  return lenis;
}

export const getLenis = () => lenis;

export function lockScroll() { lenis?.stop(); document.documentElement.classList.add('is-locked'); }
export function unlockScroll() { lenis?.start(); document.documentElement.classList.remove('is-locked'); }

const NAV_OFFSET = -76;
export function scrollToTarget(target: string | HTMLElement) {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!el) return;
  const offset = el.id === 'top' ? 0 : NAV_OFFSET;
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: reducedMotion ? 'auto' : 'smooth' });
}

/** A promise that can be resolved from elsewhere (e.g. hero scene ready → intro may play). */
export function deferred<T = void>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}
export const heroReady = deferred();
