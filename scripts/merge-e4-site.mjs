#!/usr/bin/env node
// Usage: node scripts/merge-e4-site.mjs <readings-dir> <YYYY-MM-DD>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeE4Site } from './lib/e4site.mjs';

const [dir, seen] = process.argv.slice(2);
if (!dir || !seen) {
  console.error('usage: merge-e4-site.mjs <readings-dir> <YYYY-MM-DD>');
  process.exit(1);
}
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const reading = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const path = join('data', 'drafts', `${reading.id}.json`);
  const draft = JSON.parse(readFileSync(path, 'utf8'));
  const out = mergeE4Site(draft, reading, { seen });
  writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
  const a = out.E4_site;
  console.log(`${reading.id}: ${a.level ?? 'sin leer'}`);
}
