import { act } from '../../../../../../lib/actions';
import { setSplit } from '../../../../../../lib/saves/showAccess';

export const dynamic = 'force-dynamic';

export const POST = act('admin', setSplit, ['id', 'aid']);
