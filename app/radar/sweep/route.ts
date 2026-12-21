import { act } from '../../../lib/actions';
import { sweep } from '../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', sweep);
