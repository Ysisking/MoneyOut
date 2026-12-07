// Piutang otomatis memotong saldo: uang yang dipinjamkan diambil dulu dari dompet
// (uang harian), baru dari simpanan yang mudah dicairkan bila dompet kosong.
// Investasi, saham, emas, deposito, dan aset TIDAK PERNAH disentuh.
import { savingsByCategory, PIUTANG_OUT, PIUTANG_IN, WITHDRAW, signed } from './stats'

// Urutan pos simpanan yang boleh dipakai. Dana darurat paling akhir.
export const SAVINGS_ORDER = ['Tabungan', 'Simpanan Lain', 'Dana Darurat']
export const PROTECTED = ['Investasi', 'Emas', 'Deposito', 'Beli Aset']

// Penanda yang menautkan transaksi otomatis ke catatan piutang / pembayarannya.
export const debtTag = (debtId) => `#${String(debtId).slice(0, 8)}`
export const payTag = (debtId, payId) => `${debtTag(debtId)}-${String(payId).slice(0, 8)}`
export const linkedTx = (transactions, tag) => transactions.filter((t) => [PIUTANG_OUT, PIUTANG_IN].includes(t.category) || String(t.category).startsWith(WITHDRAW))
  .filter((t) => String(t.note || '').includes(tag))

// Dompet yang bisa dipakai; transaksi tanpa dompet dihitung sebagai satu dompet "Tanpa dompet".
export function wallets({ balances, transactions }) {
  const list = balances.map((a) => ({ id: a.id, name: a.name, balance: a.balance }))
  const loose = transactions.filter((t) => !t.account_id).reduce((s, t) => s + signed(t), 0)
  if (!balances.length || loose > 0) list.push({ id: null, name: 'Tanpa dompet', balance: loose })
  return list
}

// Rencana pemotongan. Hasil: langkah-langkah + kekurangan bila semua sumber habis.
export function planFunding(amount, data, preferredId) {
  const ws = wallets(data)
  const pref = ws.find((w) => w.id === (preferredId ?? null)) || ws[0] || { id: null, name: 'Tanpa dompet', balance: 0 }
  const order = [pref, ...ws.filter((w) => w !== pref).sort((a, b) => b.balance - a.balance)]
  const steps = []
  let left = Math.max(0, Number(amount) || 0)
  for (const w of order) {
    if (left <= 0) break
    const take = Math.min(left, Math.max(0, w.balance))
    if (take > 0) { steps.push({ type: 'wallet', accountId: w.id, name: w.name, amount: take }); left -= take }
  }
  const saved = savingsByCategory(data.transactions)
  for (const cat of SAVINGS_ORDER) {
    if (left <= 0) break
    const avail = saved.find((e) => e.name === cat)?.amount || 0
    const take = Math.min(left, avail)
    if (take > 0) { steps.push({ type: 'savings', category: cat, accountId: pref.id, name: pref.name, amount: take }); left -= take }
  }
  const protectedSum = saved.filter((e) => PROTECTED.includes(e.name)).reduce((s, e) => s + e.amount, 0)
  return {
    steps, via: pref, shortfall: left, protectedSum,
    fromWallet: steps.filter((s) => s.type === 'wallet').reduce((s, x) => s + x.amount, 0),
    fromSavings: steps.filter((s) => s.type === 'savings').reduce((s, x) => s + x.amount, 0),
  }
}

// Jalankan rencana: catat transaksi pemotongan (dan penarikan simpanan) dengan penanda piutang.
export async function applyFunding(save, plan, { debt, date }) {
  const tag = debtTag(debt.id)
  const out = (accountId, amount, note) => save('transactions', { kind: 'pengeluaran', category: PIUTANG_OUT, amount, date, account_id: accountId, note })
  for (const s of plan.steps) {
    if (s.type === 'wallet') await out(s.accountId, s.amount, `Dipinjamkan ke ${debt.person} · ${tag}`)
    else {
      await save('transactions', { kind: 'pemasukan', category: WITHDRAW + s.category, amount: s.amount, date, account_id: s.accountId, note: `Untuk piutang ${debt.person} · ${tag}` })
      await out(s.accountId, s.amount, `Dipinjamkan ke ${debt.person} (dari ${s.category}) · ${tag}`)
    }
  }
  // Kekurangan tetap dicatat agar saldo jujur (dompet utama jadi minus).
  if (plan.shortfall > 0) await out(plan.via.id, plan.shortfall, `Dipinjamkan ke ${debt.person} (saldo kurang) · ${tag}`)
}

// Uang piutang kembali → masuk ke dompet.
export const returnTx = (debt, { amount, date, accountId, payId }) => ({
  kind: 'pemasukan', category: PIUTANG_IN, amount, date, account_id: accountId ?? null,
  note: `Piutang dari ${debt.person} kembali · ${payId ? payTag(debt.id, payId) : debtTag(debt.id)}`,
})

// Ringkasan piutang untuk satu bulan (dipakai Analyst & dasbor).
export function piutangMonth(transactions, month) {
  const tx = transactions.filter((t) => t.date.startsWith(month))
  const sum = (f) => tx.filter(f).reduce((s, t) => s + Number(t.amount), 0)
  const lent = sum((t) => t.kind === 'pengeluaran' && t.category === PIUTANG_OUT)
  const withdraws = tx.filter((t) => t.kind === 'pemasukan' && String(t.category).startsWith(WITHDRAW) && /piutang/i.test(t.note || ''))
  const bySavings = new Map()
  withdraws.forEach((t) => { const c = t.category.slice(WITHDRAW.length); bySavings.set(c, (bySavings.get(c) || 0) + Number(t.amount)) })
  const fromSavings = [...bySavings.values()].reduce((s, v) => s + v, 0)
  return {
    lent, fromSavings, fromWallet: Math.max(0, lent - fromSavings),
    savings: [...bySavings].map(([name, amount]) => ({ name, amount })),
    returned: sum((t) => t.kind === 'pemasukan' && t.category === PIUTANG_IN),
  }
}
