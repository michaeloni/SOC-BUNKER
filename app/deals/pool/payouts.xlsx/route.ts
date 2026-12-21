import { act } from '../../../../lib/actions';
import { payoutsXlsx } from '../../../../lib/saves/excel';

export const dynamic = 'force-dynamic';

export const GET = act('tools', payoutsXlsx);
