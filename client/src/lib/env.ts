/* Build-time environment.
   BASE_URL  — '/' normally, '/arcen/' when published to GitHub Pages.
   STATIC    — true for the static GitHub Pages preview (no Node API behind it). */
export const BASE = import.meta.env.BASE_URL;
export const STATIC_PREVIEW = import.meta.env.VITE_STATIC === '1';

/** Resolve a file from client/public against the deployment base path. */
export const asset = (path: string) => BASE + path.replace(/^\//, '');
