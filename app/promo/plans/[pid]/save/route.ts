import { act } from '../../../../../lib/actions';
import { savePlan } from '../../../../../lib/saves/promoPlans';

export const dynamic = 'force-dynamic';

export const POST = act('tools', savePlan, ['pid']);
