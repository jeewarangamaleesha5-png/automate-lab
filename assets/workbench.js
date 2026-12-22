'use strict';
(() => {
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const tabs = Array.from(document.querySelectorAll('[data-mode]'));
  const image = byId('workspace-image');
  let active = 0;
  root.classList.add('js');

  function switchTab(index, focus = false) {
    active = (index + tabs.length) % tabs.length;
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected', String(i === active));
      tab.tabIndex = i === active ? 0 : -1;
    });
    const tab = tabs[active];
    image.src = tab.dataset.src;
    image.alt = tab.dataset.alt;
    byId('screen-link').href = tab.dataset.src;
    byId('screen-link').setAttribute('aria-label', 'Open full-size screenshot: ' + image.alt);
    byId('screen-panel').setAttribute('aria-labelledby', tab.id);
    byId('screen-caption').textContent = tab.dataset.caption;
    byId('frame-num').textContent = String(active+1).padStart(2,'0') + ' / ' + String(tabs.length).padStart(2,'0');
    if (focus) tab.focus({preventScroll:true});
  }
  tabs.forEach((tab,i) => {
    tab.addEventListener('click', () => switchTab(i));
    tab.addEventListener('keydown', event => {
      const next = {ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:tabs.length-1}[event.key];
      if (next !== undefined) { event.preventDefault(); switchTab(next,true); }
    });
  });
  document.querySelectorAll('[data-tour]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      switchTab(tabs.findIndex(tab => tab.dataset.mode === link.dataset.tour), true);
      byId('workbench-preview').scrollIntoView({block:'center'});
    });
  });

  const menu = byId('menu-button');
  function closeMenu() {
    byId('site-nav').classList.remove('open');
    menu.setAttribute('aria-expanded','false');
  }
  menu.addEventListener('click', () => {
    const open = byId('site-nav').classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  });
  byId('site-nav').addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { closeMenu(); menu.focus(); }
  });
  document.addEventListener('pointerdown',event => {
    if (!event.target.closest('.masthead')) closeMenu();
  });
  matchMedia('(min-width:1001px)').addEventListener('change', closeMenu);

  root.lang = 'en';
  switchTab(0);

  const supply = byId('supply');
  const resistor = byId('r2');
  function calculate() {
    const volts = Number(supply.value);
    const kohms = Number(resistor.value);
    const ideal = volts * kohms / (10 + kohms);
    byId('supply-val').textContent = volts + ' V';
    byId('r2-val').textContent = kohms + ' kΩ';
    byId('divider-v').textContent = ideal.toFixed(3) + ' V';
    supply.setAttribute('aria-valuetext', volts + ' V');
    resistor.setAttribute('aria-valuetext', kohms + ' kΩ');
  }
  supply.disabled = false; resistor.disabled = false;
  supply.addEventListener('input',calculate); resistor.addEventListener('input',calculate);
  byId('divider-reset').addEventListener('click', () => { supply.value = '12'; resistor.value = '4.7'; calculate(); });
  calculate();
  byId('copy-hash').addEventListener('click', async () => {
    const label = byId('copy-label');
    try {
      await navigator.clipboard.writeText(byId('sha-value').textContent.trim());
      label.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(byId('sha-value'));
      const selected = getSelection();
      selected.removeAllRanges(); selected.addRange(range);
      label.textContent = 'Selected';
    }
    setTimeout(() => { label.textContent = 'Copy'; },2000);
  });
})();

// Full-size images are still ordinary links when scripting or dialogs are unavailable.
(() => {
  const dialog = document.getElementById('gallery-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const links = Array.from(document.querySelectorAll('#screenshots [data-gallery-image]'));
  if (!links.length) return;
  const image = document.getElementById('gallery-full');
  const close = document.getElementById('gallery-close');
  let index = 0;
  let opener = null;
  function display(i) {
    index = (i + links.length) % links.length;
    const link = links[index];
    const title = link.dataset.title || link.textContent.trim();
    image.src = link.href;
    image.alt = link.querySelector('img').alt || title;
    document.getElementById('gallery-counter').textContent = `${index + 1} / ${links.length}`;
    document.getElementById('gallery-title').textContent = title;
    document.getElementById('gallery-description').textContent = link.dataset.caption || 'Screenshot from the Automate Lab workspace.';
    document.getElementById('gallery-original').href = link.href;
  }
  links.forEach((link,i) => link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    opener = link;
    display(i);
    dialog.showModal();
    document.documentElement.classList.add('viewing-shot');
    close.focus({preventScroll:true});
  }));
  close.addEventListener('click', () => dialog.close());
  document.getElementById('gallery-prev').addEventListener('click', () => display(index - 1));
  document.getElementById('gallery-next').addEventListener('click', () => display(index + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      display(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('viewing-shot');
    opener?.focus({preventScroll:true});
  });
})();

// Filter the publicly listed component names. Search stays in this browser.
(() => {
  const field = document.getElementById('part-filter');
  const clear = document.getElementById('clear-part-filter');
  const result = document.getElementById('part-result');
  const families = Array.from(document.querySelectorAll('#part-families [data-family]'));
  if (!field || !clear || !result || !families.length) return;
  const previous = new Map();
  let filtering = false;
  const normal = value => value.toLowerCase().replace(/[-_/]/g, ' ').replace(/\s+/g, ' ').trim();
  function filterParts() {
    const words = normal(field.value).split(' ').filter(Boolean);
    if (words.length && !filtering) {
      families.forEach(family => previous.set(family, family.open));
    }
    let matches = 0;
    let groups = 0;
    for (const family of families) {
      let count = 0;
      for (const item of family.querySelectorAll('li')) {
        const keywords = normal(family.dataset.family + ' ' + item.textContent);
        item.hidden = !words.every(word => keywords.includes(word));
        if (!item.hidden) count++;
      }
      family.hidden = count === 0;
      family.querySelector('summary small').textContent = String(count);
      if (words.length) family.open = count > 0;
      else if (filtering) family.open = previous.get(family) || false;
      matches += count;
      if (count) groups++;
    }
    filtering = words.length > 0;
    result.textContent = matches ? `${matches} component${matches === 1 ? '' : 's'} · ${groups} ${groups === 1 ? 'category' : 'categories'}` : 'No components match this search.';
  }
  field.addEventListener('input', filterParts);
  clear.addEventListener('click', () => {
    field.value = '';
    filterParts();
    field.focus();
  });
})();
