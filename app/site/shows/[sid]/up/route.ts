import { act } from '../../../../../lib/actions';
import { showUp } from '../../../../../lib/saves/siteDown';

export const dynamic = 'force-dynamic';

export const POST = act('site', showUp, ['sid']);
