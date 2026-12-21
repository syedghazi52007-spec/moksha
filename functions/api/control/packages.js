import { isAuthed, json, SEED_PACKAGES } from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (env?.DB) {
    try {
      const res = await env.DB.prepare('SELECT * FROM packages WHERE active = 1 ORDER BY id').all();
      return json({ packages: res.results || [] });
    } catch {}
  }
  return json({ packages: SEED_PACKAGES });
}
