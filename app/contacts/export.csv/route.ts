import { act } from '../../../lib/actions';
import { exportCsv } from '../../../lib/saves/contacts';

export const dynamic = 'force-dynamic';

export const GET = act('tools', exportCsv);
