# Steht mir zu? (stehtmirzu.at)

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

## Abgedeckte Leistungen (79)

**Laufende Leistungen** für Existenzsicherung, Wohnen, Familie, Ausbildung, Arbeit, Alter, Gesundheit und
Pflege, Gebühren, Mobilität und Steuern. Dazu kommen **Förderungen zu Vorhaben**, die über die
optionale Frage „Hast du etwas vor?“ eingeblendet werden:

| Vorhaben | Österreich | Deutschland |
|---|---|---|
| Bauen/Kaufen | Wohnbauförderung der Länder, Bausparprämie | KfW 300, 308, 297, Landesförderbanken, Wohnungsbauprämie/Wohn-Riester |
| Sanieren/Energie | Kesseltausch 2026, Sanierungsförderung der Länder, PV (EAG) | KfW-Heizungsförderung 458, BAFA (Beratung, Einzelmaßnahmen), § 35c, PV |
| E-Auto | Landesförderungen (Bund ausgelaufen) | E-Auto-Förderung 2026 |
| Gründung | AMS-UGP, NeuFöG, Gründerservice/aws | Gründungszuschuss, Einstiegsgeld, KfW StartGeld |
| Weiterbildung | Weiterbildungszeit, Fachkräftestipendium, Bildungskonten der Länder | Aufstiegs-BAföG, Bildungsgutschein, SBB-Stipendien, Bildungsschecks der Länder |
| Kunst & Kultur | KSVF, Verwertungsgesellschaften/SKE, Start- und Arbeitsstipendien | KSK, VG Wort/Bild-Kunst/GEMA, Bundeskulturfonds |
| Pflege von Angehörigen | Pflegekarenzgeld, Angehörigenbonus, 24-h-Betreuung | Pflegezeit, Pflegeunterstützungsgeld, Darlehen |

## Starten

Kein Build nötig: `index.html` im Browser öffnen (funktioniert auch per Doppelklick) oder
`npx serve foerdercheck`.

## Aufbau

- `data/rates.js`: zentrale Richtwerte (`RATES`, jeweils mit `validUntil` und Quelle) und Rechenhilfen (`H`).
- `data/at.js`, `data/de.js`: die Leistungen. Jede hat
  - `pre(profil)`: Vorprüfung, liefert `[Stufe 1–3, Begründung]` oder `null` (ausblenden)
  - `q`: Zusatzfragen (`yn` oder `sel`, optional `show(profil)`)
  - `ev(profil, antworten)`: Feinprüfung, liefert `[Stufe, [Begründungen]]`
  - `apply` / `applyFor(profil)`: Antragslink, ggf. je Bundesland; `info`, `links`
  - `checked`, `src`, optional `until`, `verify`, `plan` (Vorhaben)
- `app.js`: Formular, Schritte, Darstellung, Speicherung · `style.css`: Gestaltung.
- `tools/check.mjs`: Wartungs-Check (siehe [WARTUNG.md](WARTUNG.md)).

Neue Leistung = ein weiteres `B({...})` in `data/at.js` bzw. `data/de.js`.

## Aktuell halten

Siehe **[WARTUNG.md](WARTUNG.md)**: Richtwerte mit Ablaufdatum, monatlicher automatischer Check mit
Issue, Jahreskalender und Ablauf einer Aktualisierung.

## Grenzen

- Die Regeln sind bewusst grob (Netto statt Brutto, vereinfachte Freibeträge, Länder-Unterschiede teils
  pauschal). Offizielle Rechner und Behörden bleiben maßgeblich.
- Nächste Schritte: Checkliste der Unterlagen je Antrag, mehr Landes- und Gemeindeförderungen,
  offizielle Formeln für Wohngeld und Kinderzuschlag.
