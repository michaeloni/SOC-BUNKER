import { act } from '../../../../../lib/actions';
import { qr } from '../../../../../lib/saves/promo';

export const dynamic = 'force-dynamic';

export const GET = act('tools', qr, ['id'], 'promo-view');
