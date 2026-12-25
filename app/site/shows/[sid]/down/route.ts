import { act } from '../../../../../lib/actions';
import { showDown } from '../../../../../lib/saves/siteDown';

export const dynamic = 'force-dynamic';

export const POST = act('site', showDown, ['sid']);
