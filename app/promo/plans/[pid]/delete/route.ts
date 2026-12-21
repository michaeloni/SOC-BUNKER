import { act } from '../../../../../lib/actions';
import { deletePlan } from '../../../../../lib/saves/promoPlans';

export const dynamic = 'force-dynamic';

export const POST = act('tools', deletePlan, ['pid']);
