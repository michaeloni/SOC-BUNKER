import { act } from '../../../../lib/actions';
import { move } from '../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const POST = act('site', move, ['mid']);
