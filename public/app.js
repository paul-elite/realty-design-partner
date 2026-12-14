// Live clocks for both cities
const clocks = [...document.querySelectorAll('[data-tz]')];
const fmt = new Map(clocks.map(el => [el, new Intl.DateTimeFormat('en-GB', { timeZone: el.dataset.tz, hour: '2-digit', minute: '2-digit' })]));
const tick = () => clocks.forEach(el => { el.textContent = fmt.get(el).format(new Date()); });
tick();
setInterval(tick, 15000);

// The hero's drifting column loops: a second copy of the pictures follows the first
const media = document.querySelector('.hero-media');
if (media) [...media.children].forEach(n => media.appendChild(n.cloneNode(true)));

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
    btn.innerHTML = '<span class="label-text">Send brief</span> <span aria-hidden="true">↗</span>';
  }
});
