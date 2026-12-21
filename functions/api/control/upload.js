import { isAuthed, json } from '../../_lib/helpers.js';

async function sha1Hex(str) {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);

  const cloudName = String(env?.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = String(env?.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = String(env?.CLOUDINARY_API_SECRET || '').trim();
  const uploadPreset = String(env?.CLOUDINARY_UPLOAD_PRESET || '').trim();

  if (!cloudName || ((!apiKey || !apiSecret) && !uploadPreset)) {
    return json(
      {
        error:
          'Cloudinary env variables Cloudflare Pages Settings mein set karein: CLOUDINARY_CLOUD_NAME + CLOUDINARY_UPLOAD_PRESET (ya API_KEY + API_SECRET).',
      },
      500
    );
  }

  try {
    const incoming = await request.formData();
    const file = incoming.get('file');
    if (!file) return json({ error: 'No image file provided.' }, 400);

    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', 'moksha');

    if (apiKey && apiSecret) {
      const timestamp = String(Math.floor(Date.now() / 1000));
      const sigStr = `folder=moksha&timestamp=${timestamp}${apiSecret}`;
      const signature = await sha1Hex(sigStr);
      fd.append('api_key', apiKey);
      fd.append('timestamp', timestamp);
      fd.append('signature', signature);
    } else {
      fd.append('upload_preset', uploadPreset);
    }

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: fd,
    });
    const data = await res.json();
    if (!res.ok || !data.secure_url) {
      return json({ error: data?.error?.message || 'Cloudinary upload failed.' }, 502);
    }

    const optimized = String(data.secure_url).replace('/upload/', '/upload/f_auto,q_auto,w_1000/');
    return json({ url: optimized, ok: true });
  } catch (e) {
    return json({ error: String(e?.message || 'Upload error.') }, 500);
  }
}
