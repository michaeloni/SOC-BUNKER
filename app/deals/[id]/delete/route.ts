import { act } from '../../../../lib/actions';
import { remove } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', remove, ['id']);
