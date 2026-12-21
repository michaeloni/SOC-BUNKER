import { act } from '../../../../lib/actions';
import { addMessage } from '../../../../lib/saves/adminMessages';

export const dynamic = 'force-dynamic';

export const POST = act('admin', addMessage);
