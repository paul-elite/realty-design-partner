// Serves the static site; /api/enquiry stores briefs in KV (list them with
// `npx wrangler kv key list --binding ENQUIRIES --remote`).
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

// Prices, shown in the visitor's currency (Cloudflare tells us their country).
// Launch, 90 days and the Socials tiers/add-ons are the studio's own USD/AED figures; Brand, Campaigns, Partner and Website care
// were approved by the user on 14 Dec 2026 from the strategy page; Website and Lead gen
// prices were set by the user on 14 Dec 2026 in USD (AED at the 3.6725 peg, rounded). NGN is USD at ~₦1,380, rounded.
const PRICES = {
  vidreel: { USD: '$299', AED: '1,100 AED', NGN: '₦410,000', unit: 'per reel' },
  vidlisting: { USD: '$799', AED: '2,950 AED', NGN: '₦1,100,000', unit: 'per video' },
  vidlaunch: { USD: '$1,999', AED: '6,999 AED', NGN: '₦2,760,000', unit: 'per launch' },
  vidmonthly: { USD: '$1,199', AED: '4,400 AED', NGN: '₦1,650,000', unit: 'per month' },
  brandess: { USD: '$1,500', AED: '5,500 AED', NGN: '₦2,070,000', unit: 'per project' },
  brandfull: { USD: '$3,500', AED: '12,850 AED', NGN: '₦4,830,000', unit: 'per project' },
  webcare: { USD: '$199', AED: '730 AED', NGN: '₦270,000', unit: 'per month' },
  camplaunch: { USD: '$3,999', AED: '14,700 AED', NGN: '₦5,520,000', unit: 'per campaign' },
  campsig: { USD: '$6,999', AED: '25,700 AED', NGN: '₦9,660,000', unit: 'per campaign' },
  partner: { USD: '$3,500', AED: '12,850 AED', NGN: '₦4,830,000', unit: 'from, per month' },
  project: { USD: '$499', AED: '1,599 AED', NGN: '₦690,000', unit: 'per project' },
  content: { USD: '$1,999', AED: '6,999 AED', NGN: '₦2,760,000', unit: 'per 90 days' },
  essential: { USD: '$950', AED: '3,500 AED', NGN: '₦1,310,000', unit: 'per package' },
  standard: { USD: '$1,495', AED: '5,500 AED', NGN: '₦2,060,000', unit: 'per package' },
  premium: { USD: '$2,040', AED: '7,500 AED', NGN: '₦2,820,000', unit: 'per package' },
  stories: { USD: '$135', AED: '500 AED', NGN: '₦190,000', unit: 'add-on' },
  reels: { USD: '$220', AED: '800 AED', NGN: '₦300,000', unit: 'add-on' },
  audit: { USD: '$270', AED: '1,000 AED', NGN: '₦370,000', unit: 'add-on' },
  webpage: { USD: '$499', AED: '1,599 AED', NGN: '₦690,000', unit: 'per project' },
  webbrochure: { USD: '$1,499', AED: '5,500 AED', NGN: '₦2,070,000', unit: 'per project' },
  weblistings: { USD: '$3,499', AED: '12,850 AED', NGN: '₦4,830,000', unit: 'per project' },
  leadcapture: { USD: '$299', AED: '1,100 AED', NGN: '₦410,000', unit: 'per project' },
  leadlanding: { USD: '$699', AED: '2,550 AED', NGN: '₦960,000', unit: 'per project' },
  leadnurture: { USD: '$1,299', AED: '4,750 AED', NGN: '₦1,790,000', unit: 'per month' },
};
const COUNTRY_CURRENCY = { NG: 'NGN', AE: 'AED' };
// Order: ?currency= (preview), the visitor's choice from the menu switch (cookie), their country, USD.
const currencyFor = (req, url) => {
  const forced = (url.searchParams.get('currency') || '').toUpperCase();
  if (forced in PRICES.project) return forced;
  const chosen = ((req.headers.get('cookie') || '').match(/(?:^|;\s*)currency=([A-Z]{3})/) || [])[1];
  if (chosen && chosen in PRICES.project) return chosen;
  return COUNTRY_CURRENCY[req.cf?.country] || 'USD';
};
// Each price gets its amount in the chosen currency (no equivalents), plus all three as data-
// attributes so the menu's currency switch can change them in place without a reload.
const localisePrices = (res, cur) => new HTMLRewriter()
  .on('[data-price]', { element(el) {
    const p = PRICES[el.getAttribute('data-price')]; if (!p) return;
    for (const c of ['USD', 'AED', 'NGN']) el.setAttribute('data-' + c.toLowerCase(), p[c]);
    el.setInnerContent(p[cur]);
  } })
  .on('[data-price-sub]', { element(el) { const p = PRICES[el.getAttribute('data-price-sub')]; if (p) el.setInnerContent(p.unit); } })
  .on('[data-currency-option]', { element(el) { el.setAttribute('aria-pressed', String(el.getAttribute('data-currency-option') === cur)); } })
  .on('html', { element(el) { el.setAttribute('data-currency', cur); } })
  .transform(res);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // one address: www and anything else on the domain go to the bare domain
    if (url.hostname === 'www.conxeptelite.com') {
      url.hostname = 'conxeptelite.com';
      return Response.redirect(url.toString(), 301);
    }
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
    let res = await env.ASSETS.fetch(req);
    if ((res.headers.get('content-type') || '').includes('text/html')) {
      res = localisePrices(res, currencyFor(req, url));
    }
    const out = new Response(res.body, res);
    if ((out.headers.get('content-type') || '').includes('text/html')) out.headers.set('cache-control', 'private, no-cache');
    // conxeptelite.com is the real address; keep the workers.dev copy out of search results
    if (url.hostname !== 'conxeptelite.com') out.headers.set('x-robots-tag', 'noindex');
    return out;
  },
};
