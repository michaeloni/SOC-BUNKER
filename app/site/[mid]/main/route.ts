import { act } from '../../../../lib/actions';
import { mainVideo } from '../../../../lib/saves/siteOrder';

export const dynamic = 'force-dynamic';

export const POST = act('site', mainVideo, ['mid']);
