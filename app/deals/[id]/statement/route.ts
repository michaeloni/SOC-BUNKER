import { act } from '../../../../lib/actions';
import { statement } from '../../../../lib/saves/deals';

export const dynamic = 'force-dynamic';

export const GET = act('tools', statement, ['id']);
