import { act } from '../../../../lib/actions';
import { upload } from '../../../../lib/saves/files';

export const dynamic = 'force-dynamic';

export const POST = act('tools', upload, ['id'], 'promo-edit');
