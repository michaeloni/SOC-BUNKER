import { act } from '../../../../../lib/actions';
import { setCover } from '../../../../../lib/saves/siteOrder';

export const dynamic = 'force-dynamic';

export const POST = act('site', setCover, ['sid']);
