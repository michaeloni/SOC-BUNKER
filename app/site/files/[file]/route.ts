import { act } from '../../../../lib/actions';
import { postedFile } from '../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const GET = act('site', postedFile);
