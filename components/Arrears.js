'use client'
import { useMemo, useState } from 'react'
import { Plus, Pencil, MessageCircle, Info, CircleAlert } from 'lucide-react'
import { useData } from './DataProvider'
import { Modal, Segmented, EmptyState, ErrorText } from './ui'
import AmountInput from './AmountInput'
import { arrears, periodStatus, dueState, STATUS, OPEN, itemLabel, waNumber } from '@/lib/arrears'
import { rupiah, todayISO, dateShort, monthLabel } from '@/lib/format'

const num = (v) => Number(v || 0)

export function StatusChip({ status, paid, onClick }) {
  const s = STATUS[status]
  const body = <>{s.short}{status === 'sebagian' && paid > 0 && <span className="num"> · {rupiah(paid)}</span>}</>
  const cls = `inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border border-line px-2.5 text-xs font-medium ${s.cls}`
  return onClick ? <button type="button" className={`${cls} hover:border-edge hover:bg-subtle`} onClick={onClick} title="Ubah status">{body}<Pencil size={11} className="text-faint" /></button> : <span className={cls}>{body}</span>
}

// ------------------------------------------------------------------ Tab Tunggakan
export function ArrearsTab({ org, members, onTalangan }) {
  const data = useData()
  const [view, setView] = useState('nunggak')
  const [modal, setModal] = useState(null)
  const [checking, setChecking] = useState(false)
  const A = useMemo(() => arrears(org.id, { members: data.orgMembers, bills: data.bills, payments: data.billPayments, dues: data.orgDues }), [org.id, data.orgMembers, data.bills, data.billPayments, data.orgDues])
  const manual = data.orgDues.filter((d) => d.org_id === org.id).sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const off = data.missing.includes('orgDues')
  const memberOf = (id) => members.find((m) => m.id === id)

  function waLink(r) {
    const lines = r.items.map((it) => `- ${itemLabel(it, monthLabel)} (jatuh tempo ${dateShort(it.date)}): ${rupiah(it.rest)}`)
    const text = `Halo ${r.member.name}, pengingat dari pengelola kas ${org.name}. Tercatat tunggakan:\n${lines.join('\n')}\nTotal: ${rupiah(r.total)}. Terima kasih.`
    return `https://wa.me/${waNumber(r.member.phone)}?text=${encodeURIComponent(text)}`
  }

  return (
    <div className="space-y-4">
      <section className="panel grid grid-cols-2 divide-line sm:grid-cols-3 sm:divide-x [&>div]:px-5 [&>div]:py-4">
        <div><p className="text-sm text-sub">Total tunggakan</p><p className={`num mt-1 text-xl font-semibold ${A.total ? 'text-neg' : ''}`}>{rupiah(A.total)}</p></div>
        <div><p className="text-sm text-sub">Anggota menunggak</p><p className="num mt-1 text-xl font-semibold">{A.count} <span className="text-sm font-normal text-sub">/ {members.filter((m) => m.active).length}</span></p></div>
        <div className="col-span-2 sm:col-span-1"><p className="text-sm text-sub">Tunggakan tertua</p><p className="mt-1 text-xl font-semibold">{A.rows.length ? dateShort(A.rows.map((r) => r.since).sort()[0]) : '—'}</p></div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented value={view} onChange={setView} options={[{ value: 'nunggak', label: 'Menunggak', count: A.count }, { value: 'manual', label: 'Catatan manual', count: manual.length }]} />
        <button className="btn-secondary" onClick={() => setModal({ t: 'due' })} disabled={off}><Plus size={15} /> Catat tunggakan</button>
      </div>
      {off && <p className="flex items-start gap-2 rounded-lg border border-line bg-[#FDF6E7] px-4 py-3 text-sm"><Info size={16} className="mt-0.5 shrink-0 text-warn" /><span className="flex-1">Pencatatan tunggakan manual belum aktif: tabel <code>mo_org_dues</code> belum terbaca dari database. Bila migrasi SQL sudah dijalankan, tekan Periksa lagi. Tunggakan otomatis dari jadwal iuran tetap dihitung.</span><button className="btn-secondary h-8 shrink-0 px-3" onClick={async () => { setChecking(true); await data.reload(); setChecking(false) }} disabled={checking}>{checking ? 'Memeriksa…' : 'Periksa lagi'}</button></p>}

      {view === 'nunggak' && (A.rows.length ? (
        <section className="panel overflow-hidden">
          <ul className="divide-y divide-line">
            {A.rows.map((r) => (
              <li key={r.member.id} className="px-5 py-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FBEAEA] text-xs font-semibold uppercase text-neg">{r.member.name.slice(0, 2)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium">{r.member.name}{r.member.role && <span className="font-normal text-sub"> · {r.member.role}</span>}</span>
                    <span className="block text-sm text-sub">{r.items.length} tagihan · sejak {dateShort(r.since)}{r.days > 0 && ` (${r.days} hari)`}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                    <span className="num text-base font-semibold text-neg">{rupiah(r.total)}</span>
                    {r.member.phone && <a href={waLink(r)} target="_blank" rel="noopener noreferrer" className="btn-ghost -mr-2 h-7 px-2 text-xs sm:mr-0"><MessageCircle size={14} /> Ingatkan</a>}
                  </span>
                </div>
                <ul className="mt-3 divide-y divide-line rounded-lg border border-line text-sm sm:ml-12">
                  {r.items.map((it) => (
                    <li key={it.key} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5">
                      <span className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                        <span className="block truncate">{itemLabel(it, monthLabel)}{it.kind === 'manual' && <span className="ml-1.5 rounded bg-well px-1.5 py-0.5 text-[11px] text-sub">manual</span>}</span>
                        <span className="block text-xs text-sub">Jatuh tempo {dateShort(it.date)} · tagihan {rupiah(it.amount)}{it.paid > 0 && ` · sudah dibayar ${rupiah(it.paid)}`}</span>
                      </span>
                      <span className="num font-medium text-neg sm:ml-0">{rupiah(it.rest)}</span>
                      <span className="flex-1 sm:hidden" />
                      <StatusChip status={it.status} paid={it.paid} onClick={() => setModal({ t: 'status', target: it.kind === 'auto' ? { kind: 'auto', bill: it.bill, period: it.period, member: r.member } : { kind: 'manual', due: it.due, member: r.member } })} />
                      {it.kind === 'manual' && <button className="btn-ghost h-7 w-7 px-0" onClick={() => setModal({ t: 'due', due: it.due })} aria-label="Ubah catatan" title="Ubah catatan"><Pencil size={13} /></button>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p className="flex gap-2 border-t border-line bg-subtle px-5 py-3 text-xs text-sub"><Info size={14} className="shrink-0" />Dihitung otomatis dari jadwal iuran aktif: setiap periode yang sudah jatuh tempo tapi belum dibayar penuh. Klik status untuk mengubahnya (lunas, sebagian, dibebaskan, atau belum bayar).</p>
        </section>
      ) : <div className="panel"><EmptyState compact title="Tidak ada yang menunggak" text="Semua anggota aktif sudah membayar iuran yang jatuh tempo. Tunggakan lama di luar jadwal iuran bisa dicatat lewat “Catat tunggakan”." /></div>)}

      {view === 'manual' && (manual.length ? (
        <section className="panel overflow-hidden">
          <ul className="divide-y divide-line">
            {manual.map((d) => {
              const s = dueState(d), m = memberOf(d.member_id), b = data.bills.find((x) => x.id === d.bill_id)
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3">
                  <span className="num w-24 shrink-0 text-xs text-faint">{dateShort(d.date)}</span>
                  <span className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                    <span className="block truncate text-base font-medium">{m?.name || 'Anggota terhapus'}</span>
                    <span className="block truncate text-sm text-sub">{[b?.name, d.note].filter(Boolean).join(' · ') || 'Tunggakan lain'}{d.paid_date && d.status !== 'belum' && ` · diubah ${dateShort(d.paid_date)}`}</span>
                  </span>
                  <span className="sm:text-right"><span className={`num block font-medium ${OPEN.includes(s.status) ? 'text-neg' : ''}`}>{rupiah(s.rest || s.amount)}</span>{OPEN.includes(s.status) && s.paid > 0 && <span className="block text-xs text-sub">dari {rupiah(s.amount)}</span>}</span>
                  <span className="flex-1 sm:hidden" />
                  <StatusChip status={s.status} paid={s.paid} onClick={m ? () => setModal({ t: 'status', target: { kind: 'manual', due: d, member: m } }) : undefined} />
                  <button className="btn-ghost h-7 w-7 px-0" onClick={() => setModal({ t: 'due', due: d })} aria-label="Ubah catatan" title="Ubah catatan"><Pencil size={13} /></button>
                </li>
              )
            })}
          </ul>
        </section>
      ) : <div className="panel"><EmptyState compact title="Belum ada catatan manual" text="Catat tunggakan yang tidak berasal dari jadwal iuran, misalnya tunggakan sebelum memakai MoneyOut." /></div>)}

      {modal?.t === 'status' && <StatusForm target={modal.target} onClose={() => setModal(null)} onDone={onTalangan} />}
      {modal?.t === 'due' && <DueForm org={org} due={modal.due} members={members} onClose={() => setModal(null)} />}
    </div>
  )
}

// ------------------------------------------------------------------ Ubah status
// target = { kind: 'auto', bill, period, member } | { kind: 'manual', due, member }
export function StatusForm({ target, onClose, onDone }) {
  const { billPayments, orgEntries, orgDues, payBill, undoPayment, save, remove, addOrgEntry, removeOrgEntry } = useData()
  const auto = target.kind === 'auto'
  const due = auto ? null : orgDues.find((d) => d.id === target.due.id) || target.due
  const cur = auto ? periodStatus(target.bill, target.member.id, target.period, billPayments) : dueState(due)
  const entry = !auto && due.entry_id ? orgEntries.find((e) => e.id === due.entry_id) : null
  const [status, setStatus] = useState(cur.status)
  const [partial, setPartial] = useState(cur.status === 'sebagian' ? cur.paid : 0)
  const [date, setDate] = useState(todayISO())
  const [kas, setKas] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  // Total yang sudah dibayar menurut status baru.
  const target_paid = status === 'lunas' ? cur.amount : status === 'sebagian' ? num(partial) : status === 'belum' ? 0 : cur.paid
  const delta = target_paid - cur.paid
  const title = auto ? `${target.bill.name} · ${monthLabel(target.period)}` : itemLabel({ kind: 'manual', bill: null, due }, monthLabel)

  async function applyAuto() {
    const { bill, period, member } = target
    const freed = cur.recs.filter((p) => !num(p.amount)), paidRecs = cur.recs.filter((p) => num(p.amount))
    let tal = 0
    if (status !== 'bebas') for (const p of freed) await remove('billPayments', p.id)
    if (delta > 0) tal += await payBill(bill, period, { amount: delta, date, memberId: member.id })
    else if (delta < 0) {
      // Catat nominal baru dulu, baru batalkan yang lama — kas tidak sempat minus.
      if (target_paid > 0) tal += await payBill(bill, period, { amount: target_paid, date, memberId: member.id })
      for (const p of paidRecs) tal += await undoPayment(p)
    }
    if (status === 'bebas' && !freed.length) await save('billPayments', { bill_id: bill.id, period, member_id: member.id, amount: 0, date })
    return tal
  }

  async function applyManual() {
    let tal = 0, entryId = entry?.id || null
    // Uang yang tercatat di kas mengikuti pembayaran: naik bila diterima, turun bila dikoreksi.
    const before = entry ? num(entry.amount) : 0
    let after = before
    if (delta > 0 && (entry || kas)) after = before + delta
    if (delta < 0) after = Math.max(0, before + delta)
    if (after !== before) {
      const base = { org_id: due.org_id, kind: 'masuk', source: 'iuran', category: 'Pelunasan tunggakan', date, note: `Pelunasan tunggakan · ${target.member.name}`, member_id: target.member.id, bill_id: due.bill_id || null }
      if (entry && after > before) await save('orgEntries', { id: entry.id, amount: after, date })
      else {
        const r = after > 0 ? await addOrgEntry({ ...base, amount: after }) : null
        if (r) tal += r.talangan
        if (entry) tal += await removeOrgEntry(entry)
        entryId = r?.entry.id || null
      }
    }
    await save('orgDues', { id: due.id, status, paid_amount: target_paid, paid_date: status === 'belum' ? null : date, entry_id: entryId })
    return tal
  }

  async function submit(e) {
    e.preventDefault()
    if (status === 'sebagian' && !(target_paid > 0 && target_paid < cur.amount)) return setErr(`Nominal yang sudah dibayar harus di antara Rp 1 dan ${rupiah(cur.amount - 1)}.`)
    if (status === cur.status && delta === 0) return onClose()
    setBusy(true); setErr('')
    try { const t = await (auto ? applyAuto() : applyManual()); onDone?.(t); onClose() } catch (e2) { setErr(e2.message); setBusy(false) }
  }

  const effect = {
    belum: cur.paid > 0 ? `Pembayaran ${rupiah(cur.paid)} dibatalkan${auto || entry ? ' dan uang masuknya dihapus dari kas' : ''}.` : 'Ditandai belum dibayar sama sekali.',
    sebagian: delta > 0 ? `${rupiah(delta)} dicatat sebagai uang masuk kas. Sisa ${rupiah(cur.amount - target_paid)} tetap menjadi tunggakan.` : delta < 0 ? `Pembayaran dikoreksi menjadi ${rupiah(target_paid)}. Sisa ${rupiah(cur.amount - target_paid)} menjadi tunggakan.` : `Sisa ${rupiah(cur.amount - target_paid)} tetap menjadi tunggakan.`,
    lunas: delta > 0 ? `Sisa ${rupiah(delta)} dicatat sebagai uang masuk kas.` : 'Sudah dibayar penuh.',
    bebas: `Tidak ditagih lagi${cur.paid > 0 ? `; ${rupiah(cur.paid)} yang sudah dibayar tetap tercatat` : ''}.`,
  }[status]
  const showKas = !auto && !entry && delta > 0

  return (
    <Modal open onClose={onClose} title={`Status · ${target.member.name}`} description={`${title} · jatuh tempo ${dateShort(auto ? cur.due : due.date)} · tagihan ${rupiah(cur.amount)}`}
      footer={<><button className="btn-secondary" onClick={onClose}>Batal</button><button form="status-form" className="btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan status'}</button></>}>
      <form id="status-form" onSubmit={submit} className="space-y-5">
        <div>
          <p className="field-label">Status</p>
          <Segmented className="flex w-full" size="sm" value={status} onChange={(v) => { setStatus(v); setErr('') }} options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.short }))} />
          <p className="mt-2 text-sm text-sub">Sekarang: <span className={STATUS[cur.status].cls}>{STATUS[cur.status].label}</span>{cur.paid > 0 && ` · sudah dibayar ${rupiah(cur.paid)}`}</p>
        </div>
        {status === 'sebagian' && <AmountInput label="Total yang sudah dibayar" align="left" value={partial} onChange={setPartial} quick={false} />}
        {status !== 'belum' && <div><label className="field-label" htmlFor="st-date">{status === 'bebas' ? 'Tanggal dibebaskan' : 'Tanggal bayar'}</label><input id="st-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>}
        {showKas && (
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ink" checked={kas} onChange={(e) => setKas(e.target.checked)} />
            <span><span className="font-medium">Catat sebagai uang masuk kas</span><span className="block text-sub">Matikan bila uangnya tidak masuk ke kas instansi ini.</span></span>
          </label>
        )}
        <p className="flex gap-2 rounded-lg bg-subtle px-3.5 py-2.5 text-sm text-sub"><CircleAlert size={15} className="mt-0.5 shrink-0" />{showKas && !kas ? effect.replace(/ dicatat sebagai uang masuk kas/, ' dicatat lunas tanpa masuk kas') : effect}</p>
        <ErrorText>{err}</ErrorText>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ Catat / ubah tunggakan manual
export function DueForm({ org, due, members, onClose }) {
  const { save, remove, bills } = useData()
  const iuran = bills.filter((b) => b.org_id === org.id && b.kind === 'iuran')
  const choices = members.filter((m) => m.active || m.id === due?.member_id)
  const [memberId, setMemberId] = useState(due?.member_id || choices[0]?.id || '')
  const [billId, setBillId] = useState(due ? due.bill_id || '' : iuran[0]?.id || '')
  const [amount, setAmount] = useState(due ? num(due.amount) : num(iuran[0]?.amount))
  const [date, setDate] = useState(due ? String(due.date) : todayISO())
  const [note, setNote] = useState(due?.note || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  const paid = num(due?.paid_amount)

  async function submit(e) {
    e.preventDefault()
    if (!memberId) return setErr('Pilih anggota.')
    if (!amount) return setErr('Isi nominal tunggakan.')
    if (amount < paid) return setErr(`Nominal tidak boleh kurang dari yang sudah dibayar (${rupiah(paid)}).`)
    // Status menyesuaikan nominal baru (kecuali yang dibebaskan).
    const status = due?.status === 'bebas' ? 'bebas' : !paid ? 'belum' : paid >= amount ? 'lunas' : 'sebagian'
    setBusy(true); setErr('')
    try {
      await save('orgDues', { ...(due ? { id: due.id } : {}), org_id: org.id, member_id: memberId, bill_id: billId || null, amount, date, note: note.trim(), status, ...(due ? {} : { paid_amount: 0 }) })
      onClose()
    } catch (e2) { setErr(e2.message); setBusy(false) }
  }
  async function del() {
    if (!confirmDel) return setConfirmDel(true)
    setBusy(true)
    try { await remove('orgDues', due.id); onClose() } catch (e2) { setErr(e2.message); setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={due ? 'Ubah catatan tunggakan' : 'Catat tunggakan'} description="Untuk tunggakan di luar jadwal iuran otomatis, mis. tunggakan sebelum memakai MoneyOut."
      footer={<>
        {due && <button className="btn-danger mr-auto" onClick={del} disabled={busy}>{confirmDel ? 'Klik lagi untuk hapus' : 'Hapus'}</button>}
        <button className="btn-secondary" onClick={onClose}>Batal</button>
        <button form="due-form" className="btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
      </>}>
      <form id="due-form" onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="field-label" htmlFor="du-member">Anggota</label>
            <select id="du-member" className="input" value={memberId} onChange={(e) => setMemberId(e.target.value)}>{!choices.length && <option value="">Belum ada anggota</option>}{choices.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
          <div><label className="field-label" htmlFor="du-bill">Jenis</label>
            <select id="du-bill" className="input" value={billId} onChange={(e) => { setBillId(e.target.value); const b = iuran.find((x) => x.id === e.target.value); if (b && !due) setAmount(num(b.amount)) }}>
              {iuran.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}<option value="">Tunggakan lain</option>
            </select></div>
        </div>
        <AmountInput label="Nominal belum dibayar" align="left" value={amount} onChange={setAmount} quick={false} />
        <div><label className="field-label" htmlFor="du-date">Tanggal tunggakan / jatuh tempo</label><input id="du-date" type="date" className="input" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="du-note">Keterangan</label><input id="du-note" className="input" maxLength={200} placeholder="Iuran Jan–Mar 2026 belum dibayar" value={note} onChange={(e) => setNote(e.target.value)} /></div>
        {due && paid > 0 && <p className="text-sm text-sub">Sudah dibayar {rupiah(paid)}. Ubah status lewat tombol status di daftar.</p>}
        {confirmDel && due?.entry_id && <p className="text-sm text-sub">Uang pelunasan yang sudah masuk kas tetap tercatat di tab Kas.</p>}
        <ErrorText>{err}</ErrorText>
      </form>
    </Modal>
  )
}
