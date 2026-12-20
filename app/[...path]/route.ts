// Pages not moved to Next.js yet are answered by the Hono app (lib/legacy.ts).
import { legacy } from '@/lib/legacy';

export const dynamic = 'force-dynamic';
export { legacy as GET, legacy as POST, legacy as PUT, legacy as PATCH, legacy as DELETE, legacy as HEAD, legacy as OPTIONS };
