import { act } from '../../../../lib/actions';
import { down } from '../../../../lib/saves/siteDown';

export const dynamic = 'force-dynamic';

export const POST = act('site', down, ['mid']);
