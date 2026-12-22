import { act } from '../../../../lib/actions';
import { check } from '../../../../lib/saves/promo';

export const dynamic = 'force-dynamic';

export const POST = act('tools', check, ['id'], 'promo-edit');
