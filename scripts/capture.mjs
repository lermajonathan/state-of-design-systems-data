#!/usr/bin/env node
// Pins each system's commit and package version and records the facts that
// come straight from the npm registry. Needs curl, git and tar on the PATH.
//
//   node scripts/capture.mjs            capture systems not captured yet
//   node scripts/capture.mjs --refresh  capture again and overwrite
//   node scripts/capture.mjs --only id  one system
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { refineWithFiles, summariseRegistry } from './lib/registry.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const refresh = args.includes('--refresh');

const run = (cmd, argv) =>
  execFileSync(cmd, argv, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const registryUrl = (name) => `https://registry.npmjs.org/${name.replace('/', '%2f')}`;
const fetchJson = (url) => JSON.parse(run('curl', ['-sS', '--fail', url]));

function headCommit(repository) {
  if (!repository) return null;
  return run('git', ['ls-remote', repository, 'HEAD']).split(/\s/)[0] || null;
}

function typesPackageExists(name) {
  const typesName = `@types/${name.replace(/^@/, '').replace('/', '__')}`;
  try {
    fetchJson(registryUrl(typesName));
    return true;
  } catch {
    return false;
  }
}

function downloadTarball(id, url) {
  const dir = `${root}.cache/${id}`;
  mkdirSync(`${dir}/package`, { recursive: true });
  run('curl', ['-sS', '--fail', '-o', `${dir}/package.tgz`, url]);
  run('tar', ['-xzf', `${dir}/package.tgz`, '-C', `${dir}/package`, '--strip-components=1']);
  return statSync(`${dir}/package.tgz`).size;
}

function packageContents(id) {
  const dir = `${root}.cache/${id}/package`;
  const files = readdirSync(dir, { recursive: true }).map(String);
  const manifest = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
  const entry = [manifest.main, 'index.js'].filter(Boolean).map((f) => `${dir}/${f}`).find((f) => existsSync(f) && statSync(f).isFile());
  return { files, entrySource: entry ? readFileSync(entry, 'utf8').slice(0, 200_000) : '' };
}

function captureSystem(system, window) {
  const { tarball, ...manifestFacts } = summariseRegistry(fetchJson(registryUrl(system.main_package)), window);
  const tarballBytes = downloadTarball(system.id, tarball);
  const facts = refineWithFiles(manifestFacts, packageContents(system.id));
  if (facts.types === 'none' && facts.has_javascript && typesPackageExists(system.main_package)) facts.types = 'separate';
  return {
    id: system.id,
    captured: window.end,
    window_start: window.start,
    repository: system.repository,
    commit: headCommit(system.repository),
    main_package: system.main_package,
    ...facts,
    tarball_bytes: tarballBytes,
    sources: { registry: registryUrl(system.main_package), tarball, repository: system.repository },
  };
}

const list = JSON.parse(readFileSync(`${root}data/systems.json`, 'utf8'));
const window = { start: list.window_start, end: new Date().toISOString().slice(0, 10) };
mkdirSync(`${root}data/capture`, { recursive: true });

for (const system of [...list.systems, list.reference]) {
  const file = `${root}data/capture/${system.id}.json`;
  if (only && system.id !== only) continue;
  if (existsSync(file) && !refresh) continue;
  try {
    writeFileSync(file, `${JSON.stringify(captureSystem(system, window), null, 2)}\n`);
    console.log(`captured ${system.id}`);
  } catch (error) {
    console.error(`FAILED ${system.id}: ${error.message.split('\n')[0]}`);
    process.exitCode = 1;
  }
}
