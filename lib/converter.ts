// Talking to the converter (converter/, its own Worker), which turns originals into web copies. Nobody has to keep a
// page open while it works: it carries on by itself, and the next time someone opens The site, checkConverter() reads
// how each job went and updates the rows.

import type { Bindings } from './types';
import type { Media } from './data/site';
import { numberStatements } from './data/siteShows';
import type { Job } from '../converter/worker';

export type ConverterState = {
  /** False when it didn't answer (not switched on yet, or a hiccup). Uploads are safe and wait their turn. */
  answering: boolean;
  /** How far along the working ones are, 0 to 1, by media id. */
  progress: Map<number, number>;
};

async function call(env: Bindings, method: string, path: string, body?: unknown): Promise<Job | null> {
  if (!env.CONVERTER) throw new Error('no converter');
  const r = await env.CONVERTER.fetch(`http://converter${path}`, { method, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`converter ${r.status}`);
  return r.json<Job>();
}

export const sendToConverter = (env: Bindings, m: Pick<Media, 'id' | 'folder' | 'size'>) =>
  call(env, 'POST', '/jobs', { id: m.id, input: `${m.folder}original`, output: m.folder, size: m.size });

export const forgetJob = (env: Bindings, id: number) => call(env, 'DELETE', `/jobs/${id}`);

/** Asks about everything waiting or being converted (or just one) and writes down what's new. */
export async function checkConverter(env: Bindings, only?: number): Promise<ConverterState> {
  const progress = new Map<number, number>();
  const busy = await env.DB.prepare(`SELECT id, folder, size, state FROM site_media WHERE state IN ('queued','working') ${only ? 'AND id = ?' : ''} ORDER BY id LIMIT 200`)
    .bind(...(only ? [only] : []))
    .all<Media>();
  const one = async (m: Media) => {
    const job = await call(env, 'GET', `/jobs/${m.id}`);
    if (!job || job.output !== m.folder) {
      // It never got the job, or remembers another file under this number (after restoring a backup).
      if (job) await forgetJob(env, m.id);
      await sendToConverter(env, m);
      return;
    }
    const set = (sql: string, ...values: unknown[]) =>
      env.DB.prepare(`UPDATE site_media SET ${sql} WHERE id = ? AND state IN ('queued','working')`).bind(...values, m.id).run();
    if (job.state === 'done' && job.made) {
      const { kind, w, h, from, seconds, files } = job.made;
      await set("state = 'ready', error = NULL, kind = ?, w = ?, h = ?, from_w = ?, from_h = ?, seconds = ?, web_size = ?",
        kind, w, h, from.w, from.h, seconds, files.reduce((n, f) => n + f.size, 0));
      // Now that it's known to be a photo or a clip, it gets its number in the show.
      await env.DB.batch(numberStatements(env.DB, m.id));
      await forgetJob(env, m.id);
    } else if (job.state === 'failed') {
      await set("state = 'failed', error = ?", job.error ?? 'It couldn’t be converted.');
      await forgetJob(env, m.id);
    } else if (job.state === 'working') {
      progress.set(m.id, job.progress);
      if (m.state !== 'working') await set("state = 'working'");
    } else if (m.state !== 'queued') await set("state = 'queued'");
  };
  let answering = true;
  // A few at a time. If it isn't answering, stop asking.
  for (let i = 0; i < busy.results.length && answering; i += 10) {
    const r = await Promise.allSettled(busy.results.slice(i, i + 10).map(one));
    answering = r.some((x) => x.status === 'fulfilled');
  }
  return { answering, progress };
}
