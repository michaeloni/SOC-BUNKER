import { act } from '../../../../lib/actions';
import { poolEntry } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', poolEntry);
