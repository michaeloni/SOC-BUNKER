import { act } from '../../../lib/actions';
import { newEvent } from '../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', newEvent);
