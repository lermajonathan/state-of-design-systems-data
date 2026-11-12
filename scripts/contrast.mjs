#!/usr/bin/env node
// Usage: node scripts/contrast.mjs <foreground> <background>
// Prints the WCAG 2.x ratio and the APCA Lc for one pair of colours.
import { wcagRatio, apcaLc } from './lib/color.mjs';

const [fg, bg] = process.argv.slice(2);
if (!fg || !bg) {
  console.error('Usage: node scripts/contrast.mjs <foreground> <background>');
  process.exit(1);
}
const ratio = Math.floor(wcagRatio(fg, bg) * 100) / 100;
const lc = Math.round(apcaLc(fg, bg) * 10) / 10;
console.log(JSON.stringify({ ratio, apca: lc }));
