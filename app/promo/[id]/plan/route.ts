import { act } from '../../../../lib/actions';
import { setPlan } from '../../../../lib/saves/promo';

export const dynamic = 'force-dynamic';

export const POST = act('tools', setPlan, ['id'], 'promo-edit');
