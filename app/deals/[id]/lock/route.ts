import { act } from '../../../../lib/actions';
import { lock } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', lock, ['id']);
