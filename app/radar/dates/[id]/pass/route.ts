import { act } from '../../../../../lib/actions';
import { datesPass } from '../../../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', datesPass, ['id']);
