/** @jsxImportSource hono/jsx */
import { Hono } from 'hono';
import type { AppEnv } from '../lib/types';
import { requireCap } from '../lib/auth';
import people from './people';
import settings from './settings';
import data from './data';

// Admin: owners only. The check runs on every admin page and every save.
const admin = new Hono<AppEnv>();
admin.use('*', requireCap('admin'));
admin.get('/', (c) => c.redirect('/admin/people'));
admin.route('/people', people);
admin.route('/settings', settings);
admin.route('/data', data);

export default admin;
