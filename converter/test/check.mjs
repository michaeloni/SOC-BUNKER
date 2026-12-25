// Sends every file from make-samples.sh through the converter's machine and checks what comes out: upright, right
// colours, no location left inside, bad files refused. How to run it: ../README.md. Needs ffmpeg on this computer.
//   node converter/test/check.mjs <samples folder>

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = 'http://127.0.0.1:8080';
const dir = process.argv[2];
const out = mkdtempSync(join(tmpdir(), 'converter-'));
const WANT = { 'red on top': [0.5, 0.05, [255, 0, 0]], 'blue on the left': [0.05, 0.5, [0, 0, 255]], 'white box': [0.4, 0.5, [255, 255, 255]], 'grey box': [0.7, 0.5, [128, 128, 128]] };
const CLOSE = 40; // of 255; HDR white lands a bit lower to leave room for highlights
let bad = 0;
const ok = (pass, what) => {
  if (!pass) bad++;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'} ${what}`);
};

// Every clip goes through again as a show's main video, and once more with only the extras (not HDR: that way is only for
// web copies, which never are).
const all = readdirSync(dir).flatMap((f) => [[f, 'run'], ...(/^[^b].*\.(mov|mp4)$/.test(f) ? [[f, 'run-main'], ...(f.startsWith('hdr') ? [] : [[f, 'run-extras']])] : [])]);
const COPIES = { 'run-main': 'clip.mp4 phone.mp4 loop.mp4 loop-phone.mp4 first.jpg poster.jpg', 'run-extras': 'phone.mp4 loop.mp4 loop-phone.mp4 first.jpg poster.jpg' };
for (const [i, [file, run]] of all.entries()) {
  const job = `${BASE}/jobs/${i + 1}`;
  console.log(file, run === 'run' ? '' : run);
  await fetch(`${job}/in`, { method: 'PUT', body: readFileSync(join(dir, file)) });
  await fetch(`${job}/${run}`, { method: 'POST' });
  let j;
  do {
    await new Promise((r) => setTimeout(r, 300));
    j = await (await fetch(job)).json();
  } while (j.state === 'working');
  if (file.startsWith('bad-')) {
    ok(j.state === 'failed' && j.bad, `refused: ${j.error}`);
    continue;
  }
  ok(j.state === 'done', `${j.kind} ${j.from?.w}x${j.from?.h} to ${j.w}x${j.h} ${j.error ?? ''}`);
  if (COPIES[run]) ok(j.files?.map((f) => f.name).join(' ') === COPIES[run], `made ${j.files?.map((f) => f.name).join(' ')}`);
  for (const f of j.files ?? []) {
    const bytes = Buffer.from(await (await fetch(`${job}/out/${f.name}`)).arrayBuffer());
    const path = join(out, `${file}-${run}-${f.name}`);
    writeFileSync(path, bytes);
    const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', path]).toString().trim().split('x').map(Number);
    const px = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e9 });
    const wrong = Object.entries(WANT).filter(([, [x, y, rgb]]) => {
      const at = (Math.floor(y * h) * w + Math.floor(x * w)) * 3;
      return rgb.some((v, k) => Math.abs(px[at + k] - v) > CLOSE);
    });
    ok(bytes.length === f.size && !wrong.length, `${f.name} ${w}x${h}${wrong.length ? `, wrong: ${wrong.map(([k]) => k)}` : ''}`);
    if (/^loop/.test(f.name)) ok(!execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', path]).toString().trim(), `${f.name} is silent`);
    ok(!/location|30\.28|GPS|Apple/.test(bytes.toString('latin1')), `${f.name} has no location or camera details`);
  }
  await fetch(job, { method: 'DELETE' });
}
console.log(bad ? `${bad} FAILED` : 'All passed');
process.exit(bad ? 1 : 0);
