// Tunggakan anggota instansi.
// - Otomatis: tiap periode iuran yang jatuh temponya sudah tiba tapi belum dibayar penuh.
// - Manual: tunggakan yang dicatat sendiri oleh pengelola (tabel orgDues).
// Semua status bisa diubah pengelola: belum bayar, sebagian, lunas, atau dibebaskan.
import { isDueIn, dueDate } from './bills'
import { todayISO, shiftMonth } from './format'

export const STATUS = {
  belum: { label: 'Belum bayar', short: 'Belum', cls: 'text-neg' },
  sebagian: { label: 'Bayar sebagian', short: 'Sebagian', cls: 'text-warn' },
  lunas: { label: 'Lunas', short: 'Lunas', cls: 'text-pos' },
  bebas: { label: 'Dibebaskan', short: 'Dibebaskan', cls: 'text-faint' },
}
export const OPEN = ['belum', 'sebagian'] // status yang dihitung sebagai tunggakan
const FAR = '9999-12-31'

const num = (v) => Number(v || 0)
// Akhir periode laporan: hari terakhir bulan/tahun itu, tapi tidak melewati hari ini.
export function periodEnd(prefix) {
  const end = prefix.length === 4 ? `${prefix}-12-31` : `${prefix}-${String(new Date(Number(prefix.slice(0, 4)), Number(prefix.slice(5)), 0).getDate()).padStart(2, '0')}`
  const t = todayISO()
  return end < t ? end : t
}
export const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000)

// Status satu periode iuran untuk satu anggota, dilihat per tanggal asOf.
// Pembayaran tercatat setelah asOf belum dihitung (laporan bulan lalu tetap akurat).
export function periodStatus(bill, memberId, period, payments, asOf = FAR) {
  const recs = payments.filter((p) => p.bill_id === bill.id && p.member_id === memberId && p.period === period && String(p.date) <= asOf)
  const amount = num(bill.amount)
  const paid = recs.reduce((s, p) => s + num(p.amount), 0)
  const freed = recs.some((p) => !num(p.amount))
  const status = freed ? 'bebas' : paid >= amount ? 'lunas' : paid > 0 ? 'sebagian' : 'belum'
  const lastDate = recs.map((p) => String(p.date)).sort().pop() || null
  return { status, amount, paid, rest: OPEN.includes(status) ? amount - paid : 0, recs, due: dueDate(bill, period), lastDate }
}

// Periode yang jatuh temponya sudah tiba per asOf (dari bulan mulai tagihan).
export function duePeriods(bill, asOf = todayISO()) {
  const out = []
  const last = asOf.slice(0, 7)
  for (let m = bill.start_month, i = 0; m <= last && i < 240; m = shiftMonth(m, 1), i++) {
    if (isDueIn(bill, m) && dueDate(bill, m) <= asOf) out.push(m)
  }
  return out
}

// Status tunggakan manual per tanggal asOf. Perubahan status setelah asOf belum berlaku.
export function dueState(d, asOf = FAR) {
  const amount = num(d.amount)
  const changedLater = d.status !== 'belum' && d.paid_date && String(d.paid_date) > asOf
  const status = changedLater ? 'belum' : d.status
  const paid = changedLater ? 0 : num(d.paid_amount)
  return { status, amount, paid, rest: OPEN.includes(status) ? amount - paid : 0 }
}

// Daftar penunggak. data = { members, bills, payments, dues } (sudah difilter ke satu instansi atau belum).
export function arrears(orgId, { members = [], bills = [], payments = [], dues = [] }, asOf = todayISO()) {
  const ms = members.filter((m) => m.org_id === orgId)
  // Hanya tagihan iuran yang aktif yang terus ditagih otomatis.
  const iuran = bills.filter((b) => b.org_id === orgId && b.kind === 'iuran' && b.active)
  const rows = ms.map((m) => {
    const items = []
    if (m.active) iuran.forEach((b) => duePeriods(b, asOf).forEach((period) => {
      const s = periodStatus(b, m.id, period, payments, asOf)
      if (OPEN.includes(s.status)) items.push({ kind: 'auto', key: `${b.id}:${period}`, bill: b, period, date: s.due, amount: s.amount, paid: s.paid, rest: s.rest, status: s.status })
    }))
    dues.filter((d) => d.org_id === orgId && d.member_id === m.id && String(d.date) <= asOf).forEach((d) => {
      const s = dueState(d, asOf)
      if (OPEN.includes(s.status)) items.push({ kind: 'manual', key: d.id, due: d, bill: bills.find((b) => b.id === d.bill_id) || null, date: String(d.date), amount: s.amount, paid: s.paid, rest: s.rest, status: s.status })
    })
    items.sort((a, b) => a.date.localeCompare(b.date))
    const total = items.reduce((s, x) => s + x.rest, 0)
    return { member: m, items, total, since: items[0]?.date || null, days: items[0] ? Math.max(0, daysBetween(items[0].date, asOf)) : 0 }
  }).filter((r) => r.items.length).sort((a, b) => b.total - a.total || a.member.name.localeCompare(b.member.name))
  return { asOf, rows, total: rows.reduce((s, r) => s + r.total, 0), count: rows.length, items: rows.reduce((s, r) => s + r.items.length, 0) }
}

// Label singkat satu item tunggakan.
export const itemLabel = (it, monthLabel) => (it.kind === 'auto'
  ? `${it.bill.name} · ${monthLabel(it.period)}`
  : [it.bill?.name, it.due.note].filter(Boolean).join(' · ') || 'Tunggakan lain')

// Nomor HP Indonesia → format wa.me (08xx → 628xx).
export const waNumber = (phone = '') => { const d = String(phone).replace(/\D/g, ''); return d.startsWith('0') ? '62' + d.slice(1) : d }
