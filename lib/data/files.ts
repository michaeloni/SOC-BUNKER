// Flyer pictures: the rows in show_files. The pictures themselves are in R2 (env.FILES) and are only ever
// sent through /promo/[id]/flyers/[fid], which checks the show like the promo kit does.

export type ShowFile = { id: number; event_id: number; name: string; type: string; size: number; is_cover: number; added_by: string; added_at: string };

export const MAX_FLYERS = 12;
export const MAX_BYTES = 10 * 1024 * 1024;

export const flyerUrl = (eventId: number, fileId: number) => `/promo/${eventId}/flyers/${fileId}`;

export function loadFlyers(db: D1Database, eventId: number) {
  return db
    .prepare("SELECT id, event_id, name, type, size, is_cover, added_by, added_at FROM show_files WHERE event_id = ? AND kind = 'flyer' ORDER BY is_cover DESC, id")
    .bind(eventId)
    .all<ShowFile>()
    .then((r) => r.results);
}

/** The cover picture of every show that has one: event id → picture address. */
export async function coverMap(db: D1Database): Promise<Map<number, string>> {
  const r = await db.prepare("SELECT id, event_id FROM show_files WHERE kind = 'flyer' AND is_cover = 1").all<{ id: number; event_id: number }>();
  return new Map(r.results.map((x) => [x.event_id, flyerUrl(x.event_id, x.id)]));
}
