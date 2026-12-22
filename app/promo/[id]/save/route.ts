import { act } from '../../../../lib/actions';
import { save } from '../../../../lib/saves/promo';

export const dynamic = 'force-dynamic';

export const POST = act('tools', save, ['id'], 'promo-edit');
