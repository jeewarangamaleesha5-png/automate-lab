// Read public release metadata and owner-published snapshots. No write credentials in the browser.
'use strict';
(() => {
  const site = {"repo": "jeewarangamaleesha5-png/automate-lab", "version": "1.6.0", "total": 3, "featured": 1, "verifiedAt": "2026-12-22T15:30:40Z", "marker": "<!-- automate-lab-review:v1 -->"};
  const byId = id => document.getElementById(id);
  const githubHome = 'https://github.com/' + site.repo;
  const api = 'https://api.github.com/repos/' + site.repo;
  const text = (en, si) => document.documentElement.lang === 'si' ? si : en;
  const ttl = 15 * 60 * 1000;
  const cacheKey = 'automatelab.downloads.v2.' + site.version;
  let counts = { total:site.total, featured:site.featured, at:site.verifiedAt, status:'snapshot' };
  let reviews = null;
  let feedError = false;
  let selected = 0;
  let preview = 0;

  function element(tag, value, cls) {
    const item = document.createElement(tag);
    if (value !== undefined) item.textContent = value;
    if (cls) item.className = cls;
    return item;
  }
  const natural = n => Number.isSafeInteger(n) && n >= 0;
  async function readJSON(url, cache) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, {
        signal:controller.signal, credentials:'omit', referrerPolicy:'no-referrer',
        cache, headers:{Accept:'application/json'},
      });
      if (!response.ok) throw new Error('Data is unavailable');
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }
  function loadCache() {
    try {
      const c = JSON.parse(sessionStorage.getItem(cacheKey));
      const ts = Date.parse(c?.at);
      if (!c || !Number.isFinite(ts) || ts > Date.now() || !natural(c.total) || !natural(c.featured) || c.total < c.featured) return false;
      if (ts <= Date.parse(site.verifiedAt)) return false;
      counts = {...c, status:'cached'};
      return Date.now() - ts < ttl;
    } catch { return false; }
  }
  async function loadCounts() {
    const fresh = loadCache();
    renderCounts();
    if (fresh) return;
    try {
      let total = 0, featured = 0, found = false;
      for (let n = 1; n <= 50; n++) {
        const rows = await readJSON(`${api}/releases?per_page=100&page=${n}`, 'default');
        if (!Array.isArray(rows)) throw new Error('Invalid release data');
        for (const r of rows) {
          if (r.draft || r.prerelease) continue;
          if (!Array.isArray(r.assets)) throw new Error('Invalid release data');
          for (const a of r.assets) {
            if (a.state !== 'uploaded' || !/^Automate-Lab-Setup-[\d.]+\.exe$/i.test(a.name)) continue;
            if (!natural(a.download_count)) throw new Error('Invalid download count');
            total += a.download_count;
            if (r.tag_name === 'v' + site.version && a.name === `Automate-Lab-Setup-${site.version}.exe`) {
              featured += a.download_count;
              found = true;
            }
          }
        }
        if (rows.length < 100) break;
        if (n === 50) throw new Error('Incomplete list');
      }
      if (!found || !natural(total) || !natural(featured)) throw new Error('Featured release not found');
      counts = {total, featured, at:new Date().toISOString(), status:'live'};
      try { sessionStorage.setItem(cacheKey, JSON.stringify(counts)); } catch { /* optional */ }
    } catch {
      counts.status = 'unavailable';
    }
    renderCounts();
  }
  function renderCounts() {
    const nf = new Intl.NumberFormat('en-US');
    byId('dl-total').textContent = nf.format(counts.total);
    byId('dl-current').textContent = nf.format(counts.featured);
    const when = new Date(counts.at).toISOString().slice(0,16).replace('T',' ') + ' UTC';
    const prefix = counts.status === 'unavailable'
      ? text('Live count unavailable. Last verified: ', 'දැනට live ගණන ගන්න බැහැ. තහවුරු කළ අවසන් අගය: ')
      : text('Checked: ', 'පරීක්ෂා කළේ: ');
    byId('dl-status').textContent = text('GitHub installer downloads, not unique users. ', 'GitHub installer downloads ගණනයි; මෙය වෙන වෙනම users ගණන නොවේ. ') + prefix + when + '.';
  }
  function cleanRecord(r) {
    return r && Number.isSafeInteger(r.issue) && r.issue > 0 && Number.isSafeInteger(r.authorId) && r.authorId > 0 &&
      typeof r.author === 'string' && /^[A-Za-z0-9-]{1,39}$/.test(r.author) &&
      Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 5 &&
      typeof r.comment === 'string' && r.comment.trim().length >= 5 && r.comment.length <= 500 &&
      typeof r.version === 'string' && /^\d+\.\d+\.\d+$/.test(r.version) && Number.isFinite(Date.parse(r.approvedAt));
  }
  async function loadReviews() {
    try {
      const data = await readJSON('community/reviews.json','no-cache');
      if (data.schema !== 1 || !Array.isArray(data.reviews) || !data.reviews.every(cleanRecord)) throw new Error('Invalid feed');
      const unique = new Map();
      const sorted = [...data.reviews].sort((a,b) => Date.parse(b.approvedAt)-Date.parse(a.approvedAt));
      for (const item of sorted) if (!unique.has(item.authorId)) unique.set(item.authorId, item);
      reviews = [...unique.values()];
      feedError = false;
    } catch { feedError = true; }
    renderReviews();
  }
  function renderReviews() {
    const feed = byId('review-feed');
    const mean = byId('review-mean');
    const amount = byId('review-amount');
    if (reviews === null) {
      mean.textContent = '—';
      amount.textContent = text('Approved reviews', 'අනුමත reviews');
      feed.replaceChildren(element('p',feedError ? text('Reviews are temporarily unavailable.', 'දැනට reviews ලබාගත නොහැක.') : text('Loading approved reviews…','අනුමත reviews ලබාගනිමින්…')));
      return;
    }
    const count = reviews.length;
    mean.textContent = count ? (reviews.reduce((sum,r) => sum+r.stars,0) / count).toFixed(1) + ' / 5' : '—';
    amount.textContent = text(`${count} approved review${count === 1 ? '' : 's'}`, `අනුමත reviews: ${count}`);
    feed.replaceChildren();
    if (!count) {
      const empty = element('div', undefined,'empty-review');
      const stars = element('span','☆☆☆☆☆','outline-stars');
      stars.setAttribute('aria-hidden','true');
      empty.append(stars, element('strong',text('No reviews yet.', 'තවම අනුමත reviews නැහැ.')), element('p',text('Be the first to share a build, a lesson or something we can improve.', 'ඔයා හදපු දෙයක්, ඉගෙනගත්ත දෙයක් හෝ වැඩිදියුණු කරන්න ඕන තැනක් ගැන ලියන්න.')));
      feed.append(empty);
      return;
    }
    for (const r of reviews) {
      const article = element('article',undefined,'review-item');
      const heading = element('header');
      const source = element('a','@' + r.author);
      source.href = `${githubHome}/issues/${r.issue}`;
      source.target = '_blank'; source.rel = 'noopener noreferrer';
      const stars = element('span','★'.repeat(r.stars)+'☆'.repeat(5-r.stars),'review-stars');
      stars.setAttribute('aria-label',text(`${r.stars} out of five stars`,`තරු 5න් ${r.stars}`));
      heading.append(source,stars);
      article.append(heading,element('p',r.comment),element('small','v'+r.version+' · '+r.approvedAt.slice(0,10)));
      feed.append(article);
    }
  }

  const form = byId('review-form');
  const note = byId('review-body');
  const stars = Array.from(document.querySelectorAll('input[name="stars"]'));
  const labels = Array.from(document.querySelectorAll('[data-star]'));
  function renderForm() {
    selected = Number(stars.find(s => s.checked)?.value || 0);
    for (const label of labels) label.classList.toggle('is-filled', Number(label.dataset.star) <= (preview||selected));
    byId('rating-text').textContent = selected ? text(`${selected} of 5 stars`, `තරු 5න් ${selected}`) : text('Choose 1–5 stars', 'තරු 1–5ක් තෝරන්න');
    byId('chars').textContent = note.value.length + ' / 500';
  }
  for (const radio of stars) radio.addEventListener('change', () => { preview=0; renderForm(); });
  for (const label of labels) label.addEventListener('pointerenter', () => { preview=Number(label.dataset.star); renderForm(); });
  byId('star-picker').addEventListener('pointerleave', () => { preview=0; renderForm(); });
  note.addEventListener('input', () => { note.setCustomValidity(''); renderForm(); });
  function cleanComment(value) { return value.normalize('NFC').replace(/\r\n?/g,'\n').trim(); }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const comment = cleanComment(note.value);
    if (!selected || comment.length < 5 || comment.length > 500) {
      if (comment.length < 5 || comment.length > 500) note.setCustomValidity(text('Write a comment of 5 to 500 characters.', 'අකුරු 5ත් 500ත් අතර අදහසක් ලියන්න.'));
      form.reportValidity(); return;
    }
    const link = new URL(githubHome + '/issues/new');
    link.searchParams.set('template','website-review.md');
    link.searchParams.set('title', `[Review] ${selected}/5 · Automate Lab ${site.version}`);
    link.searchParams.set('body', `${site.marker}\nRating: ${selected}/5\nVersion: ${site.version}\n\nComment:\n${comment}`);
    const status = byId('review-submit-status');
    const follow = element('a',text('Open your review on GitHub','GitHub එකේ review එක විවෘත කරන්න'));
    follow.href=link.href; follow.target='_blank'; follow.rel='noopener noreferrer';
    status.replaceChildren(document.createTextNode(text('Finish with Create on GitHub. Nothing is submitted yet. ', 'GitHub එකේ Create ඔබා අවසන් කරන්න. තවම submit වී නැහැ. ')), follow);
    window.open(link.href,'_blank','noopener,noreferrer');
  });
  document.addEventListener('site:language', () => {
    renderCounts(); renderReviews(); renderForm();
    byId('review-submit-status').replaceChildren();
  });
  renderForm();
  void loadCounts();
  void loadReviews();
})();
