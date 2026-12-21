import { act } from '../../../../lib/actions';
import { add } from '../../../../lib/saves/adminPeople';

export const dynamic = 'force-dynamic';

export const POST = act('admin', add);
