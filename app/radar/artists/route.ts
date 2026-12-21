import { act } from '../../../lib/actions';
import { artists } from '../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', artists);
