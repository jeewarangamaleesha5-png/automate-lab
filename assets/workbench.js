'use strict';
const byId = id => document.getElementById(id);
document.documentElement.classList.add('js');

// ---------- The small bench in the page header ----------
// Supply – switch – 100 Ω – lamp, measured by a multimeter. Every figure is worked out from Ohm's law.
(() => {
  const figure = byId('bench');
  if (!figure) return;
  const svg = figure.querySelector('svg');
  const SERIES = 100, LAMP = 240, INPUT = 10e6, SHUNT = 1, FREQUENCY = 50;
  const state = {closed:true, source:'DC', volts:12, mode:'Vdc', hold:false};
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 620px)');

  // Voltmeter and lamp are in parallel; the milliammeter adds its shunt in series.
  function solve() {
    const across = ['mA','Ohm'].includes(state.mode) ? LAMP : LAMP*INPUT/(LAMP+INPUT);
    const amps = state.closed ? state.volts/(SERIES+across+(state.mode === 'mA' ? SHUNT : 0)) : 0;
    return {amps, lamp:amps*across};
  }
  // 6000-count display: the lowest range that holds the value.
  function figureOf(value, unit) {
    if (unit === 'V' && value > 0 && value < 0.6) return [(value*1000).toFixed(1),'mV'];
    const places = value <= 6 ? 3 : value <= 60 ? 2 : 1;
    return [value.toFixed(places), unit];
  }
  function measure() {
    const {amps, lamp} = solve(), ac = state.source === 'AC', supply = `${state.volts} V`;
    const open = 'S1 is open, so no current flows.';
    switch (state.mode) {
      case 'Vdc': return ac
        ? {show:['0.000','V'], flag:'DC', note:state.closed ? 'The average of a sine wave is zero. Turn the dial to AC volts.' : open}
        : {show:figureOf(lamp,'V'), flag:'DC', note:state.closed ? `The lamp takes 240 of the 340 Ω, so it gets 240/340 of ${supply}.` : open};
      case 'Vac': return ac
        ? {show:figureOf(lamp,'V'), flag:'AC', note:state.closed ? 'RMS over whole cycles. That is why the digits stand still at 50 Hz.' : open}
        : {show:['0.000','V'], flag:'AC', note:state.closed ? 'A battery has no alternating part. Turn the dial to DC volts.' : open};
      case 'Hz': return ac && state.closed
        ? {show:[FREQUENCY.toFixed(2),'Hz'], flag:'AC', note:'The meter counts whole cycles of the supply.'}
        : {show:['0.000','Hz'], flag:'', note:state.closed ? 'There is no AC signal to count.' : open};
      case 'Ohm': return state.closed
        ? {show:['LIVE',''], flag:'', note:'The circuit is live. Open S1 before you measure resistance.'}
        : {show:[LAMP.toFixed(1),'Ω'], flag:'', note:'With the supply cut off, the meter reads the lamp on its own.'};
      case 'mA': return {show:figureOf(amps*1000,'mA'), flag:state.source, note:state.closed ? `In series now: ${supply} ÷ 341 Ω, with 1 Ω inside the meter.` : open};
      default: return {show:['',''], flag:'', note:'The meter is off. The circuit does not mind.'};
    }
  }

  // Seven-segment digits
  const SHAPES = {a:'M5 1H25L21 6H9Z',b:'M27 3V26L23 22V8Z',c:'M27 30V53L23 48V34Z',d:'M5 55H25L21 50H9Z',e:'M3 30V53L7 48V34Z',f:'M3 3V26L7 22V8Z',g:'M5 28L9 25H21L25 28L21 31H9Z'};
  const GLYPHS = {0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg',L:'def',I:'ef',V:'bcdef',E:'adefg'};
  let painted = '';
  function paint({show:[digits,unit],flag}) {
    const key = [digits,unit,flag,state.hold,state.mode].join('|');
    if (key === painted) return;
    painted = key;
    const cells = [];
    for (const c of digits) if (c === '.') cells.at(-1).dot = true; else cells.push({c});
    byId('digits').innerHTML = cells.map(({c,dot},i) => `<g transform="translate(${158-(cells.length-i)*26.5} 0) scale(.78) skewX(-4)">${Object.entries(SHAPES).map(([s,d]) => `<path d="${d}" opacity="${GLYPHS[c].includes(s) ? 1 : 0.06}"/>`).join('')}<circle cx="31.5" cy="53" r="3" opacity="${dot ? 1 : 0.06}"/></g>`).join('');
    byId('unit').textContent = unit;
    byId('flags').textContent = [flag, state.mode === 'OFF' ? '' : 'AUTO', state.hold ? 'HOLD' : ''].filter(Boolean).join('   ');
    const full = [6,60,600].find(r => Number(digits) <= r) || 600, on = Number(digits) > 0 ? Math.round(Number(digits)/full*30) : 0;
    byId('bar').setAttribute('width', String(on*6));
    byId('meter-text').textContent = `${digits} ${unit}`.trim() || 'off';
  }

  // Test leads: two joined curves each, eased from one position to the next.
  const mix = (a,b) => (a+b)/2;
  function halves([x0,y0,x1,y1,x2,y2,x3,y3]) {
    const ax = mix(x0,x1), ay = mix(y0,y1), bx = mix(x1,x2), by = mix(y1,y2), cx = mix(x2,x3), cy = mix(y2,y3), dx = mix(ax,bx), dy = mix(ay,by), ex = mix(bx,cx), ey = mix(by,cy);
    return [x0,y0,ax,ay,dx,dy,mix(dx,ex),mix(dy,ey),ex,ey,cx,cy,x3,y3];
  }
  const WIDE = {view:'0 0 760 600', sheet:[760,440], circuit:'translate(44 78)', meter:'translate(508 22)',
    V:{red:halves([684,474,690,650,486,640,430,140]), black:halves([625,474,625,590,470,600,430,300])},
    A:{red:halves([566,474,470,440,262,440,258,368]), black:halves([625,474,600,540,198,470,194,368])}};
  const TALL = {view:'0 0 400 866', sheet:[400,322], circuit:'translate(40 62) scale(.8)', meter:'translate(100 352) scale(.86)',
    V:{red:halves([251,741,251,912,430,870,350,112]), black:halves([201,741,201,912,412,910,350,240])},
    A:{red:[150,741,150,872,62,872,62,632,62,342,120,336,211,298], black:[201,741,201,912,40,912,40,652,40,342,84,334,160,298]}};
  let layout = narrow.matches ? TALL : WIDE, leads = null, goal = null;
  const wanted = () => layout[state.mode === 'mA' ? 'A' : 'V'];
  function drawLeads() {
    for (const colour of ['red','black']) {
      const p = leads[colour];
      const d = `M${p[0]} ${p[1]}C${p.slice(2,8).join(' ')}C${p.slice(8).join(' ')}`;
      byId('lead-'+colour).setAttribute('d', d); byId('lead-'+colour+'-edge').setAttribute('d', d);
      byId('plug-'+colour).setAttribute('transform', `translate(${p[0]} ${p[1]})`);
      const angle = Math.atan2(p[13]-p[11], p[12]-p[10])*180/Math.PI;
      byId('tip-'+colour).setAttribute('transform', `translate(${p[12]} ${p[13]}) rotate(${angle})`);
    }
  }
  function place() {
    layout = narrow.matches ? TALL : WIDE;
    svg.setAttribute('viewBox', layout.view);
    byId('sheet').setAttribute('width', layout.sheet[0]); byId('sheet').setAttribute('height', layout.sheet[1]);
    byId('sheet-dots').setAttribute('width', layout.sheet[0]); byId('sheet-dots').setAttribute('height', layout.sheet[1]);
    byId('circuit').setAttribute('transform', layout.circuit); byId('dmm').setAttribute('transform', layout.meter);
    goal = wanted(); leads = structuredClone(goal); drawLeads();
  }

  const loop = byId('loop'), length = loop.getTotalLength(), dots = byId('dots'), COUNT = 34;
  dots.innerHTML = Array.from({length:COUNT}, () => '<circle r="3.4"/>').join('');
  const circles = Array.from(dots.children);
  function moveDots(offset) {
    circles.forEach((dot,i) => {
      const at = (((i/COUNT)*length+offset)%length+length)%length, p = loop.getPointAtLength(at);
      dot.setAttribute('cx', p.x.toFixed(1)); dot.setAttribute('cy', p.y.toFixed(1));
      dot.style.visibility = state.mode === 'mA' && p.y > 270 && p.x > 146 && p.x < 218 ? 'hidden' : '';
    });
  }

  const ANGLES = {OFF:-125,Vdc:-75,Vac:-25,Hz:25,Ohm:75,mA:125};
  function update() {
    const {amps} = solve(), watts = amps*amps*LAMP;
    figure.classList.toggle('live', state.closed);
    byId('lever').style.transform = `rotate(${state.closed ? 0 : -27}deg)`;
    byId('switch').setAttribute('aria-checked', String(state.closed));
    byId('glow').setAttribute('opacity', String(Math.min(1, Math.sqrt(watts/1.2)).toFixed(3)));
    byId('filament').setAttribute('stroke', watts > 0.005 ? '#ffd75a' : '#dbe5ee');
    dots.style.display = amps ? '' : 'none';
    byId('dc-source').style.display = state.source === 'DC' ? '' : 'none'; byId('ac-source').style.display = state.source === 'AC' ? '' : 'none';
    byId('source-value').textContent = `${state.volts} V ${state.source}`;
    byId('supply-value').textContent = `${state.volts} V`;
    byId('supply').setAttribute('aria-valuetext', `${state.volts} volts ${state.source}`);
    byId('jumper').style.display = state.mode === 'mA' ? 'none' : '';
    byId('knob').style.transform = `rotate(${ANGLES[state.mode]}deg)`;
    for (const item of figure.querySelectorAll('[data-dial]')) {
      const on = item.dataset.dial === state.mode;
      item.setAttribute('aria-checked', String(on)); item.setAttribute('tabindex', on ? '0' : '-1');
    }
    byId('hold').setAttribute('aria-pressed', String(state.hold)); byId('hold').querySelector('rect').setAttribute('fill', state.hold ? '#f2b719' : '#42515f'); byId('hold').querySelector('text').setAttribute('fill', state.hold ? '#1b1708' : '#edf2f6');
    goal = wanted();
    if (still.matches) {leads = structuredClone(goal); drawLeads(); if (!state.hold) paint(measure());}
    byId('bench-note').textContent = state.hold ? 'HOLD keeps the last reading while the circuit changes.' : measure().note;
  }

  // The display is refreshed about three times a second, as on a hand-held meter.
  let visible = true, last = 0, lastReading = 0, offset = 0, phase = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) {last = now; return;}
    const dt = Math.min(0.05, (now-last)/1000); last = now;
    if (now-lastReading > 330) {lastReading = now; if (!state.hold) paint(measure());}
    if (still.matches) return;
    const {amps} = solve();
    if (amps) {
      const speed = 26+110*Math.min(1, amps/0.07);
      if (state.source === 'DC') {offset += speed*dt; moveDots(offset);} else {phase += dt*2*Math.PI*0.8; moveDots(offset+speed*0.16*Math.sin(phase));}
    }
    let moved = false;
    for (const colour of ['red','black']) leads[colour] = leads[colour].map((v,i) => {const gap = goal[colour][i]-v; if (Math.abs(gap) < 0.3) return goal[colour][i]; moved = true; return v+gap*(1-Math.exp(-dt*11));});
    if (moved) drawLeads();
  }

  function toggleSwitch() {state.closed = !state.closed; byId('switch-hint')?.remove(); update();}
  byId('switch').addEventListener('click', toggleSwitch);
  byId('switch').addEventListener('keydown', event => {if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); toggleSwitch();}});
  const dial = Array.from(figure.querySelectorAll('[data-dial]'));
  function turn(item, focus) {state.mode = item.dataset.dial; if (state.mode === 'OFF') state.hold = false; update(); if (focus) item.focus();}
  dial.forEach((item,i) => {
    item.addEventListener('click', () => turn(item));
    item.addEventListener('keydown', event => {
      const step = {ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key];
      if (step) {event.preventDefault(); turn(dial[(i+step+dial.length)%dial.length], true);}
      if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); turn(item);}
    });
  });
  const hold = () => {if (state.mode === 'OFF') return; state.hold = !state.hold; painted = ''; const text = byId('flags').textContent; byId('flags').textContent = state.hold ? text+'   HOLD' : text; update();};
  byId('hold').addEventListener('click', hold);
  byId('hold').addEventListener('keydown', event => {if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); hold();}});
  byId('supply').addEventListener('input', event => {state.volts = Number(event.target.value); update();});
  for (const radio of figure.querySelectorAll('input[name="source"]')) radio.addEventListener('change', () => {if (radio.checked) {state.source = radio.value; update();}});
  narrow.addEventListener('change', place); still.addEventListener('change', update);
  new IntersectionObserver(([entry]) => {visible = entry.isIntersecting;}).observe(figure);
  place(); moveDots(0); update(); paint(measure()); requestAnimationFrame(frame);
})();

// ---------- Menu and checksum ----------
(() => {
  const menu = byId('menu-button'), nav = byId('site-nav');
  if (menu && nav) {
    const close = () => {nav.classList.remove('open'); menu.setAttribute('aria-expanded','false');};
    menu.addEventListener('click', () => menu.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
    nav.addEventListener('click', event => {if (event.target.closest('a')) close();});
    document.addEventListener('keydown', event => {if (event.key === 'Escape' && nav.classList.contains('open')) {close(); menu.focus();}});
    document.addEventListener('pointerdown', event => {if (!event.target.closest('.masthead')) close();});
    matchMedia('(min-width:1121px)').addEventListener('change', close);
  }
  byId('copy-hash')?.addEventListener('click', async () => {
    const label = byId('copy-label');
    try {
      await navigator.clipboard.writeText(byId('sha-value').textContent.trim());
      label.textContent = 'Copied';
    } catch {
      const range = document.createRange(), selected = getSelection();
      range.selectNodeContents(byId('sha-value')); selected.removeAllRanges(); selected.addRange(range);
      label.textContent = 'Selected';
    }
    setTimeout(() => {label.textContent = 'Copy';}, 2000);
  });
})();

// ---------- Full-size screenshots. Without scripting they stay ordinary links. ----------
(() => {
  const dialog = byId('gallery-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const links = Array.from(document.querySelectorAll('[data-gallery-image]'));
  if (!links.length) return;
  const image = byId('gallery-full'), close = byId('gallery-close');
  let index = 0, opener = null;
  function display(i) {
    index = (i+links.length)%links.length;
    const link = links[index];
    image.src = link.href; image.alt = link.querySelector('img')?.alt || link.dataset.title || '';
    byId('gallery-title').textContent = link.dataset.title;
    byId('gallery-description').textContent = link.dataset.caption;
    byId('gallery-counter').textContent = `${index+1} of ${links.length}`;
    byId('gallery-original').href = link.href;
  }
  links.forEach((link,i) => link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    event.preventDefault(); opener = link; display(i); dialog.showModal();
    document.documentElement.classList.add('viewing-shot'); close.focus({preventScroll:true});
  }));
  close.addEventListener('click', () => dialog.close());
  byId('gallery-prev').addEventListener('click', () => display(index-1));
  byId('gallery-next').addEventListener('click', () => display(index+1));
  dialog.addEventListener('keydown', event => {
    const step = {ArrowRight:1,ArrowLeft:-1}[event.key];
    if (step) {event.preventDefault(); display(index+step);}
  });
  dialog.addEventListener('click', event => {if (event.target === dialog) dialog.close();});
  dialog.addEventListener('close', () => {document.documentElement.classList.remove('viewing-shot'); opener?.focus({preventScroll:true});});
})();

// ---------- Part index. The search stays in this browser. ----------
(() => {
  const input = byId('part-filter');
  if (!input) return;
  const families = Array.from(document.querySelectorAll('.family')), libraries = Array.from(document.querySelectorAll('.library'));
  const items = families.flatMap(family => Array.from(family.querySelectorAll('li')).map(li => ({li, family, text:`${li.textContent} ${li.dataset.also || ''} ${family.dataset.family}`.toLowerCase()})));
  const total = items.length, result = byId('part-result'), rest = result.textContent;
  function filter() {
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let found = 0;
    for (const item of items) {const hit = words.every(w => item.text.includes(w)); item.li.hidden = !hit; if (hit) found++;}
    for (const family of families) {const some = !!family.querySelector('li:not([hidden])'); family.hidden = !some; family.open = !!words.length && some;}
    for (const library of libraries) library.hidden = !library.querySelector('.family:not([hidden])');
    result.textContent = !words.length ? rest : found ? `${found} of ${total} parts match.` : 'No part has that name. Try a shorter word, such as “relay”.';
  }
  input.addEventListener('input', filter);
  byId('clear-part-filter').addEventListener('click', () => {input.value = ''; filter(); input.focus();});
})();

// ---------- What is free and what is sold. The owner decides it on his page; without an answer the page stays as it is. ----------
(async () => {
  const parts = document.querySelectorAll('[data-when]'), place = 'projects/automate-lab-7a6b2/databases/(default)/documents';
  if (!parts.length) return;
  // Until then every lab is free for everybody with an account, unless the owner has decided otherwise.
  let until = Date.parse('2027-12-31T23:59:59+05:30');
  try {
    const response = await fetch(`https://firestore.googleapis.com/v1/${place}:batchGet`, {
      method:'POST', credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({documents:[place + '/config/public'], mask:{fieldPaths:['price','period','mode','open']}}),
    });
    const fields = (await response.json())[0].found?.fields || {}, word = name => fields[name]?.stringValue?.trim() || '', price = word('price'), period = word('period'), mode = word('mode');
    try { until = Math.max(until, JSON.parse(atob(word('open').split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).until || Infinity); } catch { /* no other time is set */ }
    const now = mode === 'sale' && price ? 'sale' : !['sale','closed'].includes(mode) && Date.now() < until ? 'free' : 'soon';
    for (const part of parts) part.hidden = !part.dataset.when.split(' ').includes(now);
    const button = byId('plan-button');
    if (now !== 'sale' || !button) return;
    for (const [id, text] of [['plan-price', `${price} ${period}`.trim()], ['plan-amount', price], ['plan-period', period]]) if (byId(id)) byId(id).textContent = text;
    const link = document.createElement('a');
    link.className = 'btn ' + (button.dataset.style || 'dark-btn'); link.href = 'account.html?full'; link.textContent = 'Get the full licence';
    button.replaceWith(link);
  } catch { /* the page stays as it is */ }
})();
