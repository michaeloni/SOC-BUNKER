import { act } from '../../lib/actions';

export const dynamic = 'force-dynamic';

export const GET = act('admin', (c) => c.redirect('/admin/people'));
