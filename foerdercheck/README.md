# Förder-Check (MVP)

Findet mit wenigen Eckdaten heraus, welche staatlichen Leistungen in **Österreich** oder **Deutschland**
in Frage kommen – und führt direkt zur offiziellen Antragsseite.

## Ablauf

1. **Eckdaten** – Land, Bundesland, Alter, Partner:in, Kinder (mit Alter), Haushaltsnetto, Wohnkosten,
   Staatsbürgerschaft, Tätigkeit, optional Schwangerschaft/Pflege/Behinderung. Rechts zeigt eine
   Live-Vorschau, wie viele Leistungen in Frage kommen.
2. **Auswahl** – Vorprüfung: *wahrscheinlich*, *möglich*, *eher nicht*. Man wählt aus, was man genauer prüfen will.
3. **Prüfung & Antrag** – pro Leistung 1–3 Zusatzfragen (Ja/Nein), sofort aktualisierte Einschätzung mit
   Begründung, grober Betragsschätzung, Link zum Antrag und Hinweis, ob online beantragbar.
   Ergebnis als Text kopierbar.

Alle Angaben bleiben im Browser (localStorage), nichts wird gesendet.

## Abgedeckte Leistungen

| Österreich | Deutschland |
|---|---|
| Sozialhilfe / Mindestsicherung | Bürgergeld / Grundsicherung für Arbeitsuchende |
| Wohnbeihilfe | Wohngeld |
| Familienbeihilfe + Kinderabsetzbetrag | Kindergeld |
| Kinderbetreuungsgeld | Kinderzuschlag |
| Unterhaltsvorschuss | Elterngeld |
| Arbeitslosengeld / Notstandshilfe | Unterhaltsvorschuss |
| Studienbeihilfe | BAföG |
| Ausgleichszulage | Berufsausbildungsbeihilfe (BAB) |
| Rezeptgebührenbefreiung | Arbeitslosengeld I |
| ORF-Beitrag-Befreiung (+ Strom-Sozialtarif) | Grundsicherung im Alter / bei Erwerbsminderung |
| Heizkostenzuschuss | Bildung und Teilhabe |
| Pflegegeld | Rundfunkbeitrag-Befreiung |
| Behindertenpass & Freibeträge | Pflegegeld |
| Arbeitnehmerveranlagung (+ Familienbonus) | Schwerbehindertenausweis |
| | Steuererklärung (Erstattung) |

## Starten

Kein Build nötig: `index.html` im Browser öffnen (funktioniert auch per Doppelklick) oder
`npx serve foerdercheck`.

## Aufbau

- `data.js` – der Leistungskatalog. Jede Leistung hat eine Vorprüfung `pre(profil)`, Zusatzfragen `q`,
  eine Feinprüfung `ev(profil, antworten)` und Links `apply` / `info`. Richtwerte (Regelbedarf,
  Ausgleichszulagen-Richtsatz, ORF-Grenzen …) stehen oben in den Objekten `DE` und `AT`.
- `app.js` – Formular, Schritte, Darstellung, Speicherung.
- `style.css` – Gestaltung.

Neue Leistung = ein weiteres `B.push({...})` in `data.js`.

## Grenzen des MVP & nächste Schritte

- Die Regeln sind **bewusst grob** (Netto statt Brutto, vereinfachte Freibeträge, Bundesland-Unterschiede
  bei Sozialhilfe/Wohnbeihilfe nur pauschal). Richtwerte Stand 2026; sie müssen jährlich gepflegt werden.
- Mehrere Links führen auf Übersichts- bzw. Portalseiten statt direkt auf das Formular. Nächster Schritt:
  pro Bundesland die konkreten Antragsseiten hinterlegen und regelmäßig automatisch auf Erreichbarkeit prüfen.
- Bundesland-spezifische Leistungen ausbauen (z. B. Wiener Energiebonus, Schulstartgelder, Familienpässe,
  Kita-Gebührenbefreiung in DE, Wohnberechtigungsschein).
- Echte Rechner anbinden bzw. die offiziellen Formeln nachbauen (Wohngeld-Formel, KiZ-Berechnung).
- Ergebnis als PDF/Checkliste mit benötigten Unterlagen je Antrag.
