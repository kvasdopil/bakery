// How heavy the picture may be. Android phones and tablets start on the light path; game.js moves any other device to it when frames stay slow.
// `?gfx=lite` and `?gfx=full` pick one by hand.
const pick = new URLSearchParams(location.search).get('gfx');
export const TOUCH = matchMedia('(pointer: coarse)').matches;
export const LITE = pick ? pick === 'lite' : TOUCH && !/iPad|iPhone|Macintosh/.test(navigator.userAgent);
export const FIXED = pick === 'full';   // stay on the full picture, however slow
export const few = (n, k = .72, least = 8) => LITE && n > least ? Math.max(least, Math.round(n * k)) : n;   // segments of a round shape
