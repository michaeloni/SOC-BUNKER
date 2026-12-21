import { act } from '../../../../lib/actions';
import { addPlan } from '../../../../lib/saves/promoPlans';

export const dynamic = 'force-dynamic';

export const POST = act('tools', addPlan);
