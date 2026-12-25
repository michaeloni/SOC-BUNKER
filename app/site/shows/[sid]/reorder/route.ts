import { act } from '../../../../../lib/actions';
import { reorder } from '../../../../../lib/saves/siteOrder';

export const dynamic = 'force-dynamic';

export const POST = act('site', reorder, ['sid']);
