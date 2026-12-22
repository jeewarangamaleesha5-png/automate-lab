'use strict';
(() => {
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const isSinhala = () => root.lang === 'si';
  const words = (en,si) => isSinhala() ? si : en;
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
    image.alt = words(tab.dataset.altEn, tab.dataset.altSi);
    byId('screen-link').href = tab.dataset.src;
    byId('screen-link').setAttribute('aria-label', words('Open full-size screenshot: ', 'සම්පූර්ණ screenshot එක බලන්න: ') + image.alt);
    byId('screen-panel').setAttribute('aria-labelledby', tab.id);
    byId('screen-caption').textContent = words(tab.dataset.captionEn, tab.dataset.captionSi);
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

  function setLanguage(lang) {
    root.lang = lang === 'si' ? 'si' : 'en';
    byId('language-target').textContent = words('සිංහල','English');
    byId('language').setAttribute('aria-label', words('සිංහලෙන් බලන්න','View in English'));
    byId('language').setAttribute('aria-pressed', String(isSinhala()));
    byId('review-body').placeholder = words('What did you build or test?', 'ඔයා හදපු හෝ පරීක්ෂා කරපු දේ මොකක්ද?');
    menu.setAttribute('aria-label', words('Menu','මෙනුව'));
    byId('supply').setAttribute('aria-label',words('Supply voltage','සැපයුම් වෝල්ටීයතාව'));
    byId('r2').setAttribute('aria-label',words('Load resistance R2','R2 ප්‍රතිරෝධය'));
    closeMenu(); switchTab(active);
    try { localStorage.setItem('automate-lab.site.lang',root.lang); } catch { /* Optional preference only. */ }
    document.dispatchEvent(new Event('site:language'));
  }
  let remembered = 'en';
  try { remembered = localStorage.getItem('automate-lab.site.lang') || 'en'; } catch {}
  setLanguage(remembered);
  byId('language').addEventListener('click', () => setLanguage(isSinhala() ? 'en' : 'si'));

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
      label.textContent = words('Copied','Copy කළා');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(byId('sha-value'));
      const selected = getSelection();
      selected.removeAllRanges(); selected.addRange(range);
      label.textContent = words('Selected','තෝරාගත්තා');
    }
    setTimeout(() => { label.textContent = 'Copy'; },2000);
  });
})();
