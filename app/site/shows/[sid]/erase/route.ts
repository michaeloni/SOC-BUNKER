import { act } from '../../../../../lib/actions';
import { showErase } from '../../../../../lib/saves/siteDown';

export const dynamic = 'force-dynamic';

export const POST = act('site', showErase, ['sid']);
