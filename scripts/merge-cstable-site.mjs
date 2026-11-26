#!/usr/bin/env node
// Usage: node scripts/merge-cstable-site.mjs <readings-dir> <YYYY-MM-DD>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeCStableSite } from './lib/cstablesite.mjs';

const [dir, seen] = process.argv.slice(2);
if (!dir || !seen) {
  console.error('usage: merge-cstable-site.mjs <readings-dir> <YYYY-MM-DD>');
  process.exit(1);
}
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const reading = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const path = join('data', 'drafts', `${reading.id}.json`);
  const draft = JSON.parse(readFileSync(path, 'utf8'));
  const out = mergeCStableSite(draft, reading, { seen });
  writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
  const a = out.C_stable_site;
  console.log(`${reading.id}: ${a.page ? `${a.labelled} con etiqueta` : "sin leer"}`);
}
