import { act } from '../../../../lib/actions';
import { update } from '../../../../lib/saves/adminPeople';

export const dynamic = 'force-dynamic';

export const POST = act('admin', update);
