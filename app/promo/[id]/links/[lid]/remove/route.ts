import { act } from '../../../../../../lib/actions';
import { linksRemove } from '../../../../../../lib/saves/promo';

export const dynamic = 'force-dynamic';

export const POST = act('tools', linksRemove, ['id', 'lid'], 'promo-edit');
