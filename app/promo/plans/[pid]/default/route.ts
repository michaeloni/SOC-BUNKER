import { act } from '../../../../../lib/actions';
import { makeDefault } from '../../../../../lib/saves/promoPlans';

export const dynamic = 'force-dynamic';

export const POST = act('tools', makeDefault, ['pid']);
