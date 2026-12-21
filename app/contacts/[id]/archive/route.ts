import { act } from '../../../../lib/actions';
import { archive } from '../../../../lib/saves/contacts';

export const dynamic = 'force-dynamic';

export const POST = act('tools', archive, ['id']);
