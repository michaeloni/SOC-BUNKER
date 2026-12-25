import { act } from '../../../../../lib/actions';
import { remove } from '../../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const POST = act('site', remove, ['sid']);
