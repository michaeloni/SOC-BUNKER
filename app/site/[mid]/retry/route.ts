import { act } from '../../../../lib/actions';
import { retry } from '../../../../lib/saves/site';

export const dynamic = 'force-dynamic';

export const POST = act('site', retry, ['mid']);
