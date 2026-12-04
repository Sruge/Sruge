/* Leistungskatalog + Prüfregeln (grobe Vorprüfung, Stand 2026).
 *
 * Jede Leistung:
 *   id, c ('DE'|'AT'), name, cat, what, amount
 *   pre(p)     -> [level, Begründung] | null   (level 3 = wahrscheinlich, 2 = möglich, 1 = eher nicht; null = ausblenden)
 *   q          -> Zusatzfragen [{id, t, type:'yn'|'num'|'sel', opts?}]
 *   ev(p, a)   -> [level, [Begründungen...]]    (Feinprüfung mit Zusatzantworten)
 *   apply      -> {url, label, online, note}
 *   info       -> URL mit offiziellen Infos
 *
 * p = Profil (siehe app.js: profile()), a = Antworten auf Zusatzfragen (yes/no als true/false, leer = undefined)
 * Alle Beträge in Euro pro Monat, sofern nicht anders angegeben. Beträge sind gerundete Richtwerte.
 */
(function () {
  const eur = n => Math.round(n).toLocaleString('de-DE') + ' €';

  // ---------- Deutschland: Richtwerte 2026 ----------
  const DE = {
    rbSingle: 563, rbPartner: 506,              // Regelbedarf 2026 (Nullrunde, wie 2025)
    rbKid: age => age < 6 ? 357 : age < 14 ? 390 : age < 18 ? 471 : 451,
    kindergeld: 259,
    kizMax: 297,
    // grobe Netto-Obergrenzen Wohngeld nach Haushaltsgröße (mittlere Mietstufe)
    wgLimit: n => [0, 1500, 2050, 2500, 3350, 3850][Math.min(n, 5)] + Math.max(0, n - 5) * 500,
  };
  // Erwerbstätigenfreibetrag Bürgergeld (vereinfacht, aus Netto geschätzt)
  function deFreibetrag(net, kids) {
    const g = net * 1.25, cap = kids ? 1500 : 1200;
    let f = Math.min(g, 100);
    if (g > 100) f += (Math.min(g, 520) - 100) * 0.2;
    if (g > 520) f += (Math.min(g, 1000) - 520) * 0.3;
    if (g > 1000) f += (Math.min(g, cap) - 1000) * 0.1;
    return f;
  }
  function deNeed(p) {
    let n = p.partner ? 2 * DE.rbPartner : DE.rbSingle;
    p.kids.forEach(a => n += DE.rbKid(a));
    return n + (p.housingCost || 0);
  }
  function deGap(p) {
    const earn = ['employed', 'selfemployed'].includes(p.status) ? deFreibetrag(p.income, p.kids.length) : 0;
    const kg = p.kids.filter(a => a < 25).length * DE.kindergeld;
    return deNeed(p) - (p.income - earn + kg);
  }

  // ---------- Österreich: Richtwerte 2026 ----------
  const AT = {
    shBase: 1230,                                // Sozialhilfe/Mindestsicherung Höchstsatz Alleinstehend (ca.)
    azSingle: 1308.39, azCouple: 2064.12, azKid: 201.88,   // Ausgleichszulagen-Richtsätze 2026
    orfSingle: 1465.40, orfCouple: 2311.81, orfExtra: 226.11,
  };
  function atShNeed(p) {
    let n = p.partner ? AT.shBase * 1.4 : AT.shBase;
    n += p.otherAdults * AT.shBase * 0.45;
    n += p.kids.filter(a => a < 18).length * AT.shBase * 0.25;
    return n;
  }
  const atAz = p => (p.partner ? AT.azCouple : AT.azSingle) + p.kids.length * AT.azKid;
  const atOrf = p => (p.partner ? AT.orfCouple : AT.orfSingle) + (p.hh - (p.partner ? 2 : 1)) * AT.orfExtra;

  const has = (p, s) => p.special.includes(s);
  const L = { yes: 3, maybe: 2, no: 1 };

  const B = [];

  /* ======================= DEUTSCHLAND ======================= */

  B.push({
    id: 'de-grundsicherung', c: 'DE', cat: 'Existenzsicherung',
    name: 'Bürgergeld / Grundsicherung für Arbeitsuchende',
    what: 'Sichert den Lebensunterhalt inkl. Miete und Heizung, auch als Aufstockung zu niedrigem Lohn.',
    amount: 'Regelbedarf 563 € (Alleinstehend) + Miete und Heizung in angemessener Höhe',
    pre(p) {
      if (p.age < 15 || p.age >= 67 || p.status === 'retired') return null;
      if (p.status === 'student') return [1, 'Studierende sind meist ausgeschlossen (BAföG geht vor).'];
      const gap = deGap(p);
      if (gap > 50) return [3, `Dein Bedarf (ca. ${eur(deNeed(p))}) liegt über dem anrechenbaren Einkommen.`];
      if (gap > -150) return [2, 'Einkommen liegt knapp am Bedarf – Aufstockung möglich.'];
      return [1, 'Einkommen liegt deutlich über dem Bedarf.'];
    },
    q: [
      { id: 'assets', t: 'Hast du (mit Partner:in) mehr als 40.000 € Vermögen (Erspartes, Wertpapiere, Auto über Mittelklasse)?', type: 'yn' },
      { id: 'since', t: 'Lebst du seit mehr als 3 Monaten in Deutschland?', type: 'yn' },
      { id: 'workable', t: 'Kannst du mindestens 3 Stunden täglich arbeiten (gesundheitlich)?', type: 'yn' },
    ],
    ev(p, a) {
      const r = [], gap = deGap(p);
      let lv = gap > 50 ? L.yes : gap > -150 ? L.maybe : L.no;
      r.push(`Geschätzter Bedarf: ${eur(deNeed(p))} · anrechenbares Einkommen inkl. Kindergeld: ca. ${eur(deNeed(p) - gap)}.`);
      if (gap > 0) r.push(`Möglicher Anspruch grob: ca. ${eur(gap)} pro Monat.`);
      if (!p.housingCost && p.housing !== 'parents') r.push('Ohne Wohnkosten gerechnet – gib die Warmmiete an, sonst wird der Bedarf unterschätzt.');
      if (a.assets === true) { lv = Math.min(lv, L.maybe); r.push('Im 1. Jahr (Karenzzeit) zählt Vermögen über 40.000 € (+15.000 € je weitere Person) – das kann den Anspruch verhindern.'); }
      if (a.since === false && p.cit !== 'national') { lv = L.no; r.push('Ausländische Staatsangehörige sind in den ersten 3 Monaten in der Regel ausgeschlossen.'); }
      if (a.workable === false) { lv = Math.min(lv, L.maybe); r.push('Bei Erwerbsminderung ist statt Bürgergeld die Grundsicherung bei Erwerbsminderung (Sozialamt) zuständig.'); }
      if (p.cit === 'eu') r.push('EU-Bürger:innen ohne Arbeit, die nur zur Arbeitsuche hier sind, haben meist keinen Anspruch; mit Job (auch Minijob) schon.');
      if (lv >= L.maybe && p.kids.length) r.push('Vorher prüfen: Wohngeld + Kinderzuschlag können vorrangig sein und reichen oft schon.');
      r.push('Hinweis: Das Bürgergeld wird 2026 zur „Neuen Grundsicherung“ umgebaut – Regeln und Name können sich ändern.');
      return [lv, r];
    },
    apply: { url: 'https://www.jobcenter.digital', label: 'Online beim Jobcenter beantragen', online: true },
    info: 'https://www.arbeitsagentur.de/arbeitslos-arbeit-finden/buergergeld',
  });

  B.push({
    id: 'de-wohngeld', c: 'DE', cat: 'Wohnen',
    name: 'Wohngeld',
    what: 'Zuschuss zur Miete (oder Lastenzuschuss für Eigentum) für Haushalte mit kleinem Einkommen.',
    amount: 'durchschnittlich ca. 300 €, stark abhängig von Miete, Ort und Haushaltsgröße',
    pre(p) {
      if (!['rent', 'own'].includes(p.housing)) return null;
      const lim = DE.wgLimit(p.hh);
      if (p.status === 'student') return [1, 'Studierende mit BAföG-Anspruch sind meist ausgeschlossen.'];
      if (p.income > lim * 1.15) return [1, `Einkommen über der groben Grenze (ca. ${eur(lim)} netto bei ${p.hh} Person/en).`];
      if (deGap(p) > 300) return [2, 'Einkommen ist eher niedrig – evtl. ist Bürgergeld günstiger; Wohngeld trotzdem prüfen.'];
      return [3, `Einkommen unter ca. ${eur(lim)} netto für ${p.hh} Person/en.`];
    },
    q: [
      { id: 'city', t: 'Wie teuer ist dein Wohnort?', type: 'sel', opts: [['low', 'günstig (ländlich, Kleinstadt)'], ['mid', 'mittel'], ['high', 'teuer (z. B. München, Frankfurt, Hamburg)']] },
      { id: 'bg', t: 'Beziehst du Bürgergeld, Sozialhilfe oder Grundsicherung?', type: 'yn' },
    ],
    ev(p, a) {
      const r = [];
      if (a.bg === true) return [L.no, ['Wer Bürgergeld/Grundsicherung bekommt, erhält die Miete darüber – Wohngeld ist dann ausgeschlossen.']];
      const f = { low: 0.9, mid: 1, high: 1.12 }[a.city] || 1;
      const lim = DE.wgLimit(p.hh) * f;
      let lv = p.income <= lim ? L.yes : p.income <= lim * 1.15 ? L.maybe : L.no;
      r.push(`Grobe Netto-Grenze für deinen Haushalt: ca. ${eur(lim)} (Einkommen: ${eur(p.income)}).`);
      if (p.housingCost) {
        const share = p.housingCost / Math.max(p.income, 1);
        r.push(`Wohnkosten machen ${Math.round(share * 100)} % deines Einkommens aus.`);
        if (share < 0.2 && lv === L.yes) { lv = L.maybe; r.push('Bei geringer Mietbelastung fällt Wohngeld klein aus oder entfällt.'); }
      }
      if (deGap(p) > 200) r.push('Achtung: Liegt dein Einkommen unter dem Bürgergeld-Bedarf, wird Wohngeld oft abgelehnt (Mindesteinkommen).');
      r.push('Genaue Berechnung: offizieller Wohngeld-Plus-Rechner des Bundesbauministeriums.');
      return [lv, r];
    },
    apply: { url: 'https://verwaltung.bund.de', label: 'Wohngeldbehörde finden (Bundesportal, Suche „Wohngeld“)', online: true, note: 'Antrag bei der Wohngeldstelle der Stadt/Gemeinde – in vielen Ländern online.' },
    info: 'https://www.bmwsb.bund.de',
  });

  B.push({
    id: 'de-kindergeld', c: 'DE', cat: 'Familie',
    name: 'Kindergeld',
    what: 'Für jedes Kind bis 18, in Ausbildung/Studium bis 25.',
    amount: '259 € pro Kind',
    pre(p) {
      const k = p.kids.filter(a => a < 25).length;
      if (!k) return null;
      if (p.cit === 'third') return [2, 'Für Drittstaatsangehörige nur mit bestimmten Aufenthaltstiteln.'];
      return [3, `${k} Kind/er unter 25 im Haushalt.`];
    },
    q: [
      { id: 'already', t: 'Bekommst du bereits Kindergeld für alle Kinder?', type: 'yn' },
      { id: 'permit', t: 'Hast du eine Niederlassungserlaubnis oder eine Aufenthaltserlaubnis mit Arbeitserlaubnis?', type: 'yn', show: p => p.cit === 'third' },
    ],
    ev(p, a) {
      const k = p.kids.filter(a => a < 18).length, k25 = p.kids.filter(x => x >= 18 && x < 25).length;
      if (a.already === true) return [L.no, ['Du bekommst es bereits – nichts zu tun. Tipp: Bei Kindern über 18 Ausbildungsnachweis rechtzeitig einreichen.']];
      const r = [`Ca. ${eur((k + k25) * DE.kindergeld)} pro Monat, rückwirkend bis zu 6 Monate.`];
      if (k25) r.push('Für Kinder ab 18 nur, wenn sie in Ausbildung/Studium sind oder Ausbildung suchen.');
      if (p.cit === 'third' && a.permit === false) return [L.maybe, [...r, 'Ohne passenden Aufenthaltstitel meist kein Anspruch – bei der Familienkasse nachfragen.']];
      return [L.yes, r];
    },
    apply: { url: 'https://www.arbeitsagentur.de/familie-und-kinder', label: 'Online bei der Familienkasse beantragen', online: true },
    info: 'https://familienportal.de',
  });

  B.push({
    id: 'de-kiz', c: 'DE', cat: 'Familie',
    name: 'Kinderzuschlag (KiZ)',
    what: 'Zusätzlich zum Kindergeld für Eltern, deren Einkommen für sich reicht, aber nicht für die ganze Familie.',
    amount: 'bis zu 297 € pro Kind',
    pre(p) {
      if (!p.kids.some(a => a < 25)) return null;
      const min = p.partner ? 750 : 500;               // ≈ 900 / 600 € brutto
      if (p.income < min) return [1, 'Mindesteinkommen (900 € brutto Paare, 600 € Alleinerziehende) vermutlich nicht erreicht.'];
      const gap = deGap(p);
      if (gap > p.kids.length * DE.kizMax + 150) return [2, 'Einkommen eher niedrig – evtl. reicht KiZ + Wohngeld, sonst Bürgergeld.'];
      if (gap > -p.kids.length * 250) return [3, 'Einkommen liegt im typischen KiZ-Bereich.'];
      return [1, 'Einkommen vermutlich zu hoch.'];
    },
    q: [
      { id: 'bg', t: 'Beziehst du aktuell Bürgergeld?', type: 'yn' },
      { id: 'kidinc', t: 'Hat ein Kind eigenes Einkommen (z. B. Unterhalt, Ausbildungsvergütung) über 300 €?', type: 'yn' },
    ],
    ev(p, a) {
      const [lv0, why] = this.pre(p);
      let lv = lv0; const r = [why];
      if (a.bg === true) r.push('KiZ + Wohngeld können Bürgergeld ersetzen und sind oft vorteilhafter (weniger Auflagen). Der KiZ-Check zeigt es.');
      if (a.kidinc === true) { lv = Math.min(lv, L.maybe); r.push('Eigenes Einkommen des Kindes mindert den KiZ (45 % werden angerechnet).'); }
      r.push('Mit KiZ gibt es automatisch Bildung & Teilhabe und Befreiung von Kita-Gebühren.');
      return [lv, r];
    },
    apply: { url: 'https://www.arbeitsagentur.de/familie-und-kinder', label: 'KiZ-Check & Online-Antrag (Familienkasse)', online: true },
    info: 'https://familienportal.de',
  });

  B.push({
    id: 'de-elterngeld', c: 'DE', cat: 'Familie',
    name: 'Elterngeld',
    what: 'Ersatz für wegfallendes Einkommen nach der Geburt – auch ohne vorheriges Einkommen (Mindestbetrag).',
    amount: '65–67 % des Nettoeinkommens, 300–1.800 € (Basiselterngeld)',
    pre(p) {
      if (has(p, 'pregnant') || p.kids.some(a => a < 1)) return [3, 'Baby unter 1 Jahr oder Schwangerschaft angegeben.'];
      if (p.kids.some(a => a < 2)) return [2, 'Nur, wenn das Kind jünger als ca. 14 Monate ist (ElterngeldPlus länger).'];
      return null;
    },
    q: [
      { id: 'rich', t: 'Hatten die Eltern im Jahr vor der Geburt zusammen mehr als 175.000 € zu versteuerndes Einkommen?', type: 'yn' },
      { id: 'hours', t: 'Arbeitest du während des Bezugs höchstens 32 Stunden pro Woche?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.rich === true) return [L.no, ['Über 175.000 € zu versteuerndem Einkommen gibt es kein Elterngeld (Geburten ab April 2025).']];
      if (a.hours === false) return [L.no, ['Bei mehr als 32 Wochenstunden besteht kein Anspruch.']];
      return [L.yes, ['Mindestens 300 € – auch ohne Einkommen vor der Geburt.', 'Wichtig: rückwirkend nur 3 Monate – Antrag direkt nach der Geburt stellen.']];
    },
    apply: { url: 'https://www.elterngeld-digital.de', label: 'ElterngeldDigital (in den meisten Ländern)', online: true },
    info: 'https://familienportal.de',
  });

  B.push({
    id: 'de-uvg', c: 'DE', cat: 'Familie',
    name: 'Unterhaltsvorschuss',
    what: 'Der Staat zahlt, wenn der andere Elternteil keinen oder zu wenig Unterhalt zahlt.',
    amount: 'ca. 227 € (0–5 J.), 299 € (6–11 J.), 394 € (12–17 J.)',
    pre(p) {
      if (p.partner || !p.kids.some(a => a < 18)) return null;
      return [3, 'Alleinerziehend mit Kind unter 18.'];
    },
    q: [{ id: 'paid', t: 'Zahlt der andere Elternteil regelmäßig Unterhalt mindestens in dieser Höhe?', type: 'yn' }],
    ev(p, a) {
      if (a.paid === true) return [L.no, ['Wenn ausreichend Unterhalt gezahlt wird, gibt es keinen Vorschuss.']];
      const r = ['Unabhängig von deinem Einkommen für Kinder unter 12.'];
      if (p.kids.some(x => x >= 12 && x < 18)) r.push('Für Kinder ab 12: nur wenn ihr kein Bürgergeld bezieht oder du mind. 600 € brutto verdienst.');
      return [L.yes, r];
    },
    apply: { url: 'https://familienportal.de', label: 'Infos & Antrag beim Jugendamt (vielerorts online)', online: true },
    info: 'https://familienportal.de',
  });

  B.push({
    id: 'de-bafoeg', c: 'DE', cat: 'Ausbildung',
    name: 'BAföG',
    what: 'Förderung für Studium und schulische Ausbildung – zur Hälfte Zuschuss, zur Hälfte zinsloses Darlehen.',
    amount: 'bis ca. 990 € (Höchstsatz bei eigener Wohnung)',
    pre(p) {
      if (!['student', 'apprentice'].includes(p.status)) return null;
      if (p.age >= 45) return [1, 'Altersgrenze 45 Jahre bei Beginn.'];
      return [p.status === 'student' ? 3 : 2, p.status === 'student' ? 'Du studierst.' : 'Nur für schulische Ausbildung – bei betrieblicher siehe BAB.'];
    },
    q: [
      { id: 'parents', t: 'Verdienen deine Eltern zusammen mehr als ca. 3.000 € netto im Monat?', type: 'yn' },
      { id: 'assets', t: 'Hast du eigenes Vermögen über 15.000 €?', type: 'yn' },
    ],
    ev(p, a) {
      const [lv0, why] = this.pre(p); let lv = lv0; const r = [why];
      if (a.parents === true) { lv = Math.min(lv, L.maybe); r.push('Hohes Elterneinkommen kürzt BAföG – bei Geschwistern in Ausbildung trotzdem beantragen.'); }
      if (p.age >= 30) r.push('Ab 30 (Bachelor) ggf. elternunabhängig, aber Altersgrenze 45 beachten.');
      if (a.assets === true) { lv = Math.min(lv, L.maybe); r.push('Vermögen über 15.000 € (unter 30) bzw. 45.000 € (ab 30) wird angerechnet.'); }
      r.push('Viele bekommen weniger als den Höchstsatz, aber auch Teilbeträge lohnen sich.');
      return [lv, r];
    },
    apply: { url: 'https://www.bafoeg-digital.de', label: 'BAföG Digital', online: true },
    info: 'https://www.bafoeg-digital.de',
  });

  B.push({
    id: 'de-bab', c: 'DE', cat: 'Ausbildung',
    name: 'Berufsausbildungsbeihilfe (BAB)',
    what: 'Für betriebliche Ausbildung, wenn du nicht bei den Eltern wohnst.',
    amount: 'abhängig von Miete und Einkommen, oft 200–600 €',
    pre(p) {
      if (p.status !== 'apprentice') return null;
      return p.housing === 'parents' ? [1, 'Nur bei eigener Wohnung (Ausnahmen: Alter ab 18 mit Kind, verheiratet).'] : [3, 'Ausbildung und eigene Wohnung.'];
    },
    q: [{ id: 'betrieb', t: 'Ist es eine betriebliche (duale) Ausbildung?', type: 'yn' }],
    ev(p, a) {
      if (a.betrieb === false) return [L.no, ['Für schulische Ausbildung gilt BAföG.']];
      const [lv, why] = this.pre(p);
      return [lv, [why, 'Ausbildungsvergütung und Elterneinkommen werden angerechnet.']];
    },
    apply: { url: 'https://www.arbeitsagentur.de/bildung/ausbildung/berufsausbildungsbeihilfe-bab', label: 'BAB online bei der Agentur für Arbeit', online: true },
    info: 'https://www.arbeitsagentur.de/bildung/ausbildung/berufsausbildungsbeihilfe-bab',
  });

  B.push({
    id: 'de-alg', c: 'DE', cat: 'Arbeit',
    name: 'Arbeitslosengeld (ALG I)',
    what: 'Versicherungsleistung nach Jobverlust.',
    amount: '60 % des Nettoentgelts (67 % mit Kind)',
    pre(p) { return p.status === 'unemployed' ? [3, 'Du bist arbeitslos.'] : null; },
    q: [
      { id: 'insured', t: 'Warst du in den letzten 30 Monaten mind. 12 Monate sozialversicherungspflichtig beschäftigt?', type: 'yn' },
      { id: 'quit', t: 'Hast du selbst gekündigt?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.insured === false) return [L.no, ['Ohne 12 Monate Versicherungszeit kein ALG I – dann Bürgergeld prüfen.']];
      const r = [`Grob: ca. ${eur(p.income * (p.kids.length ? 0.67 : 0.6))}, falls dein Einkommen das frühere Gehalt war.`];
      if (a.quit === true) r.push('Bei Eigenkündigung droht meist eine Sperrzeit von 12 Wochen.');
      r.push('Arbeitsuchend melden spätestens 3 Monate vor Jobende (oder 3 Tage nach Kenntnis).');
      return [L.yes, r];
    },
    apply: { url: 'https://www.arbeitsagentur.de/arbeitslos-arbeit-finden', label: 'Online bei der Agentur für Arbeit', online: true },
    info: 'https://www.arbeitsagentur.de/arbeitslos-arbeit-finden',
  });

  B.push({
    id: 'de-grusi', c: 'DE', cat: 'Alter',
    name: 'Grundsicherung im Alter und bei Erwerbsminderung',
    what: 'Für Rentner:innen und dauerhaft Erwerbsgeminderte mit zu kleiner Rente.',
    amount: 'Regelbedarf 563 € + Miete und Heizung, minus Rente',
    pre(p) {
      if (p.age < 66 && p.status !== 'retired' && !has(p, 'disability')) return null;
      const need = (p.partner ? 2 * DE.rbPartner : DE.rbSingle) + (p.housingCost || 0);
      if (p.income < need) return [3, `Einkommen unter dem Bedarf von ca. ${eur(need)}.`];
      if (p.income < need + 200) return [2, 'Einkommen knapp über dem Bedarf.'];
      return [1, 'Einkommen über dem Bedarf.'];
    },
    q: [
      { id: 'assets', t: 'Hast du mehr als 10.000 € Erspartes (Paare 20.000 €)?', type: 'yn' },
      { id: 'kidsrich', t: 'Verdient eines deiner erwachsenen Kinder mehr als 100.000 € brutto im Jahr?', type: 'yn' },
    ],
    ev(p, a) {
      const [lv0, why] = this.pre(p); let lv = lv0; const r = [why];
      if (a.assets === true) { lv = L.no; r.push('Vermögen über dem Schonbetrag muss zuerst verbraucht werden.'); }
      if (a.kidsrich === true) { lv = Math.min(lv, L.maybe); r.push('Dann können Kinder unterhaltspflichtig sein.'); }
      else r.push('Kinder mit unter 100.000 € Jahreseinkommen müssen nichts zahlen – keine Angst vor Rückgriff.');
      r.push('Alternativ Wohngeld prüfen – für viele Rentner:innen der passendere Weg.');
      return [lv, r];
    },
    apply: { url: 'https://www.deutsche-rentenversicherung.de', label: 'Antrag beim Sozialamt (Infos: Rentenversicherung)', online: false, note: 'Antrag beim Sozialamt der Stadt/des Kreises; die Rentenversicherung nimmt ihn auch entgegen.' },
    info: 'https://www.deutsche-rentenversicherung.de',
  });

  B.push({
    id: 'de-but', c: 'DE', cat: 'Familie',
    name: 'Bildung und Teilhabe (BuT)',
    what: 'Schulbedarf, Mittagessen, Klassenfahrten, Nachhilfe, Sportverein – für Kinder in Familien mit Sozialleistungen.',
    amount: 'u. a. 195 € Schulbedarf/Jahr, 15 €/Monat Freizeit, Mittagessen gratis',
    pre(p) {
      if (!p.kids.some(a => a < 25)) return null;
      return deGap(p) > -p.kids.length * 250 ? [3, 'Gibt es mit Bürgergeld, Wohngeld oder Kinderzuschlag.'] : [1, 'Nur mit Bürgergeld, Wohngeld oder Kinderzuschlag.'];
    },
    q: [{ id: 'base', t: 'Bekommst du Bürgergeld, Wohngeld oder Kinderzuschlag (oder beantragst es)?', type: 'yn' }],
    ev(p, a) {
      if (a.base === false) return [L.maybe, ['Erst Wohngeld/KiZ beantragen – BuT folgt dann.']];
      return [L.yes, ['Wird oft nicht automatisch gezahlt – einzeln beantragen (Jobcenter bzw. Stadt/Kreis).']];
    },
    apply: { url: 'https://familienportal.de', label: 'Infos (Antrag bei Jobcenter oder Kommune)', online: false },
    info: 'https://familienportal.de',
  });

  B.push({
    id: 'de-rundfunk', c: 'DE', cat: 'Gebühren',
    name: 'Befreiung vom Rundfunkbeitrag',
    what: 'Spart 18,36 € im Monat für Empfänger:innen bestimmter Sozialleistungen.',
    amount: '220 € pro Jahr',
    pre(p) {
      if (deGap(p) > 0 || (p.status === 'student' && p.housing !== 'parents') || has(p, 'care')) return [2, 'Mit Bürgergeld, Grundsicherung, BAföG (nicht bei Eltern), BAB oder Hilfe zur Pflege.'];
      return null;
    },
    q: [{ id: 'base', t: 'Beziehst du eine dieser Leistungen: Bürgergeld, Grundsicherung, Sozialhilfe, BAföG/BAB (nicht bei Eltern), Hilfe zur Pflege?', type: 'yn' }],
    ev(p, a) {
      if (a.base === false) return [L.no, ['Wohngeld allein reicht nicht. Bei Merkzeichen RF gibt es eine Ermäßigung.']];
      return [L.yes, ['Rückwirkend bis zu 3 Jahre möglich, wenn die Leistung schon bezogen wurde.']];
    },
    apply: { url: 'https://www.rundfunkbeitrag.de', label: 'Online-Antrag auf rundfunkbeitrag.de', online: true },
    info: 'https://www.rundfunkbeitrag.de',
  });

  B.push({
    id: 'de-pflege', c: 'DE', cat: 'Gesundheit',
    name: 'Pflegegeld (Pflegeversicherung)',
    what: 'Wenn jemand im Haushalt dauerhaft Hilfe im Alltag braucht – unabhängig vom Einkommen.',
    amount: '347 € (Pflegegrad 2) bis 990 € (Pflegegrad 5)',
    pre(p) { return has(p, 'care') ? [3, 'Pflegebedarf angegeben – einkommensunabhängig.'] : null; },
    q: [{ id: 'grade', t: 'Gibt es bereits einen Pflegegrad?', type: 'yn' }],
    ev(p, a) {
      return [L.yes, [a.grade === true ? 'Prüfen, ob auch Entlastungsbetrag (131 €), Verhinderungspflege und Pflegehilfsmittel genutzt werden.' : 'Antrag bei der Pflegekasse (= Krankenkasse) stellen, dann begutachtet der Medizinische Dienst.']];
    },
    apply: { url: 'https://www.bundesgesundheitsministerium.de', label: 'Infos – Antrag bei der Pflegekasse', online: false, note: 'Formloser Antrag (Anruf genügt) bei der Krankenkasse der pflegebedürftigen Person.' },
    info: 'https://www.bundesgesundheitsministerium.de',
  });

  B.push({
    id: 'de-schwb', c: 'DE', cat: 'Gesundheit',
    name: 'Schwerbehindertenausweis',
    what: 'Ab GdB 50: Steuerfreibeträge, Zusatzurlaub, Kündigungsschutz, früher in Rente, ggf. Freifahrt.',
    amount: 'Behinderten-Pauschbetrag 384–2.840 € steuerlich pro Jahr + Nachteilsausgleiche',
    pre(p) { return has(p, 'disability') ? [3, 'Behinderung oder chronische Erkrankung angegeben.'] : null; },
    q: [],
    ev() { return [L.yes, ['Auch chronische Krankheiten (z. B. Diabetes, Depression) können zu einem Grad der Behinderung führen.', 'Steuerlicher Pauschbetrag schon ab GdB 20.']]; },
    apply: { url: 'https://www.einfach-teilhaben.de', label: 'Infos – Antrag beim Versorgungsamt', online: false },
    info: 'https://www.einfach-teilhaben.de',
  });

  B.push({
    id: 'de-steuer', c: 'DE', cat: 'Steuern',
    name: 'Steuererklärung (Erstattung)',
    what: 'Arbeitnehmer:innen bekommen im Schnitt über 1.000 € zurück – freiwillig bis 4 Jahre rückwirkend.',
    amount: 'durchschnittlich ca. 1.000 € pro Jahr',
    pre(p) { return ['employed', 'retired', 'unemployed', 'parental'].includes(p.status) ? [2, 'Lohnt sich bei Fahrtkosten, Homeoffice, Arbeitsmitteln, Handwerkerrechnungen usw.'] : null; },
    q: [
      { id: 'km', t: 'Ist dein Arbeitsweg länger als 15 km (einfach) oder arbeitest du oft im Homeoffice?', type: 'yn' },
      { id: 'filed', t: 'Hast du für die letzten 4 Jahre schon Steuererklärungen abgegeben?', type: 'yn' },
    ],
    ev(p, a) {
      const r = [];
      let lv = L.maybe;
      if (a.km === true) { lv = L.yes; r.push('Pendlerpauschale bzw. Homeoffice-Pauschale (bis 1.260 €/Jahr) gehen meist über den Arbeitnehmer-Pauschbetrag hinaus.'); }
      if (a.filed === false) { lv = L.yes; r.push('Freiwillige Erklärungen sind 4 Jahre rückwirkend möglich – z. B. jetzt noch für 2022.'); }
      if (p.status === 'unemployed' || p.status === 'parental') r.push('Bei Jobwechsel, Arbeitslosigkeit oder Elternzeit im Jahr wurde oft zu viel Lohnsteuer einbehalten.');
      return [lv, r.length ? r : ['Kostenlos über ELSTER möglich.']];
    },
    apply: { url: 'https://www.elster.de', label: 'Kostenlos über ELSTER', online: true },
    info: 'https://www.elster.de',
  });

  /* ======================= ÖSTERREICH ======================= */

  B.push({
    id: 'at-sozialhilfe', c: 'AT', cat: 'Existenzsicherung',
    name: 'Sozialhilfe / Mindestsicherung',
    what: 'Deckt Lebensunterhalt und Wohnen, auch als Aufstockung zu niedrigem Einkommen (Bundesland-Regelung).',
    amount: 'max. ca. 1.230 € (Alleinstehend, 12×/Jahr), Paare ca. 1.720 €',
    pre(p) {
      if (p.age < 18) return null;
      if (p.status === 'student') return [1, 'Studierende sind meist ausgeschlossen.'];
      const need = atShNeed(p);
      if (p.income < need - 30) return [3, `Einkommen unter dem Richtsatz von ca. ${eur(need)}.`];
      if (p.income < need + 150) return [2, 'Einkommen knapp am Richtsatz.'];
      return [1, 'Einkommen über dem Richtsatz.'];
    },
    q: [
      { id: 'years', t: 'Lebst du seit mindestens 5 Jahren rechtmäßig in Österreich?', type: 'yn', show: p => p.cit === 'third' },
      { id: 'assets', t: 'Hast du mehr als ca. 7.400 € Vermögen (Erspartes, Auto über Mittelklasse, …)?', type: 'yn' },
      { id: 'work', t: 'Bist du bereit, Arbeit anzunehmen (falls gesund und keine Betreuungspflichten)?', type: 'yn' },
    ],
    ev(p, a) {
      const need = atShNeed(p), r = [];
      let lv = p.income < need - 30 ? L.yes : p.income < need + 150 ? L.maybe : L.no;
      r.push(`Richtsatz für deinen Haushalt ca. ${eur(need)}, Einkommen ${eur(p.income)}.`);
      if (lv >= L.maybe && need > p.income) r.push(`Möglicher Anspruch grob: ca. ${eur(need - p.income)} pro Monat (Familienbeihilfe zählt nicht als Einkommen).`);
      if (p.cit === 'third' && a.years === false) { lv = L.no; r.push('Drittstaatsangehörige brauchen meist 5 Jahre rechtmäßigen Aufenthalt.'); }
      if (p.cit === 'protected') r.push('Asylberechtigte haben Anspruch; subsidiär Schutzberechtigte in vielen Ländern nur Grundversorgung.');
      if (a.assets === true) { lv = Math.min(lv, L.maybe); r.push('Vermögen über dem Freibetrag muss zuerst verwertet werden.'); }
      if (a.work === false) { lv = Math.min(lv, L.maybe); r.push('Arbeitsbereitschaft ist Voraussetzung (Ausnahmen: Pension, Betreuung kleiner Kinder, Pflege, Krankheit).'); }
      r.push('Höhe und Regeln unterscheiden sich je Bundesland; eine Reform („Sozialhilfe NEU“) ist in Arbeit.');
      return [lv, r];
    },
    apply: { url: 'https://www.oesterreich.gv.at/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3.html', label: 'Zuständige Stelle im Bundesland finden (oesterreich.gv.at)', online: false, note: 'Antrag bei Bezirkshauptmannschaft/Magistrat (Wien: MA 40) – in Wien und einigen Ländern online.' },
    info: 'https://www.sozialministerium.gv.at/Themen/Soziales/Sozialhilfe-und-Mindestsicherung/Leistungen.html',
  });

  B.push({
    id: 'at-wohnbeihilfe', c: 'AT', cat: 'Wohnen',
    name: 'Wohnbeihilfe / Wohnzuschuss',
    what: 'Zuschuss zur Miete, wenn die Wohnkosten im Verhältnis zum Einkommen hoch sind (Landesleistung).',
    amount: 'je nach Bundesland, häufig 50–300 €',
    pre(p) {
      if (p.housing !== 'rent') return null;
      const lim = atAz(p) * 1.6;
      if (p.income > lim) return [1, `Einkommen eher über den Grenzen (grob ca. ${eur(lim)}).`];
      if (p.housingCost && p.housingCost / Math.max(p.income, 1) < 0.2) return [2, 'Einkommen passt, aber Mietbelastung eher niedrig.'];
      return [3, 'Einkommen im typischen Wohnbeihilfe-Bereich.'];
    },
    q: [
      { id: 'main', t: 'Ist die Wohnung dein Hauptwohnsitz und hast du einen Mietvertrag auf deinen Namen?', type: 'yn' },
      { id: 'years', t: 'Lebst du seit mindestens 5 Jahren in Österreich?', type: 'yn', show: p => p.cit === 'third' },
    ],
    ev(p, a) {
      const lim = atAz(p) * 1.6, r = [];
      let lv = p.income <= lim ? L.yes : p.income <= lim * 1.15 ? L.maybe : L.no;
      r.push(`Grobe Einkommensgrenze für deinen Haushalt: ca. ${eur(lim)} netto.`);
      if (p.housingCost) r.push(`Mietbelastung: ${Math.round(p.housingCost / Math.max(p.income, 1) * 100)} % des Einkommens – je höher, desto eher Anspruch.`);
      if (a.main === false) { lv = L.no; r.push('Nur für den Hauptwohnsitz mit eigenem Mietvertrag.'); }
      if (a.years === false) { lv = Math.min(lv, L.maybe); r.push('Viele Länder verlangen für Drittstaatsangehörige 5 Jahre Aufenthalt.'); }
      if (['Wien'].includes(p.region)) r.push('Wien: Wohnbeihilfe bei der MA 50 – auch für private Mietwohnungen.');
      r.push('Regeln und Rechner je Bundesland – Link führt zur Übersicht.');
      return [lv, r];
    },
    apply: { url: 'https://www.oesterreich.gv.at/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3.html', label: 'Wohnbeihilfe deines Bundeslandes (oesterreich.gv.at)', online: false, note: 'In mehreren Ländern online mit ID Austria.' },
    info: 'https://www.oesterreich.gv.at/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3.html',
  });

  B.push({
    id: 'at-fbh', c: 'AT', cat: 'Familie',
    name: 'Familienbeihilfe + Kinderabsetzbetrag',
    what: 'Für Kinder bis 18, in Ausbildung bis 24 (in Ausnahmen 25).',
    amount: 'je nach Alter ca. 138–200 € + 71 € Kinderabsetzbetrag pro Kind',
    pre(p) {
      const k = p.kids.filter(a => a < 25).length;
      if (!k) return null;
      return p.cit === 'third' ? [2, 'Nur bei rechtmäßigem Aufenthalt (NAG-Titel oder Asyl).'] : [3, `${k} Kind/er im Haushalt.`];
    },
    q: [{ id: 'already', t: 'Bekommst du bereits Familienbeihilfe für alle Kinder?', type: 'yn' }],
    ev(p, a) {
      if (a.already === true) return [L.no, ['Bereits erhalten. Tipp: Bei Kindern ab 18 Ausbildungsnachweis nicht vergessen; Schulstartgeld (121 €) kommt automatisch.']];
      return [L.yes, ['Bei Geburt in Österreich meist automatisch (antragslos), sonst Antrag beim Finanzamt.', 'Rückwirkend bis zu 5 Jahre.', 'Mit erheblicher Behinderung des Kindes: erhöhte Familienbeihilfe (+ ca. 190 €).']];
    },
    apply: { url: 'https://finanzonline.bmf.gv.at', label: 'Antrag über FinanzOnline / Finanzamt', online: true },
    info: 'https://www.bmf.gv.at',
  });

  B.push({
    id: 'at-kbg', c: 'AT', cat: 'Familie',
    name: 'Kinderbetreuungsgeld',
    what: 'Für Eltern kleiner Kinder – pauschal (Konto) oder einkommensabhängig.',
    amount: 'pauschal ca. 15–41 € pro Tag, einkommensabhängig bis ca. 80 € pro Tag',
    pre(p) {
      if (has(p, 'pregnant') || p.kids.some(a => a < 1)) return [3, 'Baby unter 1 Jahr oder Schwangerschaft.'];
      if (p.kids.some(a => a < 3)) return [2, 'Bezug je nach Variante bis max. ca. 2,8 Jahre nach Geburt.'];
      return null;
    },
    q: [
      { id: 'fbh', t: 'Beziehst du Familienbeihilfe für das Kind?', type: 'yn' },
      { id: 'mkp', t: 'Wurden die Untersuchungen laut Eltern-Kind-Pass gemacht?', type: 'yn' },
    ],
    ev(p, a) {
      const r = ['Zuverdienstgrenze beachten (pauschal: ca. 18.000 €/Jahr bzw. 60 % des Vorjahreseinkommens).'];
      if (a.fbh === false) return [L.maybe, ['Voraussetzung ist Familienbeihilfe – zuerst diese beantragen.', ...r]];
      if (a.mkp === false) r.push('Fehlende Eltern-Kind-Pass-Untersuchungen kürzen das KBG um 1.300 € pro Elternteil.');
      r.push('Variante vor dem Antrag gut wählen – Wechsel ist danach kaum möglich.');
      return [L.yes, r];
    },
    apply: { url: 'https://www.gesundheitskasse.at', label: 'Antrag bei der Krankenkasse (ÖGK, online mit ID Austria)', online: true },
    info: 'https://www.oesterreich.gv.at',
  });

  B.push({
    id: 'at-uv', c: 'AT', cat: 'Familie',
    name: 'Unterhaltsvorschuss',
    what: 'Der Staat streckt Kindesunterhalt vor, wenn der andere Elternteil nicht zahlt.',
    amount: 'bis zur Höhe des festgesetzten Unterhalts',
    pre(p) { return !p.partner && p.kids.some(a => a < 18) ? [2, 'Alleinerziehend mit minderjährigem Kind.'] : null; },
    q: [
      { id: 'title', t: 'Gibt es einen Unterhaltstitel (Gerichtsbeschluss oder Vergleich)?', type: 'yn' },
      { id: 'paid', t: 'Zahlt der andere Elternteil regelmäßig?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.paid === true) return [L.no, ['Bei regelmäßiger Zahlung kein Vorschuss nötig.']];
      if (a.title === false) return [L.maybe, ['Zuerst Unterhalt festsetzen lassen (Kinder- und Jugendhilfe hilft kostenlos), dann Vorschuss beantragen.']];
      return [L.yes, ['Antrag beim Bezirksgericht – die Kinder- und Jugendhilfe unterstützt.']];
    },
    apply: { url: 'https://www.oesterreich.gv.at', label: 'Infos (Antrag beim Bezirksgericht)', online: false },
    info: 'https://www.oesterreich.gv.at',
  });

  B.push({
    id: 'at-ams', c: 'AT', cat: 'Arbeit',
    name: 'Arbeitslosengeld / Notstandshilfe',
    what: 'Versicherungsleistung des AMS nach Jobverlust; danach Notstandshilfe.',
    amount: 'ca. 55 % des früheren Nettoeinkommens + Familienzuschläge',
    pre(p) { return p.status === 'unemployed' ? [3, 'Du bist arbeitslos.'] : null; },
    q: [
      { id: 'insured', t: 'Warst du in den letzten 2 Jahren mind. 52 Wochen arbeitslosenversichert beschäftigt (unter 25: 26 Wochen in 1 Jahr)?', type: 'yn' },
      { id: 'registered', t: 'Bist du beim AMS arbeitslos gemeldet?', type: 'yn' },
    ],
    ev(p, a) {
      const r = [];
      if (a.insured === false) return [L.maybe, ['Ohne Anwartschaft kein Arbeitslosengeld – bei früherem Bezug reichen 28 Wochen in 1 Jahr. Sonst Sozialhilfe prüfen.']];
      if (a.registered === false) r.push('Sofort beim AMS melden – Geld gibt es erst ab dem Tag der Meldung.');
      r.push('Nach Ende des Arbeitslosengeldes Notstandshilfe beantragen.');
      return [L.yes, r];
    },
    apply: { url: 'https://www.e-ams.at', label: 'Online über das eAMS-Konto', online: true },
    info: 'https://www.ams.at',
  });

  B.push({
    id: 'at-stip', c: 'AT', cat: 'Ausbildung',
    name: 'Studienbeihilfe',
    what: 'Für Studierende aus Familien mit geringerem Einkommen oder Selbsterhalter:innen.',
    amount: 'bis ca. 920 € (abhängig von Alter, Wohnsituation, Elterneinkommen)',
    pre(p) {
      if (p.status !== 'student') return null;
      if (p.age >= 35) return [1, 'Altersgrenze bei Studienbeginn: 30 bzw. 35 (Selbsterhalter, mit Kind).'];
      return [3, 'Du studierst.'];
    },
    q: [
      { id: 'parents', t: 'Verdienen deine Eltern zusammen mehr als ca. 4.000 € netto im Monat?', type: 'yn' },
      { id: 'self', t: 'Hast du vor dem Studium mind. 4 Jahre selbst mind. ca. 12.000 €/Jahr verdient (Selbsterhalter:in)?', type: 'yn' },
      { id: 'success', t: 'Hast du den nötigen Studienerfolg (z. B. 30 ECTS pro Jahr)?', type: 'yn' },
    ],
    ev(p, a) {
      let lv = L.yes; const r = [];
      if (a.self === true) r.push('Als Selbsterhalter:in zählt das Elterneinkommen nicht – gute Chancen.');
      else if (a.parents === true) { lv = L.maybe; r.push('Hohes Elterneinkommen mindert die Beihilfe; Geschwister senken die Anrechnung.'); }
      if (a.success === false) { lv = Math.min(lv, L.maybe); r.push('Ohne ausreichenden Studienerfolg wird die Beihilfe eingestellt.'); }
      if (p.age >= 30 && a.self !== true) { lv = L.no; r.push('Über 30 bei Studienbeginn nur als Selbsterhalter:in oder mit Kind.'); }
      r.push('Antragsfristen: Wintersemester 20.9.–15.12., Sommersemester 20.2.–15.5.');
      return [lv, r];
    },
    apply: { url: 'https://www.stipendium.at', label: 'Online-Antrag bei der Studienbeihilfenbehörde', online: true },
    info: 'https://www.stipendium.at',
  });

  B.push({
    id: 'at-az', c: 'AT', cat: 'Alter',
    name: 'Ausgleichszulage (Mindestpension)',
    what: 'Hebt eine niedrige Pension auf den Richtsatz an.',
    amount: 'Differenz auf 1.308,39 € (Alleinstehend) bzw. 2.064,12 € (Paare)',
    pre(p) {
      if (p.status !== 'retired' && p.age < 60) return null;
      const lim = atAz(p);
      if (p.income < lim) return [3, `Haushaltseinkommen unter dem Richtsatz von ${eur(lim)}.`];
      return [1, `Einkommen über dem Richtsatz von ${eur(lim)}.`];
    },
    q: [{ id: 'pension', t: 'Beziehst du eine österreichische Pension und lebst dauerhaft in Österreich?', type: 'yn' }],
    ev(p, a) {
      if (a.pension === false) return [L.no, ['Voraussetzung ist eine Pension aus Österreich und der gewöhnliche Aufenthalt hier.']];
      const lim = atAz(p), [lv] = this.pre(p);
      const r = [`Richtsatz ${eur(lim)} · Einkommen ${eur(p.income)}.`];
      if (p.income < lim) r.push(`Mögliche Zulage ca. ${eur(lim - p.income)} pro Monat (14×).`);
      r.push('Bei der Ausgleichszulage auch Rezeptgebühren- und ORF-Befreiung beantragen.');
      return [lv, r];
    },
    apply: { url: 'https://www.pv.at', label: 'Pensionsversicherungsanstalt (Antrag, oft automatisch geprüft)', online: true },
    info: 'https://www.pv.at',
  });

  B.push({
    id: 'at-rezept', c: 'AT', cat: 'Gebühren',
    name: 'Rezeptgebührenbefreiung',
    what: 'Keine Rezeptgebühr (7,55 € pro Packung) und kein Service-Entgelt für die e-card.',
    amount: 'spart schnell 100–500 € im Jahr',
    pre(p) {
      const lim = (p.partner ? AT.azCouple : AT.azSingle) * (has(p, 'disability') ? 1.15 : 1) + p.kids.length * AT.azKid;
      return p.income <= lim ? [3, `Einkommen unter ${eur(lim)}.`] : p.income <= lim * 1.15 ? [1, `Grenze ${eur(lim)} knapp überschritten.`] : null;
    },
    q: [{ id: 'chronic', t: 'Bist du chronisch krank (erhöhter Medikamentenbedarf)?', type: 'yn' }],
    ev(p, a) {
      const lim = (p.partner ? AT.azCouple : AT.azSingle) * (a.chronic ? 1.15 : 1) + p.kids.length * AT.azKid;
      const r = [`Grenze für dich: ca. ${eur(lim)} netto.`];
      if (p.income > lim) r.push('Unabhängig davon gilt die Rezeptgebühren-Obergrenze: max. 2 % des Jahresnettoeinkommens – danach automatisch befreit.');
      return [p.income <= lim ? L.yes : L.maybe, r];
    },
    apply: { url: 'https://www.gesundheitskasse.at', label: 'Antrag bei der Krankenkasse (ÖGK)', online: true },
    info: 'https://www.gesundheitskasse.at',
  });

  B.push({
    id: 'at-orf', c: 'AT', cat: 'Gebühren',
    name: 'ORF-Beitrag-Befreiung (+ Telefonzuschuss, Strom-Sozialtarif)',
    what: 'Befreiung vom ORF-Beitrag; seit April 2026 inkl. Anspruch auf den Strom-Sozialtarif.',
    amount: 'ORF-Beitrag ca. 15 €/Monat + Zuschuss Telefon/Internet + günstigerer Strom',
    pre(p) {
      const lim = atOrf(p);
      if (p.income > lim * 1.1) return null;
      return p.income <= lim ? [3, `Haushaltseinkommen unter ${eur(lim)}.`] : [2, 'Einkommen knapp an der Grenze – Abzüge (Miete, außergewöhnliche Belastungen) helfen.'];
    },
    q: [{ id: 'base', t: 'Beziehst du Pension, Pflegegeld, Arbeitslosengeld/Notstandshilfe, Sozialhilfe, Studienbeihilfe, Kinderbetreuungsgeld oder Ausgleichszulage?', type: 'yn' }],
    ev(p, a) {
      const lim = atOrf(p), r = [`Grenze 2026: ${eur(lim)} netto für ${p.hh} Person/en (Mietkosten können abgezogen werden).`];
      if (a.base === false) return [L.no, [...r, 'Neben dem Einkommen muss eine dieser Leistungen bezogen werden.']];
      r.push('Gilt ab dem Folgemonat, max. 5 Jahre – rechtzeitig verlängern.');
      return [p.income <= lim ? L.yes : L.maybe, r];
    },
    apply: { url: 'https://www.obs.at', label: 'Antrag bei der ORF-Beitrags Service GmbH (obs.at)', online: true, note: 'Auch über das Gemeindeamt möglich.' },
    info: 'https://www.oesterreich.gv.at/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3/Seite.1693900.html',
  });

  B.push({
    id: 'at-heiz', c: 'AT', cat: 'Wohnen',
    name: 'Heizkostenzuschuss',
    what: 'Einmalzahlung des Bundeslandes in der Heizsaison für Haushalte mit kleinem Einkommen.',
    amount: 'je nach Land ca. 100–450 € pro Saison',
    pre(p) {
      const lim = atAz(p) * 1.1;
      return p.income <= lim ? [2, `Einkommen unter ca. ${eur(lim)} – Grenzen je Bundesland.`] : null;
    },
    q: [],
    ev() { return [L.maybe, ['Nicht jedes Bundesland zahlt jedes Jahr; Antragsfrist meist Herbst bis Frühjahr.', 'Antrag meist über die Gemeinde.']]; },
    apply: { url: 'https://www.oesterreich.gv.at/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3.html', label: 'Übersicht (oesterreich.gv.at)', online: false, note: 'Antrag meist am Gemeindeamt.' },
    info: 'https://www.oesterreich.gv.at/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3.html',
  });

  B.push({
    id: 'at-pflege', c: 'AT', cat: 'Gesundheit',
    name: 'Pflegegeld',
    what: 'Bei Pflegebedarf von mehr als 65 Stunden pro Monat – einkommensunabhängig.',
    amount: 'ca. 206 € (Stufe 1) bis über 2.000 € (Stufe 7)',
    pre(p) { return has(p, 'care') ? [3, 'Pflegebedarf angegeben – einkommensunabhängig.'] : null; },
    q: [{ id: 'hours', t: 'Braucht die Person voraussichtlich mehr als 6 Monate lang Hilfe (Körperpflege, Haushalt, Einkaufen …)?', type: 'yn' }],
    ev(p, a) {
      if (a.hours === false) return [L.maybe, ['Pflegegeld setzt voraus, dass der Bedarf mindestens 6 Monate besteht.']];
      return [L.yes, ['Antrag beim Pensionsversicherungsträger der pflegebedürftigen Person; danach Begutachtung zu Hause.', 'Zusätzlich möglich: Förderung der 24-Stunden-Betreuung, Angehörigenbonus.']];
    },
    apply: { url: 'https://www.pv.at', label: 'Antrag bei der Pensionsversicherung', online: true },
    info: 'https://www.pv.at',
  });

  B.push({
    id: 'at-behindert', c: 'AT', cat: 'Gesundheit',
    name: 'Behindertenpass & Freibeträge',
    what: 'Ab Grad 50 %: Steuerfreibeträge, Kündigungsschutz (begünstigte Behinderte), Ermäßigungen.',
    amount: 'Steuerfreibetrag 124–726 € pro Jahr + Ermäßigungen',
    pre(p) { return has(p, 'disability') ? [3, 'Behinderung oder chronische Erkrankung angegeben.'] : null; },
    q: [],
    ev() { return [L.yes, ['Steuerliche Freibeträge schon ab 25 % Behinderung.', 'Für Kinder mit mind. 50 %: erhöhte Familienbeihilfe.']]; },
    apply: { url: 'https://www.sozialministeriumservice.gv.at', label: 'Antrag beim Sozialministeriumservice', online: true },
    info: 'https://www.sozialministeriumservice.gv.at',
  });

  B.push({
    id: 'at-anv', c: 'AT', cat: 'Steuern',
    name: 'Arbeitnehmer:innenveranlagung (+ Familienbonus)',
    what: 'Steuerausgleich: Werbungskosten, Familienbonus Plus, Negativsteuer für Geringverdiener – 5 Jahre rückwirkend.',
    amount: 'durchschnittlich mehrere hundert € pro Jahr; Familienbonus bis 2.000 € pro Kind',
    pre(p) {
      if (!['employed', 'retired', 'unemployed', 'parental'].includes(p.status)) return null;
      return p.kids.some(a => a < 18) ? [3, 'Mit Kindern unter 18 fast immer lohnend (Familienbonus Plus / Kindermehrbetrag).'] : [2, 'Oft Rückzahlung bei Jobwechsel, Pendeln, niedrigem Einkommen (Negativsteuer).'];
    },
    q: [{ id: 'filed', t: 'Hast du für die letzten 5 Jahre schon eine Arbeitnehmerveranlagung gemacht?', type: 'yn' }],
    ev(p, a) {
      const r = [];
      if (p.kids.some(x => x < 18)) r.push('Familienbonus Plus: bis 2.000 € pro Kind und Jahr; bei kleinem Einkommen Kindermehrbetrag (bis ca. 700 €).');
      if (p.income < 1500) r.push('Bei niedrigem Einkommen gibt es SV-Rückerstattung (Negativsteuer) – oft automatisch, aber prüfen.');
      if (a.filed === false) r.push('Bis 5 Jahre rückwirkend möglich – also jetzt noch ab 2021.');
      return [a.filed === false || p.kids.length ? L.yes : L.maybe, r.length ? r : ['Pendlerpauschale, Fortbildungen, Kirchenbeitrag, Spenden ansetzen.']];
    },
    apply: { url: 'https://finanzonline.bmf.gv.at', label: 'FinanzOnline (mit ID Austria)', online: true },
    info: 'https://www.bmf.gv.at',
  });

  window.BENEFITS = B;
  window.LEVELS = L;
})();
