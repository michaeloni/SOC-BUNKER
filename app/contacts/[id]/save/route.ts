import { act } from '../../../../lib/actions';
import { save } from '../../../../lib/saves/contacts';

export const dynamic = 'force-dynamic';

export const POST = act('tools', save, ['id']);
