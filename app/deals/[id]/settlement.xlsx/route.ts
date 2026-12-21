import { act } from '../../../../lib/actions';
import { settlementXlsx } from '../../../../lib/saves/excel';

export const dynamic = 'force-dynamic';

export const GET = act('tools', settlementXlsx, ['id']);
