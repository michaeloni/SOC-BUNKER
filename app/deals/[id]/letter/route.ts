import { act } from '../../../../lib/actions';
import { letter } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const GET = act('tools', letter, ['id']);
