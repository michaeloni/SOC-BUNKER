import { act } from '../../../../../lib/actions';
import { datesDelete } from '../../../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', datesDelete, ['id']);
