# Wartungsplan: „Steht mir zu?“ aktuell halten

Förderungen ändern sich ständig: Jahreswerte jeden Jänner, Förderprogramme mit Budgetdeckel oft
innerhalb von Wochen. Der Plan hat drei Ebenen: **Struktur**, die Veraltetes sichtbar macht,
**Automatik**, die Alarm schlägt, und ein **fester Kalender** für die menschliche Prüfung.

## 1. Struktur: Veraltetes kann nicht unbemerkt bleiben

| Baustein | Wo | Zweck |
|---|---|---|
| Zentrale Richtwerte mit Ablaufdatum | `data/rates.js` (`RATES`, Feld `validUntil`) | Jeder Betrag existiert genau einmal und „verfällt“ an einem Datum |
| Prüfdatum je Leistung | `checked: 'YYYY-MM'` in `data/at.js` / `data/de.js` | Wird auf der Seite angezeigt („Geprüft: Dez. 2026“) |
| Quellen je Leistung | `src: [...]` | Nachvollziehbar, woher ein Wert stammt; auf der Seite verlinkt |
| Befristungen | `until: 'YYYY-MM-DD'` | Programme mit Enddatum (z. B. Kesseltausch, Jung kauft Alt) |
| Offene Prüfpunkte | `verify: '…'` | Was bei der letzten Recherche nicht bestätigt werden konnte |
| Datenstand | `DATA_STAND` in `data/rates.js` | Erscheint im Fußtext der Seite |

## 2. Automatik: `tools/check.mjs` + GitHub Action

`node tools/check.mjs --links` prüft:

- **Fehler** (der Lauf schlägt fehl): abgelaufener Richtwert, Leistung länger als 12 Monate nicht geprüft,
  fehlende Pflichtfelder, toter Link (404/410/DNS).
- **Warnungen**: Richtwert läuft in 45 Tagen ab, Prüfung älter als 6 Monate, Befristung endet in
  60 Tagen, Link antwortet mit 403/429/5xx (oft eine Sperre für Bots, dann von Hand prüfen).
- **Offene Prüfpunkte**: alle `verify`-Einträge.

Der Workflow `.github/workflows/foerdercheck-wartung.yml` läuft **am 1. jedes Monats**, zusätzlich **am
2. Jänner** und bei jeder Änderung unter `foerdercheck/`. Bei einem Fehler wird das Issue
**„Steht mir zu: Wartung nötig“** angelegt bzw. um den neuen Bericht ergänzt. Wer das Repo beobachtet,
bekommt eine Mail.

> Erwartet: Am 1. Jänner 2027 wird der Check rot. Die meisten Jahreswerte 2026 laufen am 31.12.2026 ab.
> Genau so ist es gedacht: Ein Wert gilt nur so lange als richtig, wie jemand ihn bestätigt hat.

## 3. Kalender für die Prüfung von Hand

| Wann | Was | Typische Quelle |
|---|---|---|
| **Okt.–Dez.** (Werte fürs Folgejahr werden bekannt) | DE: Regelbedarfe, Kindergeld, Kinderzuschlag, Unterhaltsvorschuss, Pflegegeld, Rundfunkbeitrag, Deutschlandticket, Steueränderungen (Jahressteuergesetz) · AT: Ausgleichszulagen-Richtsätze (mit Pensionsanpassung), Sozialhilfe-Höchstsätze, ORF-Befreiungsgrenzen, Rezeptgebühr, Geringfügigkeitsgrenze, Pflegegeld, Angehörigenbonus, KSVF-Grenzen, KlimaTicket, Familienleistungen (2026/27 eingefroren) | BMAS, Familienportal, BMG · oesterreich.gv.at, Sozialministerium, PVA, BMF |
| **Jänner** | Alle `validUntil` auf das neue Jahr setzen, `checked` aktualisieren, `DATA_STAND` hochzählen | – |
| **Feb.–April** | KfW/BAFA-Konditionen, neue Programme (z. B. Sanierungsoffensive AT 2027), Wohnbauförderung der Länder, Fristen der Kulturstipendien | kfw.de, bafa.de, umweltfoerderung.at, Landesseiten |
| **Juni–Juli** | Gesetzesänderungen zur Jahresmitte (2026 z. B. Grundsicherungsgeld, Gebäudemodernisierungsgesetz) | Bundesregierung, Parlament |
| **Aug.–Sept.** | BAföG und Studienbeihilfe (Semesterbeginn), Schulstartgeld, Heizkostenzuschuss neue Saison (pro Bundesland) | bafög.de, stipendium.at, Landesseiten |
| **Monatlich** (mit dem Issue) | Programme mit Budgetdeckel: Kesseltausch, E-Auto-Förderung, KfW-Neubau, OeMAG-Calls, Weiterbildungsförderungen der Länder | Presseaussendungen der Ministerien |

**Frühwarnsysteme abonnieren:** Newsletter bzw. Presseaussendungen von KfW (Förderupdates), BAFA, BMAS,
BMBFSFJ, Sozialministerium (AT), BMLUK/KPC (umweltfoerderung.at) und oesterreich.gv.at („Neuerungen“).

## 4. Ablauf einer Aktualisierung

1. Issue bzw. Bericht lesen: Welche Werte sind abgelaufen, welche Links tot, welche Punkte offen?
2. Neuen Wert **auf der offiziellen Seite** bestätigen (nicht auf Ratgeberseiten). Stimmen Quellen
   nicht überein, gilt die Behörde; im Zweifel `verify` setzen.
3. In `data/rates.js` den Wert und `validUntil` ändern, `src` aktualisieren.
4. Bei betroffenen Leistungen Texte prüfen, `checked` auf den aktuellen Monat setzen, `src` ergänzen.
   Erledigte `verify`-Einträge löschen.
5. `node tools/check.mjs --links` lokal laufen lassen, dann committen. Der Workflow prüft erneut.
6. Beendete Programme nicht sofort löschen: zuerst mit Hinweis („gestoppt seit …, Nachfolger angekündigt“)
   auf „eher nicht“ setzen. Erst wenn es keinen Nachfolger gibt, entfernen.

## 5. Optional: monatliche Recherche durch Claude

Ergänzend kann eine **geplante Aufgabe in Claude Code** monatlich laufen. Sie liest den
Wartungsbericht und recherchiert die offenen und abgelaufenen Punkte. Die Änderungen schlägt sie als
**Pull Request** vor, mit Quellen pro geändertem Wert. Ein Mensch prüft und merged. Die Automatik
ersetzt also nicht die Prüfung, sondern bereitet sie vor.

## 6. Bekannte Grenzen (Stand Dezember 2026)

- Die Recherche lief über Suchergebnisse auf den offiziellen Domains. Die Seiten selbst konnten in der
  Arbeitsumgebung nicht geöffnet werden. Der erste Lauf der GitHub Action ist deshalb der eigentliche
  Linktest.
- Die Einkommensgrenzen (z. B. Wohngeld, Wohnbeihilfe, Wohnbauförderung) sind bewusst grobe Schätzungen.
  Die offiziellen Rechner der Länder bzw. des Bundes bleiben maßgeblich.
- Offene Punkte stehen im Bericht unter „Offene Prüfpunkte“.
