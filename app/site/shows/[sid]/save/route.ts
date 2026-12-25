import { act } from '../../../../../lib/actions';
import { save } from '../../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const POST = act('site', save, ['sid']);
