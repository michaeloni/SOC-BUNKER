import { act } from '../../../../../lib/actions';
import { undo } from '../../../../../lib/saves/siteHistory';

export const dynamic = 'force-dynamic';

export const POST = act('site', undo, ['sid']);
