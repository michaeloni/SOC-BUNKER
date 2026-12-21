import { act } from '../../../../lib/actions';
import { save } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', save, ['id']);
