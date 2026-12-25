import { act } from '../../../../../lib/actions';
import { copyFiles } from '../../../../../lib/saves/siteShows';

export const dynamic = 'force-dynamic';

export const POST = act('site', copyFiles, ['sid']);
