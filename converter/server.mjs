// Runs inside the converter's machine. worker.ts hands it one file at a time and collects the web copies.
// It has no internet access and no keys: files come in and go out through worker.ts only.
//
//   PUT    /jobs/7/in          the original
//   POST   /jobs/7/run         start (answers at once); run-main or run-extras for a show's main video
//   GET    /jobs/7             { state: 'working' | 'done' | 'failed', progress, ... }
//   GET    /jobs/7/out/x.jpg   one finished copy
//   DELETE /jobs/7             tidy up

import { createServer } from 'node:http';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { BadFile, convert } from './recipes.mjs';

const WORK = process.env.WORK_DIR || '/work';
const jobs = new Map();

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

async function start(id, dir, make) {
  const job = { state: 'working', progress: 0 };
  jobs.set(id, job);
  const began = Date.now();
  try {
    const result = await convert(join(dir, 'in'), dir, (x) => (job.progress = x), make);
    Object.assign(job, result, { state: 'done', progress: 1 });
    console.log(`job ${id}: ${result.kind} done in ${((Date.now() - began) / 1000).toFixed(1)}s`);
  } catch (e) {
    console.error(`job ${id}:`, e.message);
    Object.assign(job, { state: 'failed', bad: e instanceof BadFile, error: e instanceof BadFile ? e.message : 'The conversion stopped partway.' });
  }
}

createServer(async (req, res) => {
  try {
    if (req.url === '/health') return json(res, 200, { ok: true });
    const m = /^\/jobs\/(\d+)(?:\/(in|run|run-main|run-extras|out)(?:\/([\w-]+\.\w+))?)?$/.exec(req.url);
    if (!m) return json(res, 404, {});
    const [, id, what, name] = m;
    const dir = join(WORK, 'jobs', id);
    if (what === 'in' && req.method === 'PUT') {
      jobs.delete(id);
      await rm(dir, { recursive: true, force: true });
      await mkdir(dir, { recursive: true });
      await pipeline(req, createWriteStream(join(dir, 'in')));
      return json(res, 200, { size: (await stat(join(dir, 'in'))).size });
    }
    if (what?.startsWith('run') && req.method === 'POST') {
      if (jobs.get(id)?.state !== 'working') start(id, dir, what.split('-')[1]);
      return json(res, 202, {});
    }
    if (what === 'out' && name && req.method === 'GET') {
      if (!jobs.get(id)?.files?.some((f) => f.name === name)) return json(res, 404, {});
      res.writeHead(200, { 'Content-Length': (await stat(join(dir, name))).size });
      return await pipeline(createReadStream(join(dir, name)), res);
    }
    if (!what && req.method === 'GET') return jobs.has(id) ? json(res, 200, jobs.get(id)) : json(res, 404, {});
    if (!what && req.method === 'DELETE') {
      jobs.delete(id);
      await rm(dir, { recursive: true, force: true });
      return json(res, 200, {});
    }
    json(res, 405, {});
  } catch (e) {
    console.error(e);
    if (res.headersSent) res.destroy();
    else json(res, 500, {});
  }
}).listen(8080);

// Cloudflare asks the machine to stop with SIGTERM; a job cut short is started again by worker.ts.
process.on('SIGTERM', () => process.exit(0));
