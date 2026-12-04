{
  const REGIONS = {
    AT: ['Burgenland', 'Kärnten', 'Niederösterreich', 'Oberösterreich', 'Salzburg', 'Steiermark', 'Tirol', 'Vorarlberg', 'Wien'],
    DE: ['Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern', 'Niedersachsen',
      'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen', 'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen'],
  };
  const LABEL = { 3: 'Wahrscheinlich', 2: 'Möglich', 1: 'Eher nicht' };
  const STAMP = { 3: 'Gute Chancen', 2: 'Prüfen lohnt sich', 1: 'Eher kein Anspruch' };
  const KEY = 'foerdercheck-v1';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f = $('#f');
  const fmtMonth = s => { if (!s) return 'unbekannt'; const [y, m] = s.split('-'); return `${['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'][+m - 1]} ${y}`; };

  let state = { form: {}, kidAges: [], selected: [], answers: {}, step: 1 };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* ohne Speicher weiter */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { } };

  // ---------- Formular ----------
  function fillRegions() {
    const c = f.country.value, sel = $('#region'), cur = sel.value;
    sel.innerHTML = REGIONS[c].map(r => `<option>${esc(r)}</option>`).join('');
    if (REGIONS[c].includes(cur)) sel.value = cur;
  }
  function renderKids() {
    const n = Math.max(0, Math.min(12, parseInt(f.kidsCount.value) || 0));
    const box = $('#kidAges');
    const cur = [...box.querySelectorAll('input')].map(i => i.value);
    if (cur.length) state.kidAges = cur;
    box.innerHTML = Array.from({ length: n }, (_, i) =>
      `<label class="fld">Alter Kind ${i + 1}<input type="number" min="0" max="30" inputmode="numeric" data-kid="${i}" value="${esc(state.kidAges[i] ?? '')}" placeholder="0 = Baby"></label>`).join('');
  }
  function readForm() {
    const fd = new FormData(f), o = {};
    for (const [k, v] of fd) { if (k === 'special') (o.special ||= []).push(v); else o[k] = v; }
    o.special ||= [];
    state.form = o;
    state.kidAges = [...document.querySelectorAll('[data-kid]')].map(i => i.value);
  }
  function writeForm() {
    const o = state.form;
    if (o.country) f.querySelector(`[name=country][value=${o.country}]`).checked = true;
    fillRegions();
    for (const k of ['region', 'age', 'partner', 'kidsCount', 'otherAdults', 'income', 'housing', 'housingCost', 'cit', 'status'])
      if (o[k] !== undefined && f[k]) f[k].value = o[k];
    f.querySelectorAll('[name=special]').forEach(c => c.checked = (o.special || []).includes(c.value));
    renderKids();
  }
  function profile() {
    const o = state.form, n = k => Math.max(0, parseFloat(o[k]) || 0);
    const kids = state.kidAges.slice(0, n('kidsCount')).map(a => a === '' ? 5 : Math.max(0, +a));
    const partner = o.partner === '1';
    return {
      country: o.country || 'AT', region: o.region, age: n('age'), partner, kids, otherAdults: n('otherAdults'),
      hh: 1 + (partner ? 1 : 0) + kids.length + n('otherAdults'),
      income: n('income'), housing: o.housing, housingCost: n('housingCost'), cit: o.cit, status: o.status,
      special: o.special || [],
    };
  }
  const ready = () => state.form.age && state.form.income !== undefined && state.form.income !== '';

  function candidates(p) {
    return BENEFITS.filter(b => b.c === p.country).map(b => {
      const r = b.pre(p);
      return r && { b, lv: r[0], why: r[1] };
    }).filter(Boolean).sort((a, b) => b.lv - a.lv);
  }

  function live() {
    readForm(); save();
    if (!ready()) { $('#liveNum').textContent = '–'; $('#liveTxt').textContent = 'Fülle Alter und Einkommen aus.'; $('#liveList').innerHTML = ''; return; }
    const c = candidates(profile()), good = c.filter(x => x.lv >= 2);
    $('#liveNum').textContent = good.length;
    $('#liveTxt').textContent = good.length === 1 ? 'Leistung kommt in Frage' : 'Leistungen kommen in Frage';
    $('#liveList').innerHTML = good.slice(0, 7).map(x => `<li class="l${x.lv}"><span class="dot"></span>${esc(x.b.name)}</li>`).join('')
      + (good.length > 7 ? `<li>… und ${good.length - 7} weitere</li>` : '');
  }

  // ---------- Schritte ----------
  function go(s) {
    state.step = s; save();
    for (const i of [1, 2, 3]) $('#s' + i).hidden = i !== s;
    document.querySelectorAll('#steps li').forEach(li => {
      const n = +li.dataset.s; li.classList.toggle('on', n === s); li.classList.toggle('done', n < s);
    });
    if (s === 2) renderCands();
    if (s === 3) renderChecks();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  function candCard(x) {
    const b = x.b, on = state.selected.includes(b.id);
    return `<label class="cand l${x.lv}"><input type="checkbox" data-id="${b.id}" ${on ? 'checked' : ''}>
      <div><span class="tag">${esc(b.cat)}</span><h3>${esc(b.name)}</h3><p>${esc(b.what)}</p>
      <p class="amt">${esc(b.amount)}</p><p class="why"><span class="dot l${x.lv}" style="display:inline-block;margin-right:6px"></span>${esc(x.why)}</p></div></label>`;
  }
  function renderCands() {
    const c = candidates(profile());
    const ids = c.map(x => x.b.id);
    state.selected = state.selected.filter(id => ids.includes(id));
    const grp = lv => c.filter(x => x.lv === lv && !x.b.plan);
    let h = '';
    const plans = c.filter(x => x.b.plan && x.lv >= 2);
    if (plans.length) h += `<p class="grp">Zu deinen Vorhaben (${plans.length})</p><div class="cards">${plans.map(candCard).join('')}</div>`;
    for (const lv of [3, 2]) {
      const g = grp(lv);
      if (g.length) h += `<p class="grp"><span class="dot l${lv}"></span>${plans.length ? 'Laufende Leistungen: ' : ''}${LABEL[lv]} (${g.length})</p><div class="cards">${g.map(candCard).join('')}</div>`;
    }
    const rest = c.filter(x => x.lv === 1);
    if (rest.length) h += `<details class="rest"><summary>Eher nicht, aber ansehen (${rest.length})</summary><div class="cards">${rest.map(candCard).join('')}</div></details>`;
    if (!c.length) h = '<p>Mit diesen Angaben haben wir nichts Passendes gefunden. Prüfe Einkommen und Haushalt – oder lass dich bei einer Beratungsstelle beraten.</p>';
    $('#cands').innerHTML = h;
    $('#s2h').textContent = `${c.filter(x => x.lv >= 2).length} Leistungen könnten für dich in Frage kommen`;
    syncSel();
  }
  function syncSel() {
    $('#toS3').disabled = !state.selected.length;
    $('#toS3').textContent = state.selected.length ? `${state.selected.length} Leistung${state.selected.length > 1 ? 'en' : ''} genauer prüfen →` : 'Auswahl genauer prüfen';
    save();
  }

  function evaluate(b, p) {
    const a = state.answers[b.id] || {};
    const [lv, reasons] = b.ev(p, a);
    return { lv, reasons: reasons.filter(Boolean) };
  }
  function qHtml(b, p) {
    const a = state.answers[b.id] || {};
    return b.q.filter(q => !q.show || q.show(p)).map(q => {
      if (q.type === 'sel') return `<label class="q">${esc(q.t)}<select data-b="${b.id}" data-q="${q.id}"><option value="">– bitte wählen –</option>${q.opts.map(([v, t]) => `<option value="${v}" ${a[q.id] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
      return `<div class="q"><span>${esc(q.t)}</span><div class="yn" role="group">${[[true, 'Ja'], [false, 'Nein']].map(([v, t]) =>
        `<button type="button" data-b="${b.id}" data-q="${q.id}" data-v="${v}" aria-pressed="${a[q.id] === v}">${t}</button>`).join('')}</div></div>`;
    }).join('');
  }
  function verdictHtml(b, p) {
    const { lv, reasons } = evaluate(b, p), ap = applyOf(b, p);
    return `<div class="verdict v${lv}"><span class="stamp">${STAMP[lv]}</span>
      <ul>${reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      <div class="links"><a class="go" href="${esc(ap.url)}" target="_blank" rel="noopener">${esc(ap.label)} ↗</a>
      ${b.info && b.info !== ap.url ? `<a class="info" href="${esc(b.info)}" target="_blank" rel="noopener">Offizielle Infos</a>` : ''}
      ${(b.links || []).map(l => `<a class="info" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(host(l.url))}</a>`).join('')}</div>
      <p class="hint">${ap.online ? 'Online beantragbar' : 'Antrag meist auf Papier oder persönlich'}${ap.note ? ' · ' + esc(ap.note) : ''}</p>
      <p class="meta">Geprüft: ${esc(fmtMonth(b.checked))}${(b.src || []).slice(0, 3).map((u, i) => ` · <a href="${esc(u)}" target="_blank" rel="noopener">Quelle ${i + 1}</a>`).join('')}${(b.src || []).length > 3 ? ` · +${b.src.length - 3} weitere` : ''}</p></div>`;
  }
  const applyOf = (b, p) => (b.applyFor && b.applyFor(p)) || b.apply;
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  function renderChecks() {
    const p = profile();
    const list = BENEFITS.filter(b => state.selected.includes(b.id) && b.pre(p));
    $('#checks').innerHTML = list.map(b => `<article class="check" id="c-${b.id}">
      <div><span class="tag">${esc(b.cat)}</span><h3>${esc(b.name)}</h3><p class="what">${esc(b.what)}<br><strong>${esc(b.amount)}</strong></p>
      <div class="qs">${qHtml(b, p) || '<p class="hint">Keine Zusatzfragen nötig.</p>'}</div></div>
      <div data-v="${b.id}">${verdictHtml(b, p)}</div></article>`).join('');
    renderSum(list, p);
  }
  function renderSum(list, p) {
    const n = { 3: 0, 2: 0, 1: 0 };
    list.forEach(b => n[evaluate(b, p).lv]++);
    $('#sum').innerHTML = [3, 2, 1].map(l => `<div class="s${l}"><b>${n[l]}</b>${STAMP[l]}</div>`).join('');
  }
  function refreshOne(id) {
    const p = profile(), b = BENEFITS.find(x => x.id === id);
    const box = document.querySelector(`[data-v="${id}"]`);
    if (box) box.innerHTML = verdictHtml(b, p);
    renderSum(BENEFITS.filter(x => state.selected.includes(x.id) && x.pre(p)), p);
    save();
  }

  function asText() {
    const p = profile();
    const lines = [`Steht mir zu (${p.country === 'AT' ? 'Österreich' : 'Deutschland'}, ${p.region}) – unverbindliche Einschätzung`, ''];
    BENEFITS.filter(b => state.selected.includes(b.id) && b.pre(p)).forEach(b => {
      const { lv, reasons } = evaluate(b, p);
      lines.push(`${b.name}: ${STAMP[lv]}`, ...reasons.map(r => '  – ' + r), `  Antrag: ${applyOf(b, p).url}`, '');
    });
    return lines.join('\n');
  }

  // ---------- Events ----------
  f.addEventListener('input', e => {
    if (e.target.name === 'country') { fillRegions(); state.selected = []; state.answers = {}; }
    if (e.target.name === 'kidsCount') renderKids();
    live();
  });
  f.addEventListener('submit', e => {
    e.preventDefault(); readForm();
    if (!f.reportValidity()) return;
    const c = candidates(profile());
    if (!state.selected.length) state.selected = c.filter(x => x.lv === 3).map(x => x.b.id);
    go(2);
  });
  $('#reset').addEventListener('click', () => {
    state = { form: {}, kidAges: [], selected: [], answers: {}, step: 1 };
    f.reset(); $('#kidAges').innerHTML = ''; fillRegions(); renderKids(); live(); go(1);
  });
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (g) go(+g.dataset.go);
    const yn = e.target.closest('.yn button');
    if (yn) {
      const { b, q, v } = yn.dataset, a = (state.answers[b] ||= {}), val = v === 'true';
      a[q] = a[q] === val ? undefined : val;   // erneuter Klick hebt die Antwort auf
      yn.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(a[q] === (x.dataset.v === 'true'))));
      refreshOne(b);
    }
  });
  $('#cands').addEventListener('change', e => {
    const id = e.target.dataset.id; if (!id) return;
    state.selected = e.target.checked ? [...new Set([...state.selected, id])] : state.selected.filter(x => x !== id);
    syncSel();
  });
  $('#checks').addEventListener('change', e => {
    const { b, q } = e.target.dataset; if (!b) return;
    (state.answers[b] ||= {})[q] = e.target.value || undefined;
    refreshOne(b);
  });
  $('#selAll').addEventListener('click', () => {
    const c = candidates(profile());
    state.selected = [...new Set([...state.selected, ...c.filter(x => x.lv >= 2).map(x => x.b.id)])];
    renderCands();
  });
  $('#toS3').addEventListener('click', () => go(3));
  $('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(asText()); $('#copied').hidden = false; setTimeout(() => $('#copied').hidden = true, 2000); }
    catch (e) { $('#copied').hidden = false; $('#copied').textContent = 'Kopieren nicht erlaubt'; }
  });

  // ---------- Start ----------
  $('#stand').textContent = fmtMonth(window.DATA_STAND);
  writeForm(); live();
  go(ready() && state.step > 1 ? state.step : 1);
}
