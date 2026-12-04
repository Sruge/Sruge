/* Zentrale Richtwerte + Hilfsfunktionen.
 *
 * Jeder Richtwert hat ein Ablaufdatum (validUntil). tools/check.mjs schlägt Alarm,
 * sobald es überschritten ist – dann neuen Wert recherchieren, eintragen, validUntil
 * verlängern und `checked` der betroffenen Leistungen aktualisieren (siehe WARTUNG.md).
 */
(function () {
  window.DATA_STAND = '2026-12';

  const R = window.RATES = {
    // ---------- Deutschland ----------
    deRbSingle:   { v: 563,   label: 'Regelbedarf Alleinstehend (Grundsicherungsgeld)', validUntil: '2026-12-31', src: 'https://www.bundesregierung.de/breg-de/aktuelles/nullrunde-buergergeld-2383676' },
    deRbPartner:  { v: 506,   label: 'Regelbedarf Partner:in', validUntil: '2026-12-31' , src: 'https://www.bundesregierung.de/breg-de/aktuelles/nullrunde-buergergeld-2383676' },
    deRbKids:     { v: [357, 390, 471, 451], label: 'Regelbedarf Kinder 0–5 / 6–13 / 14–17 / 18–24', validUntil: '2026-12-31', src: 'https://www.bundesregierung.de/breg-de/aktuelles/nullrunde-buergergeld-2383676' },
    deKindergeld: { v: 259,   label: 'Kindergeld pro Kind', validUntil: '2026-12-31', src: 'https://familienportal.de' },
    deKiz:        { v: 297,   label: 'Kinderzuschlag max. pro Kind', validUntil: '2026-12-31', src: 'https://www.arbeitsagentur.de/familie-und-kinder/kinderzuschlag-verstehen/kinderzuschlag-anspruch-hoehe-dauer' },
    deUvg:        { v: [227, 299, 394], label: 'Unterhaltsvorschuss 0–5 / 6–11 / 12–17', validUntil: '2026-12-31', src: 'https://familienportal.de/familienportal/familienleistungen/unterhaltsvorschuss' },
    deWgLimit:    { v: [1500, 2050, 2500, 3350, 3850], label: 'Wohngeld grobe Netto-Grenze 1–5 Personen (eigene Schätzung)', validUntil: '2027-06-30', src: 'https://www.bmwsb.bund.de/wohngeldrechner' },
    deBafoegMax:  { v: 992,   label: 'BAföG Höchstsatz', validUntil: '2027-03-31', src: 'https://www.bafoeg-digital.de' },
    dePflege:     { v: [347, 599, 800, 990], label: 'Pflegegeld PG 2–5', validUntil: '2026-12-31', src: 'https://www.bundesgesundheitsministerium.de' },
    deRundfunk:   { v: 18.36, label: 'Rundfunkbeitrag / Monat', validUntil: '2026-12-31', src: 'https://www.rundfunkbeitrag.de' },
    deDTicket:    { v: 66.80, label: 'Deutschlandticket ab Jän. 2027', validUntil: '2027-12-31', src: 'https://www.stmb.bayern.de' },
    deKrankentag: { v: 135.63, label: 'Höchstbetrag Kinderkrankengeld / Pflegeunterstützungsgeld pro Tag', validUntil: '2026-12-31', src: 'https://www.bundesgesundheitsministerium.de' },
    deKskMin:     { v: 3900,  label: 'KSK Mindest-Arbeitseinkommen / Jahr', validUntil: '2027-12-31', src: 'https://www.kuenstlersozialkasse.de/kuenstler-und-publizisten/anmeldung' },

    // ---------- Österreich ----------
    atSh:         { v: 1229.89, label: 'Sozialhilfe/Mindestsicherung Höchstsatz Alleinstehend', validUntil: '2026-12-31', src: 'https://www.sozialministerium.gv.at/Themen/Soziales/Sozialhilfe-und-Mindestsicherung/Leistungen.html' },
    atAzSingle:   { v: 1308.39, label: 'Ausgleichszulagen-Richtsatz Alleinstehend', validUntil: '2026-12-31', src: 'https://pvoe.at/fileadmin/user_upload/pvoe-bund/Dokumente_PVOE-Analysen/WichtigeZahlen2026.pdf' },
    atAzCouple:   { v: 2064.12, label: 'Ausgleichszulagen-Richtsatz Paare', validUntil: '2026-12-31', src: 'https://pvoe.at/fileadmin/user_upload/pvoe-bund/Dokumente_PVOE-Analysen/WichtigeZahlen2026.pdf' },
    atAzKid:      { v: 201.88,  label: 'Ausgleichszulage Erhöhung pro Kind', validUntil: '2026-12-31', src: 'https://pvoe.at/fileadmin/user_upload/pvoe-bund/Dokumente_PVOE-Analysen/WichtigeZahlen2026.pdf' },
    atOrf:        { v: [1465.40, 2311.81, 226.11], label: 'ORF-Befreiung Grenze 1 / 2 Personen / je weitere', validUntil: '2026-12-31', src: 'https://www.obs.at' },
    atFbh:        { v: [138.40, 148.00, 171.80, 200.40], label: 'Familienbeihilfe ab 0 / 3 / 10 / 19 J. (eingefroren 2026–27)', validUntil: '2027-12-31', src: 'https://www.oesterreich.gv.at/de/themen/familie_und_partnerschaft/familienbeihilfe/Seite.450233' },
    atKab:        { v: 70.90,  label: 'Kinderabsetzbetrag', validUntil: '2027-12-31', src: 'https://www.bmf.gv.at' },
    atPflege1:    { v: 206.20, label: 'Pflegegeld Stufe 1', validUntil: '2026-12-31', src: 'https://www.oesterreich.gv.at/themen/pflege/4/Seite.360516.html' },
    atStipMax:    { v: 1111,   label: 'Studienbeihilfe Höchstbetrag (ab 27: 1.151 €)', validUntil: '2027-08-31', src: 'https://www.stipendium.at' },
    atGering:     { v: 551.10, label: 'Geringfügigkeitsgrenze / Monat', validUntil: '2026-12-31', src: 'https://www.gesundheitskasse.at' },
    atAngBonus:   { v: [134.30, 1710.90], label: 'Angehörigenbonus / Einkommensgrenze', validUntil: '2026-12-31', src: 'https://www.oesterreich.gv.at/themen/pflege/5/Seite.360524.html' },
    atKsvf:       { v: [6613.20, 35821.50, 3306.60, 1896], label: 'KSVF Unter-/Obergrenze, Zuschlag je Kind, max. Zuschuss / Jahr', validUntil: '2026-12-31', src: 'https://www.ksvf.at/id-4-mindestgrenze-274' },
    atKlima:      { v: [1400, 1050], label: 'KlimaTicket Ö Classic / ermäßigt', validUntil: '2026-12-31', src: 'https://www.klimaticket.at' },
  };

  // ---------- Hilfsfunktionen für data/*.js ----------
  const v = k => R[k].v;
  const H = window.H = {
    v,
    L: { yes: 3, maybe: 2, no: 1 },
    eur: n => Math.round(n).toLocaleString('de-DE') + ' €',
    ct: n => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),   // 138,40
    has: (p, s) => p.special.includes(s),
    kids: (p, max = 18) => p.kids.filter(a => a < max).length,
    lowIncome: p => p.income < (p.country === 'AT' ? H.atAz(p) * 1.25 : H.deNeed(p) + 300),

    // Deutschland
    deRbKid: a => { const k = v('deRbKids'); return a < 6 ? k[0] : a < 14 ? k[1] : a < 18 ? k[2] : k[3]; },
    deNeed(p) {
      let n = p.partner ? 2 * v('deRbPartner') : v('deRbSingle');
      p.kids.forEach(a => n += H.deRbKid(a));
      return n + (p.housingCost || 0);
    },
    deFreibetrag(net, kids) {          // Erwerbstätigenfreibetrag, aus Netto grob geschätzt
      const g = net * 1.25, cap = kids ? 1500 : 1200;
      let f = Math.min(g, 100);
      if (g > 100) f += (Math.min(g, 520) - 100) * 0.2;
      if (g > 520) f += (Math.min(g, 1000) - 520) * 0.3;
      if (g > 1000) f += (Math.min(g, cap) - 1000) * 0.1;
      return f;
    },
    deGap(p) {                          // Bedarf minus anrechenbares Einkommen (>0 = Anspruch Grundsicherungsgeld)
      const earn = ['employed', 'selfemployed'].includes(p.status) ? H.deFreibetrag(p.income, p.kids.length) : 0;
      return H.deNeed(p) - (p.income - earn + H.kids(p, 25) * v('deKindergeld'));
    },
    deWgLimit: n => { const t = v('deWgLimit'); return t[Math.min(n, 5) - 1] + Math.max(0, n - 5) * 500; },
    deSchonvermoegen: age => age <= 30 ? 5000 : age <= 40 ? 10000 : age <= 50 ? 12500 : 20000,

    // Österreich
    atShNeed(p) {
      const b = v('atSh');
      return (p.partner ? b * 1.4 : b) + p.otherAdults * b * 0.45 + H.kids(p) * b * 0.25;
    },
    atAz: p => (p.partner ? v('atAzCouple') : v('atAzSingle')) + p.kids.length * v('atAzKid'),
    atOrf: p => { const [a, b, c] = v('atOrf'); return (p.partner ? b : a) + (p.hh - (p.partner ? 2 : 1)) * c; },
  };

  window.BENEFITS = [];
})();
