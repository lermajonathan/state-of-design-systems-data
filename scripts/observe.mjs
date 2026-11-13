#!/usr/bin/env node
// Drafts the presence checks that can be read automatically. Output goes to
// data/drafts/<id>.json for a reviewer to confirm; nothing here is scored.
//
//   node scripts/observe.mjs --part tarball [--only id]   A4, from the pinned npm tarball
//   node scripts/observe.mjs --part repo    [--only id]   A2, D5, D6, from the pinned commit
//   node scripts/observe.mjs --part flags                 marks drafts a reviewer must not take at face value
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHANGELOG_FILE, detectA11yCi, detectChangelog, detectContributing, detectDecisionRecords, detectMediaFeatures } from './lib/detect.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const part = arg('--part');
const only = arg('--only');
if (!['tarball', 'repo', 'flags'].includes(part)) throw new Error('Use --part tarball, repo or flags');

const run = (cmd, argv, cwd) =>
  execFileSync(cmd, argv, { cwd, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const list = JSON.parse(readFileSync(`${root}data/systems.json`, 'utf8'));
const TEXT = /\.(css|scss|sass|less|js|mjs|cjs|ts|tsx|jsx|json|ya?ml)$/;
const MAX_FILE = 2_000_000;

const walk = (dir) => readdirSync(dir, { recursive: true }).map(String).filter((p) => !p.split('/').includes('node_modules') && !p.startsWith('.git/'));
const readText = (dir, paths) => paths
  .filter((p) => TEXT.test(p) && statSync(`${dir}/${p}`).isFile() && statSync(`${dir}/${p}`).size < MAX_FILE)
  .map((p) => ({ path: p, text: readFileSync(`${dir}/${p}`, 'utf8') }));

function draftTarball(capture) {
  const dir = `${root}.cache/${capture.id}`;
  mkdirSync(`${dir}/package`, { recursive: true });
  run('curl', ['-sS', '--fail', '-o', `${dir}/package.tgz`, capture.sources.tarball]);
  run('tar', ['-xzf', `${dir}/package.tgz`, '-C', `${dir}/package`, '--strip-components=1']);
  const found = detectMediaFeatures(readText(`${dir}/package`, walk(`${dir}/package`)));
  const first = (key) => found.files[key].slice(0, 3);
  return { A4: { reduced_motion: found.reduced_motion, color_scheme: found.color_scheme, forced_colors: found.forced_colors,
    files: { reduced_motion: first('reduced_motion'), color_scheme: first('color_scheme'), forced_colors: first('forced_colors') },
    source: capture.sources.tarball } };
}

function draftRepo(capture) {
  const dir = `${root}.cache/${capture.id}-repo`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  run('git', ['init', '-q'], dir);
  run('git', ['remote', 'add', 'origin', capture.repository], dir);
  run('git', ['fetch', '-q', '--depth=1', 'origin', capture.commit], dir);
  run('git', ['checkout', '-q', 'FETCH_HEAD'], dir);
  const paths = walk(dir);
  const workflows = readText(dir, paths.filter((p) => /^(\.github\/workflows\/.+\.ya?ml|\.circleci\/config\.ya?ml|\.gitlab-ci\.ya?ml|\.buildkite\/.+|azure-pipelines\.ya?ml|\.travis\.ya?ml)$/.test(p)));
  const manifests = readText(dir, paths.filter((p) => /(^|\/)package\.json$/.test(p)));
  const TEST_FILE = /(\.(test|spec)\.[cm]?[jt]sx?$|__tests__\/|(^|\/)(e2e|playwright|cypress|tests?|testing|test-utils|a11y)\/.+\.[cm]?[jt]sx?$|(setup|vitest|jest)[^\/]*\.[cm]?[jt]s$|(accessib|a11y|axe)[^\/]*\.[cm]?[jt]sx?$)/;
  const testFiles = readText(dir, paths.filter((p) => TEST_FILE.test(p)).slice(0, 4000));
  // Newest entries come first in a changelog, so the top of each file is enough.
  const changelogs = paths.filter((p) => CHANGELOG_FILE.test(p) && statSync(`${dir}/${p}`).isFile())
    .slice(0, 40).map((p) => ({ path: p, text: readFileSync(`${dir}/${p}`, 'utf8').slice(0, 400_000) }));
  const out = {
    A2: { ...detectA11yCi({ workflows, manifests, testFiles }), source: `${capture.repository}/tree/${capture.commit}` },
    D4: { ...detectChangelog(changelogs, capture.version), version: capture.version, source: `${capture.repository}/tree/${capture.commit}` },
    D5: { ...detectContributing(paths), source: `${capture.repository}/tree/${capture.commit}` },
    D6: { ...detectDecisionRecords(paths), source: `${capture.repository}/tree/${capture.commit}` },
  };
  rmSync(dir, { recursive: true, force: true });
  return out;
}

// Reasons a draft is only a lower bound. Written into each draft as `review`.
function reviewFlags(draft) {
  const flags = [];
  if (draft.A2?.via === 'test-files') flags.push(`A2: inferred ci (${draft.A2.tool} imported in ${draft.A2.example}, tests run by ${draft.A2.workflow}); confirm that file runs in that workflow`);
  if (draft.A2?.level === 'present') flags.push('A2: tool declared, but CI may run it through a generic test command; read the workflow before scoring');
  if (draft.A2 && draft.A2.level === 'none') flags.push('A2: nothing found in the root workflows and manifests; check monorepo packages and other CI services');
  if (draft.A4 && !draft.A4.reduced_motion && !draft.A4.color_scheme && !draft.A4.forced_colors) {
    flags.push('A4: nothing found in the main package; it may re-export other packages that carry the styles');
  }
  if (draft.D4 && draft.D4.level !== 'covers_latest') flags.push(`D4: ${draft.D4.level} in the repository files; release notes may live in GitHub releases or the documentation site, check there for ${draft.D4.version}`);
  if (draft.D6?.level === 'none') flags.push('D6: only directory and file names were checked; look for a decision log in the documentation site');
  if (draft.A2 === undefined) flags.push('repo checks missing: no public repository at the capture date');
  return flags;
}

mkdirSync(`${root}data/drafts`, { recursive: true });
for (const system of [...list.systems, list.reference]) {
  if (only && system.id !== only) continue;
  const capture = JSON.parse(readFileSync(`${root}data/capture/${system.id}.json`, 'utf8'));
  const file = `${root}data/drafts/${system.id}.json`;
  const draft = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { id: system.id };
  try {
    if (part === 'flags') draft.review = reviewFlags(draft);
    else Object.assign(draft, part === 'tarball' ? draftTarball(capture) : draftRepo(capture));
    writeFileSync(file, `${JSON.stringify(draft, null, 2)}\n`);
    console.log(`drafted ${part} ${system.id}`);
  } catch (error) {
    console.error(`FAILED ${system.id}: ${error.message.split('\n')[0]}`);
    process.exitCode = 1;
  }
}
