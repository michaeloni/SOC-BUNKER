import { act } from '../../../../../lib/actions';
import { download } from '../../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const GET = act('site', download, ['sid']);
