import { act } from '../../../../lib/actions';
import { backup } from '../../../../lib/saves/adminData';

export const dynamic = 'force-dynamic';

export const POST = act('admin', backup);
