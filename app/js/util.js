// Funzioni pure, provate con node --test (tests/util.test.mjs)

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const isEmail = (s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(s || '').trim());

export const cardLabel = (n) => (n == null ? '—' : String(n).padStart(4, '0'));

// 'YYYY-MM-01' per anno e mese (0-11)
export const periodOf = (year, monthIndex) => `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;

export function formatDate(iso, lang) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return lang === 'it' ? `${d}/${m}/${y}` : `${d}.${m}.${y}`;
}

export function validateRequest(f) {
  const req = ['first_name', 'last_name', 'phone', 'city'];
  for (const k of req) if (!String(f[k] || '').trim()) return false;
  if (String(f.phone).replace(/\D/g, '').length < 6) return false;
  return !!f.privacy;
}

export function matches(member, q) {
  if (!q) return true;
  const hay = [member.first_name, member.last_name, member.city, member.phone, member.email, cardLabel(member.card_number)]
    .join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita formule in Excel
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function membersCsv(members, fees, year) {
  const head = ['Numero', 'Nome', 'Cognome', 'Email', 'Telefono', 'Città', 'Stato', 'Socio dal', 'Comunicazioni',
    ...Array.from({ length: 12 }, (_, i) => `Quota ${String(i + 1).padStart(2, '0')}/${year}`)];
  const paid = new Set(fees.map((f) => f.member_id + '|' + f.period));
  const rows = members.map((m) => [cardLabel(m.card_number), m.first_name, m.last_name, m.email, m.phone, m.city, m.status,
    m.member_since || '', m.comms_consent ? 'sì' : 'no',
    ...Array.from({ length: 12 }, (_, i) => (paid.has(m.id + '|' + periodOf(year, i)) ? 'sì' : ''))]);
  return '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
}

// Dal testo letto nel QR ricava numero e codice della tessera (o null)
export function parseCardQr(text) {
  const m = /#\/verifica\/(\d{1,7})\/([A-Za-z0-9]{4,64})(?:$|[?&#/])/.exec(String(text || ''));
  return m ? { card: m[1], token: m[2] } : null;
}
