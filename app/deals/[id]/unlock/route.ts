import { act } from '../../../../lib/actions';
import { unlock } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', unlock, ['id']);
