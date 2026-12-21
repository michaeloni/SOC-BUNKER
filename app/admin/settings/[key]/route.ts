import { act } from '../../../../lib/actions';
import { save } from '../../../../lib/saves/adminSettings';

export const dynamic = 'force-dynamic';

export const POST = act('admin', save);
