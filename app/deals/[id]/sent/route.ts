import { act } from '../../../../lib/actions';
import { sent } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', sent, ['id']);
