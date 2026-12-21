import { ensureExtraTables, isAuthed, json, logSecurityEvent } from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ orders: [] });
  await ensureExtraTables(env);
  try {
    const res = await env.DB.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 100').all();
    const orders = (res.results || []).map((o) => ({
      ...o,
      items: (() => {
        try { return JSON.parse(o.items_json || '[]'); } catch { return []; }
      })(),
    }));
    return json({ orders });
  } catch {
    return json({ orders: [] });
  }
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  await ensureExtraTables(env);
  const body = await request.json();
  const id = Number(body.id);
  const allowed = ['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled'];
  const status = String(body.status || '');
  if (!allowed.includes(status)) return json({ error: 'Invalid status.' }, 400);
  await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(status, id).run();
  await logSecurityEvent(env, 'ORDER_STATUS', `Order #${id} -> ${status}`, request);
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);
  await ensureExtraTables(env);
  const id = Number(new URL(request.url).searchParams.get('id'));
  await env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(id).run();
  await logSecurityEvent(env, 'ORDER_DELETED', `Order #${id} deleted`, request);
  return json({ ok: true });
}
