import { act } from '../../../../../lib/actions';
import { artistsTop } from '../../../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', artistsTop, ['id']);
