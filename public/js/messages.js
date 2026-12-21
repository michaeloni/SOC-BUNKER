// Contacts › one contact › Write a message: fills a message template from the contact and a deal, live.
// Nothing is sent: Copy puts the text on the clipboard, Email opens it in the person's own email app.
// Markup and data: app/contacts/[id]/page.tsx (MessageCard). Copy buttons are handled by app.js ([data-copy]).

function start(root) {
  if (root.dataset.ready) return;
  root.dataset.ready = '1';
  let data;
  try {
    data = JSON.parse(root.dataset.msg);
  } catch {
    return;
  }
  const $ = (s) => root.querySelector(s);
  const pickT = $('[data-msg-template]');
  const pickD = $('[data-msg-deal]');
  const subject = $('#msg-subject');
  const body = $('#msg-body');
  const mail = $('[data-msg-mail]');
  const missing = $('[data-msg-missing]');

  function values() {
    const d = data.deals.find((x) => String(x.id) === pickD.value) || null;
    return {
      first_name: data.contact.first_name,
      contact_name: data.contact.name,
      artist: (d && d.artist) || data.contact.covers || '',
      date: d ? d.date : '',
      venue: d ? d.venue : '',
      city: (d && d.city) || data.contact.city || data.city,
      capacity: d ? d.capacity : '',
      offer: d ? d.offer : '',
      my_name: data.me.name,
      my_org: data.me.org,
    };
  }
  // A word with no value stays visible as [artist], so it's obvious what to fill in before sending.
  function fill(text, v, gaps) {
    return text.replace(/\{([a-z_]+)\}/g, (all, k) => {
      if (!(k in v)) return all;
      if (v[k]) return v[k];
      gaps.add(k);
      return `[${k.replace('_', ' ')}]`;
    });
  }
  function draw() {
    const t = data.templates.find((x) => String(x.id) === pickT.value) || data.templates[0];
    if (!t) return;
    const v = values();
    const gaps = new Set();
    subject.value = fill(t.subject, v, gaps);
    body.value = fill(t.body, v, gaps);
    missing.hidden = gaps.size === 0;
    missing.textContent = gaps.size ? `Fill in before sending: ${[...gaps].map((k) => k.replace('_', ' ')).join(', ')}.` : '';
    if (mail) mail.href = `mailto:${encodeURIComponent(data.contact.email)}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(body.value)}`;
  }
  // Edits in the boxes go into the Email link too.
  const relink = () => {
    if (mail) mail.href = `mailto:${encodeURIComponent(data.contact.email)}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(body.value)}`;
  };
  pickT.addEventListener('change', draw);
  pickD.addEventListener('change', draw);
  subject.addEventListener('input', relink);
  body.addEventListener('input', relink);
  draw();
}

const run = () => document.querySelectorAll('[data-msg]').forEach(start);
run();
// The page can be redrawn after a save without a reload.
new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
