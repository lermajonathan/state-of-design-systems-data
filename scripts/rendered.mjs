#!/usr/bin/env node
// Rendered measurements (METHODOLOGY section 5). Reads the raw page readings in
// data/rendered/<system>/<component>.json (collected with scripts/rendered-collect.js)
// and writes data/results/rendered.csv. Reported next to the token results, never scored.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { summariseReading } from './lib/rendered.mjs';

const root = new URL('../data/', import.meta.url);
const dir = new URL('rendered/', root);
const rows = [];
if (existsSync(dir)) {
  for (const system of readdirSync(dir).sort()) {
    for (const file of readdirSync(new URL(`${system}/`, dir)).filter((f) => f.endsWith('.json')).sort()) {
      const reading = JSON.parse(readFileSync(new URL(`${system}/${file}`, dir), 'utf8'));
      rows.push(summariseReading(system, file.replace(/\.json$/, ''), reading));
    }
  }
}
const cols = ['system', 'component', 'text_ratio', 'text_threshold', 'text_passes', 'focus_visible', 'focus_via', 'focus_where', 'focus_ratio', 'focus_passes', 'url'];
const cell = (v) => (v === null || v === undefined ? '' : String(v));
writeFileSync(new URL('results/rendered.csv', root), [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n');
console.log(rows.map((r) => `${r.system} ${r.component}: texto ${r.text_ratio ?? '-'} foco ${r.focus_visible ? `${r.focus_via} ${r.focus_ratio}` : 'no visible'}`).join('\n'));
