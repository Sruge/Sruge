/* Leistungen Österreich. Aufbau einer Leistung: siehe README.md.
 * checked = Monat der letzten Prüfung (YYYY-MM), src = Quellen der Prüfung, until = bekanntes Ende (befristet).
 */
(function () {
  const { v, L, eur, ct, has, kids } = H;
  const C = '2026-12';
  const B = (o) => BENEFITS.push(Object.assign({ c: 'AT', checked: C }, o));
  const OE = 'https://www.oesterreich.gv.at';
  const HILFE = `${OE}/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3.html`;
  const employed = p => ['employed', 'parental'].includes(p.status);

  /* ============ Existenzsicherung, Wohnen ============ */

  B({
    id: 'at-sozialhilfe', verify: 'Sozialhilfe NEU (Integrationsphase) – Beschluss und Inkrafttreten', cat: 'Existenzsicherung',
    name: 'Sozialhilfe / Mindestsicherung',
    what: 'Deckt Lebensunterhalt und Wohnen, auch als Aufstockung zu niedrigem Einkommen (Bundesland-Regelung).',
    amount: `max. ca. ${eur(v('atSh'))} (Alleinstehend, 12×/Jahr), Paare ca. 1.722 €`,
    pre(p) {
      if (p.age < 18) return null;
      if (p.status === 'student') return [1, 'Studierende sind meist ausgeschlossen.'];
      const need = H.atShNeed(p);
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
      const need = H.atShNeed(p), r = [];
      let lv = p.income < need - 30 ? L.yes : p.income < need + 150 ? L.maybe : L.no;
      r.push(`Richtsatz für deinen Haushalt ca. ${eur(need)}, Einkommen ${eur(p.income)}.`);
      if (lv >= L.maybe && need > p.income) r.push(`Möglicher Anspruch grob: ca. ${eur(need - p.income)} pro Monat (Familienbeihilfe zählt nicht als Einkommen).`);
      if (a.years === false) { lv = L.no; r.push('Drittstaatsangehörige brauchen meist 5 Jahre rechtmäßigen Aufenthalt.'); }
      if (p.cit === 'protected') r.push('Asylberechtigte haben Anspruch; subsidiär Schutzberechtigte in vielen Ländern (z. B. Tirol seit 2026) nur Grundversorgung.');
      if (a.assets === true) { lv = Math.min(lv, L.maybe); r.push('Vermögen über dem Freibetrag (ca. 7.380 € pro Erwachsenem) muss zuerst verwertet werden.'); }
      if (a.work === false) { lv = Math.min(lv, L.maybe); r.push('Arbeitsbereitschaft ist Voraussetzung (Ausnahmen: Pension, Betreuung kleiner Kinder, Pflege, Krankheit).'); }
      r.push('Höhe und Regeln je Bundesland; eine bundesweite Reform („Sozialhilfe NEU“) ist für 2027 angekündigt, aber noch nicht beschlossen.');
      return [lv, r];
    },
    apply: { url: `${OE}/lebenslagen/Ich-ben%C3%B6tige-finanzielle-Unterst%C3%BCtzung/finanzielle-unterst%C3%BCtzung-sozialhilfe-bzw-mindestsicherung.html`, label: 'Zuständige Stelle im Bundesland (oesterreich.gv.at)', online: false, note: 'Antrag bei Bezirkshauptmannschaft/Magistrat (Wien: MA 40) – teils online.' },
    info: 'https://www.sozialministerium.gv.at/Themen/Soziales/Sozialhilfe-und-Mindestsicherung/Leistungen.html',
    src: ['https://www.sozialministerium.gv.at/Themen/Soziales/Sozialhilfe-und-Mindestsicherung/Leistungen.html', 'https://www.tirol.gv.at/fileadmin/bezirke-gemeinden/kitzbuehel/downloads/Informationsblatt_Mindestsicherungtirol_deutsch_2026.pdf'],
  });

  const WBH = {
    'Oberösterreich': 'https://www.land-oberoesterreich.gv.at/wohnbeihilfe.htm',
    'Kärnten': 'https://www.ktn.gv.at/Service/Formulare-und-Leistungen/BW-L58',
  };
  B({
    id: 'at-wohnbeihilfe', verify: 'Direkte Wohnbeihilfe-Links für NÖ, Salzburg, Tirol, Vorarlberg, Burgenland, Steiermark, Wien', cat: 'Wohnen',
    name: 'Wohnbeihilfe / Wohnzuschuss',
    what: 'Zuschuss zur Miete, wenn die Wohnkosten im Verhältnis zum Einkommen hoch sind (Landesleistung).',
    amount: 'je nach Bundesland, häufig 50–300 €',
    pre(p) {
      if (p.housing !== 'rent') return null;
      const lim = H.atAz(p) * 1.6;
      if (p.income > lim) return [1, `Einkommen eher über den Grenzen (grob ca. ${eur(lim)}).`];
      if (p.housingCost && p.housingCost / Math.max(p.income, 1) < 0.2) return [2, 'Einkommen passt, aber Mietbelastung eher niedrig.'];
      return [3, 'Einkommen im typischen Wohnbeihilfe-Bereich.'];
    },
    q: [
      { id: 'main', t: 'Ist die Wohnung dein Hauptwohnsitz und hast du einen Mietvertrag auf deinen Namen?', type: 'yn' },
      { id: 'years', t: 'Lebst du seit mindestens 5 Jahren in Österreich?', type: 'yn', show: p => p.cit === 'third' },
    ],
    ev(p, a) {
      const lim = H.atAz(p) * 1.6, r = [];
      let lv = p.income <= lim ? L.yes : p.income <= lim * 1.15 ? L.maybe : L.no;
      r.push(`Grobe Einkommensgrenze für deinen Haushalt: ca. ${eur(lim)} netto.`);
      if (p.housingCost) r.push(`Mietbelastung: ${Math.round(p.housingCost / Math.max(p.income, 1) * 100)} % des Einkommens – je höher, desto eher Anspruch.`);
      if (a.main === false) { lv = L.no; r.push('Nur für den Hauptwohnsitz mit eigenem Mietvertrag.'); }
      if (a.years === false) { lv = Math.min(lv, L.maybe); r.push('Viele Länder verlangen für Drittstaatsangehörige 5 Jahre Aufenthalt.'); }
      if (p.region === 'Wien') r.push('Wien: Wohnbeihilfe bei der MA 50 – auch für private Mietwohnungen.');
      return [lv, r];
    },
    apply: { url: `${OE}/de/themen/bauen_und_wohnen/wohnen/8/3/Seite.210172`, label: 'Wohnbeihilfe deines Bundeslandes (Übersicht)', online: false, note: 'In mehreren Ländern online mit ID Austria.' },
    applyFor: p => WBH[p.region] && { url: WBH[p.region], label: `Wohnbeihilfe ${p.region}`, online: true },
    info: `${OE}/de/themen/bauen_und_wohnen/wohnen/8/3/Seite.210172`,
    src: [`${OE}/de/themen/bauen_und_wohnen/wohnen/8/3/Seite.210172`, ...Object.values(WBH)],
  });

  const HKZ = {
    'Niederösterreich': ['150 €, Antrag 11.11.2026–31.3.2027 am Gemeindeamt', 'https://www.noe.gv.at/heizkostenzuschuss'],
    'Steiermark': ['340 €, Antrag seit 1.10.2026', 'https://www.soziales.steiermark.at'],
    'Oberösterreich': ['200 €, Online-Antrag 11.1.–19.3.2027', 'https://www.land-oberoesterreich.gv.at/heizkostenzuschuss.htm'],
    'Tirol': ['250 € – Antragsfrist endete am 31.10.2026', 'https://www.tirol.gv.at'],
    'Salzburg': ['250 € – Antragsfrist endete am 30.9.2026', 'https://www.salzburg.gv.at'],
    'Wien': ['kein pauschaler Zuschuss – einmalige Hilfe über die MA 40 möglich', 'https://www.wien.gv.at'],
  };
  B({
    id: 'at-heiz', verify: 'Heizkostenzuschuss 2026/27 Vorarlberg, Kärnten, Burgenland', cat: 'Wohnen',
    name: 'Heizkostenzuschuss',
    what: 'Einmalzahlung des Bundeslandes in der Heizsaison für Haushalte mit kleinem Einkommen.',
    amount: 'je nach Land ca. 150–340 € pro Saison',
    pre(p) {
      const lim = H.atAz(p) * 1.1;
      if (p.income > lim) return null;
      const info = HKZ[p.region];
      if (info && /endete|kein pauschaler/.test(info[0])) return [1, `${p.region}: ${info[0]}.`];
      return [2, `Einkommen unter ca. ${eur(lim)} – Grenzen je Bundesland.`];
    },
    q: [],
    ev(p) {
      const info = HKZ[p.region];
      if (info) return [/endete|kein pauschaler/.test(info[0]) ? L.no : L.yes, [`${p.region}: ${info[0]}.`, 'Einkommensgrenze liegt meist um den Ausgleichszulagen-Richtsatz.']];
      return [L.maybe, [`Für ${p.region} lagen bei der letzten Prüfung keine bestätigten Daten für 2026/27 vor – beim Land bzw. der Gemeinde nachfragen.`]];
    },
    apply: { url: HILFE, label: 'Übersicht (oesterreich.gv.at)', online: false, note: 'Antrag meist am Gemeindeamt.' },
    applyFor: p => HKZ[p.region] && { url: HKZ[p.region][1], label: `Heizkostenzuschuss ${p.region}`, online: p.region === 'Oberösterreich' },
    info: HILFE,
    src: Object.values(HKZ).map(x => x[1]),
  });

  /* ============ Familie ============ */

  B({
    id: 'at-fbh', cat: 'Familie',
    name: 'Familienbeihilfe + Kinderabsetzbetrag',
    what: 'Für Kinder bis 18, in Ausbildung bis 24 (in Ausnahmen 25).',
    amount: `${ct(v('atFbh')[0])}–${ct(v('atFbh')[3])} € je nach Alter + ${ct(v('atKab'))} € Kinderabsetzbetrag pro Kind`,
    pre(p) {
      const k = kids(p, 25);
      if (!k) return null;
      return p.cit === 'third' ? [2, 'Nur bei rechtmäßigem Aufenthalt (NAG-Titel oder Asyl).'] : [3, `${k} Kind/er im Haushalt.`];
    },
    q: [{ id: 'already', t: 'Bekommst du bereits Familienbeihilfe für alle Kinder?', type: 'yn' }],
    ev(p, a) {
      if (a.already === true) return [L.no, ['Bereits erhalten. Tipp: Bei Kindern ab 18 Ausbildungsnachweis nicht vergessen; Schulstartgeld (121,40 €) kommt im August automatisch.']];
      return [L.yes, ['Bei Geburt in Österreich meist automatisch (antragslos), sonst Antrag beim Finanzamt.', 'Rückwirkend bis zu 5 Jahre.', 'Mit erheblicher Behinderung des Kindes: erhöhte Familienbeihilfe (+189,20 €).', 'Beträge sind 2026 und 2027 eingefroren.']];
    },
    apply: { url: 'https://finanzonline.bmf.gv.at', label: 'Antrag über FinanzOnline / Finanzamt', online: true },
    info: `${OE}/de/themen/familie_und_partnerschaft/familienbeihilfe/Seite.450233`,
    src: [`${OE}/de/themen/familie_und_partnerschaft/familienbeihilfe/Seite.450233`],
  });

  B({
    id: 'at-wochengeld', cat: 'Familie',
    name: 'Wochengeld',
    what: 'Ersetzt das Einkommen im Mutterschutz – meist 8 Wochen vor bis 8 Wochen nach der Geburt.',
    amount: 'Durchschnittsnetto der letzten 3 Monate; Selbstständige 72,18 €/Tag; AMS-Bezieherinnen 180 % der Leistung',
    pre(p) { return has(p, 'pregnant') ? [3, 'Schwangerschaft angegeben.'] : null; },
    q: [{ id: 'ins', t: 'Bist du angestellt, selbstständig versichert oder beziehst du AMS-Leistungen?', type: 'yn' }],
    ev(p, a) {
      if (a.ins === false) return [L.no, ['Geringfügig Beschäftigte nur mit Selbstversicherung; sonst kein Wochengeld – Kinderbetreuungsgeld gibt es trotzdem.']];
      return [L.yes, ['Antrag bei der Krankenkasse (ÖGK bzw. SVS) mit der Bestätigung über den voraussichtlichen Geburtstermin.']];
    },
    apply: { url: 'https://www.gesundheitskasse.at', label: 'Antrag bei der Krankenkasse (ÖGK)', online: true },
    info: `${OE}/themen/familie_und_partnerschaft/geburt-eines-kindes/5/1/wochengeld.html`,
    src: [`${OE}/themen/familie_und_partnerschaft/geburt-eines-kindes/5/1/wochengeld.html`],
  });

  B({
    id: 'at-kbg', cat: 'Familie',
    name: 'Kinderbetreuungsgeld',
    what: 'Für Eltern kleiner Kinder – pauschal (Konto) oder einkommensabhängig.',
    amount: 'pauschal 17,65–41,14 € pro Tag, einkommensabhängig 80 % bis max. 80,12 € pro Tag',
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
      const r = ['Zuverdienstgrenze: einkommensabhängig 8.600 €/Jahr, pauschal 60 % des Vorjahreseinkommens bzw. mind. ca. 18.000 €.'];
      if (a.fbh === false) return [L.maybe, ['Voraussetzung ist Familienbeihilfe – zuerst diese beantragen.', ...r]];
      if (a.mkp === false) r.push('Fehlende Eltern-Kind-Pass-Untersuchungen kürzen das KBG um 1.300 € pro Elternteil.');
      r.push('Variante vor dem Antrag gut wählen – Wechsel ist danach kaum möglich. Bei geringem Einkommen: Beihilfe 6,06 €/Tag zusätzlich.');
      return [L.yes, r];
    },
    apply: { url: 'https://www.gesundheitskasse.at', label: 'Antrag bei der Krankenkasse (ÖGK, online mit ID Austria)', online: true },
    info: `${OE}/themen/familie_und_partnerschaft/finanzielle-unterstuetzungen/3/2/Seite.080613.html`,
    src: [`${OE}/themen/familie_und_partnerschaft/finanzielle-unterstuetzungen/3/2/Seite.080613.html`],
  });

  B({
    id: 'at-familienzeit', cat: 'Familie',
    name: 'Familienzeitbonus („Papamonat“)',
    what: 'Für Väter bzw. zweite Elternteile, die direkt nach der Geburt einen Monat zu Hause bleiben.',
    amount: '54,87 € pro Tag, 28–31 Tage (max. ca. 1.700 €)',
    pre(p) { return (has(p, 'pregnant') || p.kids.some(a => a < 1)) && (p.partner || employed(p)) ? [2, 'Baby oder Schwangerschaft angegeben.'] : null; },
    q: [{ id: 'work', t: 'War der Vater/zweite Elternteil in den 6 Monaten vor der Geburt durchgehend erwerbstätig?', type: 'yn' }],
    ev(p, a) {
      if (a.work === false) return [L.no, ['Voraussetzung sind 182 Tage kranken- und pensionsversicherte Erwerbstätigkeit.']];
      return [L.yes, ['Antrag binnen 121 Tagen ab Geburt bei der Krankenkasse.', 'Rechtsanspruch auf den Papamonat für Angestellte – rechtzeitig beim Arbeitgeber ankündigen.']];
    },
    apply: { url: 'https://www.gesundheitskasse.at', label: 'Antrag bei der Krankenkasse (ÖGK)', online: true },
    info: `${OE}/themen/familie_und_partnerschaft/finanzielle-unterstuetzungen/Seite.080623.html`,
    src: [`${OE}/themen/familie_und_partnerschaft/finanzielle-unterstuetzungen/Seite.080623.html`],
  });

  B({
    id: 'at-uv', cat: 'Familie',
    name: 'Unterhaltsvorschuss',
    what: 'Der Staat streckt Kindesunterhalt vor, wenn der andere Elternteil nicht zahlt.',
    amount: 'bis zur Höhe des festgesetzten Unterhalts',
    pre(p) { return !p.partner && kids(p) ? [2, 'Alleinerziehend mit minderjährigem Kind.'] : null; },
    q: [
      { id: 'title', t: 'Gibt es einen Unterhaltstitel (Gerichtsbeschluss oder Vergleich)?', type: 'yn' },
      { id: 'paid', t: 'Zahlt der andere Elternteil regelmäßig?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.paid === true) return [L.no, ['Bei regelmäßiger Zahlung kein Vorschuss nötig.']];
      if (a.title === false) return [L.maybe, ['Zuerst Unterhalt festsetzen lassen (Kinder- und Jugendhilfe hilft kostenlos), dann Vorschuss beantragen.']];
      return [L.yes, ['Antrag beim Bezirksgericht – die Kinder- und Jugendhilfe unterstützt.']];
    },
    apply: { url: `${OE}/themen/steuern_und_finanzen/unterhalt/2/5/Seite.490550.html`, label: 'Infos (Antrag beim Bezirksgericht)', online: false },
    info: `${OE}/themen/steuern_und_finanzen/unterhalt/2/5/Seite.490550.html`,
    src: [`${OE}/themen/steuern_und_finanzen/unterhalt/2/5/Seite.490550.html`],
  });

  B({
    id: 'at-schule', verify: 'Höchstbetrag Schulveranstaltungshilfe (294 € oder 302 €)', cat: 'Familie',
    name: 'Schulveranstaltungshilfe & Schulbeihilfe',
    what: 'Zuschuss zu Schulskikurs, Sportwoche, Projekttagen und – ab der 10. Schulstufe – Schulbeihilfe bei geringem Einkommen.',
    amount: 'Schulveranstaltungshilfe ca. 300 € pro Schuljahr (Bund) + Landeszuschüsse',
    pre(p) { return p.kids.some(a => a >= 6 && a < 20) && H.lowIncome(p) ? [2, 'Schulkind und eher geringes Familieneinkommen.'] : null; },
    q: [],
    ev() { return [L.maybe, ['Antrag bis 30. April des Schuljahres über die Schule bei der Bildungsdirektion.', 'Viele Länder zahlen zusätzlich (z. B. Tirol, Oberösterreich).']]; },
    apply: { url: `${OE}/themen/bildung_und_ausbildung/schulen/1/Seite.1760290.html`, label: 'Infos zur Schulveranstaltungshilfe', online: false },
    info: `${OE}/themen/bildung_und_ausbildung/schulen/1/Seite.1760210.html`,
    src: [`${OE}/themen/bildung_und_ausbildung/schulen/1/Seite.1760290.html`],
  });

  /* ============ Arbeit, Ausbildung, Alter ============ */

  B({
    id: 'at-ams', cat: 'Arbeit',
    name: 'Arbeitslosengeld / Notstandshilfe',
    what: 'Versicherungsleistung des AMS nach Jobverlust; danach Notstandshilfe.',
    amount: 'ca. 55 % des früheren Nettoeinkommens + Familienzuschläge',
    pre(p) { return p.status === 'unemployed' ? [3, 'Du bist arbeitslos.'] : null; },
    q: [
      { id: 'insured', t: 'Warst du in den letzten 2 Jahren mind. 52 Wochen arbeitslosenversichert beschäftigt (unter 25: 26 Wochen in 1 Jahr)?', type: 'yn' },
      { id: 'registered', t: 'Bist du beim AMS arbeitslos gemeldet?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.insured === false) return [L.maybe, ['Ohne Anwartschaft kein Arbeitslosengeld – bei früherem Bezug reichen 28 Wochen in 1 Jahr. Sonst Sozialhilfe prüfen.']];
      const r = [];
      if (a.registered === false) r.push('Sofort beim AMS melden – Geld gibt es erst ab dem Tag der Meldung.');
      r.push('Nach Ende des Arbeitslosengeldes Notstandshilfe beantragen.');
      return [L.yes, r];
    },
    apply: { url: 'https://www.e-ams.at', label: 'Online über das eAMS-Konto', online: true },
    info: 'https://www.ams.at',
    src: ['https://www.ams.at'],
  });

  B({
    id: 'at-stip', cat: 'Ausbildung',
    name: 'Studienbeihilfe',
    what: 'Für Studierende aus Familien mit geringerem Einkommen oder Selbsterhalter:innen.',
    amount: `bis ${eur(v('atStipMax'))} pro Monat (ab 27 Jahren 1.151 €), seit September 2026 erhöht`,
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
    src: ['https://www.stipendium.at'],
  });

  B({
    id: 'at-az', cat: 'Alter',
    name: 'Ausgleichszulage (Mindestpension)',
    what: 'Hebt eine niedrige Pension auf den Richtsatz an.',
    amount: `Differenz auf ${eur(v('atAzSingle'))} (Alleinstehend) bzw. ${eur(v('atAzCouple'))} (Paare)`,
    pre(p) {
      if (p.status !== 'retired' && p.age < 60) return null;
      const lim = H.atAz(p);
      return p.income < lim ? [3, `Haushaltseinkommen unter dem Richtsatz von ${eur(lim)}.`] : [1, `Einkommen über dem Richtsatz von ${eur(lim)}.`];
    },
    q: [{ id: 'pension', t: 'Beziehst du eine österreichische Pension und lebst dauerhaft in Österreich?', type: 'yn' }],
    ev(p, a) {
      if (a.pension === false) return [L.no, ['Voraussetzung ist eine Pension aus Österreich und der gewöhnliche Aufenthalt hier.']];
      const lim = H.atAz(p), [lv] = this.pre(p);
      const r = [`Richtsatz ${eur(lim)} · Einkommen ${eur(p.income)}.`];
      if (p.income < lim) r.push(`Mögliche Zulage ca. ${eur(lim - p.income)} pro Monat (14×).`);
      r.push('Dazu auch Rezeptgebühren- und ORF-Befreiung beantragen.');
      return [lv, r];
    },
    apply: { url: 'https://www.pv.at', label: 'Pensionsversicherungsanstalt', online: true },
    info: 'https://www.pv.at',
    src: ['https://pvoe.at/fileadmin/user_upload/pvoe-bund/Dokumente_PVOE-Analysen/WichtigeZahlen2026.pdf'],
  });

  /* ============ Gebühren, Alltag ============ */

  B({
    id: 'at-rezept', cat: 'Gebühren',
    name: 'Rezeptgebührenbefreiung',
    what: 'Keine Rezeptgebühr (7,55 € pro Packung) und kein Service-Entgelt für die e-card.',
    amount: 'spart schnell 100–500 € im Jahr',
    pre(p) {
      const lim = (p.partner ? v('atAzCouple') : v('atAzSingle')) * (has(p, 'disability') ? 1.15 : 1) + p.kids.length * v('atAzKid');
      return p.income <= lim ? [3, `Einkommen unter ${eur(lim)}.`] : p.income <= lim * 1.15 ? [1, `Grenze ${eur(lim)} knapp überschritten.`] : null;
    },
    q: [{ id: 'chronic', t: 'Bist du chronisch krank (erhöhter Medikamentenbedarf)?', type: 'yn' }],
    ev(p, a) {
      const lim = (p.partner ? v('atAzCouple') : v('atAzSingle')) * (a.chronic ? 1.15 : 1) + p.kids.length * v('atAzKid');
      const r = [`Grenze für dich: ca. ${eur(lim)} netto.`];
      if (p.income > lim) r.push('Unabhängig davon gilt die Rezeptgebühren-Obergrenze: max. 2 % des Jahresnettoeinkommens – seit 2026 zählen auch günstigere Medikamente dazu.');
      return [p.income <= lim ? L.yes : L.maybe, r];
    },
    apply: { url: 'https://www.gesundheitskasse.at', label: 'Antrag bei der Krankenkasse (ÖGK)', online: true },
    info: 'https://www.gesundheitskasse.at',
    src: ['https://www.oegb.at/content/dam/oegb/downloads/OEGB_Info_kompakt_Medikamente_2026.pdf'],
  });

  B({
    id: 'at-orf', cat: 'Gebühren',
    name: 'ORF-Beitrag-Befreiung + Strom-Sozialtarif',
    what: 'Befreiung vom ORF-Beitrag und Zuschuss zu Telefon/Internet; seit April 2026 automatisch auch der günstige Strom-Sozialtarif.',
    amount: 'ORF-Beitrag 15,30 €/Monat + Telefonzuschuss + Strom um ca. 6 ct/kWh für 2.900 kWh',
    pre(p) {
      const lim = H.atOrf(p);
      if (p.income > lim * 1.1) return null;
      return p.income <= lim ? [3, `Haushaltseinkommen unter ${eur(lim)}.`] : [2, 'Einkommen knapp an der Grenze – Abzüge (Miete, außergewöhnliche Belastungen) helfen.'];
    },
    q: [{ id: 'base', t: 'Beziehst du Pension, Pflegegeld, Arbeitslosengeld/Notstandshilfe, Sozialhilfe, Studienbeihilfe, Kinderbetreuungsgeld oder Ausgleichszulage?', type: 'yn' }],
    ev(p, a) {
      const lim = H.atOrf(p), r = [`Grenze 2026: ${eur(lim)} netto für ${p.hh} Person/en (Wohnkosten können abgezogen werden).`];
      if (a.base === false) return [L.no, [...r, 'Neben dem Einkommen muss eine dieser Leistungen bezogen werden.']];
      r.push('Gilt ab dem Folgemonat, max. 5 Jahre – rechtzeitig verlängern.', 'Strom-Sozialtarif: mit Befreiungsbescheid und Zählpunktnummer beim Stromlieferanten (nicht für Studierende).');
      return [p.income <= lim ? L.yes : L.maybe, r];
    },
    apply: { url: 'https://www.obs.at', label: 'Antrag beim ORF-Beitrags Service (obs.at)', online: true, note: 'Auch über das Gemeindeamt möglich.' },
    info: `${OE}/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3/Seite.1693900.html`,
    src: [`${OE}/themen/hilfe_und_finanzielle_unterstuetzung_erhalten/3/Seite.1693900.html`, 'https://www.bmwet.gv.at/Services/Infos-FAQ/sozialtarif.html'],
  });

  B({
    id: 'at-kultur', cat: 'Alltag',
    name: 'Kulturpass „Hunger auf Kunst und Kultur“',
    what: 'Gratis-Eintritt in hunderte Museen, Theater, Kinos und Konzerte für Menschen mit wenig Geld.',
    amount: 'freier Eintritt',
    pre(p) { return H.lowIncome(p) ? [2, 'Für Bezieher:innen von Sozialhilfe, Ausgleichszulage, AMS-Leistungen, ORF-Befreiung u. a.'] : null; },
    q: [],
    ev(p) { return [L.maybe, [p.region === 'Kärnten' ? 'In Kärnten gibt es die Aktion derzeit nicht.' : 'Kulturpass bei einer Ausgabestelle (Sozialamt, Beratungsstellen) mit Nachweis holen.', 'Kinder ab 10 können einen eigenen Pass bekommen.']]; },
    apply: { url: 'https://www.hungeraufkunstundkultur.at', label: 'Hunger auf Kunst und Kultur', online: false },
    info: 'https://www.hungeraufkunstundkultur.at',
    src: ['https://www.hungeraufkunstundkultur.at'],
  });

  B({
    id: 'at-klimaticket', cat: 'Mobilität',
    name: 'KlimaTicket Ö ermäßigt',
    what: 'Öffis in ganz Österreich ein Jahr lang – günstiger für Junge, Senior:innen und Menschen mit Behinderung.',
    amount: `${v('atKlima')[1].toLocaleString('de-DE')} € statt ${v('atKlima')[0].toLocaleString('de-DE')} € pro Jahr`,
    pre(p) {
      if (p.age < 26) return [2, 'KlimaTicket Jugend (unter 26).'];
      if (p.age >= 65) return [2, 'KlimaTicket Senior (ab 65).'];
      if (has(p, 'disability')) return [2, 'KlimaTicket Spezial mit Behindertenpass (mind. 70 %).'];
      return null;
    },
    q: [],
    ev() { return [L.maybe, ['Lohnt sich ab regelmäßigen Fahrten; viele Bundesländer haben günstigere regionale Tickets (teils mit Sozialermäßigung).', 'Für 2027 ist eine Preiserhöhung um max. 2 % geplant.']]; },
    apply: { url: 'https://www.klimaticket.at', label: 'KlimaTicket kaufen', online: true },
    info: 'https://www.klimaticket.at',
    src: ['https://www.klimaticket.at'],
  });

  B({
    id: 'at-schulden', cat: 'Beratung',
    name: 'Kostenlose Schuldenberatung',
    what: 'Staatlich anerkannte Schuldenberatungen helfen kostenlos – bis zum Privatkonkurs.',
    amount: 'kostenlos',
    pre(p) { return H.lowIncome(p) ? [2, 'Bei knappem Budget lohnt sich frühe Beratung.'] : null; },
    q: [{ id: 'debt', t: 'Hast du Schulden, die du nicht mehr regelmäßig bedienen kannst?', type: 'yn' }],
    ev(p, a) { return a.debt === true ? [L.yes, ['Früh hingehen – Exekution und Gehaltspfändung lassen sich oft abwenden.']] : [L.maybe, ['Gut zu wissen für den Notfall.']]; },
    apply: { url: 'https://www.schuldenberatung.at', label: 'Schuldenberatung in deinem Bundesland', online: false },
    info: 'https://www.schuldenberatung.at',
    src: ['https://www.schuldenberatung.at'],
  });

  B({
    id: 'at-anv', cat: 'Steuern',
    name: 'Arbeitnehmer:innenveranlagung (+ Familienbonus)',
    what: 'Steuerausgleich: Werbungskosten, Familienbonus Plus, Negativsteuer für Geringverdiener – 5 Jahre rückwirkend.',
    amount: 'oft mehrere hundert € pro Jahr; Familienbonus bis 2.000 € pro Kind unter 18',
    pre(p) {
      if (!['employed', 'retired', 'unemployed', 'parental'].includes(p.status)) return null;
      return kids(p) ? [3, 'Mit Kindern unter 18 fast immer lohnend (Familienbonus Plus / Kindermehrbetrag).'] : [2, 'Oft Rückzahlung bei Jobwechsel, Pendeln, niedrigem Einkommen (Negativsteuer).'];
    },
    q: [{ id: 'filed', t: 'Hast du für die letzten 5 Jahre schon eine Arbeitnehmerveranlagung gemacht?', type: 'yn' }],
    ev(p, a) {
      const r = [];
      if (kids(p)) r.push('Familienbonus Plus: bis 2.000 € pro Kind und Jahr (ab 18: 700 €); bei kleinem Einkommen Kindermehrbetrag bis 700 €. Ab 2027 kommen Einschränkungen.');
      if (p.income < 1500) r.push('Bei niedrigem Einkommen gibt es SV-Rückerstattung (Negativsteuer) – oft automatisch, aber prüfen.');
      if (a.filed === false) r.push('Bis 5 Jahre rückwirkend möglich – jetzt noch ab 2021.');
      return [a.filed === false || kids(p) ? L.yes : L.maybe, r.length ? r : ['Pendlerpauschale, Fortbildungen, Kirchenbeitrag, Spenden ansetzen.']];
    },
    apply: { url: 'https://finanzonline.bmf.gv.at', label: 'FinanzOnline (mit ID Austria)', online: true },
    info: 'https://www.bmf.gv.at',
    src: ['https://www.bmf.gv.at'],
  });

  /* ============ Gesundheit, Pflege ============ */

  B({
    id: 'at-pflege', cat: 'Gesundheit',
    name: 'Pflegegeld',
    what: 'Bei Pflegebedarf von mehr als 65 Stunden pro Monat – einkommensunabhängig.',
    amount: `${ct(v('atPflege1'))} € (Stufe 1) bis 2.214,80 € (Stufe 7)`,
    pre(p) { return has(p, 'care') || has(p, 'carer') ? [3, 'Pflegebedarf angegeben – einkommensunabhängig.'] : null; },
    q: [{ id: 'hours', t: 'Braucht die Person voraussichtlich mehr als 6 Monate lang Hilfe (Körperpflege, Haushalt, Einkaufen …)?', type: 'yn' }],
    ev(p, a) {
      if (a.hours === false) return [L.maybe, ['Pflegegeld setzt voraus, dass der Bedarf mindestens 6 Monate besteht.']];
      return [L.yes, ['Antrag beim Pensionsversicherungsträger der pflegebedürftigen Person; danach Begutachtung zu Hause.']];
    },
    apply: { url: 'https://www.pv.at', label: 'Antrag bei der Pensionsversicherung', online: true },
    info: `${OE}/themen/pflege/4/Seite.360516.html`,
    src: [`${OE}/themen/pflege/4/Seite.360516.html`],
  });

  B({
    id: 'at-24h', verify: 'Aktuelle Einkommensgrenze 24-Stunden-Betreuung', cat: 'Gesundheit',
    name: 'Förderung 24-Stunden-Betreuung',
    what: 'Zuschuss, wenn eine pflegebedürftige Person zu Hause von selbstständigen Betreuer:innen versorgt wird.',
    amount: 'bis 800 € pro Monat (zwei Betreuungskräfte)',
    pre(p) { return has(p, 'care') || has(p, 'carer') ? [2, 'Ab Pflegegeld-Stufe 3 (NÖ eigene Förderung auch für Stufe 1–2).'] : null; },
    q: [{ id: 'stufe', t: 'Hat die Person mindestens Pflegegeld-Stufe 3 und ist rund um die Uhr Betreuung nötig?', type: 'yn' }],
    ev(p, a) {
      if (a.stufe === false) return [L.no, ['Nur ab Pflegegeld-Stufe 3 (Ausnahme NÖ).']];
      return [L.maybe, ['Einkommensgrenze der betreuten Person (historisch 2.500 € netto) – aktuellen Wert bei der Landesstelle erfragen.', 'Antrag beim Sozialministeriumservice, Hausbesuch zur Prüfung.']];
    },
    apply: { url: 'https://www.sozialministeriumservice.gv.at', label: 'Antrag beim Sozialministeriumservice', online: false },
    info: `${OE}/themen/pflege/1/Seite.360534.html`,
    src: [`${OE}/themen/pflege/1/Seite.360534.html`],
  });

  B({
    id: 'at-pflegekarenz', cat: 'Gesundheit',
    name: 'Pflegekarenz / Pflegeteilzeit + Pflegekarenzgeld',
    what: 'Bis zu 3 Monate Auszeit oder Teilzeit vom Job für die Pflege Angehöriger – mit Rechtsanspruch auf das Geld.',
    amount: `wie Arbeitslosengeld: 55 % netto + Kinderzuschläge, mind. ${ct(v('atGering'))} € pro Monat`,
    pre(p) { return has(p, 'carer') ? (employed(p) ? [3, 'Du pflegst Angehörige und bist angestellt.'] : [1, 'Nur für unselbstständig Beschäftigte (und AMS-Abmeldung).']) : null; },
    q: [{ id: 'stufe', t: 'Bezieht die gepflegte Person Pflegegeld ab Stufe 3 (bei Demenz oder Minderjährigen ab Stufe 1)?', type: 'yn' }],
    ev(p, a) {
      if (a.stufe === false) return [L.no, ['Pflegegeld-Stufe 3 ist Voraussetzung (Ausnahmen Demenz, Minderjährige).']];
      return [L.yes, ['Vereinbarung mit dem Arbeitgeber nötig (bei mehr als 5 Beschäftigten Rechtsanspruch auf 2 Wochen, bis 4 Wochen).', 'Antrag beim Sozialministeriumservice innerhalb von 2 Monaten ab Beginn.']];
    },
    apply: { url: 'https://www.sozialministeriumservice.gv.at', label: 'Sozialministeriumservice – Pflegekarenzgeld', online: false },
    info: `${OE}/themen/pflege/5/1/Seite.360529.html`,
    src: [`${OE}/themen/pflege/5/1/Seite.360529.html`],
  });

  B({
    id: 'at-angbonus', cat: 'Gesundheit',
    name: 'Angehörigenbonus',
    what: 'Monatlicher Bonus für Angehörige, die jemanden ab Pflegegeld-Stufe 4 seit mind. einem Jahr zu Hause pflegen.',
    amount: `${ct(v('atAngBonus')[0])} € pro Monat`,
    pre(p) {
      if (!has(p, 'carer')) return null;
      return p.income <= v('atAngBonus')[1] * (p.partner ? 1.6 : 1) ? [2, 'Du pflegst Angehörige.'] : [1, `Einkommensgrenze ${eur(v('atAngBonus')[1])} netto (eigenes Einkommen) vermutlich überschritten.`];
    },
    q: [
      { id: 'stufe', t: 'Hat die gepflegte Person Pflegegeld ab Stufe 4 und pflegst du sie seit mind. 1 Jahr überwiegend?', type: 'yn' },
      { id: 'inc', t: `Liegt dein eigenes Nettoeinkommen unter ${eur(v('atAngBonus')[1])} pro Monat?`, type: 'yn' },
    ],
    ev(p, a) {
      if (a.stufe === false || a.inc === false) return [L.no, ['Voraussetzungen: Stufe 4+, 1 Jahr Pflege, eigenes Einkommen unter der Grenze.']];
      return [L.yes, ['Pensionist:innen und Selbstversicherte bekommen ihn teils automatisch; sonst Antrag beim Sozialministeriumservice.']];
    },
    apply: { url: 'https://www.sozialministeriumservice.gv.at', label: 'Sozialministeriumservice', online: false },
    info: `${OE}/themen/pflege/5/Seite.360524.html`,
    src: [`${OE}/themen/pflege/5/Seite.360524.html`],
  });

  B({
    id: 'at-behindert', cat: 'Gesundheit',
    name: 'Behindertenpass & Freibeträge',
    what: 'Ab Grad 50 %: Steuerfreibeträge, Kündigungsschutz (begünstigte Behinderte), Ermäßigungen.',
    amount: 'Steuerfreibetrag 124–726 € pro Jahr + Ermäßigungen',
    pre(p) { return has(p, 'disability') ? [3, 'Behinderung oder chronische Erkrankung angegeben.'] : null; },
    q: [],
    ev() { return [L.yes, ['Steuerliche Freibeträge schon ab 25 % Behinderung.', 'Für Kinder mit mind. 50 %: erhöhte Familienbeihilfe.', 'Ab 70 % mit Eintrag: KlimaTicket Spezial.']]; },
    apply: { url: 'https://www.sozialministeriumservice.gv.at', label: 'Antrag beim Sozialministeriumservice', online: true },
    info: 'https://www.sozialministeriumservice.gv.at',
    src: ['https://www.sozialministeriumservice.gv.at'],
  });

  /* ============ Vorhaben: Bauen und Kaufen ============ */

  const WBF = {
    'Burgenland': 'https://www.burgenland.at/themen/wohnen/wohnbaufoerderung/foerderung-neubau-eigenheim/',
    'Kärnten': `${OE}/themen/bauen_und_wohnen/bauen/3/Seite.2260404.html`,
    'Niederösterreich': 'https://www.noe.gv.at/noe/bauen-neubau/eigenheim_reihenhaus.html',
    'Oberösterreich': 'https://www.land-oberoesterreich.gv.at/261502.htm',
    'Salzburg': 'https://www.salzburg.gv.at/themen/bauen-wohnen/wohnbaufoerderung',
    'Steiermark': 'https://www.wohnbau.steiermark.at',
    'Tirol': 'https://www.tirol.gv.at/bauen-wohnen/wohnbaufoerderung/',
    'Vorarlberg': 'https://vorarlberg.at/-/foerderungsrichtlinien-der-abteilung-wohnbaufoerderung',
    'Wien': 'https://www.wien.gv.at/wohnen/wohnbaufoerderung/foerderungen/',
  };
  B({
    id: 'at-wbf', cat: 'Bauen & Kaufen', plan: 'build',
    name: 'Wohnbauförderung des Bundeslandes',
    what: 'Günstige Landesdarlehen oder Zuschüsse für Bau, Kauf oder Sanierung von Eigenheim und Wohnung – die wichtigste Förderung beim Bauen.',
    amount: 'je nach Land, z. B. NÖ Darlehen zu 1 % fix (27,5 oder 34,5 Jahre), Burgenland 0,9 % über 30 Jahre',
    pre(p) {
      if (!has(p, 'build')) return null;
      return p.income < 3500 * (p.partner ? 1.5 : 1) + p.kids.length * 300 ? [3, 'Einkommen im üblichen Förderbereich (Grenzen je Land).'] : [2, 'Einkommensgrenzen je Land – oft großzügig, prüfen lohnt.'];
    },
    q: [
      { id: 'main', t: 'Wird es dein Hauptwohnsitz?', type: 'yn' },
      { id: 'signed', t: 'Hast du schon einen Kauf- oder Bauvertrag unterschrieben bzw. mit dem Bau begonnen?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.main === false) return [L.no, ['Gefördert wird nur der Hauptwohnsitz.']];
      const r = ['Höhe hängt oft von einem Punktesystem ab (Energiestandard, Kinder, Lage, Größe).'];
      if (a.signed === true) r.unshift('Achtung: In den meisten Ländern muss vor Vertrag bzw. Baubeginn eingereicht werden – sofort nachfragen.');
      if (p.region === 'Niederösterreich') r.push('NÖ ab 1.1.2027: für Eigenheime mit 151–170 m² nur noch halbes Darlehen pro Punkt.');
      r.push('Die Befreiung von Grundbuch- und Pfandrechtsgebühren ist mit 30.6.2026 ausgelaufen – Nebenkosten neu kalkulieren.');
      return [a.signed === true ? L.maybe : this.pre(p)[0], r];
    },
    apply: { url: `${OE}/themen/bauen_und_wohnen/bauen/3/Seite.2260411.html`, label: 'Wohnbauförderung (oesterreich.gv.at)', online: false },
    applyFor: p => WBF[p.region] && { url: WBF[p.region], label: `Wohnbauförderung ${p.region}`, online: false },
    info: `${OE}/themen/bauen_und_wohnen/bauen/3/Seite.2260411.html`,
    src: [...Object.values(WBF), 'https://www.burgenland.at/fileadmin/user_upload/Downloads/Wohnbaufoerderung/2026/Broschuere_Neubau_2026.pdf'],
  });

  B({
    id: 'at-bausparen', verify: 'Bausparprämie 2027 (Satz zwischen 1,5 und 4 %)', cat: 'Bauen & Kaufen', plan: 'build',
    name: 'Bausparprämie',
    what: 'Staatliche Prämie auf Einzahlungen in einen Bausparvertrag.',
    amount: '2026: 1,5 % auf max. 1.200 € = max. 18 € pro Person und Jahr',
    pre(p) { return has(p, 'build') ? [1, 'Geringer Betrag, aber automatisch mit Bausparvertrag.'] : null; },
    q: [],
    ev() { return [L.maybe, ['Wird über die Bausparkasse beantragt – lohnt sich vor allem wegen günstiger Bauspardarlehen.']]; },
    apply: { url: 'https://www.bmf.gv.at', label: 'Infos (BMF) – über die Bausparkasse', online: false },
    info: 'https://www.bmf.gv.at',
    src: ['https://www.bmf.gv.at'],
  });

  /* ============ Vorhaben: Sanieren, Heizung, Photovoltaik ============ */

  B({
    id: 'at-kesseltausch', verify: 'Sanierungsoffensive 2027: Start und Konditionen', cat: 'Sanieren & Energie', plan: 'renovate', until: '2026-12-31',
    name: 'Kesseltausch 2026 (Raus aus Öl und Gas)',
    what: 'Bundeszuschuss für den Tausch einer fossilen Heizung gegen Wärmepumpe, Fern- oder Holzheizung im Ein-/Zweifamilienhaus.',
    amount: 'bis 5.000 € (Wärmepumpe), 4.000 € (Nah-/Fernwärme), 6.000 € (Holzzentralheizung) + Landesförderung',
    pre(p) {
      if (!has(p, 'renovate')) return null;
      return p.housing === 'own' ? [3, 'Eigentümer:in mit Heizungs-/Sanierungsvorhaben.'] : [1, 'Für Eigentümer:innen von Ein-/Zweifamilien- und Reihenhäusern.'];
    },
    q: [
      { id: 'fossil', t: 'Wird eine Öl-, Gas-, Kohle- oder Stromdirektheizung ersetzt?', type: 'yn' },
      { id: 'house', t: 'Ist es ein Ein-, Zweifamilien- oder Reihenhaus?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.fossil === false || a.house === false) return [L.no, ['Gefördert wird der Ersatz fossiler Heizungen in Ein-/Zweifamilien- und Reihenhäusern.']];
      return [L.yes, ['Neuauflage seit 2.11.2026: Registrierung bis 31.12.2026 oder bis das Budget erschöpft ist – schnell sein.', 'Leistungen ab 7.10.2026 zählen; 9 Monate für Umsetzung und Antrag.', 'Für 2027 ist eine neue „Sanierungsoffensive“ angekündigt, Details offen.', 'Zusätzlich Landesförderung prüfen (je nach Land bis ca. 8.000 €).']];
    },
    apply: { url: 'https://www.umweltfoerderung.at', label: 'Registrierung bei der KPC (umweltfoerderung.at)', online: true },
    info: 'https://www.sanierungsoffensive.gv.at',
    src: ['https://www.bmluk.gv.at/service/presse/klima-umwelt/2026/kesseltausch-startet-neu-foerderung.html'],
  });

  B({
    id: 'at-sanierung', cat: 'Sanieren & Energie', plan: 'renovate',
    name: 'Sanierungsförderung (Land) & Bundes-Sanierungsbonus',
    what: 'Zuschüsse für Dämmung, Fenster, thermische Sanierung. Der Bundes-Sanierungsbonus ist seit Februar 2026 gestoppt – die Länder fördern weiter.',
    amount: 'je nach Land, oft Zuschuss oder günstiges Darlehen',
    pre(p) { return has(p, 'renovate') && p.housing === 'own' ? [2, 'Landesförderungen laufen weiter; Bund pausiert.'] : null; },
    q: [],
    ev(p) {
      const r = ['Bund: Sanierungsbonus seit 2.2.2026 gestoppt, „Sauber Heizen für Alle“ seit 10.7.2026 geschlossen – Neuauflage 2027 angekündigt.', 'Land: Sanierung meist Teil der Wohnbauförderung.'];
      if (p.region === 'Niederösterreich') r.push('NÖ: Eigenheimsanierung unter noe.gv.at/eigenheimsanierung.');
      return [L.maybe, r];
    },
    apply: { url: `${OE}/themen/bauen_und_wohnen/bauen/3/Seite.2260411.html`, label: 'Förderstelle deines Landes', online: false },
    applyFor: p => WBF[p.region] && { url: WBF[p.region], label: `Wohnbau-/Sanierungsförderung ${p.region}`, online: false },
    info: 'https://www.sanierungsoffensive.gv.at',
    src: ['https://www.noe.gv.at/noe/Sanieren-Renovieren/sauber_heizen.html', 'https://transparenzportal.gv.at/tdb/tp/leistung/1075514.html'],
  });

  B({
    id: 'at-pv', verify: 'OeMAG-Calls 2027 und Fördersätze', cat: 'Sanieren & Energie', plan: 'renovate',
    name: 'Photovoltaik-Förderung (EAG-Investitionszuschuss)',
    what: 'Zuschuss für PV-Anlagen und Speicher, vergeben in Förder-Calls der OeMAG.',
    amount: 'Fördersatz je kWp, je nach Call',
    pre(p) { return has(p, 'renovate') && p.housing === 'own' ? [1, 'Die Calls 2026 sind vorbei, Termine 2027 noch offen.'] : null; },
    q: [],
    ev() { return [L.maybe, ['Alle drei Calls 2026 sind beendet; neue Termine laut Berichten nicht vor Mitte 2027.', 'Bei kleinen Anlagen entscheidet die Reihenfolge – am Call-Tag früh einreichen.', 'Der 0-%-Steuersatz auf PV endete mit 31.3.2025.', 'Manche Länder und Gemeinden fördern Speicher zusätzlich.']]; },
    apply: { url: 'https://www.oem-ag.at', label: 'OeMAG – Förderkalender', online: true },
    info: 'https://www.oem-ag.at',
    src: ['https://www.oem-ag.at'],
  });

  /* ============ Vorhaben: E-Auto ============ */

  B({
    id: 'at-eauto', cat: 'Mobilität', plan: 'ecar',
    name: 'E-Auto-Förderung',
    what: 'Die Bundesförderung für Private ist 2026 ausgelaufen; einzelne Länder fördern weiter.',
    amount: 'Burgenland: 10 % des Kaufpreises, max. 2.000 €',
    pre(p) {
      if (!has(p, 'ecar')) return null;
      return p.region === 'Burgenland' ? [2, 'Burgenland fördert E-Autos für Private.'] : [1, 'Derzeit keine Bundesförderung für Private.'];
    },
    q: [],
    ev(p) {
      return p.region === 'Burgenland'
        ? [L.maybe, ['Läuft bis 31.12.2026 bzw. solange Budget vorhanden.']]
        : [L.no, ['Bundes-Kaufprämie für Private seit 31.3.2026 beendet. Einige Länder fördern Wallboxen (z. B. Steiermark 30 %, max. 300 €).']];
    },
    apply: { url: 'https://www.umweltfoerderung.at', label: 'umweltfoerderung.at', online: true },
    applyFor: p => p.region === 'Burgenland' && { url: 'https://www.burgenland.at', label: 'Land Burgenland – E-Mobilität', online: false },
    info: 'https://www.umweltfoerderung.at',
    src: ['https://www.umweltfoerderung.at'],
  });

  /* ============ Vorhaben: Gründung ============ */

  B({
    id: 'at-ugp', cat: 'Gründung', plan: 'found',
    name: 'AMS Unternehmensgründungsprogramm (UGP)',
    what: 'Für Arbeitslose: Beratung, Weiterbildung und Existenzsicherung während der Gründungsvorbereitung.',
    amount: 'Arbeitslosengeld/Notstandshilfe weiter, danach Gründungsbeihilfe 38,96 €/Tag',
    pre(p) {
      if (!has(p, 'found')) return null;
      return p.status === 'unemployed' ? [3, 'Du bist arbeitslos und willst gründen.'] : [1, 'Nur für beim AMS gemeldete Arbeitslose.'];
    },
    q: [{ id: 'reg', t: 'Bist du beim AMS arbeitslos gemeldet und hast eine konkrete Geschäftsidee?', type: 'yn' }],
    ev(p, a) {
      if (a.reg === false) return [L.no, ['Anmeldung beim AMS ist Voraussetzung.']];
      const r = ['Ablauf: Klärung, Vorbereitung, Realisierung – meist 6 Monate.', 'Ab 1.1.2027 soll die Mindestdauer der Gründungsbeihilfe auf 1 Monat sinken.'];
      if (p.region === 'Oberösterreich') return [L.maybe, ['In Oberösterreich wird das Programm derzeit nicht angeboten – beim AMS nach Alternativen fragen.', ...r]];
      return [L.yes, r];
    },
    apply: { url: 'https://www.ams.at/arbeitsuchende/aus-und-weiterbildung/so-foerdern-wir-ihre-aus--und-weiterbildung-/unternehmensgruendungs-programm', label: 'AMS – Unternehmensgründungsprogramm', online: false },
    info: 'https://www.ams.at',
    src: ['https://www.ams.at/arbeitsuchende/aus-und-weiterbildung/so-foerdern-wir-ihre-aus--und-weiterbildung-/unternehmensgruendungs-programm'],
  });

  B({
    id: 'at-neufoeg', cat: 'Gründung', plan: 'found',
    name: 'Neugründungsförderung (NeuFöG)',
    what: 'Befreit Neugründungen von Gebühren, Abgaben und – im ersten Jahr – von Lohnnebenkosten für Mitarbeitende.',
    amount: 'Gebühren und Abgaben entfallen; bei Angestellten ca. 6–7 % der Bruttolöhne für 12 Monate',
    pre(p) { return has(p, 'found') ? [3, 'Für echte Neugründungen.'] : null; },
    q: [{ id: 'prev', t: 'Warst du in den letzten 5 Jahren schon in vergleichbarer Weise selbstständig?', type: 'yn' }],
    ev(p, a) {
      if (a.prev === true) return [L.no, ['Nur ohne vergleichbare selbstständige Tätigkeit in den letzten 5 Jahren.']];
      return [L.yes, ['Formular NeuFö 2 von der WKO bestätigen lassen (Gründerservice, kostenlos) und der Behörde vorlegen.']];
    },
    apply: { url: 'https://startup.usp.gv.at/gruendung/gruendungsfahrplan/weitere-informationen/neufoeg-abgabenbefreiung', label: 'Unternehmensserviceportal – NeuFöG', online: true },
    info: 'https://www.wko.at/steuern/neugruendungs-foerderungsgesetz-neugruender-faq',
    src: ['https://startup.usp.gv.at/gruendung/gruendungsfahrplan/weitere-informationen/neufoeg-abgabenbefreiung', 'https://www.wko.at/steuern/neugruendungs-foerderungsgesetz-neugruender-faq'],
  });

  B({
    id: 'at-gruenderservice', verify: 'aws Preseed nach 31.12.2026', cat: 'Gründung', plan: 'found',
    name: 'Gründerservice & aws-Förderungen',
    what: 'Kostenlose Gründungsberatung der WKO; für innovative Gründungen Zuschüsse der Austria Wirtschaftsservice (aws).',
    amount: 'Beratung kostenlos; aws Preseed bis ca. 100.000 € (Deep Tech mehr)',
    pre(p) { return has(p, 'found') ? [2, 'Für alle Gründer:innen.'] : null; },
    q: [{ id: 'inno', t: 'Ist deine Idee technologisch innovativ (z. B. neue Technologie, Software, Deep Tech)?', type: 'yn' }],
    ev(p, a) {
      const r = ['WKO-Gründerservice: kostenlose Beratung, Businessplan-Hilfe, NeuFöG-Bestätigung.', 'Länder haben eigene Jungunternehmer-Förderungen (z. B. Wirtschaftsagentur Wien).'];
      if (a.inno === true) r.unshift('aws Preseed: Zuschuss + Coaching, auch für Einzelpersonen; Programm 2027 noch nicht bestätigt.');
      return [L.maybe, r];
    },
    apply: { url: 'https://www.gruenderservice.at', label: 'WKO Gründerservice', online: false },
    info: 'https://www.aws.at/en/aws-preseed/',
    src: ['https://www.wko.at/oe/gruendung/leitfaden-gruendung.pdf', 'https://www.aws.at/en/aws-preseed/'],
  });

  /* ============ Vorhaben: Weiterbildung ============ */

  B({
    id: 'at-wbb', cat: 'Weiterbildung', plan: 'training',
    name: 'Weiterbildungszeit / Weiterbildungsteilzeit',
    what: 'Nachfolger der Bildungskarenz seit 2026: Auszeit oder Teilzeit vom Job für eine Weiterbildung, mit Beihilfe vom AMS.',
    amount: 'Weiterbildungsbeihilfe ca. 41,49–69,77 € pro Tag (einkommensabhängig)',
    pre(p) {
      if (!has(p, 'training')) return null;
      return employed(p) ? [3, 'Du bist angestellt.'] : [1, 'Nur für Beschäftigte mit Vereinbarung mit dem Arbeitgeber.'];
    },
    q: [
      { id: 'year', t: 'Bist du seit mindestens 12 Monaten beim aktuellen Arbeitgeber beschäftigt?', type: 'yn' },
      { id: 'agree', t: 'Ist dein Arbeitgeber mit der Auszeit bzw. Teilzeit einverstanden?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.year === false) return [L.no, ['12 Monate durchgehende Beschäftigung beim aktuellen Arbeitgeber nötig.']];
      if (a.agree === false) return [L.no, ['Eine schriftliche Vereinbarung mit dem Arbeitgeber ist Pflicht.']];
      return [L.yes, ['Kurs mind. 2 Monate und 20 h/Woche (16 h mit Betreuungspflichten für Kind unter 7).', 'Bei Bruttogehalt unter 3.465 € ist eine Bildungsberatung beim AMS Pflicht; darüber zahlt der Arbeitgeber 15 % der Beihilfe.', 'Antrag beim AMS frühestens 3 Monate vor Kursbeginn; kein Rechtsanspruch.']];
    },
    apply: { url: 'https://www.ams.at/arbeitsuchende/aus-und-weiterbildung/so-foerdern-wir-ihre-aus--und-weiterbildung-/weiterbildungszeit-weiterbildungsteilzeit', label: 'AMS – Weiterbildungszeit', online: false },
    info: 'https://wien.arbeiterkammer.at/bildungsfoerderungen/Bil-dungs-ka-renz.html',
    src: ['https://www.ams.at/content/dam/download/ams-richtlinien/001_brl_wbb-wbt.pdf'],
  });

  B({
    id: 'at-fks', cat: 'Weiterbildung', plan: 'training',
    name: 'Fachkräftestipendium',
    what: 'Existenzsicherung während einer Ausbildung in einem Mangelberuf (MINT, Gesundheit/Soziales, Umwelt) – keine Uni/FH-Studien.',
    amount: 'mind. 41,00 € pro Tag (oder höheres Arbeitslosengeld), 3 Monate bis 3 Jahre',
    pre(p) { return has(p, 'training') ? [2, 'Für Ausbildungen auf der Liste der Mangelberufe.'] : null; },
    q: [
      { id: 'weeks', t: 'Warst du in den letzten 15 Jahren mind. 4 Jahre (208 Wochen) arbeitslosenversichert beschäftigt?', type: 'yn' },
      { id: 'list', t: 'Ist die Ausbildung auf der FKS-Liste (z. B. Pflege, Elektrotechnik, Kindergartenpädagogik)?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.weeks === false) return [L.no, ['208 Wochen Versicherungszeit sind Voraussetzung.']];
      if (a.list === false) return [L.no, ['Nur für Ausbildungen auf der FKS-Liste.']];
      return [L.yes, ['Antrag beim AMS vor Ausbildungsbeginn; Zuverdienst bis zur Geringfügigkeitsgrenze erlaubt.']];
    },
    apply: { url: 'https://www.arbeiterkammer.at/fachkraeftestipendium', label: 'Infos (Antrag beim AMS)', online: false },
    info: 'https://www.oesterreich.gv.at/themen/arbeit_beruf_und_pension/stipendien/fachkraeftestipendium_1.html',
    src: ['https://www.ams.at/content/dam/ifg-ver%C3%B6ffentlichungen/001_bgs/001_brl_fks.pdf', 'https://www.oesterreich.gv.at/themen/arbeit_beruf_und_pension/stipendien/fachkraeftestipendium_1.html'],
  });

  const BILD = {
    'Oberösterreich': ['OÖ Bildungskonto: 30 % der Kurskosten, max. 2.200 € (Sprachkurse max. 1.000 €) + AK-Bildungsbonus', 'https://www.land-oberoesterreich.gv.at/bildungskonto.htm'],
    'Wien': ['waff: Förderungen bis 5.000 € (z. B. Chancen-Scheck), Einkommensgrenze 2.800 € netto', 'https://www.waff.at/p/weiterbildung-wienerinnen/'],
  };
  B({
    id: 'at-bildungsfoerderung', cat: 'Weiterbildung', plan: 'training',
    name: 'Bildungsförderung des Landes & der AK',
    what: 'Länder und Arbeiterkammern bezuschussen Kurse, Sprachkurse und Abschlüsse.',
    amount: 'je nach Land, oft 30–80 % der Kurskosten',
    pre(p) { return has(p, 'training') ? [BILD[p.region] ? 3 : 2, BILD[p.region] ? BILD[p.region][0] : 'Je nach Land eigene Bildungsschecks und -konten.'] : null; },
    q: [],
    ev(p) {
      const r = BILD[p.region] ? [BILD[p.region][0]] : ['Beim Land und bei der Arbeiterkammer deines Bundeslandes nach Bildungsförderung fragen.'];
      r.push('AK-Mitglieder bekommen oft zusätzlich Bildungsgutscheine oder -boni.');
      return [BILD[p.region] ? L.yes : L.maybe, r];
    },
    apply: { url: 'https://www.arbeiterkammer.at', label: 'Arbeiterkammer – Bildungsförderungen', online: false },
    applyFor: p => BILD[p.region] && { url: BILD[p.region][1], label: p.region === 'Wien' ? 'waff Wien' : 'OÖ Bildungskonto', online: true },
    info: 'https://www.arbeiterkammer.at',
    src: Object.values(BILD).map(x => x[1]),
  });

  /* ============ Vorhaben: Kunst und Kultur ============ */

  B({
    id: 'at-ksvf', verify: 'KSVF-Richtlinie ab 2027 verlängert? Neue Grenzen 2027', cat: 'Kunst & Kultur', plan: 'artist',
    name: 'Künstler-Sozialversicherungsfonds (KSVF)',
    what: 'Zuschuss zu den SVS-Beiträgen (Pension, Kranken-, Unfallversicherung) für selbstständige Künstler:innen.',
    amount: `bis 158 € pro Monat (${eur(v('atKsvf')[3])} pro Jahr)`,
    pre(p) {
      if (!has(p, 'artist')) return null;
      return p.status === 'selfemployed' ? [3, 'Selbstständig künstlerisch tätig.'] : [2, 'Nur für die selbstständige künstlerische Tätigkeit (SVS-versichert).'];
    },
    q: [
      { id: 'min', t: `Erzielst du mit Kunst mind. ${eur(v('atKsvf')[0])} pro Jahr (Einkünfte oder Umsatz)?`, type: 'yn' },
      { id: 'max', t: `Liegt dein Gesamteinkommen unter ${eur(v('atKsvf')[1])} pro Jahr (+ ${eur(v('atKsvf')[2])} je Kind)?`, type: 'yn' },
    ],
    ev(p, a) {
      if (a.max === false) return [L.no, ['Über der Obergrenze gibt es keinen Zuschuss.']];
      if (a.min === false) return [L.maybe, ['Die Untergrenze darf in 5 „Bonusjahren“ unterschritten werden.']];
      return [L.yes, ['Zuschuss geht direkt an die SVS.', 'Zusätzlich: Unterstützungsfonds in Notlagen (bis 5.000 € je Antrag).', 'Die aktuelle Richtlinie gilt bis Ende 2026 – Verlängerung prüfen.']];
    },
    apply: { url: 'https://www.ksvf.at/id-2-antrag-272', label: 'Antrag beim KSVF', online: true },
    info: 'https://www.ksvf.at/About',
    src: ['https://www.ksvf.at/id-4-mindestgrenze-274', 'https://www.ksvf.at/id-5-hoechstgrenze-275'],
  });

  B({
    id: 'at-ske', cat: 'Kunst & Kultur', plan: 'artist',
    name: 'Verwertungsgesellschaften & SKE-Fonds',
    what: 'AKM/austro mechana (Musik), Literar-Mechana (Text), Bildrecht (Bild, Foto) schütten Tantiemen aus und unterstützen über Sozial- und Kulturfonds.',
    amount: 'Tantiemen je nach Nutzung + Projekt- und Sozialförderungen',
    pre(p) { return has(p, 'artist') ? [3, 'Für alle mit veröffentlichten Werken.'] : null; },
    q: [{ id: 'pub', t: 'Hast du Werke veröffentlicht (Musik, Texte, Bilder, Fotos)?', type: 'yn' }],
    ev(p, a) {
      if (a.pub === false) return [L.no, ['Erst mit veröffentlichten Werken.']];
      return [L.yes, ['Mitgliedschaft bzw. Wahrnehmungsvertrag ist kostenlos.', 'SKE-Fonds: Projektförderungen, Notfallhilfen, teils Altersversorgung.']];
    },
    apply: { url: 'https://www.akm.at', label: 'AKM (Musik) – weitere in den Infos', online: true },
    info: 'https://www.bildrecht.at',
    links: [{ url: 'https://www.literar.at' }],
    src: ['https://www.akm.at/wp-content/uploads/2025/09/KE-Richtlinien-2025.pdf', 'https://www.bildrecht.at'],
  });

  B({
    id: 'at-kunststipendien', cat: 'Kunst & Kultur', plan: 'artist',
    name: 'Start- und Arbeitsstipendien (Bund, Länder, Städte)',
    what: 'Das Kunstministerium sowie Länder und Städte vergeben Stipendien an freischaffende Künstler:innen.',
    amount: 'Bund: Startstipendium 9.000 € / 6 Monate; Arbeitsstipendien meist 1.500 €/Monat; Wien bis 18.000 €/Jahr',
    pre(p) { return has(p, 'artist') ? [2, 'Wettbewerb mit Jury – Fristen beachten.'] : null; },
    q: [],
    ev(p) {
      const r = ['Startstipendien 2027 (alle Sparten): Einreichung 15.11.2026–31.1.2027 beim BMWKMS.', 'Arbeitsstipendien des Bundes je nach Sparte laufend ausgeschrieben.'];
      if (p.region === 'Wien') r.push('Stadt Wien (MA 7): Arbeitsstipendien, Einreichung 1.–30. Juni, mind. 3 Jahre Hauptwohnsitz in Wien.');
      else r.push(`Kulturabteilung des Landes ${p.region} hat eigene Stipendien und Preise.`);
      return [L.maybe, r];
    },
    apply: { url: 'https://www.bmwkms.gv.at/themen/aktuell/startstipendien-2027.html', label: 'Startstipendien 2027 (BMWKMS)', online: true },
    info: 'https://www.bmwkms.gv.at',
    links: [{ url: 'https://www.wien.gv.at/amtshelfer/kultur/projekte/subventionen/arbeitsstipendium-bildende-kunst.html' }],
    src: ['https://www.bmwkms.gv.at/themen/aktuell/startstipendien-2027.html'],
  });
})();
