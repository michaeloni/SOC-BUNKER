import { act } from '../../../../../lib/actions';
import { datesPipeline } from '../../../../../lib/saves/radar';

export const dynamic = 'force-dynamic';

export const POST = act('tools', datesPipeline, ['id']);
