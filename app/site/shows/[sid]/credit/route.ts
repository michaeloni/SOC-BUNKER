import { act } from '../../../../../lib/actions';
import { credit } from '../../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const POST = act('site', credit, ['sid']);
