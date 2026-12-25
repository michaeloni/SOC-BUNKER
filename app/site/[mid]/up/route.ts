import { act } from '../../../../lib/actions';
import { up } from '../../../../lib/saves/siteDown';

export const dynamic = 'force-dynamic';

export const POST = act('site', up, ['mid']);
