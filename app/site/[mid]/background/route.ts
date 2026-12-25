import { act } from '../../../../lib/actions';
import { background } from '../../../../lib/saves/siteOrder';

export const dynamic = 'force-dynamic';

export const POST = act('site', background, ['mid']);
