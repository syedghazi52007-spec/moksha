import { isAuthed, json } from '../../_lib/helpers.js';

export async function onRequestGet({ request, env }) {
  const authenticated = await isAuthed(request, env);
  return json({ authenticated });
}
