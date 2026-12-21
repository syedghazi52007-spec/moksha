import { ensureExtraTables, isAuthed, json, logSecurityEvent, SEED_PACKAGES } from '../../_lib/helpers.js';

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

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  await ensureExtraTables(env);
  try {
    const b = await request.json();
    const name = String(b.name || '').trim();
    if (!name) return json({ error: 'Package name is required.' }, 400);
    await env.DB.prepare(
      'INSERT INTO packages (name, days_count, min_lead_days, base_price_pkr, summary, active) VALUES (?, ?, ?, ?, ?, 1)'
    )
      .bind(
        name,
        Math.max(1, Number(b.days_count || 1)),
        Math.max(0, Number(b.min_lead_days || 0)),
        Math.max(0, Number(b.base_price_pkr || 0)),
        String(b.summary || '').trim()
      )
      .run();
    await logSecurityEvent(env, 'PACKAGE_CREATED', name, request);
    return json({ ok: true }, 201);
  } catch (e) {
    return json({ error: String(e?.message || 'Could not create package.') }, 400);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  try {
    const b = await request.json();
    const id = Number(b.id);
    if (!id) return json({ error: 'Package ID required.' }, 400);
    await env.DB.prepare(
      'UPDATE packages SET name = ?, days_count = ?, min_lead_days = ?, base_price_pkr = ?, summary = ? WHERE id = ?'
    )
      .bind(
        String(b.name || '').trim(),
        Math.max(1, Number(b.days_count || 1)),
        Math.max(0, Number(b.min_lead_days || 0)),
        Math.max(0, Number(b.base_price_pkr || 0)),
        String(b.summary || '').trim(),
        id
      )
      .run();
    await logSecurityEvent(env, 'PACKAGE_UPDATED', `#${id} ${b.name}`, request);
    return json({ ok: true });
  } catch (e) {
    return json({ error: String(e?.message || 'Could not update package.') }, 400);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  const id = Number(new URL(request.url).searchParams.get('id'));
  await env.DB.prepare('UPDATE packages SET active = 0 WHERE id = ?').bind(id).run();
  await logSecurityEvent(env, 'PACKAGE_DELETED', `#${id}`, request);
  return json({ ok: true });
}
