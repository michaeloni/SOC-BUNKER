import { act } from '../../../../../../lib/actions';
import { part } from '../../../../../../lib/saves/site';

export const dynamic = 'force-dynamic';

export const POST = act('site', part, ['mid', 'n']);
