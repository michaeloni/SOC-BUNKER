import { act } from '../../../../../lib/actions';
import { artistsRemove } from '../../../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', artistsRemove, ['id']);
