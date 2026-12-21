import { act } from '../../../../lib/actions';
import { csv } from '../../../../lib/saves/adminData';

export const dynamic = 'force-dynamic';

export const GET = act('admin', csv);
