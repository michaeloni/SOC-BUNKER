import { act } from '../../../../lib/actions';
import { remove } from '../../../../lib/saves/siteDown';

export const dynamic = 'force-dynamic';

export const POST = act('site', remove, ['mid']);
