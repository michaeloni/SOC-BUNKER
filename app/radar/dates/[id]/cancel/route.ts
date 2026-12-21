import { act } from '../../../../../lib/actions';
import { datesCancel } from '../../../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', datesCancel, ['id']);
