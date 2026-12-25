// The converter's front desk. BUNKER hands it a job ("make web copies of this original"); it waits in line, the
// machine (server.mjs) is switched on, the copies are saved beside the original, and the machine is switched off.
//
//   POST   /jobs      { id, input, output, size, make }   put it in line (asking twice is fine; smallest goes first)
//   GET    /jobs/7                            how it's going (404: never heard of it)
//   DELETE /jobs/7                            forget it
//
// input is the original's key in the bucket; output is the folder (key prefix) for the copies. make is only there for a
// show's main video (recipes.mjs, mainVideo).

import { DurableObject } from 'cloudflare:workers';

/** How many machines may run at once. Each works through its own line, one file at a time. */
const LINES = 2;
const TRIES = 3;
/** Stay on this long after the last job, so the next upload doesn't wait for a fresh start. */
const LINGER = 60_000;
/** Longer than any job should take (ffmpeg itself is stopped after an hour). */
const TOO_LONG = 70 * 60_000;

type Env = { SITE: R2Bucket; LINE: DurableObjectNamespace<Converter> };

type Made = {
  kind: 'photo' | 'clip';
  w: number;
  h: number;
  seconds: number | null;
  /** The original's size. */
  from: { w: number; h: number };
  files: { name: string; type: string; size: number }[];
};
export type Job = {
  id: number;
  input: string;
  output: string;
  size: number;
  make?: 'main' | 'extras';
  state: 'waiting' | 'working' | 'done' | 'failed';
  progress: number;
  tries: number;
  added: number;
  started?: number;
  error?: string;
  made?: Made;
};

const key = (id: number) => `job:${id}`;

export class Converter extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    const id = Number(new URL(req.url).pathname.split('/')[2]);
    if (req.method === 'POST') {
      const { id, input, output, size, make } = await req.json<Pick<Job, 'id' | 'input' | 'output' | 'size' | 'make'>>();
      const have = await this.ctx.storage.get<Job>(key(id));
      if (!have || have.state === 'failed') {
        await this.ctx.storage.put<Job>(key(id), { id, input, output, size, make, state: 'waiting', progress: 0, tries: 0, added: Date.now() });
      }
      // Never pushes back a wake-up that's already coming.
      const at = await this.ctx.storage.getAlarm();
      if (at === null || at > Date.now() + 5000) await this.ctx.storage.setAlarm(Date.now());
      return Response.json({}, { status: 202 });
    }
    if (req.method === 'DELETE') {
      await this.ctx.storage.delete(key(id));
      return Response.json({});
    }
    const job = await this.ctx.storage.get<Job>(key(id));
    return job ? Response.json(job) : Response.json({}, { status: 404 });
  }

  /** One small step each time, then sleep: Cloudflare may move this object at any moment, and it carries on from storage. */
  async alarm() {
    const jobs = [...(await this.ctx.storage.list<Job>({ prefix: 'job:' })).values()].sort((a, b) => a.size - b.size); // photos don't wait behind long clips
    const job = jobs.find((j) => j.state === 'working') ?? jobs.find((j) => j.state === 'waiting');
    if (!job) return this.idle(jobs);
    await this.ctx.storage.delete('idle');
    let next = 0;
    try {
      next = await this.step(job);
    } catch (e) {
      // The machine stopped or never came up. Start the job over, a few times at most.
      console.error(`job ${job.id}, try ${job.tries}:`, e);
      await this.stop();
      const over = job.tries >= TRIES;
      await this.save({ ...job, state: over ? 'failed' : 'waiting', progress: 0, error: over ? 'The converter kept stopping on this one.' : undefined });
      next = 5000 * job.tries;
    }
    await this.ctx.storage.setAlarm(Date.now() + next);
  }

  /** Moves one job along. Returns how long to wait before looking again. */
  private async step(job: Job): Promise<number> {
    if (job.state === 'waiting') {
      job.tries++;
      await this.save(job); // counted before anything can go wrong
      const original = await this.env.SITE.get(job.input);
      if (!original) {
        await this.save({ ...job, state: 'failed', error: 'The original is missing.' });
        return 0;
      }
      await this.start();
      await this.ask(`/jobs/${job.id}/in`, { method: 'PUT', body: original.body });
      await this.ask(`/jobs/${job.id}/run${job.make ? `-${job.make}` : ''}`, { method: 'POST' });
      await this.save({ ...job, state: 'working', progress: 0, started: Date.now() });
      return 500;
    }
    if (Date.now() - (job.started ?? 0) > TOO_LONG) throw new Error('took too long');
    const now = await (await this.ask(`/jobs/${job.id}`)).json<Made & { state: string; progress: number; bad?: boolean; error?: string }>();
    if (now.state === 'working') {
      if (now.progress !== job.progress) await this.save({ ...job, progress: now.progress });
      return 1500;
    }
    if (now.state === 'failed') {
      if (!now.bad) throw new Error(now.error);
      await this.save({ ...job, state: 'failed', error: now.error });
    } else {
      for (const f of now.files) {
        const copy = await this.ask(`/jobs/${job.id}/out/${f.name}`);
        await this.env.SITE.put(job.output + f.name, copy.body, { httpMetadata: { contentType: f.type } });
      }
      if (!(await this.ctx.storage.get(key(job.id)))) {
        // Removed in BUNKER while it was being converted: don't leave copies behind.
        await this.env.SITE.delete(now.files.map((f) => job.output + f.name));
      }
      const { kind, w, h, seconds, from, files } = now;
      await this.save({ ...job, state: 'done', progress: 1, made: { kind, w, h, seconds, from, files } });
    }
    await this.ask(`/jobs/${job.id}`, { method: 'DELETE' });
    return 0;
  }

  /** Keeps a removed job removed: a job deleted while it was being worked on isn't written back. */
  private async save(job: Job) {
    if (await this.ctx.storage.get(key(job.id))) await this.ctx.storage.put(key(job.id), job);
  }

  /** Nothing to do: switch the machine off after a minute, and forget jobs finished over a week ago. */
  private async idle(jobs: Job[]) {
    const since = (await this.ctx.storage.get<number>('idle')) ?? Date.now();
    if (Date.now() - since < LINGER) {
      await this.ctx.storage.put('idle', since);
      // A job that arrived just now has already set an earlier wake-up; leave that one be.
      if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(since + LINGER);
      return;
    }
    await this.stop();
    await this.ctx.storage.delete('idle');
    const old = jobs.filter((j) => Date.now() - j.added > 7 * 86_400_000).map((j) => key(j.id));
    if (old.length) await this.ctx.storage.delete(old.slice(0, 128));
  }

  private async start() {
    const c = this.ctx.container!;
    if (!c.running) {
      c.start({ enableInternet: false });
      this.ctx.waitUntil(c.monitor().catch((e) => console.error('machine stopped:', e)));
    }
    // A safety net: if this object ever vanished, the machine still turns itself off.
    await c.setInactivityTimeout(5 * 60_000);
    let last: unknown;
    for (let i = 0; i < 150; i++) {
      try {
        return void (await this.ask('/health', { signal: AbortSignal.timeout(2000) }));
      } catch (e) {
        last = e;
        await scheduler.wait(400);
      }
    }
    throw last;
  }

  private async stop() {
    if (this.ctx.container?.running) await this.ctx.container.destroy().catch(() => {});
  }

  private async ask(path: string, init?: RequestInit): Promise<Response> {
    const r = await this.ctx.container!.getTcpPort(8080).fetch(`http://machine${path}`, init);
    if (!r.ok) throw new Error(`${init?.method ?? 'GET'} ${path}: ${r.status}`);
    return r;
  }
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    const id = path === '/jobs' && req.method === 'POST' ? (await req.clone().json<{ id: number }>()).id : Number(/^\/jobs\/(\d+)$/.exec(path)?.[1]);
    if (!Number.isSafeInteger(id) || id < 1) return Response.json({}, { status: 404 });
    return env.LINE.getByName(`line-${id % LINES}`).fetch(req);
  },
} satisfies ExportedHandler<Env>;
