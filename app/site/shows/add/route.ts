import { act } from '../../../../lib/actions';
import { create } from '../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const POST = act('site', create);
