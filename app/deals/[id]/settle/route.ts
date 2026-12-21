import { act } from '../../../../lib/actions';
import { settle } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const POST = act('tools', settle, ['id']);
