import { act } from '../../../../lib/actions';
import { copyStart } from '../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const POST = act('site', copyStart);
