import { act } from '../../../../lib/actions';
import { start } from '../../../../lib/saves/site';

export const dynamic = 'force-dynamic';

export const POST = act('site', start);
