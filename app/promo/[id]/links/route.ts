import { act } from '../../../../lib/actions';
import { links } from '../../../../lib/saves/promo';

export const dynamic = 'force-dynamic';

export const POST = act('tools', links, ['id'], 'promo-edit');
