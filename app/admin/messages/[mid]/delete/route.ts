import { act } from '../../../../../lib/actions';
import { deleteMessage } from '../../../../../lib/saves/adminMessages';

export const dynamic = 'force-dynamic';

export const POST = act('admin', deleteMessage, ['mid']);
