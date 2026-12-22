// A second copy of the app for tests, on port 8788, with its own local data (.wrangler-test) copied from
// the normal local data when it starts. Tests that change roles or data run here, never on 8787.
import { cpSync, rmSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';

if (existsSync('.wrangler/state')) {
  rmSync('.wrangler-test', { recursive: true, force: true });
  cpSync('.wrangler/state', '.wrangler-test/state', { recursive: true });
}
const child = spawn('npx', ['next', 'dev', '-p', '8788'], { stdio: 'inherit', shell: true, env: { ...process.env, BUNKER_TEST: '1' } });
child.on('exit', (code) => process.exit(code ?? 0));
