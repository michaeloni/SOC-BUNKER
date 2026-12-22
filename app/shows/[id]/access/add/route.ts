import { act } from '../../../../../lib/actions';
import { addAccess } from '../../../../../lib/saves/showAccess';

export const dynamic = 'force-dynamic';

export const POST = act('admin', addAccess, ['id']);
