import { act } from '../../../../lib/actions';
import { exportJson } from '../../../../lib/saves/adminData';

export const dynamic = 'force-dynamic';

export const GET = act('admin', exportJson);
