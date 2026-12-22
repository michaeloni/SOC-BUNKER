import { act } from '../../../../../../lib/actions';
import { remove } from '../../../../../../lib/saves/files';

export const dynamic = 'force-dynamic';

export const POST = act('tools', remove, ['id', 'fid'], 'promo-edit');
