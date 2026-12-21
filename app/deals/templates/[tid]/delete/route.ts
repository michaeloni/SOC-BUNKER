import { act } from '../../../../../lib/actions';
import { deleteTemplate } from '../../../../../lib/saves/templates';

export const dynamic = 'force-dynamic';

export const POST = act('tools', deleteTemplate, ['tid']);
