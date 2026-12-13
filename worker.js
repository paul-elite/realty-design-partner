// Serves the static site; /api/enquiry stores briefs in KV (list them with
// `npx wrangler kv key list --binding ENQUIRIES --remote`).
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/enquiry') {
      if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
      let b;
      try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
      const clip = (v, n = 400) => String(v ?? '').trim().slice(0, n);
      const entry = {
        name: clip(b.name, 120), company: clip(b.company, 120), city: clip(b.city, 20),
        needs: Array.isArray(b.needs) ? b.needs.map(n => clip(n, 40)).slice(0, 8) : [],
        contact: clip(b.contact, 160), note: clip(b.note, 2000),
        at: new Date().toISOString(), country: req.cf?.country || '',
      };
      if (b.website) return json({ ok: true }); // honeypot
      if (!entry.name || !entry.contact) return json({ error: 'Add your name and an email or WhatsApp number.' }, 422);
      await env.ENQUIRIES.put(`enquiry:${entry.at}:${crypto.randomUUID().slice(0, 8)}`, JSON.stringify(entry));
      return json({ ok: true });
    }
    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    out.headers.set('x-robots-tag', 'noindex'); // preview until the user picks a domain
    return out;
  },
};
