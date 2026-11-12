#!/usr/bin/env node
// Prints the two fixed draws used by the audit.
import { readFileSync } from 'node:fs';
import { stratifiedSample, simpleSample } from './lib/sample.mjs';

const { systems } = JSON.parse(readFileSync(new URL('../data/systems.json', import.meta.url)));
const ids = (list) => list.map((s) => s.id);
const rendered = stratifiedSample(systems, { company: 4, government: 2, library: 3 }, 'sods-2026');
const verify = simpleSample(systems, 10, 'sods-2026-verify');
console.log(JSON.stringify({ rendered: ids(rendered), cross_verification: ids(verify) }, null, 2));
