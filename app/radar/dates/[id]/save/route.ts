import { act } from '../../../../../lib/actions';
import { datesSave } from '../../../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', datesSave, ['id']);
