import { act } from '../../../../lib/actions';
import { followupDone } from '../../../../lib/saves/contacts';

export const dynamic = 'force-dynamic';

export const POST = act('tools', followupDone, ['id']);
