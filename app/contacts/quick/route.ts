import { act } from '../../../lib/actions';
import { quickAdd } from '../../../lib/saves/contacts';

export const dynamic = 'force-dynamic';

// "Add to Contacts" from inside a deal (public/js/deals.js). Answers with JSON.
export const POST = act('tools', quickAdd);
