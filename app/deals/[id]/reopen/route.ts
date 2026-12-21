import { act } from '../../../../lib/actions';
import { reopen } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', reopen, ['id']);
