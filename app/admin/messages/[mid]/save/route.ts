import { act } from '../../../../../lib/actions';
import { saveMessage } from '../../../../../lib/saves/adminMessages';

export const dynamic = 'force-dynamic';

export const POST = act('admin', saveMessage, ['mid']);
