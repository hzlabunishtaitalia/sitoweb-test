// Accesso ai dati. Due versioni con le stesse funzioni:
//  - SupabaseApi: quella vera (config.js con indirizzo e chiave pubblica del progetto)
//  - DemoApi: anteprima nel browser con dati finti salvati in localStorage

import { periodOf } from './util.js';
import { store } from './i18n.js';

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

export class SupabaseApi {
  constructor(cfg) {
    this.demo = false;
    this.sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
    });
  }
  async session() {
    const { data } = await this.sb.auth.getSession();
    const u = data.session?.user;
    return u ? { userId: u.id, email: u.email, hasPassword: !!u.user_metadata?.has_password } : null;
  }
  onAuth(cb) { this.sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') cb(); }); }
  async sendLink(email) {
    const redirect = location.origin + location.pathname;
    unwrap(await this.sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirect } }));
  }
  async signInPassword(email, password) {
    unwrap(await this.sb.auth.signInWithPassword({ email, password }));
  }
  async setPassword(password) {
    unwrap(await this.sb.auth.updateUser({ password, data: { has_password: true } }));
  }
  async verifyCode(email, token) {
    unwrap(await this.sb.auth.verifyOtp({ email, token, type: 'email' }));
  }
  async signOut() { await this.sb.auth.signOut(); }
  async myMembership() {
    const m = unwrap(await this.sb.rpc('link_my_membership'));
    return m && m.id ? m : null; // senza scheda la funzione può restituire una riga vuota
  }
  async isAdmin() { return unwrap(await this.sb.rpc('is_admin')) === true; }
  async submitRequest(f) {
    unwrap(await this.sb.from('members').insert({
      first_name: f.first_name, last_name: f.last_name, email: f.email, phone: f.phone, city: f.city,
      privacy_accepted_at: new Date().toISOString(), comms_consent: !!f.comms_consent,
    }));
  }
  async updateMine(id, fields) { unwrap(await this.sb.from('members').update(fields).eq('id', id)); }
  async myFees(memberId, year) {
    return unwrap(await this.sb.from('fee_payments').select('period,method')
      .eq('member_id', memberId).gte('period', `${year}-01-01`).lte('period', `${year}-12-01`));
  }
  // --- organizzatori ---
  async listAdmins() { return unwrap(await this.sb.rpc('admin_list_admins')); }
  async addAdmin(email) { return unwrap(await this.sb.rpc('admin_add_admin', { p_email: email })); }
  async removeAdmin(userId) { unwrap(await this.sb.rpc('admin_remove_admin', { p_user: userId })); }
  async listMembers() { return unwrap(await this.sb.from('members').select('*').order('created_at')); }
  async listFees(year) {
    return unwrap(await this.sb.from('fee_payments').select('member_id,period,method')
      .gte('period', `${year}-01-01`).lte('period', `${year}-12-01`));
  }
  async setStatus(id, status) { return unwrap(await this.sb.rpc('admin_set_status', { p_member: id, p_status: status })); }
  async addMember(f) {
    return unwrap(await this.sb.rpc('admin_add_member', {
      p_first: f.first_name, p_last: f.last_name, p_email: f.email, p_phone: f.phone, p_city: f.city,
      p_member_since: f.member_since || null,
    }));
  }
  async updateMember(id, f) {
    return unwrap(await this.sb.rpc('admin_update_member', {
      p_member: id, p_first: f.first_name, p_last: f.last_name, p_email: f.email, p_phone: f.phone,
      p_city: f.city, p_notes: f.admin_notes || null,
    }));
  }
  async deleteMember(id) { unwrap(await this.sb.rpc('admin_delete_member', { p_member: id })); }
  async recordFee(id, period, method) {
    unwrap(await this.sb.rpc('admin_record_fee', { p_member: id, p_period: period, p_method: method }));
  }
  async deleteFee(id, period) { unwrap(await this.sb.rpc('admin_delete_fee', { p_member: id, p_period: period })); }
  async verifyCard(card, token) {
    const rows = unwrap(await this.sb.rpc('admin_verify_card', { p_card: Number(card), p_token: token }));
    return rows?.[0] || null;
  }
}

// ---------------- Anteprima con dati finti ----------------

const KEY = 'hz-demo-v1';
const today = () => new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(16).slice(2, 10);

function seed() {
  const y = new Date().getFullYear();
  const mk = (n, first, last, city, status, card, since, extra = {}) => ({
    id: 'm' + n, user_id: null, first_name: first, last_name: last, email: `clan${n}@example.org`,
    phone: '+39 333 000 00' + String(n).padStart(2, '0'), city, status, card_number: card,
    card_token: 'demo' + n, member_since: since, privacy_accepted_at: since ? since + 'T10:00:00Z' : null,
    comms_consent: true, admin_notes: null, created_at: (since || today()) + 'T10:00:00Z', ...extra,
  });
  const members = [
    mk(1, 'Амир', 'Демо', 'Treviso', 'active', 1, '2025-04-12', { user_id: 'u-member', email: 'clan@example.org' }),
    mk(2, 'Лејла', 'Пример', 'Conegliano', 'active', 2, '2025-04-12'),
    mk(3, 'Арсим', 'Тест', 'Udine', 'active', 3, '2025-06-03'),
    mk(4, 'Сара', 'Демо', 'Padova', 'active', 4, '2025-09-20'),
    mk(5, 'Емин', 'Пример', 'Verona', 'pending', null, null, { privacy_accepted_at: today() + 'T09:00:00Z', created_at: today() + 'T09:00:00Z' }),
    mk(6, 'Бесим', 'Тест', 'Vicenza', 'pending', null, null, { privacy_accepted_at: today() + 'T09:30:00Z', created_at: today() + 'T09:30:00Z' }),
  ];
  const fees = [];
  const now = new Date().getMonth();
  for (const m of members.filter((x) => x.status === 'active')) {
    const upto = m.id === 'm3' ? now - 2 : now;
    for (let i = 0; i <= upto; i++) fees.push({ member_id: m.id, period: periodOf(y, i), method: i % 3 ? 'bonifico' : 'contanti' });
  }
  return { role: 'guest', members, fees, nextCard: 5 };
}

export class DemoApi {
  constructor() {
    this.demo = true;
    this.listeners = [];
    let saved = null;
    try { saved = JSON.parse(store.get(KEY) || 'null'); } catch { saved = null; }
    this.s = saved || seed();
  }
  save() { store.set(KEY, JSON.stringify(this.s)); }
  reset() { this.s = seed(); this.save(); }
  setRole(role) {
    this.s.role = role;
    if (role === 'new') this.s.members = this.s.members.filter((m) => m.user_id !== 'u-new');
    this.save();
  }
  get user() {
    return { guest: null, new: { userId: 'u-new', email: 'nov@example.org' },
      member: { userId: 'u-member', email: 'clan@example.org' }, admin: { userId: 'u-admin', email: 'haris@example.org' },
      linkSent: null }[this.s.role] ?? null;
  }
  get userWithPw() {
    const u = this.user;
    return u && { ...u, hasPassword: this.s.role !== 'new' || !!this.s.hasPassword };
  }
  async session() { return this.userWithPw; }
  onAuth(cb) { this.listeners.push(cb); }
  async sendLink() { this.s.role = 'linkSent'; this.save(); }
  async verifyCode() { this.setRole('new'); }
  async signInPassword(email, password) {
    if (password !== 'socio1234') throw new Error('Invalid login credentials');
    this.s.hasPassword = true; this.setRole('member');
  }
  async setPassword() { this.s.hasPassword = true; this.save(); }
  async signOut() { this.setRole('guest'); }
  async myMembership() { return this.s.members.find((m) => m.user_id === this.user?.userId) || null; }
  async isAdmin() { return this.s.role === 'admin'; }
  async submitRequest(f) {
    this.s.members.push({ id: 'm' + uid(), user_id: this.user.userId, first_name: f.first_name.trim(), last_name: f.last_name.trim(),
      email: this.user.email, phone: f.phone.trim(), city: f.city.trim(), status: 'pending', card_number: null,
      card_token: uid(), member_since: null, privacy_accepted_at: new Date().toISOString(),
      comms_consent: !!f.comms_consent, admin_notes: null, created_at: new Date().toISOString() });
    this.save();
  }
  async updateMine(id, fields) { Object.assign(this.s.members.find((m) => m.id === id), fields); this.save(); }
  async myFees(memberId, year) { return this.s.fees.filter((f) => f.member_id === memberId && f.period.startsWith(year + '-')); }
  async listMembers() { return structuredClone(this.s.members); }
  get admins() { return (this.s.admins ||= [{ user_id: 'u-admin', email: 'haris@example.org', added_at: '2026-12-09T20:00:00Z' }]); }
  async listAdmins() { return this.admins.map((a) => ({ ...a, is_me: a.user_id === this.user?.userId })); }
  async addAdmin(email) {
    const known = { 'clan@example.org': 'u-member', 'nov@example.org': 'u-new' }[email.toLowerCase()];
    if (!known) return 'not_found';
    if (this.admins.some((a) => a.user_id === known)) return 'already';
    this.admins.push({ user_id: known, email: email.toLowerCase(), added_at: new Date().toISOString() }); this.save(); return 'ok';
  }
  async removeAdmin(userId) {
    if (this.admins.length <= 1) throw new Error('last_admin');
    this.s.admins = this.admins.filter((a) => a.user_id !== userId); this.save();
  }
  async listFees(year) { return this.s.fees.filter((f) => f.period.startsWith(year + '-')); }
  async setStatus(id, status) {
    const m = this.s.members.find((x) => x.id === id);
    m.status = status;
    if (status === 'active' && m.card_number == null) { m.card_number = this.s.nextCard++; m.member_since = today(); }
    this.save(); return m;
  }
  async addMember(f) {
    const m = { id: 'm' + uid(), user_id: null, ...f, email: f.email.trim().toLowerCase(), status: 'active',
      card_number: this.s.nextCard++, card_token: uid(), member_since: f.member_since || today(),
      privacy_accepted_at: null, comms_consent: false, admin_notes: null, created_at: new Date().toISOString() };
    this.s.members.push(m); this.save(); return m;
  }
  async updateMember(id, f) { Object.assign(this.s.members.find((m) => m.id === id), f); this.save(); }
  async deleteMember(id) {
    this.s.members = this.s.members.filter((m) => m.id !== id);
    this.s.fees = this.s.fees.filter((f) => f.member_id !== id); this.save();
  }
  async recordFee(id, period, method) {
    if (this.s.fees.some((f) => f.member_id === id && f.period === period)) throw new Error('duplicate');
    this.s.fees.push({ member_id: id, period, method }); this.save();
  }
  async deleteFee(id, period) { this.s.fees = this.s.fees.filter((f) => !(f.member_id === id && f.period === period)); this.save(); }
  async verifyCard(card, token) {
    const m = this.s.members.find((x) => String(x.card_number) === String(card) && x.card_token === token);
    if (!m) return null;
    const p = periodOf(new Date().getFullYear(), new Date().getMonth());
    return { ...m, paid_this_month: this.s.fees.some((f) => f.member_id === m.id && f.period === p) };
  }
}
