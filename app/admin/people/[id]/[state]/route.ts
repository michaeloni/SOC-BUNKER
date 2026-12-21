import { act } from '../../../../../lib/actions';
import { state } from '../../../../../lib/saves/adminPeople';

export const dynamic = 'force-dynamic';

export const POST = act('admin', state, ['id']);
