import { act } from '../../../../../../lib/actions';
import { removeAccess } from '../../../../../../lib/saves/showAccess';

export const dynamic = 'force-dynamic';

export const POST = act('admin', removeAccess, ['id', 'aid']);
