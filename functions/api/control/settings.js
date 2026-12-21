import { bumpDataVersion, isAuthed, json } from '../../_lib/helpers.js';

const ALLOWED_KEYS = ['cloudinary_cloud_name', 'cloudinary_upload_preset', 'salon_name', 'phone_whatsapp', 'address', 'instagram', 'owner_name', 'owner_role', 'owner_bio', 'owner_image_url', 'google_maps_url', 'google_review_url', 'google_rating', 'google_review_count', 'staff_list', 'open_time', 'close_time', 'closed_weekday'];

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const out = {};
  if (env?.DB) {
    try {
      const res = await env.DB.prepare('SELECT key, value FROM settings').all();
      for (const row of res.results || []) {
        if (row.key !== 'admin_password_override') out[row.key] = row.value;
      }
    } catch {}
  }
  return json({ settings: out });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  const body = await request.json();
  if (!env?.DB) return json({ error: 'Database not connected.' }, 500);

  try {
    if (body.new_password !== undefined) {
      const np = String(body.new_password || '').trim();
      if (np.length < 4) return json({ error: 'Password must be at least 4 characters.' }, 400);
      await env.DB.prepare(
        "INSERT INTO settings (key, value, updated_at) VALUES ('admin_password_override', ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
      ).bind(np).run();
      return json({ ok: true, message: 'Admin password updated successfully.' });
    }

    for (const k of ALLOWED_KEYS) {
      if (body[k] !== undefined) {
        await env.DB.prepare(
          "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
        ).bind(k, String(body[k]).trim()).run();
      }
    }
    await bumpDataVersion(env);
    return json({ ok: true, message: 'Settings saved.' });
  } catch (e) {
    return json({ error: String(e?.message || 'Could not save settings.') }, 500);
  }
}
