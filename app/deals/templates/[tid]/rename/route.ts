import { act } from '../../../../../lib/actions';
import { renameTemplate } from '../../../../../lib/saves/templates';

export const dynamic = 'force-dynamic';

export const POST = act('tools', renameTemplate, ['tid']);
