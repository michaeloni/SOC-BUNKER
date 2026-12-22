import { act } from '../../../../../../lib/actions';
import { makeCover } from '../../../../../../lib/saves/files';

export const dynamic = 'force-dynamic';

export const POST = act('tools', makeCover, ['id', 'fid'], 'promo-edit');
