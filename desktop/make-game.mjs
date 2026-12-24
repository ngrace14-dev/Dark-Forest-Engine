// Builds the beta from source, packs the models in, and puts it where the desktop app loads it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const models = path.join(here, 'models');
const run = (...args) => execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' });

if (!fs.existsSync(models) || !fs.readdirSync(models).some((f) => f.endsWith('.glb'))) {
    throw new Error('No models in desktop/models. The game would ship without its buildings and characters.');
}
const built = path.join(root, 'monoliths', 'exports', 'beta_monolith.html');
const before = fs.readFileSync(built);
run('monoliths/build_monolith.mjs', 'beta_monolith');
run('monoliths/embed_beta_assets.mjs', models);
fs.mkdirSync(path.join(here, 'game'), { recursive: true });
fs.copyFileSync(built, path.join(here, 'game', 'index.html'));
fs.writeFileSync(built, before); // keep the small export in the repo small
