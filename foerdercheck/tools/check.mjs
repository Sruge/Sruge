#!/usr/bin/env node
/* Wartungs-Check für den Förder-Check.
 *
 *   node tools/check.mjs            Datenqualität + Aktualität (offline)
 *   node tools/check.mjs --links    zusätzlich alle Links abrufen
 *   node tools/check.mjs --links --report bericht.md
 *
 * Fehler (Exit-Code 1):
 *   - Pflichtfelder fehlen (checked, src, apply.url, info)
 *   - Richtwert in RATES ist abgelaufen (validUntil liegt in der Vergangenheit)
 *   - Leistung seit mehr als 12 Monaten nicht geprüft
 *   - Link nicht erreichbar (404, 410, DNS-Fehler …)
 * Warnungen:
 *   - Leistung seit mehr als 6 Monaten nicht geprüft
 *   - Richtwert läuft in den nächsten 45 Tagen ab
 *   - Link antwortet mit 401/403/429/5xx oder Timeout (oft Bot-Sperre – manuell prüfen)
 *   - Leistung mit Status „befristet“, deren Ende (until) näher als 60 Tage ist
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const withLinks = args.includes('--links');
const reportPath = args.includes('--report') ? args[args.indexOf('--report') + 1] : null;

// Datendateien in der Reihenfolge laden, in der index.html sie einbindet
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(s => s !== 'app.js');
const ctx = { window: {}, console };
ctx.window = ctx;
vm.createContext(ctx);
for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(root, s), 'utf8'), ctx, { filename: s });

const B = ctx.BENEFITS, RATES = ctx.RATES || {};
const today = new Date();
const months = d => { const [y, m] = d.split('-').map(Number); return (today.getFullYear() - y) * 12 + (today.getMonth() + 1 - m); };
const days = d => (new Date(d) - today) / 864e5;

const errors = [], warns = [];

// 1. Pflichtfelder + Aktualität
const ids = new Set();
for (const b of B) {
  if (ids.has(b.id)) errors.push(`Doppelte id: ${b.id}`);
  ids.add(b.id);
  for (const k of ['checked', 'info']) if (!b[k]) errors.push(`${b.id}: Feld "${k}" fehlt`);
  if (!b.apply?.url) errors.push(`${b.id}: apply.url fehlt`);
  if (!b.src?.length) errors.push(`${b.id}: keine Quellen (src)`);
  if (b.checked) {
    const m = months(b.checked);
    if (m > 12) errors.push(`${b.id}: zuletzt geprüft ${b.checked} (vor ${m} Monaten)`);
    else if (m > 6) warns.push(`${b.id}: zuletzt geprüft ${b.checked} (vor ${m} Monaten)`);
  }
  if (b.until && days(b.until) < 60) warns.push(`${b.id}: befristet bis ${b.until} – Verlängerung prüfen`);
}

// 2. Richtwerte
for (const [k, r] of Object.entries(RATES)) {
  if (!r.validUntil) { warns.push(`RATES.${k}: kein validUntil`); continue; }
  const d = days(r.validUntil);
  if (d < 0) errors.push(`RATES.${k} (${r.label || ''}) ist seit ${r.validUntil} abgelaufen – neuen Wert eintragen`);
  else if (d < 45) warns.push(`RATES.${k} (${r.label || ''}) läuft am ${r.validUntil} ab`);
}

// 3. Links
const linkRows = [];
if (withLinks) {
  const urls = new Map();
  const add = (u, who) => { if (!u) return; (urls.get(u) || urls.set(u, []).get(u)).push(who); };
  for (const b of B) {
    add(b.apply?.url, b.id); add(b.info, b.id); (b.src || []).forEach(u => add(u, b.id));
    (b.links || []).forEach(l => add(l.url, b.id));
  }
  for (const r of Object.values(RATES)) (r.src ? [r.src] : []).flat().forEach(u => add(u, 'RATES'));
  const list = [...urls.keys()];
  const check = async u => {
    const r = await check1(u);
    return r.status === 0 && r.err !== 'ENOTFOUND' ? check1(u) : r;   // ein zweiter Versuch bei Netzfehlern
  };
  const check1 = async u => {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 25000);
    try {
      let res = await fetch(u, { method: 'GET', redirect: 'follow', signal: ac.signal,
        headers: { 'user-agent': 'Mozilla/5.0 (Foerdercheck link checker)', 'accept': 'text/html,*/*' } });
      return { u, status: res.status, final: res.url };
    } catch (e) { return { u, status: 0, err: e.name === 'AbortError' ? 'Timeout' : (e.cause?.code || e.message) }; }
    finally { clearTimeout(t); }
  };
  for (let i = 0; i < list.length; i += 8) {
    for (const r of await Promise.all(list.slice(i, i + 8).map(check))) {
      const who = urls.get(r.u).join(', ');
      if (r.status >= 200 && r.status < 400) { linkRows.push(`✓ ${r.status} ${r.u}`); continue; }
      const msg = `${r.u} → ${r.status || r.err} (${who})`;
      // Fehler nur, wenn die Seite sicher nicht (mehr) existiert. Zeitüberschreitungen, Zertifikats-
      // und TLS-Probleme (Node prüft strenger als Browser) oder Bot-Sperren sind Warnungen.
      if ([404, 410].includes(r.status) || r.err === 'ENOTFOUND') errors.push('Link kaputt: ' + msg);
      else warns.push('Link von Hand prüfen: ' + msg);
      linkRows.push(`✗ ${r.status || r.err} ${r.u}`);
    }
  }
}

// Bericht
const out = [
  `# Förder-Check – Wartungsbericht ${today.toISOString().slice(0, 10)}`, '',
  `${B.length} Leistungen · Datenstand ${ctx.DATA_STAND || '?'} · ${Object.keys(RATES).length} Richtwerte`, '',
  `## Fehler (${errors.length})`, ...(errors.length ? errors.map(e => '- ' + e) : ['- keine']), '',
  `## Warnungen (${warns.length})`, ...(warns.length ? warns.map(e => '- ' + e) : ['- keine']), '',
  `## Offene Prüfpunkte (${B.filter(b => b.verify).length})`, ...B.filter(b => b.verify).map(b => `- ${b.id}: ${b.verify}`), '',
  ...(withLinks ? ['<details><summary>Alle Links</summary>', '', ...linkRows.map(l => '    ' + l), '', '</details>'] : []),
].join('\n');
console.log(out);
if (reportPath) fs.writeFileSync(reportPath, out);
process.exit(errors.length ? 1 : 0);
