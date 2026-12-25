import { act } from '../../../../../lib/actions';
import { finish } from '../../../../../lib/saves/site';

export const dynamic = 'force-dynamic';

export const POST = act('site', finish, ['mid']);
