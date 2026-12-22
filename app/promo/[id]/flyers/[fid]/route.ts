import { act } from '../../../../../lib/actions';
import { serve } from '../../../../../lib/saves/files';

export const dynamic = 'force-dynamic';

export const GET = act('tools', serve, ['id', 'fid'], 'promo-view');
