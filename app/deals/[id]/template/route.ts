import { act } from '../../../../lib/actions';
import { saveTemplate } from '../../../../lib/saves/templates';

export const dynamic = 'force-dynamic';

export const POST = act('tools', saveTemplate, ['id']);
