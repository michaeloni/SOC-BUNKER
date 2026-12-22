import { act } from '../../../../../../lib/actions';
import { setEdit } from '../../../../../../lib/saves/showAccess';

export const dynamic = 'force-dynamic';

export const POST = act('admin', setEdit, ['id', 'aid']);
