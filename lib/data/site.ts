// The site: photos and clips sent to BUNKER for sonsofcrisis.com. Rows in site_media; the files are private, in R2
// (env.SITE), and only ever sent through /site/media/[mid]/[file]. Saves: lib/saves/site.ts.

import type { Bindings } from '../types';
import { checkConverter } from '../converter';

export type MediaState = 'uploading' | 'queued' | 'working' | 'ready' | 'failed';
export type Media = {
  id: number;
  kind: 'photo' | 'clip';
  name: string;
  size: number;
  print: string;
  folder: string;
  state: MediaState;
  error: string | null;
  upload_id: string | null;
  w: number | null;
  h: number | null;
  from_w: number | null;
  from_h: number | null;
  seconds: number | null;
  web_size: number | null;
  added_by: string;
  added_at: string;
  /** The show it's in (site_shows), its permanent name there (photos/05.jpg) and its place in the order. */
  show_id: number | null;
  file: string | null;
  pos: number | null;
  /** Taken down: out of its show, and deleted for good DOWN_DAYS later. */
  down_at: string | null;
  down_by: string | null;
  /** The copies only a main video needs. */
  main_state: 'making' | 'ready' | 'failed' | null;
};

/** How long something taken down is kept. */
export const DOWN_DAYS = 30;
/** Whole days until something taken down is deleted for good. */
export const daysLeft = (downAt: string) => Math.max(0, Math.ceil(DOWN_DAYS - (Date.now() - Date.parse(downAt)) / 86_400_000));

const MB = 1024 * 1024;
/** Uploads go up in pieces this big, so a dropped signal only costs the piece it was on. R2 needs at least 5 MB. */
export const PART = 8 * MB;
export const MAX_PHOTO = 100 * MB;
/** The converter's disk holds the original and its copies, so this can't go much higher. */
export const MAX_CLIP = 4 * 1024 * MB;
const PAGE = 60;

/** Every file name that can be asked for, and what it is. */
export const COPIES: Record<string, string> = {
  '2048.jpg': 'image/jpeg',
  '1280.jpg': 'image/jpeg',
  '640.jpg': 'image/jpeg',
  'clip.mp4': 'video/mp4',
  'poster.jpg': 'image/jpeg',
  // Only a show's main video has these: the phone copy, the silent loops and its first frame.
  'phone.mp4': 'video/mp4',
  'loop.mp4': 'video/mp4',
  'loop-phone.mp4': 'video/mp4',
  'first.jpg': 'image/jpeg',
};

export const mediaUrl = (id: number, file: string) => `/site/media/${id}/${file}`;

/** The newest uploads that aren't in a show, after asking the converter about the ones it's busy with. */
export async function loadUploads(env: Bindings, wanted: number) {
  const converter = await checkConverter(env);
  const show = Math.min(Math.max(wanted || PAGE, PAGE), 1000);
  const [list, sums] = await Promise.all([
    env.DB.prepare('SELECT * FROM site_media WHERE show_id IS NULL ORDER BY id DESC LIMIT ?').bind(show).all<Media>(),
    env.DB.prepare("SELECT COUNT(CASE WHEN show_id IS NULL THEN 1 END) AS n, COALESCE(SUM(CASE WHEN state = 'uploading' THEN 0 ELSE size + COALESCE(web_size, 0) END), 0) AS bytes FROM site_media").first<{ n: number; bytes: number }>(),
  ]);
  const total = sums?.n ?? 0;
  return { list: list.results, total, bytes: sums?.bytes ?? 0, next: total > show ? show + PAGE : null, ...converter };
}

export async function loadMedia(env: Bindings, id: number) {
  const converter = await checkConverter(env, id);
  const m = await env.DB.prepare('SELECT * FROM site_media WHERE id = ?').bind(id).first<Media>();
  return { m, ...converter };
}

/** "4.2 GB", "18 MB". */
export function fmtBytes(n: number): string {
  if (n >= 1000 * MB) return `${(n / 1024 / MB).toFixed(1)} GB`;
  if (n >= 10 * MB) return `${Math.round(n / MB)} MB`;
  if (n >= 0.1 * MB) return `${(n / MB).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

/** "0:25", "1:04:10". */
export function fmtLength(seconds: number): string {
  const s = Math.max(1, Math.round(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
