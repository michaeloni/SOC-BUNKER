import { act } from '../../../lib/actions';
import { create } from '../../../lib/saves/contacts';

export const dynamic = 'force-dynamic';

export const POST = act('tools', create);
