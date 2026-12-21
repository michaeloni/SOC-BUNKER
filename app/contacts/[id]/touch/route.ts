import { act } from '../../../../lib/actions';
import { touch } from '../../../../lib/saves/contacts';

export const dynamic = 'force-dynamic';

export const POST = act('tools', touch, ['id']);
