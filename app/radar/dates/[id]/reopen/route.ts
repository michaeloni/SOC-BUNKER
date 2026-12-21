import { act } from '../../../../../lib/actions';
import { datesReopen } from '../../../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', datesReopen, ['id']);
