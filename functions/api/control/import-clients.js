import { isAuthed, json, logSecurityEvent } from '../../_lib/helpers.js';
import { ensureCustomerTables } from '../../_lib/customerAuth.js';
import { sanitizeText } from '../../_lib/security.js';

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return json({ error: 'Unauthorized' }, 401);
  try {
    await ensureCustomerTables(env);
    const body = await request.json().catch(() => ({}));
    const csvText = String(body.csv || '').trim();
    const source = sanitizeText(body.source || 'csv', 40);
    if (!csvText) return json({ error: 'Please paste or upload a CSV file.' }, 400);

    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return json({ error: 'CSV must include a header row and at least one client row.' }, 400);

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
    const findCol = (names) => headers.findIndex((h) => names.some((n) => h.includes(n)));

    const iName = findCol(['full name', 'client name', 'customer name', 'name']);
    const iFirst = findCol(['first name', 'firstname']);
    const iLast = findCol(['last name', 'lastname']);
    const iEmail = findCol(['email', 'e-mail']);
    const iPhone = findCol(['phone', 'mobile', 'cell', 'whatsapp']);
    const iVisits = findCol(['visit', 'appointment', 'booking count']);
    const iNotes = findCol(['note', 'history', 'comment']);

    let imported = 0;
    let skipped = 0;

    for (let r = 1; r < Math.min(lines.length, 2001); r++) {
      const cols = parseCsvLine(lines[r]);
      const rawName = iName >= 0
        ? cols[iName]
        : `${iFirst >= 0 ? cols[iFirst] || '' : ''} ${iLast >= 0 ? cols[iLast] || '' : ''}`.trim();
      const name = sanitizeText(rawName, 80);
      const email = iEmail >= 0 ? sanitizeText(cols[iEmail] || '', 160).toLowerCase() : '';
      const phone = iPhone >= 0 ? sanitizeText(cols[iPhone] || '', 28) : '';
      const pastVisits = iVisits >= 0 ? Math.max(0, parseInt(cols[iVisits] || '0', 10) || 0) : 0;
      const notes = iNotes >= 0 ? sanitizeText(cols[iNotes] || '', 240) : '';

      if (!name && !email) { skipped++; continue; }

      try {
        await env.DB.prepare(
          `INSERT INTO imported_clients (email, name, phone, source, past_visits, notes)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(email) DO UPDATE SET
             name = COALESCE(NULLIF(excluded.name,''), imported_clients.name),
             phone = COALESCE(NULLIF(excluded.phone,''), imported_clients.phone),
             past_visits = MAX(imported_clients.past_visits, excluded.past_visits),
             notes = COALESCE(NULLIF(excluded.notes,''), imported_clients.notes)`
        ).bind(email || null, name || email.split('@')[0], phone, source, pastVisits, notes).run();
        imported++;
      } catch {
        skipped++;
      }
    }

    await logSecurityEvent(env, 'CSV_IMPORT', `Imported ${imported} clients (${skipped} skipped) from ${source}`, request);
    return json({ ok: true, imported, skipped });
  } catch {
    return json({ error: 'CSV import failed. Check file format and try again.' }, 500);
  }
}
