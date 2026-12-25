import { act } from '../../../../../lib/actions';
import { serve } from '../../../../../lib/saves/site';

export const dynamic = 'force-dynamic';

export const GET = act('site', serve, ['mid']);
