#!/usr/bin/env node
// Usage: node scripts/merge-a3-site.mjs <readings-dir> <YYYY-MM-DD>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeA3Site } from './lib/a3site.mjs';

const [dir, seen] = process.argv.slice(2);
if (!dir || !seen) {
  console.error('usage: merge-a3-site.mjs <readings-dir> <YYYY-MM-DD>');
  process.exit(1);
}
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const reading = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const path = join('data', 'drafts', `${reading.id}.json`);
  const draft = JSON.parse(readFileSync(path, 'utf8'));
  const out = mergeA3Site(draft, reading, { seen });
  writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
  const a = out.A3_site;
  console.log(`${reading.id}: ${a.with_guidance} con guia, ${a.without_guidance} sin, ${a.undecided} dudosos, ${a.not_shipped} no existen`);
}
