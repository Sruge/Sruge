/* Leistungen Deutschland. Aufbau einer Leistung: siehe README.md.
 * checked = Monat der letzten Prüfung (YYYY-MM), src = Quellen der Prüfung, until = bekanntes Ende (befristet).
 */
(function () {
  const { v, L, eur, ct, has, kids } = H;
  const C = '2026-12';
  const zve = p => p.income * 12 * 1.2;        // grobe Schätzung zu versteuerndes Haushaltseinkommen aus Netto
  const B = (o) => BENEFITS.push(Object.assign({ c: 'DE', checked: C }, o));
  const AA = 'https://www.arbeitsagentur.de';

  /* ============ Existenzsicherung, Wohnen ============ */

  B({
    id: 'de-grundsicherung', verify: 'Regelbedarf 2027 (Nullrunde erwartet)', cat: 'Existenzsicherung',
    name: 'Grundsicherungsgeld (früher Bürgergeld)',
    what: 'Sichert Lebensunterhalt, Miete und Heizung – auch als Aufstockung zu niedrigem Lohn. Seit 1. Juli 2026 ersetzt es das Bürgergeld.',
    amount: `Regelbedarf ${v('deRbSingle')} € (Alleinstehend) + Miete und Heizung in angemessener Höhe`,
    pre(p) {
      if (p.age < 15 || p.age >= 67 || p.status === 'retired') return null;
      if (p.status === 'student') return [1, 'Studierende sind meist ausgeschlossen (BAföG geht vor).'];
      const gap = H.deGap(p);
      if (gap > 50) return [3, `Dein Bedarf (ca. ${eur(H.deNeed(p))}) liegt über dem anrechenbaren Einkommen.`];
      if (gap > -150) return [2, 'Einkommen liegt knapp am Bedarf – Aufstockung möglich.'];
      return [1, 'Einkommen liegt deutlich über dem Bedarf.'];
    },
    q: [
      { id: 'assets', t: 'Hast du mehr Erspartes als dein Schonvermögen (5.000 € bis 30 J., 10.000 € bis 40, 12.500 € bis 50, 20.000 € ab 51 – je Person)?', type: 'yn' },
      { id: 'since', t: 'Lebst du seit mehr als 3 Monaten in Deutschland?', type: 'yn', show: p => p.cit !== 'national' },
      { id: 'workable', t: 'Kannst du mindestens 3 Stunden täglich arbeiten (gesundheitlich)?', type: 'yn' },
    ],
    ev(p, a) {
      const r = [], gap = H.deGap(p);
      let lv = gap > 50 ? L.yes : gap > -150 ? L.maybe : L.no;
      r.push(`Geschätzter Bedarf: ${eur(H.deNeed(p))} · anrechenbares Einkommen inkl. Kindergeld: ca. ${eur(H.deNeed(p) - gap)}.`);
      if (gap > 0) r.push(`Möglicher Anspruch grob: ca. ${eur(gap)} pro Monat.`);
      if (!p.housingCost && p.housing !== 'parents') r.push('Ohne Wohnkosten gerechnet – gib die Warmmiete an, sonst wird der Bedarf unterschätzt.');
      if (a.assets === true) { lv = L.no; r.push(`Seit Juli 2026 gibt es keine Karenzzeit mehr: Vermögen über dem Schonbetrag (bei dir ca. ${eur(H.deSchonvermoegen(p.age))}) muss zuerst verbraucht werden.`); }
      if (a.since === false) { lv = L.no; r.push('Ausländische Staatsangehörige sind in den ersten 3 Monaten in der Regel ausgeschlossen.'); }
      if (a.workable === false) { lv = Math.min(lv, L.maybe); r.push('Bei Erwerbsminderung ist stattdessen die Grundsicherung bei Erwerbsminderung (Sozialamt) zuständig.'); }
      if (p.cit === 'eu') r.push('EU-Bürger:innen nur zur Arbeitsuche haben meist keinen Anspruch; mit Job (auch Minijob) schon.');
      if (lv >= L.maybe && p.kids.length) r.push('Vorher prüfen: Wohngeld + Kinderzuschlag können vorrangig sein und reichen oft schon.');
      r.push('Neu seit Juli 2026: strengere Mitwirkungspflichten – Termine unbedingt wahrnehmen; Miete im 1. Jahr nur bis zum 1,5-Fachen der örtlichen Angemessenheitsgrenze.');
      return [lv, r];
    },
    apply: { url: 'https://www.jobcenter.digital', label: 'Online beim Jobcenter beantragen', online: true },
    info: `${AA}/grundsicherung`,
    src: ['https://www.bundesregierung.de/breg-de/aktuelles/neue-grundsicherung-2399562', `${AA}/grundsicherung`],
  });

  B({
    id: 'de-wohngeld', verify: 'Wohngeld 2027: Aussetzung der Dynamisierung endgültig beschlossen?', cat: 'Wohnen',
    name: 'Wohngeld',
    what: 'Zuschuss zur Miete (oder Lastenzuschuss für Eigentum) für Haushalte mit kleinem Einkommen.',
    amount: 'häufig 100–400 €, abhängig von Miete, Ort und Haushaltsgröße',
    pre(p) {
      if (!['rent', 'own'].includes(p.housing)) return null;
      const lim = H.deWgLimit(p.hh);
      if (p.status === 'student') return [1, 'Studierende mit BAföG-Anspruch sind meist ausgeschlossen.'];
      if (p.income > lim * 1.15) return [1, `Einkommen über der groben Grenze (ca. ${eur(lim)} netto bei ${p.hh} Person/en).`];
      if (H.deGap(p) > 300) return [2, 'Einkommen ist eher niedrig – evtl. ist Grundsicherungsgeld günstiger; Wohngeld trotzdem prüfen.'];
      return [3, `Einkommen unter ca. ${eur(lim)} netto für ${p.hh} Person/en.`];
    },
    q: [
      { id: 'city', t: 'Wie teuer ist dein Wohnort?', type: 'sel', opts: [['low', 'günstig (ländlich, Kleinstadt)'], ['mid', 'mittel'], ['high', 'teuer (z. B. München, Frankfurt, Hamburg)']] },
      { id: 'bg', t: 'Beziehst du Grundsicherungsgeld, Sozialhilfe oder Grundsicherung im Alter?', type: 'yn' },
    ],
    ev(p, a) {
      const r = [];
      if (a.bg === true) return [L.no, ['Wer Grundsicherungsgeld oder Sozialhilfe bekommt, erhält die Miete darüber – Wohngeld ist dann ausgeschlossen.']];
      const lim = H.deWgLimit(p.hh) * ({ low: 0.9, mid: 1, high: 1.12 }[a.city] || 1);
      let lv = p.income <= lim ? L.yes : p.income <= lim * 1.15 ? L.maybe : L.no;
      r.push(`Grobe Netto-Grenze für deinen Haushalt: ca. ${eur(lim)} (Einkommen: ${eur(p.income)}).`);
      if (p.housingCost) {
        const share = p.housingCost / Math.max(p.income, 1);
        r.push(`Wohnkosten machen ${Math.round(share * 100)} % deines Einkommens aus.`);
        if (share < 0.2 && lv === L.yes) { lv = L.maybe; r.push('Bei geringer Mietbelastung fällt Wohngeld klein aus oder entfällt.'); }
      }
      if (H.deGap(p) > 200) r.push('Liegt dein Einkommen unter dem Grundsicherungs-Bedarf, wird Wohngeld oft abgelehnt (Mindesteinkommen).');
      r.push('Für 2027 ist keine Erhöhung des Wohngelds geplant. Genaue Berechnung: Wohngeld-Plus-Rechner des Bauministeriums.');
      return [lv, r];
    },
    apply: { url: 'https://verwaltung.bund.de', label: 'Wohngeldstelle finden (Suche „Wohngeld“)', online: true, note: 'Antrag bei der Wohngeldstelle der Stadt/Gemeinde – in vielen Ländern online.' },
    info: 'https://www.bmwsb.bund.de/wohngeldrechner',
    src: ['https://www.bmwsb.bund.de/wohngeldrechner'],
  });

  B({
    id: 'de-wbs', cat: 'Wohnen',
    name: 'Wohnberechtigungsschein (WBS)',
    what: 'Berechtigt zur Anmietung günstiger, geförderter Sozialwohnungen.',
    amount: 'kein Geld, aber Zugang zu Mieten oft deutlich unter Marktniveau',
    pre(p) {
      if (p.housing === 'own') return null;
      const lim = (12000 + Math.max(0, p.hh - 1) * 4100 + p.kids.length * 500) / 12 * 1.6;  // Bundesgrenze, Länder meist höher
      return p.income <= lim ? [2, 'Einkommen im Bereich der WBS-Grenzen (je Land unterschiedlich, meist über der Bundesgrenze).'] : null;
    },
    q: [{ id: 'search', t: 'Suchst du eine (günstigere) Wohnung?', type: 'yn' }],
    ev(p, a) {
      if (a.search === false) return [L.no, ['Ein WBS lohnt sich nur bei Wohnungssuche – gilt meist 1 Jahr.']];
      return [L.maybe, ['Bundesgrenze: 12.000 € Jahreseinkommen (1 Person), 18.000 € (2 Personen) + 4.100 € je weitere Person – die Länder (z. B. Berlin, Bremen) erlauben deutlich mehr.', 'Antrag beim Wohnungsamt; Wartelisten in Großstädten lang.']];
    },
    apply: { url: 'https://verwaltung.bund.de', label: 'Zuständiges Wohnungsamt finden (Suche „Wohnberechtigungsschein“)', online: true },
    info: 'https://www.gesetze-im-internet.de/wofg/__9.html',
    src: ['https://www.gesetze-im-internet.de/wofg/__9.html'],
  });

  /* ============ Familie ============ */

  B({
    id: 'de-kindergeld', cat: 'Familie',
    name: 'Kindergeld',
    what: 'Für jedes Kind bis 18, in Ausbildung/Studium bis 25.',
    amount: `${v('deKindergeld')} € pro Kind`,
    pre(p) {
      const k = kids(p, 25);
      if (!k) return null;
      if (p.cit === 'third') return [2, 'Für Drittstaatsangehörige nur mit bestimmten Aufenthaltstiteln.'];
      return [3, `${k} Kind/er unter 25 im Haushalt.`];
    },
    q: [
      { id: 'already', t: 'Bekommst du bereits Kindergeld für alle Kinder?', type: 'yn' },
      { id: 'permit', t: 'Hast du eine Niederlassungserlaubnis oder eine Aufenthaltserlaubnis mit Arbeitserlaubnis?', type: 'yn', show: p => p.cit === 'third' },
    ],
    ev(p, a) {
      if (a.already === true) return [L.no, ['Du bekommst es bereits. Tipp: Bei Kindern über 18 den Ausbildungsnachweis rechtzeitig einreichen.']];
      const r = [`Ca. ${eur(kids(p, 25) * v('deKindergeld'))} pro Monat, rückwirkend bis zu 6 Monate.`];
      if (p.kids.some(x => x >= 18 && x < 25)) r.push('Für Kinder ab 18 nur, wenn sie in Ausbildung/Studium sind oder eine Ausbildung suchen.');
      if (a.permit === false) return [L.maybe, [...r, 'Ohne passenden Aufenthaltstitel meist kein Anspruch – bei der Familienkasse nachfragen.']];
      return [L.yes, r];
    },
    apply: { url: `${AA}/familie-und-kinder/eservices-fuer-familien`, label: 'Online bei der Familienkasse beantragen', online: true },
    info: 'https://familienportal.de',
    src: ['https://familienportal.de'],
  });

  B({
    id: 'de-kiz', cat: 'Familie',
    name: 'Kinderzuschlag (KiZ)',
    what: 'Zusätzlich zum Kindergeld für Eltern, deren Einkommen für sich reicht, aber nicht für die ganze Familie.',
    amount: `bis zu ${v('deKiz')} € pro Kind`,
    pre(p) {
      if (!kids(p, 25)) return null;
      const min = p.partner ? 750 : 500;
      if (p.income < min) return [1, 'Mindesteinkommen (900 € brutto Paare, 600 € Alleinerziehende) vermutlich nicht erreicht.'];
      const gap = H.deGap(p);
      if (gap > p.kids.length * v('deKiz') + 150) return [2, 'Einkommen eher niedrig – evtl. reicht KiZ + Wohngeld, sonst Grundsicherungsgeld.'];
      if (gap > -p.kids.length * 250) return [3, 'Einkommen liegt im typischen KiZ-Bereich.'];
      return [1, 'Einkommen vermutlich zu hoch.'];
    },
    q: [
      { id: 'bg', t: 'Beziehst du aktuell Grundsicherungsgeld?', type: 'yn' },
      { id: 'kidinc', t: 'Hat ein Kind eigenes Einkommen (z. B. Unterhalt, Ausbildungsvergütung) über 300 €?', type: 'yn' },
    ],
    ev(p, a) {
      let [lv, why] = this.pre(p); const r = [why];
      if (a.bg === true) r.push('KiZ + Wohngeld können Grundsicherungsgeld ersetzen und sind oft vorteilhafter (weniger Auflagen). Der KiZ-Check zeigt es.');
      if (a.kidinc === true) { lv = Math.min(lv, L.maybe); r.push('Eigenes Einkommen des Kindes mindert den KiZ (45 % werden angerechnet).'); }
      r.push('Mit KiZ gibt es automatisch Bildung & Teilhabe und die Befreiung von Kita-Gebühren.');
      return [lv, r];
    },
    apply: { url: `${AA}/familie-und-kinder/kinderzuschlag-verstehen/kinderzuschlag-anspruch-hoehe-dauer`, label: 'KiZ-Check & Online-Antrag (Familienkasse)', online: true },
    info: 'https://familienportal.de',
    src: [`${AA}/familie-und-kinder/kinderzuschlag-verstehen/kinderzuschlag-anspruch-hoehe-dauer`],
  });

  B({
    id: 'de-mutterschaft', cat: 'Familie',
    name: 'Mutterschaftsgeld',
    what: '6 Wochen vor bis 8 Wochen nach der Geburt – zusammen mit dem Arbeitgeberzuschuss so viel wie das Nettogehalt.',
    amount: 'bis 13 €/Tag von der Krankenkasse + Arbeitgeberzuschuss; sonst einmalig bis 210 €',
    pre(p) { return has(p, 'pregnant') ? [3, 'Schwangerschaft angegeben.'] : null; },
    q: [{ id: 'gkv', t: 'Bist du selbst gesetzlich krankenversichert (nicht familienversichert) und angestellt?', type: 'yn' }],
    ev(p, a) {
      if (a.gkv === false) return [L.maybe, ['Privat oder familienversicherte Angestellte: einmalig bis 210 € vom Bundesamt für Soziale Sicherung (online) + Arbeitgeberzuschuss.', 'Selbstständige ohne Krankengeld-Tarif bekommen meist nichts – Elterngeld trotzdem beantragen.']];
      return [L.yes, ['Antrag bei deiner Krankenkasse mit der Bescheinigung über den Entbindungstermin (frühestens 7 Wochen vor dem Termin).']];
    },
    apply: { url: 'https://familienportal.de/familienportal/familienleistungen/mutterschaftsleistungen', label: 'Infos (Antrag bei der Krankenkasse)', online: false },
    info: 'https://familienportal.de/familienportal/familienleistungen/mutterschaftsleistungen',
    src: ['https://familienportal.de/familienportal/familienleistungen/mutterschaftsleistungen'],
  });

  B({
    id: 'de-elterngeld', cat: 'Familie',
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
      if (a.rich === true) return [L.no, ['Über 175.000 € zu versteuerndem Einkommen gibt es kein Elterngeld.']];
      if (a.hours === false) return [L.no, ['Bei mehr als 32 Wochenstunden besteht kein Anspruch.']];
      return [L.yes, ['Mindestens 300 € – auch ohne Einkommen vor der Geburt.', 'Rückwirkend nur 3 Monate – Antrag direkt nach der Geburt stellen.', 'Eine Reform für 2027 ist im Gespräch (noch nicht beschlossen).']];
    },
    apply: { url: 'https://www.elterngeld-digital.de', label: 'ElterngeldDigital (in den meisten Ländern)', online: true },
    info: 'https://familienportal.de',
    src: ['https://familienportal.de'],
  });

  B({
    id: 'de-uvg', cat: 'Familie',
    name: 'Unterhaltsvorschuss',
    what: 'Der Staat zahlt, wenn der andere Elternteil keinen oder zu wenig Unterhalt zahlt.',
    amount: `${v('deUvg')[0]} € (0–5 J.), ${v('deUvg')[1]} € (6–11 J.), ${v('deUvg')[2]} € (12–17 J.)`,
    pre(p) { return !p.partner && kids(p) ? [3, 'Alleinerziehend mit Kind unter 18.'] : null; },
    q: [{ id: 'paid', t: 'Zahlt der andere Elternteil regelmäßig Unterhalt mindestens in dieser Höhe?', type: 'yn' }],
    ev(p, a) {
      if (a.paid === true) return [L.no, ['Wenn ausreichend Unterhalt gezahlt wird, gibt es keinen Vorschuss.']];
      const r = ['Unabhängig von deinem Einkommen für Kinder unter 12.'];
      if (p.kids.some(x => x >= 12 && x < 18)) r.push('Für Kinder ab 12: nur wenn ihr kein Grundsicherungsgeld bezieht oder du mind. 600 € brutto verdienst.');
      return [L.yes, r];
    },
    apply: { url: 'https://familienportal.de/familienportal/familienleistungen/unterhaltsvorschuss', label: 'Infos & Antrag beim Jugendamt (vielerorts online)', online: true },
    info: 'https://familienportal.de/familienportal/familienleistungen/unterhaltsvorschuss',
    src: ['https://familienportal.de/familienportal/familienleistungen/unterhaltsvorschuss'],
  });

  B({
    id: 'de-kinderkrank', cat: 'Familie',
    name: 'Kinderkrankengeld',
    what: 'Lohnersatz, wenn du wegen eines kranken Kindes unter 12 zu Hause bleibst.',
    amount: `90 % des Nettolohns, max. ${v('deKrankentag')} €/Tag · 15 Tage je Kind und Elternteil (Alleinerziehende 30)`,
    pre(p) { return p.kids.some(a => a < 12) && ['employed', 'parental', 'unemployed'].includes(p.status) ? [2, 'Kind unter 12 – gut zu wissen, falls es krank wird.'] : null; },
    q: [{ id: 'gkv', t: 'Sind du und das Kind gesetzlich krankenversichert?', type: 'yn' }],
    ev(p, a) {
      if (a.gkv === false) return [L.no, ['Nur für gesetzlich Versicherte; privat Versicherte je nach Tarif.']];
      return [L.yes, [`Höchstens 35 Tage pro Elternteil bei mehreren Kindern (Alleinerziehende 70).`, 'Bei Krankenhausaufenthalt des Kindes mit Begleitung: ohne Tagesbegrenzung.', 'Ärztliche Bescheinigung ab dem 1. Tag bei der Krankenkasse einreichen.']];
    },
    apply: { url: 'https://www.bundesgesundheitsministerium.de', label: 'Infos – Antrag bei der Krankenkasse', online: true },
    info: 'https://www.bundesgesundheitsministerium.de',
    src: ['https://www.bundesgesundheitsministerium.de'],
  });

  B({
    id: 'de-but', cat: 'Familie',
    name: 'Bildung und Teilhabe (BuT)',
    what: 'Schulbedarf, Mittagessen, Klassenfahrten, Nachhilfe, Sportverein – für Kinder in Familien mit Sozialleistungen.',
    amount: 'u. a. ca. 195 € Schulbedarf/Jahr, 15 €/Monat Freizeit, Mittagessen gratis',
    pre(p) {
      if (!kids(p, 25)) return null;
      return H.deGap(p) > -p.kids.length * 250 ? [3, 'Gibt es mit Grundsicherungsgeld, Wohngeld oder Kinderzuschlag.'] : [1, 'Nur mit Grundsicherungsgeld, Wohngeld oder Kinderzuschlag.'];
    },
    q: [{ id: 'base', t: 'Bekommst du Grundsicherungsgeld, Wohngeld oder Kinderzuschlag (oder beantragst es)?', type: 'yn' }],
    ev(p, a) {
      if (a.base === false) return [L.maybe, ['Erst Wohngeld/KiZ beantragen – BuT folgt dann.']];
      return [L.yes, ['Wird oft nicht automatisch gezahlt – einzeln beantragen (Jobcenter bzw. Stadt/Kreis).']];
    },
    apply: { url: 'https://familienportal.de', label: 'Infos (Antrag bei Jobcenter oder Kommune)', online: false },
    info: 'https://familienportal.de',
    src: ['https://familienportal.de'],
  });

  /* ============ Ausbildung, Arbeit ============ */

  B({
    id: 'de-bafoeg', verify: 'Höchstsatz und Wohnpauschale nach BAföG-Novelle (SoSe 2027)', cat: 'Ausbildung',
    name: 'BAföG',
    what: 'Förderung für Studium und schulische Ausbildung – zur Hälfte Zuschuss, zur Hälfte zinsloses Darlehen.',
    amount: `bis ${v('deBafoegMax')} € (Höchstsatz bei eigener Wohnung)`,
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
      let [lv, why] = this.pre(p); const r = [why];
      if (a.parents === true) { lv = Math.min(lv, L.maybe); r.push('Hohes Elterneinkommen kürzt BAföG – bei Geschwistern in Ausbildung trotzdem beantragen.'); }
      if (a.assets === true) { lv = Math.min(lv, L.maybe); r.push('Vermögen über 15.000 € (unter 30) bzw. 45.000 € (ab 30) wird angerechnet.'); }
      r.push('Die geplante Erhöhung der Wohnpauschale kommt frühestens zum Sommersemester 2027.');
      return [lv, r];
    },
    apply: { url: 'https://www.bafoeg-digital.de', label: 'BAföG Digital', online: true },
    info: 'https://www.bafoeg-digital.de',
    src: ['https://www.bafoeg-digital.de'],
  });

  B({
    id: 'de-bab', cat: 'Ausbildung',
    name: 'Berufsausbildungsbeihilfe (BAB)',
    what: 'Für betriebliche Ausbildung, wenn du nicht bei den Eltern wohnst.',
    amount: 'abhängig von Miete und Einkommen, oft 200–600 €',
    pre(p) {
      if (p.status !== 'apprentice') return null;
      return p.housing === 'parents' ? [1, 'Nur bei eigener Wohnung (Ausnahmen: ab 18 mit Kind, verheiratet).'] : [3, 'Ausbildung und eigene Wohnung.'];
    },
    q: [{ id: 'betrieb', t: 'Ist es eine betriebliche (duale) Ausbildung?', type: 'yn' }],
    ev(p, a) {
      if (a.betrieb === false) return [L.no, ['Für schulische Ausbildung gilt BAföG.']];
      const [lv, why] = this.pre(p);
      return [lv, [why, 'Ausbildungsvergütung und Elterneinkommen werden angerechnet.']];
    },
    apply: { url: `${AA}/bildung/ausbildung/berufsausbildungsbeihilfe-bab`, label: 'BAB online bei der Agentur für Arbeit', online: true },
    info: `${AA}/bildung/ausbildung/berufsausbildungsbeihilfe-bab`,
    src: [`${AA}/bildung/ausbildung/berufsausbildungsbeihilfe-bab`],
  });

  B({
    id: 'de-alg', cat: 'Arbeit',
    name: 'Arbeitslosengeld (ALG I)',
    what: 'Versicherungsleistung nach Jobverlust.',
    amount: '60 % des Nettoentgelts (67 % mit Kind)',
    pre(p) { return p.status === 'unemployed' ? [3, 'Du bist arbeitslos.'] : null; },
    q: [
      { id: 'insured', t: 'Warst du in den letzten 30 Monaten mind. 12 Monate sozialversicherungspflichtig beschäftigt?', type: 'yn' },
      { id: 'quit', t: 'Hast du selbst gekündigt?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.insured === false) return [L.no, ['Ohne 12 Monate Versicherungszeit kein ALG I – dann Grundsicherungsgeld prüfen.']];
      const r = ['Höhe richtet sich nach dem Gehalt der letzten 12 Monate.'];
      if (a.quit === true) r.push('Bei Eigenkündigung droht meist eine Sperrzeit von 12 Wochen.');
      r.push('Arbeitsuchend melden spätestens 3 Monate vor Jobende (oder 3 Tage nach Kenntnis).');
      return [L.yes, r];
    },
    apply: { url: `${AA}/arbeitslos-arbeit-finden`, label: 'Online bei der Agentur für Arbeit', online: true },
    info: `${AA}/arbeitslos-arbeit-finden`,
    src: [`${AA}/arbeitslos-arbeit-finden`],
  });

  B({
    id: 'de-grusi', cat: 'Alter',
    name: 'Grundsicherung im Alter und bei Erwerbsminderung',
    what: 'Für Rentner:innen und dauerhaft Erwerbsgeminderte mit zu kleiner Rente.',
    amount: `Regelbedarf ${v('deRbSingle')} € + Miete und Heizung, minus Rente`,
    pre(p) {
      if (p.age < 66 && p.status !== 'retired' && !has(p, 'disability')) return null;
      const need = (p.partner ? 2 * v('deRbPartner') : v('deRbSingle')) + (p.housingCost || 0);
      if (p.income < need) return [3, `Einkommen unter dem Bedarf von ca. ${eur(need)}.`];
      if (p.income < need + 200) return [2, 'Einkommen knapp über dem Bedarf.'];
      return [1, 'Einkommen über dem Bedarf.'];
    },
    q: [
      { id: 'assets', t: 'Hast du mehr als 10.000 € Erspartes (Paare 20.000 €)?', type: 'yn' },
      { id: 'kidsrich', t: 'Verdient eines deiner erwachsenen Kinder mehr als 100.000 € brutto im Jahr?', type: 'yn' },
    ],
    ev(p, a) {
      let [lv, why] = this.pre(p); const r = [why];
      if (a.assets === true) { lv = L.no; r.push('Vermögen über dem Schonbetrag muss zuerst verbraucht werden.'); }
      if (a.kidsrich === true) { lv = Math.min(lv, L.maybe); r.push('Dann können Kinder unterhaltspflichtig sein.'); }
      else r.push('Kinder mit unter 100.000 € Jahreseinkommen müssen nichts zahlen.');
      r.push('Alternativ Wohngeld prüfen – für viele Rentner:innen der passendere Weg.');
      return [lv, r];
    },
    apply: { url: 'https://verwaltung.bund.de/leistungsverzeichnis/de/leistung/99107009017000', label: 'Antrag (Sozialamt, teils online)', online: true, note: 'Die Rentenversicherung nimmt den Antrag auch entgegen.' },
    info: 'https://www.deutsche-rentenversicherung.de',
    src: ['https://www.deutsche-rentenversicherung.de', 'https://verwaltung.bund.de/leistungsverzeichnis/de/leistung/99107009017000'],
  });

  /* ============ Gesundheit, Pflege ============ */

  B({
    id: 'de-pflege', cat: 'Gesundheit',
    name: 'Pflegegeld (Pflegeversicherung)',
    what: 'Wenn jemand im Haushalt dauerhaft Hilfe im Alltag braucht – unabhängig vom Einkommen.',
    amount: `${v('dePflege')[0]} € (Pflegegrad 2) bis ${v('dePflege')[3]} € (Pflegegrad 5) + 131 € Entlastungsbetrag`,
    pre(p) { return has(p, 'care') || has(p, 'carer') ? [3, 'Pflegebedarf angegeben – einkommensunabhängig.'] : null; },
    q: [{ id: 'grade', t: 'Gibt es bereits einen Pflegegrad?', type: 'yn' }],
    ev(p, a) {
      return [L.yes, [a.grade === true ? 'Prüfen, ob auch Entlastungsbetrag (131 €), Verhinderungs-/Kurzzeitpflege und Pflegehilfsmittel genutzt werden.' : 'Antrag bei der Pflegekasse (= Krankenkasse) stellen, dann begutachtet der Medizinische Dienst.']];
    },
    apply: { url: 'https://www.bundesgesundheitsministerium.de', label: 'Infos – Antrag bei der Pflegekasse', online: false, note: 'Formloser Antrag (Anruf genügt) bei der Krankenkasse der pflegebedürftigen Person.' },
    info: 'https://www.bundesgesundheitsministerium.de',
    src: ['https://www.bundesgesundheitsministerium.de'],
  });

  B({
    id: 'de-pflegezeit', cat: 'Gesundheit',
    name: 'Pflegezeit, Pflegeunterstützungsgeld & zinsloses Darlehen',
    what: 'Freistellung vom Job für die Pflege Angehöriger – mit Lohnersatz für akute Fälle und zinslosem Darlehen.',
    amount: `bis 10 Tage Pflegeunterstützungsgeld (90 % netto, max. ${v('deKrankentag')} €/Tag); Darlehen = halber Nettoausfall`,
    pre(p) { return has(p, 'carer') && ['employed', 'parental'].includes(p.status) ? [3, 'Du pflegst Angehörige und bist angestellt.'] : has(p, 'carer') ? [1, 'Gilt nur für Beschäftigte.'] : null; },
    q: [{ id: 'size', t: 'Hat dein Arbeitgeber mehr als 15 Beschäftigte?', type: 'yn' }],
    ev(p, a) {
      const r = ['Akut: bis 10 Arbeitstage pro Jahr frei, Pflegeunterstützungsgeld bei der Pflegekasse der gepflegten Person.'];
      if (a.size === false) r.push('Pflegezeit (6 Monate) gibt es erst ab 16, Familienpflegezeit (24 Monate, mind. 15 h/Woche) ab 26 Beschäftigten – die 10 Tage gelten immer.');
      else r.push('Pflegezeit: bis 6 Monate ganz oder teilweise frei; Familienpflegezeit bis 24 Monate (ab 26 Beschäftigten).');
      r.push('Zinsloses Darlehen beim BAFzA innerhalb von 3 Monaten ab Beginn beantragen.');
      return [L.yes, r];
    },
    apply: { url: 'https://familienportal.de/familienportal/rechner-antraege/familienpflegezeit-rechner', label: 'Rechner & Darlehensantrag (BAFzA)', online: true },
    info: 'https://familienportal.de',
    src: ['https://familienportal.de/familienportal/rechner-antraege/familienpflegezeit-rechner'],
  });

  B({
    id: 'de-schwb', cat: 'Gesundheit',
    name: 'Schwerbehindertenausweis',
    what: 'Ab GdB 50: Steuerfreibeträge, Zusatzurlaub, Kündigungsschutz, früher in Rente, ggf. Freifahrt.',
    amount: 'Behinderten-Pauschbetrag 384–2.840 € pro Jahr (steuerlich) + Nachteilsausgleiche',
    pre(p) { return has(p, 'disability') ? [3, 'Behinderung oder chronische Erkrankung angegeben.'] : null; },
    q: [],
    ev() { return [L.yes, ['Auch chronische Krankheiten (z. B. Diabetes, Depression) können zu einem Grad der Behinderung führen.', 'Steuerlicher Pauschbetrag schon ab GdB 20.']]; },
    apply: { url: 'https://www.einfach-teilhaben.de', label: 'Infos – Antrag beim Versorgungsamt', online: false },
    info: 'https://www.einfach-teilhaben.de',
    src: ['https://www.einfach-teilhaben.de'],
  });

  /* ============ Gebühren, Alltag ============ */

  B({
    id: 'de-rundfunk', cat: 'Gebühren',
    name: 'Befreiung vom Rundfunkbeitrag',
    what: `Spart ${ct(v('deRundfunk'))} € im Monat für Empfänger:innen bestimmter Sozialleistungen.`,
    amount: 'ca. 220 € pro Jahr',
    pre(p) {
      if (H.deGap(p) > 0 || (p.status === 'student' && p.housing !== 'parents') || has(p, 'care')) return [2, 'Mit Grundsicherungsgeld, Grundsicherung, BAföG (nicht bei Eltern), BAB oder Hilfe zur Pflege.'];
      return null;
    },
    q: [{ id: 'base', t: 'Beziehst du Grundsicherungsgeld, Grundsicherung, Sozialhilfe, BAföG/BAB (nicht bei Eltern) oder Hilfe zur Pflege?', type: 'yn' }],
    ev(p, a) {
      if (a.base === false) return [L.no, ['Wohngeld allein reicht nicht. Bei Merkzeichen RF gibt es eine Ermäßigung.']];
      return [L.yes, ['Rückwirkend bis zu 3 Jahre möglich, wenn die Leistung schon bezogen wurde.']];
    },
    apply: { url: 'https://www.rundfunkbeitrag.de', label: 'Online-Antrag auf rundfunkbeitrag.de', online: true },
    info: 'https://www.rundfunkbeitrag.de',
    src: ['https://www.rundfunkbeitrag.de'],
  });

  B({
    id: 'de-sozialticket', cat: 'Mobilität',
    name: 'Sozialticket / ermäßigtes Deutschlandticket',
    what: 'Viele Städte und Verkehrsverbünde bieten Bus und Bahn für Menschen mit Sozialleistungen deutlich günstiger an.',
    amount: `z. B. Berlin-Ticket S 27,50 € statt ${ct(v('deDTicket'))} € (Deutschlandticket ab 2027)`,
    pre(p) { return H.lowIncome(p) ? [2, 'Einkommen im Bereich von Sozialleistungen.'] : null; },
    q: [{ id: 'base', t: 'Beziehst du Grundsicherungsgeld, Wohngeld, Grundsicherung oder Leistungen nach AsylbLG?', type: 'yn' }],
    ev(p, a) {
      if (a.base === false) return [L.maybe, ['Meist an den Bezug einer Sozialleistung gekoppelt – erst diese beantragen.']];
      return [L.yes, ['Kein bundesweites Angebot: beim örtlichen Verkehrsverbund oder der Stadt nach „Sozialticket“ fragen.']];
    },
    apply: { url: 'https://verwaltung.bund.de', label: 'Angebot vor Ort suchen (Stadt/Verkehrsverbund)', online: false },
    info: 'https://verwaltung.bund.de',
    src: ['https://www.berlin.de'],
  });

  B({
    id: 'de-schulden', cat: 'Beratung',
    name: 'Kostenlose Schuldnerberatung',
    what: 'Anerkannte Beratungsstellen helfen kostenlos bei Schulden, Pfändung und Privatinsolvenz.',
    amount: 'kostenlos',
    pre(p) { return H.lowIncome(p) ? [2, 'Bei knappem Budget lohnt sich frühe Beratung.'] : null; },
    q: [{ id: 'debt', t: 'Hast du Schulden, die du nicht mehr regelmäßig bedienen kannst?', type: 'yn' }],
    ev(p, a) { return a.debt === true ? [L.yes, ['Pfändungsschutzkonto (P-Konto) einrichten, Beratung bei Verbraucherzentrale, Caritas, Diakonie oder Kommune.']] : [L.maybe, ['Gut zu wissen für den Notfall.']]; },
    apply: { url: 'https://www.meine-schulden.de/hilfe-finden/schuldnerberatungsstellen', label: 'Beratungsstelle in der Nähe finden', online: false },
    info: 'https://www.meine-schulden.de',
    src: ['https://www.meine-schulden.de/hilfe-finden/schuldnerberatungsstellen'],
  });

  B({
    id: 'de-steuer', cat: 'Steuern',
    name: 'Steuererklärung (Erstattung)',
    what: 'Arbeitnehmer:innen bekommen im Schnitt über 1.000 € zurück – freiwillig bis 4 Jahre rückwirkend.',
    amount: 'durchschnittlich ca. 1.000 € pro Jahr',
    pre(p) { return ['employed', 'retired', 'unemployed', 'parental'].includes(p.status) ? [2, 'Lohnt sich bei Fahrtkosten, Homeoffice, Arbeitsmitteln, Handwerkerrechnungen usw.'] : null; },
    q: [
      { id: 'km', t: 'Ist dein Arbeitsweg länger als 15 km (einfach) oder arbeitest du oft im Homeoffice?', type: 'yn' },
      { id: 'filed', t: 'Hast du für die letzten 4 Jahre schon Steuererklärungen abgegeben?', type: 'yn' },
    ],
    ev(p, a) {
      const r = []; let lv = L.maybe;
      if (a.km === true) { lv = L.yes; r.push('Pendlerpauschale bzw. Homeoffice-Pauschale (bis 1.260 €/Jahr) gehen meist über den Arbeitnehmer-Pauschbetrag hinaus.'); }
      if (a.filed === false) { lv = L.yes; r.push('Freiwillige Erklärungen sind 4 Jahre rückwirkend möglich – jetzt noch für 2022.'); }
      if (['unemployed', 'parental'].includes(p.status)) r.push('Bei Jobwechsel, Arbeitslosigkeit oder Elternzeit im Jahr wurde oft zu viel Lohnsteuer einbehalten.');
      r.push('Handwerkerleistungen: 20 % der Arbeitskosten (max. 1.200 €/Jahr) – eine Kürzung ab 2027 ist geplant.');
      return [lv, r];
    },
    apply: { url: 'https://www.elster.de', label: 'Kostenlos über ELSTER', online: true },
    info: 'https://www.elster.de',
    src: ['https://www.elster.de'],
  });

  /* ============ Vorhaben: Bauen und Kaufen ============ */

  const kidLimit = p => 90000 + Math.max(0, kids(p) - 1) * 10000;

  B({
    id: 'de-kfw300', cat: 'Bauen & Kaufen', plan: 'build',
    name: 'KfW Wohneigentum für Familien (300)',
    what: 'Zinsgünstiger Kredit für Familien, die ein klimafreundliches Haus neu bauen oder erstmals kaufen.',
    amount: 'Kredit 170.000–270.000 € je nach Kinderzahl und Nachhaltigkeitssiegel (QNG)',
    pre(p) {
      if (!has(p, 'build')) return null;
      if (!kids(p)) return [1, 'Nur für Familien mit mindestens einem Kind unter 18.'];
      return zve(p) <= kidLimit(p) ? [3, `Kind/er im Haushalt, Einkommen grob unter ${eur(kidLimit(p))} zu versteuern.`] : [1, `Einkommensgrenze ${eur(kidLimit(p))} zu versteuerndes Einkommen vermutlich überschritten.`];
    },
    q: [
      { id: 'inc', t: `Lag euer zu versteuerndes Haushaltseinkommen im Schnitt der Jahre 2023/2024 unter der Grenze (90.000 € + 10.000 € je weiterem Kind)?`, type: 'yn' },
      { id: 'new', t: 'Geht es um einen Neubau oder Ersterwerb im Standard „Klimafreundliches Wohngebäude“ (Effizienzhaus 40)?', type: 'yn' },
      { id: 'own', t: 'Besitzt ihr bereits Wohneigentum?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.inc === false) return [L.no, ['Einkommensgrenze überschritten.']];
      if (a.new === false) return [L.maybe, ['Für Bestandsimmobilien gibt es „Jung kauft Alt“ (308).']];
      const r = ['Antrag über deine Bank vor Abschluss des Kauf- bzw. Bauvertrags.', 'Für 2027 werden die Neubauprogramme neu geordnet – Konditionen vor Vertragsabschluss prüfen.'];
      return [a.own === true ? L.maybe : L.yes, a.own === true ? ['In der Regel nur, wenn ihr noch kein Wohneigentum habt.', ...r] : r];
    },
    apply: { url: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/Neubau/', label: 'KfW-Infos – Antrag über die Hausbank', online: false },
    info: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/Neubau/',
    src: ['https://www.kfw.de/PDF/Download-Center/F%C3%B6rderprogramme-(Inlandsf%C3%B6rderung)/PDF-Dokumente/Produktinfos/6000005079_Produktinfo_300_WEF.pdf'],
  });

  B({
    id: 'de-kfw308', cat: 'Bauen & Kaufen', plan: 'build', until: '2027-12-31',
    name: 'KfW Jung kauft Alt (308)',
    what: 'Zinsgünstiger Kredit für Familien, die ein energetisch schlechtes Bestandshaus kaufen und sanieren.',
    amount: 'Kredit 140.000 € (1 Kind), 160.000 € (2 Kinder), 180.000 € (ab 3 Kindern)',
    pre(p) {
      if (!has(p, 'build')) return null;
      if (!kids(p)) return [1, 'Nur für Familien mit mindestens einem Kind unter 18.'];
      return zve(p) <= kidLimit(p) ? [3, 'Familie mit Kind/ern, Einkommen grob im Rahmen.'] : [1, 'Einkommensgrenze vermutlich überschritten.'];
    },
    q: [
      { id: 'cls', t: 'Hat das Haus die Energieeffizienzklasse F, G oder H (Energieausweis)?', type: 'yn' },
      { id: 'reno', t: 'Seid ihr bereit, innerhalb von ca. 4,5 Jahren energetisch zu sanieren?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.cls === false) return [L.no, ['Nur für Häuser der Klassen F, G oder H.']];
      if (a.reno === false) return [L.no, ['Die Sanierung ist Pflicht.']];
      return [L.yes, ['Beträge seit August 2026 erhöht, Programm läuft bis Ende 2027.', 'Für die Sanierung zusätzlich Heizungs- und BAFA-Förderung prüfen.', 'Antrag über die Bank vor dem Kaufvertrag.']];
    },
    apply: { url: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/Bestehende-Immobilie/', label: 'KfW-Infos – Antrag über die Hausbank', online: false },
    info: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/Bestehende-Immobilie/',
    src: ['https://www.bmwsb.bund.de/SharedDocs/downloads/DE/veroeffentlichungen/wohnen/foerderrichtlinie-jung-kauft-alt.pdf'],
  });

  B({
    id: 'de-kfw297', cat: 'Bauen & Kaufen', plan: 'build',
    name: 'KfW Klimafreundlicher Neubau (297)',
    what: 'Zinsgünstiger Kredit für jeden, der ein Effizienzhaus 40 baut oder erstmals kauft – ohne Einkommensgrenze.',
    amount: 'bis 100.000 € je Wohnung, mit Nachhaltigkeitssiegel QNG bis 150.000 €',
    pre(p) { return has(p, 'build') ? [2, 'Für Neubau im Standard Effizienzhaus 40, unabhängig von Einkommen und Kindern.'] : null; },
    q: [{ id: 'eh40', t: 'Planst du einen Neubau im Effizienzhaus-40-Standard ohne fossile Heizung?', type: 'yn' }],
    ev(p, a) {
      if (a.eh40 === false) return [L.no, ['Die günstigere Stufe Effizienzhaus 55 ist seit 1.12.2026 ausgeschöpft und gestoppt.']];
      return [L.yes, ['Energieeffizienz-Expert:in ist Pflicht; Antrag über die Bank vor Baubeginn.', 'Ab 2027 werden die Neubauprogramme neu geordnet – Details noch offen.']];
    },
    apply: { url: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/Neubau/', label: 'KfW-Infos – Antrag über die Hausbank', online: false },
    info: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/Neubau/',
    src: ['https://www.kfw.de/inlandsfoerderung/Privatpersonen/Neubau/'],
  });

  const LANDESBANK = {
    'Baden-Württemberg': ['L-Bank', 'https://www.l-bank.de'], 'Bayern': ['BayernLabo', 'https://bayernlabo.de'], 'Berlin': ['IBB', 'https://www.ibb.de'],
    'Brandenburg': ['ILB', 'https://www.ilb.de'], 'Bremen': ['Bremer Aufbau-Bank', 'https://www.bab-bremen.de'], 'Hamburg': ['IFB Hamburg', 'https://www.ifbhh.de'],
    'Hessen': ['WIBank', 'https://www.wibank.de'], 'Mecklenburg-Vorpommern': ['LFI M-V', 'https://www.lfi-mv.de'], 'Niedersachsen': ['NBank', 'https://www.nbank.de'],
    'Nordrhein-Westfalen': ['NRW.BANK', 'https://www.nrwbank.de'], 'Rheinland-Pfalz': ['ISB', 'https://isb.rlp.de'], 'Saarland': ['SIKB', 'https://www.sikb.de'],
    'Sachsen': ['SAB', 'https://www.sab.sachsen.de'], 'Sachsen-Anhalt': ['IB Sachsen-Anhalt', 'https://www.ib-sachsen-anhalt.de'],
    'Schleswig-Holstein': ['IB.SH', 'https://www.ib-sh.de'], 'Thüringen': ['Thüringer Aufbaubank', 'https://www.aufbaubank.de'],
  };
  B({
    id: 'de-landesbank', cat: 'Bauen & Kaufen', plan: 'build',
    name: 'Wohneigentumsförderung deines Bundeslandes',
    what: 'Jedes Land hat eine Förderbank mit eigenen Darlehen oder Zuschüssen für Familien und Normalverdiener – oft mit KfW kombinierbar.',
    amount: 'je nach Land, z. B. zinsverbilligte Darlehen oder Zuschüsse pro Kind',
    pre(p) { return has(p, 'build') ? [2, `Zuständig: ${LANDESBANK[p.region]?.[0] || 'Landesförderbank'}.`] : null; },
    q: [],
    ev(p) { return [L.maybe, [`Programme der ${LANDESBANK[p.region]?.[0] || 'Landesförderbank'} prüfen – Einkommensgrenzen meist großzügiger als bei Sozialleistungen.`, 'Viele Länder fördern nur, wenn vor dem Kaufvertrag beantragt wird.']]; },
    apply: { url: 'https://www.kfw.de', label: 'Landesförderbank', online: false },
    applyFor: p => { const l = LANDESBANK[p.region]; return l && { url: l[1], label: `${l[0]} – Wohneigentum`, online: false }; },
    info: 'https://www.kfw.de',
    src: Object.values(LANDESBANK).map(x => x[1]),
  });

  B({
    id: 'de-wop', cat: 'Bauen & Kaufen', plan: 'build',
    name: 'Wohnungsbauprämie & Wohn-Riester',
    what: 'Staatliche Prämie fürs Bausparen; mit Riester-Förderung (Eigenheimrente) Zulagen für Kauf, Bau oder Entschuldung.',
    amount: 'Wohnungsbauprämie 10 % auf max. 700 € (Paare 1.400 €) Sparleistung pro Jahr',
    pre(p) {
      if (!has(p, 'build')) return null;
      return zve(p) <= (p.partner ? 70000 : 35000) ? [2, 'Einkommen unter der Grenze der Wohnungsbauprämie (35.000 € / Paare 70.000 € zu versteuern).'] : [1, 'Einkommen über der Grenze der Wohnungsbauprämie.'];
    },
    q: [{ id: 'bauspar', t: 'Hast du einen Bausparvertrag oder planst du einen?', type: 'yn' }],
    ev(p, a) {
      const r = ['Prämie jährlich über die Bausparkasse beantragen (für 2026 bis Ende 2028).', 'Ab 2027 werden keine neuen klassischen Riester-Verträge mehr abgeschlossen (neues Altersvorsorgedepot); bestehende Wohn-Riester-Verträge bleiben.'];
      return [a.bauspar === false ? L.no : this.pre(p)[0], r];
    },
    apply: { url: 'https://www.bundesfinanzministerium.de', label: 'Infos – Antrag über die Bausparkasse', online: false },
    info: 'https://www.bundesfinanzministerium.de',
    src: ['https://www.bundesfinanzministerium.de'],
  });

  /* ============ Vorhaben: Sanieren, Heizung, Photovoltaik ============ */

  B({
    id: 'de-kfw458', verify: 'Höchstfördersatz 70 % oder 80 % (Quellen widersprüchlich); Kürzungen ab 1.2.2027', cat: 'Sanieren & Energie', plan: 'renovate',
    name: 'KfW Heizungsförderung (458)',
    what: 'Zuschuss für den Tausch zu Wärmepumpe, Biomasse, Fernwärme u. a. im selbst bewohnten Haus.',
    amount: '30 % Grundförderung + Klimabonus 16 % + Einkommensbonus bis 40 %, förderfähige Kosten max. 28.000 €',
    pre(p) {
      if (!has(p, 'renovate')) return null;
      if (p.housing !== 'own') return [1, 'Zuschuss für Eigentümer:innen (Vermieter nur Grundförderung).'];
      return [3, 'Du besitzt Wohneigentum.'];
    },
    q: [
      { id: 'fossil', t: 'Ersetzt du eine funktionierende Öl-, Gas-, Kohle- oder Nachtspeicherheizung?', type: 'yn' },
      { id: 'started', t: 'Hast du schon einen Vertrag ohne Förder-Vorbehalt unterschrieben oder mit dem Bau begonnen?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.started === true) return [L.no, ['Antrag muss vor Beginn gestellt werden; Verträge nur mit aufschiebender/auflösender Bedingung.']];
      const z = zve(p), r = [];
      let pct = 30;
      if (a.fossil !== false) { pct += 16; r.push('Klimageschwindigkeitsbonus 16 % – sinkt ab 1.2.2027 alle 6 Monate um 4 Punkte: früh beantragen lohnt sich.'); }
      const eb = z <= 30000 ? 40 : z <= 40000 ? 30 : z <= 50000 ? 10 : 0;
      if (eb) { pct += eb; r.push(`Einkommensbonus voraussichtlich ${eb} % (zu versteuerndes Haushaltseinkommen grob ${eur(z)}).`); }
      r.unshift(`Grob ${Math.min(pct, 70)}–${Math.min(pct, 80)} % von max. 28.000 € förderfähigen Kosten (Höchstsatz laut Merkblatt prüfen).`);
      r.push('Seit 21.7.2026 neue Konditionen (Gebäudemodernisierungsgesetz); ab 2027 weitere Kürzungen angekündigt.');
      return [L.yes, r];
    },
    apply: { url: 'https://meine.kfw.de', label: 'Online-Antrag im Kundenportal „Meine KfW“', online: true },
    info: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/Bestehende-Immobilie/',
    src: ['https://www.kfw.de/PDF/Download-Center/F%C3%B6rderprogramme-(Inlandsf%C3%B6rderung)/PDF-Dokumente/6000005131_M_458.pdf'],
  });

  B({
    id: 'de-bafa', verify: 'Genaue Regel iSFP-Bonus seit 21.7.2026; Auszahlung EBW-Zuschuss', cat: 'Sanieren & Energie', plan: 'renovate',
    name: 'BAFA: Energieberatung & Einzelmaßnahmen (Dämmung, Fenster)',
    what: 'Zuschuss zur Energieberatung (Sanierungsfahrplan) und zu Dämmung, Fenstern, Türen.',
    amount: 'Beratung 50 % (max. 650 €); Einzelmaßnahmen 15 % (+5 % mit Sanierungsfahrplan), Kosten bis 30.000 € bzw. 60.000 €',
    pre(p) { return has(p, 'renovate') ? (p.housing === 'own' ? [3, 'Eigentümer:in mit Sanierungsvorhaben.'] : [1, 'Nur für Eigentümer:innen.']) : null; },
    q: [{ id: 'expert', t: 'Hast du schon eine:n Energieeffizienz-Expert:in?', type: 'yn' }],
    ev(p, a) {
      const r = ['Antrag vor Beginn der Maßnahme im BAFA-Portal; Expert:in ist Pflicht.', 'Mit individuellem Sanierungsfahrplan (iSFP) verdoppeln sich die förderfähigen Kosten.'];
      if (a.expert === false) r.unshift('Erst die geförderte Energieberatung machen – sie zeigt die sinnvolle Reihenfolge und erhöht spätere Zuschüsse.');
      r.push('Alternativ steuerlich: 20 % über 3 Jahre (§ 35c), nicht kombinierbar.');
      return [L.yes, r];
    },
    apply: { url: 'https://www.bafa.de/DE/Energie/Effiziente_Gebaeude/effiziente_gebaeude_node.html', label: 'BAFA – Effiziente Gebäude', online: true },
    info: 'https://www.bafa.de/DE/Energie/Effiziente_Gebaeude/effiziente_gebaeude_node.html',
    src: ['https://www.bafa.de/DE/Energie/Effiziente_Gebaeude/effiziente_gebaeude_node.html'],
  });

  B({
    id: 'de-35c', verify: 'Bundesrat 18.12.2026: Kürzung auf 15 % ab 2027?', cat: 'Sanieren & Energie', plan: 'renovate',
    name: 'Steuerbonus energetische Sanierung (§ 35c)',
    what: 'Statt Zuschuss: Sanierungskosten direkt von der Steuer abziehen – ohne Antrag vorab.',
    amount: '20 % der Kosten über 3 Jahre, max. 40.000 € je Objekt (ab 2027 voraussichtlich 15 % / 30.000 €)',
    pre(p) { return has(p, 'renovate') && p.housing === 'own' ? [2, 'Für selbst genutztes Eigentum, Gebäude älter als 10 Jahre.'] : null; },
    q: [{ id: 'tax', t: 'Zahlst du nennenswert Einkommensteuer?', type: 'yn' }],
    ev(p, a) {
      if (a.tax === false) return [L.no, ['Ohne Steuerlast bringt der Steuerbonus nichts – Zuschüsse (KfW/BAFA) nehmen.']];
      return [L.maybe, ['Ausführung durch Fachbetrieb mit Bescheinigung; nicht zusätzlich zu KfW/BAFA für dieselbe Maßnahme.', 'Kürzung ab 2027 vom Bundestag beschlossen, Bundesrat entscheidet am 18.12.2026 – 2026 begonnene Maßnahmen bekommen noch 20 %.']];
    },
    apply: { url: 'https://www.elster.de', label: 'Mit der Steuererklärung (ELSTER)', online: true },
    info: 'https://www.bundesfinanzministerium.de',
    src: ['https://www.elster.de'],
  });

  B({
    id: 'de-pv', cat: 'Sanieren & Energie', plan: 'renovate',
    name: 'Photovoltaik & Speicher',
    what: 'Kein Bundeszuschuss, aber 0 % Mehrwertsteuer, Einspeisevergütung und KfW-Kredit (270).',
    amount: '19 % Ersparnis durch Nullsteuersatz + Kredit bis 100 % der Kosten',
    pre(p) { return has(p, 'renovate') && p.housing === 'own' ? [2, 'Eigentümer:in mit Energie-Vorhaben.'] : null; },
    q: [],
    ev() { return [L.maybe, ['0 % Umsatzsteuer auf PV-Anlagen bis 30 kWp inkl. Speicher am Wohnhaus.', 'Manche Länder und Städte zahlen Zuschüsse für Speicher oder Balkonkraftwerke – bei Gemeinde/Landesförderbank fragen.', 'KfW-Kredit 270 über die Hausbank (Teileinspeisung nötig).']]; },
    apply: { url: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/Bestehende-Immobilie/', label: 'KfW Erneuerbare Energien (270)', online: false },
    info: 'https://www.kfw.de',
    src: ['https://www.kfw.de'],
  });

  /* ============ Vorhaben: E-Auto ============ */

  B({
    id: 'de-eauto', verify: 'Exakte Antragsportal-URL (BAFA / Förderzentrale)', cat: 'Mobilität', plan: 'ecar',
    name: 'E-Auto-Förderung 2026',
    what: 'Zuschuss für neue Elektroautos (Kauf oder Leasing) für Haushalte mit kleinem und mittlerem Einkommen.',
    amount: '3.000 € (Elektro) bzw. 1.500 € (Plug-in), + bis 2.000 € bei geringem Einkommen, + 500 € je Kind (max. 2) – höchstens 6.000 €',
    pre(p) {
      if (!has(p, 'ecar')) return null;
      const lim = 80000 + Math.min(kids(p), 2) * 5000;
      return zve(p) <= lim ? [3, `Einkommen grob unter der Grenze von ${eur(lim)} zu versteuern.`] : [1, `Grenze ${eur(lim)} zu versteuerndes Einkommen vermutlich überschritten.`];
    },
    q: [
      { id: 'new', t: 'Ist es ein Neuwagen, der ab 1.1.2026 auf dich zugelassen wurde/wird (mind. 36 Monate)?', type: 'yn' },
      { id: 'bev', t: 'Ist es ein reines Elektroauto (kein Plug-in-Hybrid)?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.new === false) return [L.no, ['Gebrauchtwagen und Firmenwagen werden nicht gefördert.']];
      const z = zve(p);
      let s = a.bev === false ? 1500 : 3000;
      if (z < 60000) s += 1000; if (z < 45000) s += 1000;
      s += Math.min(kids(p), 2) * 500;
      const r = [`Grob ${eur(s)} (zu versteuerndes Einkommen geschätzt ${eur(z)}).`, 'Antrag online nach der Zulassung, innerhalb von 12 Monaten – BundID nötig.'];
      if (a.bev === false) r.push('Plug-in-Hybride nur bei Erstzulassung bis 30.6.2027.');
      return [this.pre(p)[0], r];
    },
    apply: { url: 'https://www.bafa.de', label: 'BAFA – E-Auto-Förderung', online: true },
    info: 'https://www.bundesregierung.de/breg-de/aktuelles/e-auto-foerderportal-2403088',
    src: ['https://www.bundesregierung.de/breg-de/aktuelles/e-auto-foerderportal-2403088', 'https://www.bundesumweltministerium.de/foerderung/fragen-und-antworten-zur-e-auto-foerderung'],
  });

  /* ============ Vorhaben: Gründung ============ */

  B({
    id: 'de-gruendungszuschuss', cat: 'Gründung', plan: 'found',
    name: 'Gründungszuschuss',
    what: 'Für Arbeitslose mit ALG I, die sich hauptberuflich selbstständig machen.',
    amount: '6 Monate Arbeitslosengeld + 300 €/Monat, danach ggf. 9 Monate 300 €',
    pre(p) {
      if (!has(p, 'found')) return null;
      return p.status === 'unemployed' ? [3, 'Du bist arbeitslos und willst gründen.'] : [1, 'Nur mit Anspruch auf Arbeitslosengeld I.'];
    },
    q: [
      { id: 'days', t: 'Hast du noch mindestens 150 Tage Anspruch auf Arbeitslosengeld?', type: 'yn' },
      { id: 'started', t: 'Hast du die Selbstständigkeit schon begonnen?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.days === false) return [L.no, ['Mindestens 150 Tage Restanspruch sind Pflicht.']];
      if (a.started === true) return [L.no, ['Antrag muss vor dem Start gestellt werden.']];
      return [L.maybe, ['Ermessensleistung – kein Rechtsanspruch. Gute Vorbereitung zählt.', 'Nötig: Tragfähigkeitsbescheinigung (IHK, HWK, Steuerberatung), Businessplan, mind. 15 h/Woche.']];
    },
    apply: { url: `${AA}/arbeitslos-arbeit-finden/arbeitslosengeld/gruendungszuschuss-beantragen`, label: 'Agentur für Arbeit – Gründungszuschuss', online: false },
    info: `${AA}/arbeitslos-arbeit-finden/arbeitslosengeld/gruendungszuschuss-beantragen`,
    src: [`${AA}/arbeitslos-arbeit-finden/arbeitslosengeld/gruendungszuschuss-beantragen`],
  });

  B({
    id: 'de-einstiegsgeld', cat: 'Gründung', plan: 'found',
    name: 'Einstiegsgeld (Grundsicherung)',
    what: 'Zuschuss vom Jobcenter, wenn du aus dem Grundsicherungsgeld heraus gründest – plus bis 5.000 € für Ausstattung.',
    amount: `50 % des Regelbedarfs (ca. ${eur(v('deRbSingle') / 2)}) + Zuschläge, bis 24 Monate`,
    pre(p) { return has(p, 'found') && H.deGap(p) > -100 ? [2, 'Einkommen im Bereich der Grundsicherung.'] : null; },
    q: [{ id: 'bg', t: 'Beziehst du Grundsicherungsgeld (oder wirst es beantragen)?', type: 'yn' }],
    ev(p, a) {
      if (a.bg === false) return [L.no, ['Nur für Menschen im Grundsicherungsbezug.']];
      return [L.maybe, ['Ermessensleistung; vor dem Start beim Jobcenter beantragen, Businessplan nötig.', 'Zusätzlich möglich: Zuschuss oder Darlehen für Sachmittel (bis 5.000 €).']];
    },
    apply: { url: `${AA}/grundsicherung`, label: 'Jobcenter – Einstiegsgeld', online: false },
    info: `${AA}/grundsicherung`,
    src: [`${AA}/grundsicherung`],
  });

  B({
    id: 'de-startgeld', cat: 'Gründung', plan: 'found',
    name: 'KfW ERP-Gründerkredit StartGeld (067)',
    what: 'Günstiger Gründungskredit mit Haftungsfreistellung für die Bank – erleichtert die Finanzierung.',
    amount: 'bis 200.000 €, davon bis 80.000 € Betriebsmittel',
    pre(p) { return has(p, 'found') ? [2, 'Für Gründer:innen und junge Unternehmen bis 5 Jahre.'] : null; },
    q: [],
    ev() { return [L.maybe, ['Antrag über die Hausbank vor Vorhabenbeginn.', 'Für Hochschulgründungen: EXIST-Gründungsstipendium (1.000–3.000 €/Monat).', 'Kostenlose Gründungsberatung bei IHK/HWK.']]; },
    apply: { url: 'https://www.kfw.de/inlandsfoerderung/Unternehmen/', label: 'KfW-Infos – Antrag über die Hausbank', online: false },
    info: 'https://www.kfw.de/inlandsfoerderung/Unternehmen/',
    src: ['https://www.kfw.de/PDF/Download-Center/F%C3%B6rderprogramme-(Inlandsf%C3%B6rderung)/PDF-Dokumente/6000002258_M_067_StartGeld.pdf'],
  });

  /* ============ Vorhaben: Weiterbildung ============ */

  B({
    id: 'de-afbg', verify: '5. AFBG-Novelle (ab 1.8.2027) verabschiedet? Unterhaltsbeitrag 2026', cat: 'Weiterbildung', plan: 'training',
    name: 'Aufstiegs-BAföG',
    what: 'Für Meister:in, Fachwirt:in, Techniker:in, Erzieher:in u. ä. – unabhängig von Alter und (bei den Kurskosten) Einkommen.',
    amount: 'Kurs- und Prüfungskosten bis 15.000 € (50 % Zuschuss), bei Vollzeit Unterhalt als Vollzuschuss; nach Bestehen 50 % Darlehenserlass',
    pre(p) { return has(p, 'training') ? [3, 'Bei Aufstiegsfortbildungen ohne Altersgrenze.'] : null; },
    q: [{ id: 'level', t: 'Ist es eine Aufstiegsfortbildung (Meister, Fachwirt, Techniker, Betriebswirt, Erzieher …)?', type: 'yn' }],
    ev(p, a) {
      if (a.level === false) return [L.no, ['Für andere Weiterbildungen: Bildungsgutschein oder Weiterbildungsstipendium prüfen.']];
      return [L.yes, ['Antrag beim Landesamt, vielerorts online.', 'Eine Reform ab August 2027 (höhere Beträge, 60 % Erlass) ist im Gesetzgebungsverfahren.']];
    },
    apply: { url: 'https://www.aufstiegs-bafoeg.de', label: 'Infos & Antrag Aufstiegs-BAföG', online: true },
    info: 'https://www.aufstiegs-bafoeg.de',
    src: ['https://www.aufstiegs-bafoeg.de/aufstiegsbafoeg/de/die-foerderung/wie-wird-gefoerdert/wie-wird-mit-dem-aufstiegs-bafoeg-gefoerdert.html'],
  });

  B({
    id: 'de-bildungsgutschein', cat: 'Weiterbildung', plan: 'training',
    name: 'Bildungsgutschein & Weiterbildungsgeld',
    what: 'Arbeitsagentur/Jobcenter übernehmen Kurskosten für Umschulung oder Weiterbildung – mit Bonus während der Maßnahme.',
    amount: 'volle Kurskosten + 150 €/Monat Weiterbildungsgeld + Prämien 1.000 € / 1.500 € für bestandene Prüfungen',
    pre(p) {
      if (!has(p, 'training')) return null;
      return ['unemployed'].includes(p.status) || H.deGap(p) > 0 ? [3, 'Arbeitslos oder im Grundsicherungsbezug.'] : [1, 'Vor allem für Arbeitslose oder von Arbeitslosigkeit Bedrohte.'];
    },
    q: [{ id: 'degree', t: 'Führt die Weiterbildung zu einem Berufsabschluss (Umschulung)?', type: 'yn' }],
    ev(p, a) {
      const [lv] = this.pre(p);
      const r = ['Ermessensleistung – Gespräch mit der Vermittlung führen; Kurs muss zertifiziert (AZAV) sein.'];
      if (a.degree === true) r.push('Bei Berufsabschluss: 150 €/Monat Weiterbildungsgeld + Prämien für Zwischen- und Abschlussprüfung.');
      r.push('Seit der Grundsicherungsreform hat Vermittlung wieder Vorrang – gut begründen.');
      return [lv, r];
    },
    apply: { url: `${AA}/karriere-und-weiterbildung/bildungsgutschein`, label: 'Agentur für Arbeit – Bildungsgutschein', online: false },
    info: `${AA}/karriere-und-weiterbildung/bildungsgutschein`,
    src: [`${AA}/karriere-und-weiterbildung/bildungsgutschein`],
  });

  B({
    id: 'de-sbb', cat: 'Weiterbildung', plan: 'training',
    name: 'Weiterbildungs- & Aufstiegsstipendium',
    what: 'Stipendien für beruflich Qualifizierte: Weiterbildung nach der Ausbildung oder ein Studium nach Berufserfahrung.',
    amount: 'Weiterbildungsstipendium bis 9.135 € in 3 Jahren; Aufstiegsstipendium 992 € + 80 €/Monat (Vollzeitstudium)',
    pre(p) { return has(p, 'training') ? [2, 'Für Berufstätige nach einer Ausbildung.'] : null; },
    q: [
      { id: 'young', t: 'Bist du unter 25 und hast die Ausbildung sehr gut (Note 1,9 oder besser) abgeschlossen?', type: 'yn' },
      { id: 'study', t: 'Willst du nach mind. 2 Jahren Berufserfahrung ein Studium beginnen?', type: 'yn' },
    ],
    ev(p, a) {
      const r = [];
      if (a.young === true) r.push('Weiterbildungsstipendium: Bewerbung über IHK/HWK bzw. die Stiftung SBB.');
      if (a.study === true) r.push('Aufstiegsstipendium: einkommensunabhängig, Online-Bewerbung bei der SBB.');
      return [r.length ? L.yes : L.maybe, r.length ? r : ['Voraussetzungen: gute Ausbildungsnote (unter 25) oder Studium nach Berufserfahrung.']];
    },
    apply: { url: 'https://www.sbb-stipendien.de', label: 'Stiftung Begabtenförderung (SBB)', online: true },
    info: 'https://www.sbb-stipendien.de',
    src: ['https://www.sbb-stipendien.de/weiterbildungsstipendium', 'https://www.sbb-stipendien.de/aufstiegsstipendium'],
  });

  B({
    id: 'de-bildungsscheck', verify: 'NRW Bildungsscheck 2.0: Antragstellung wieder offen?', cat: 'Weiterbildung', plan: 'training',
    name: 'Bildungsscheck / Weiterbildungsförderung des Landes',
    what: 'Viele Länder bezuschussen berufliche Weiterbildung für Beschäftigte, z. B. NRW mit dem Bildungsscheck 2.0.',
    amount: 'NRW: 50 % der Kurskosten, max. 500 € pro Jahr; andere Länder ähnlich',
    pre(p) {
      if (!has(p, 'training')) return null;
      return p.region === 'Nordrhein-Westfalen' ? [3, 'NRW-Bildungsscheck 2.0 für Einwohner:innen in NRW.'] : [2, 'Je nach Land eigene Programme (z. B. Sachsen, Brandenburg, Hessen).'];
    },
    q: [],
    ev(p) {
      return p.region === 'Nordrhein-Westfalen'
        ? [L.yes, ['Zu versteuerndes Einkommen bis 50.000 € (Paare 100.000 €), einmal pro Jahr.', 'Antragsphase zwischenzeitlich pausiert – aktuellen Stand prüfen.']]
        : [L.maybe, ['Bei der Landesförderbank bzw. dem Arbeitsministerium deines Landes nach „Weiterbildungsförderung“ suchen.']];
    },
    apply: { url: 'https://www.mags.nrw/bildungsscheck', label: 'Bildungsscheck NRW / Länderprogramme', online: true },
    info: 'https://www.mags.nrw/bildungsscheck',
    src: ['https://www.mags.nrw/bildungsscheck'],
  });

  /* ============ Vorhaben: Kunst und Kultur ============ */

  B({
    id: 'de-ksk', cat: 'Kunst & Kultur', plan: 'artist',
    name: 'Künstlersozialkasse (KSK)',
    what: 'Selbstständige Künstler:innen und Publizist:innen zahlen nur die Hälfte der Kranken-, Pflege- und Rentenversicherung – den Rest trägt die KSK.',
    amount: 'ca. 50 % der Sozialversicherungsbeiträge (bei 20.000 € Einkommen rund 4.000 € pro Jahr)',
    pre(p) {
      if (!has(p, 'artist')) return null;
      return p.status === 'selfemployed' ? [3, 'Selbstständig und künstlerisch/publizistisch tätig.'] : [2, 'Nur für die selbstständige künstlerische Tätigkeit.'];
    },
    q: [
      { id: 'min', t: `Verdienst du mit der künstlerischen Arbeit mehr als ${v('deKskMin').toLocaleString('de-DE')} € im Jahr – oder hast du erst in den letzten 3 Jahren angefangen?`, type: 'yn' },
      { id: 'staff', t: 'Beschäftigst du mehr als eine Person (außer Azubis/Minijobs)?', type: 'yn' },
    ],
    ev(p, a) {
      if (a.staff === true) return [L.no, ['Mit mehr als einer angestellten Person (außer Azubis/Minijobber) ist man nicht versicherungspflichtig.']];
      if (a.min === false) return [L.maybe, ['Mindesteinkommen nötig; darf aber zweimal in 6 Jahren unterschritten werden. Berufsanfänger:innen 3 Jahre ohne Grenze.']];
      return [L.yes, ['Online-Anmeldung über BundID oder per Fragebogen mit Nachweisen (Rechnungen, Verträge, Website …).', 'Privat Versicherte bekommen einen Beitragszuschuss.']];
    },
    apply: { url: 'https://www.kuenstlersozialkasse.de/kuenstler-und-publizisten/anmeldung', label: 'Anmeldung bei der KSK', online: true },
    info: 'https://www.kuenstlersozialkasse.de',
    src: ['https://www.kuenstlersozialkasse.de/kuenstler-und-publizisten/anmeldung', 'https://www.bmas.de/DE/Soziales/Sozialversicherung/Kuenstlersozialversicherung/kuenstlersozialversicherung-faq.html'],
  });

  B({
    id: 'de-vg', cat: 'Kunst & Kultur', plan: 'artist',
    name: 'Verwertungsgesellschaften: VG Wort, VG Bild-Kunst, GEMA',
    what: 'Jährliche Ausschüttungen für veröffentlichte Texte, Bilder, Fotos, Musik – dazu Sozialfonds für Notlagen.',
    amount: 'je nach Werk, oft einige hundert € pro Jahr; Anmeldung kostenlos',
    pre(p) { return has(p, 'artist') ? [3, 'Für alle, die veröffentlichte Werke haben.'] : null; },
    q: [{ id: 'pub', t: 'Hast du Texte, Bilder, Fotos oder Musik veröffentlicht (auch online)?', type: 'yn' }],
    ev(p, a) {
      if (a.pub === false) return [L.no, ['Erst mit veröffentlichten Werken.']];
      return [L.yes, ['VG Wort: Texte (auch Online-Texte per Zählmarke). VG Bild-Kunst: Bildende Kunst, Fotografie, Design. GEMA: Musik.', 'Sozialfonds helfen in Notlagen (ohne Rechtsanspruch).']];
    },
    apply: { url: 'https://www.vgwort.de', label: 'VG Wort (Links zu Bild-Kunst/GEMA in den Infos)', online: true },
    info: 'https://www.bildkunst.de',
    links: [{ url: 'https://www.gema.de/de/musikurheber/soziale-und-kulturelle-leistungen/gema-sozialkasse' }],
    src: ['https://www.vgwort.de', 'https://www.bildkunst.de', 'https://www.gema.de/de/musikurheber/soziale-und-kulturelle-leistungen/gema-sozialkasse'],
  });

  B({
    id: 'de-kunststipendien', cat: 'Kunst & Kultur', plan: 'artist',
    name: 'Stipendien & Projektförderung (Bundeskulturfonds, Länder)',
    what: 'Bundesfonds und Länder vergeben Arbeitsstipendien und Projektförderungen an freischaffende Künstler:innen.',
    amount: 'z. B. Kunstfonds 18.000 € / 6 Monate, Literaturfonds 3.000 €/Monat, Musikfonds 30.000 € / 12 Monate',
    pre(p) { return has(p, 'artist') ? [2, 'Wettbewerb mit Jury – Fristen beachten.'] : null; },
    q: [{ id: 'field', t: 'In welchem Bereich?', type: 'sel', opts: [['vis', 'Bildende Kunst'], ['lit', 'Literatur'], ['mus', 'Musik'], ['stage', 'Darstellende Kunst'], ['other', 'Anderes / Soziokultur']] }],
    ev(p, a) {
      const m = {
        vis: 'Stiftung Kunstfonds: KUNSTFONDS_Stipendium 18.000 € – Frist 15.1.2027 (online).',
        lit: 'Deutscher Literaturfonds: Arbeitsstipendien 3.000 €/Monat – Fristen 30.4. und 31.10.',
        mus: 'Musikfonds: Stipendien (Bewerbung im Juni) und Projektförderung bis 50.000 € (März/September).',
        stage: 'Fonds Darstellende Künste: Produktions- und Recherchestipendien – nächste Frist voraussichtlich Ende Jänner.',
        other: 'Fonds Soziokultur: Projektförderung für Gruppen und Initiativen.',
      };
      return [L.maybe, [m[a.field] || 'Je nach Sparte: Kunstfonds, Literaturfonds, Musikfonds, Fonds Darstellende Künste, Fonds Soziokultur.', 'Zusätzlich: Arbeitsstipendien deines Landes und deiner Stadt (z. B. Berlin bis 24.000 €).']];
    },
    apply: { url: 'https://www.kunstfonds.de', label: 'Stiftung Kunstfonds (weitere Fonds in den Infos)', online: true },
    info: 'https://deutscher-literaturfonds.de/',
    links: [{ url: 'https://www.musikfonds.de' }, { url: 'https://www.fonds-darstellende-kuenste.de' }, { url: 'https://www.fonds-soziokultur.de' }],
    src: ['https://www.kunstfonds.de/foerderung/fuer-kuenstlerinnen/kunstfonds-stipendium/bewerbung-und-vergabe', 'https://www.musikfonds.de/en/foerderprogramme'],
  });
})();
