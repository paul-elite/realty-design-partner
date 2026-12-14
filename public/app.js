// Live clocks for both cities
const clocks = [...document.querySelectorAll('[data-tz]')];
const fmt = new Map(clocks.map(el => [el, new Intl.DateTimeFormat('en-GB', { timeZone: el.dataset.tz, hour: '2-digit', minute: '2-digit' })]));
const tick = () => clocks.forEach(el => { el.textContent = fmt.get(el).format(new Date()); });
tick();
setInterval(tick, 15000);

// The hero's wall of work: each column loops, so two more copies of its pictures follow the first
// (the CSS moves it by exactly one copy, a third of its height, so the seam never shows)
document.querySelectorAll('.wall-col').forEach(col => { const kids = [...col.children]; for (let i = 0; i < 2; i++) kids.forEach(n => col.appendChild(n.cloneNode(true))); });

// Strips of work between sections slide sideways as the page scrolls past them
const strips = [...document.querySelectorAll('.strip')];
if (strips.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let raf = 0;
  const move = () => {
    raf = 0;
    strips.forEach((w, i) => {
      const t = w.firstElementChild, r = w.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const spare = Math.max(0, t.scrollWidth - w.clientWidth);
      const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
      const x = i % 2 ? -spare * (1 - p) : -spare * p; // alternate strips run opposite ways
      t.style.transform = `translate3d(${x}px,0,0)`;
    });
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(move); };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  move();
}

// Reveal on scroll; siblings arriving together stagger slightly
const io = new IntersectionObserver(entries => {
  entries.filter(e => e.isIntersecting).forEach((e, i) => {
    e.target.style.transitionDelay = `${Math.min(i, 5) * 50}ms`;
    e.target.classList.add('in');
    io.unobserve(e.target);
  });
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// Brief form
const form = document.getElementById('brief-form');
const msg = form.querySelector('.form-msg');
const btn = form.querySelector('button[type=submit]');
form.addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(form);
  const body = Object.fromEntries(fd);
  body.needs = fd.getAll('needs');
  if (!body.name.trim() || !body.contact.trim()) {
    msg.className = 'form-msg err';
    msg.textContent = 'Add your name and an email or WhatsApp number.';
    form.querySelector(body.name.trim() ? '[name=contact]' : '[name=name]').focus();
    return;
  }
  btn.disabled = true;
  btn.innerHTML = '<span class="spin" aria-hidden="true"></span><span class="label-text">Sending…</span>';
  msg.className = 'form-msg';
  msg.textContent = '';
  try {
    const res = await fetch('/api/enquiry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || 'Something went wrong.');
    form.reset();
    msg.className = 'form-msg ok';
    msg.textContent = `Thanks${body.name ? ', ' + body.name.split(' ')[0] : ''}. Your brief is in. Expect a reply within one working day.`;
  } catch (err) {
    msg.className = 'form-msg err';
    msg.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span class="label-text">Send brief</span>';
  }
});

// Menu: a white sheet that grows from the Menu button as a circle until it fills the page,
// and shrinks back into the button on close. Escape or any link closes it.
const menuBtn = document.querySelector('.menu-btn'), menu = document.getElementById('menu');
let menuTimer;
const placeMenuOrigin = () => {
  const r = menuBtn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  menu.style.setProperty('--mx', x + 'px'); menu.style.setProperty('--my', y + 'px'); menu.style.setProperty('--mr', Math.ceil(far + 2) + 'px');
};
const setMenu = (open) => {
  clearTimeout(menuTimer);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  placeMenuOrigin();
  if (open) {
    menu.hidden = false;
    document.documentElement.classList.add('menu-open');
    menu.getBoundingClientRect(); // commit the closed circle before growing it
    menu.dataset.state = 'open';
    menu.querySelector('.menu-links a')?.focus({ preventScroll: true });
  } else {
    menu.dataset.state = 'closed';
    // unlock scrolling straight away so a clicked link can scroll the page while the circle shrinks
    document.documentElement.classList.remove('menu-open');
    menuTimer = setTimeout(() => { menu.hidden = true; }, 240);
  }
};
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.querySelector('.nav-cta')?.addEventListener('click', () => { if (menuBtn.getAttribute('aria-expanded') === 'true') setMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') { setMenu(false); menuBtn.focus(); } });
addEventListener('resize', () => { if (!menu.hidden) placeMenuOrigin(); });

// Currency switch in the menu: swaps every price in place and remembers the choice for a year
document.querySelectorAll('[data-currency-option]').forEach(btn => btn.addEventListener('click', () => {
  const cur = btn.dataset.currencyOption;
  document.querySelectorAll('[data-price]').forEach(el => { const v = el.getAttribute('data-' + cur.toLowerCase()); if (v) el.textContent = v; });
  document.querySelectorAll('[data-currency-option]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  document.documentElement.dataset.currency = cur;
  document.cookie = `currency=${cur}; path=/; max-age=31536000; SameSite=Lax; Secure`;
}));

// Offer tabs (Socials / Website / Lead gen): click or arrow keys, standard tablist behaviour
const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];
const selectTab = (tab, focus) => {
  tabs.forEach(t => {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  if (focus) tab.focus();
};
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step) { e.preventDefault(); selectTab(tabs[(i + step + tabs.length) % tabs.length], true); }
    if (e.key === 'Home') { e.preventDefault(); selectTab(tabs[0], true); }
    if (e.key === 'End') { e.preventDefault(); selectTab(tabs[tabs.length - 1], true); }
  });
});
