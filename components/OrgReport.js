'use client'
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Printer, Download } from 'lucide-react'
import { Segmented, MonthSwitcher } from './ui'
import { isDueIn, dueDate } from '@/lib/bills'
import { arrears, periodStatus, periodEnd, STATUS, itemLabel } from '@/lib/arrears'
import { rupiah, thisMonth, monthLabel, monthShort, dateShort, todayISO } from '@/lib/format'

const SOURCE = { talangan: 'Talangan pengelola', pengembalian: 'Pengembalian talangan', iuran: 'Iuran', tagihan: 'Tagihan rutin', manual: '' }
const sum = (l) => l.reduce((s, e) => s + Number(e.amount), 0)
const byCat = (l) => Object.values(l.reduce((m, e) => { const k = e.category || 'Lainnya'; (m[k] ||= { name: k, amount: 0, count: 0 }); m[k].amount += Number(e.amount); m[k].count++; return m }, {})).sort((a, b) => b.amount - a.amount)

// Laporan kas instansi per bulan / per tahun — siap dicetak atau disimpan sebagai PDF.
// data = { entries, members, bills, payments }; author = nama penyusun (ketua/pengelola).
export default function OrgReport({ org, data, author, actions }) {
  const { entries: orgEntries, members: orgMembers, bills, payments: billPayments, dues = [] } = data
  const [mode, setMode] = useState('bulan')
  const [month, setMonth] = useState(thisMonth())
  const [year, setYear] = useState(Number(thisMonth().slice(0, 4)))
  const prefix = mode === 'bulan' ? month : String(year)
  const start = mode === 'bulan' ? `${month}-01` : `${year}-01-01`
  const periodLabel = mode === 'bulan' ? monthLabel(month) : `Tahun ${year}`
  // Status iuran & tunggakan dilihat per akhir periode (atau hari ini bila periode masih berjalan).
  const asOf = periodEnd(prefix)
  const months = mode === 'bulan' ? [month] : Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)

  const r = useMemo(() => {
    const all = orgEntries.filter((e) => e.org_id === org.id)
    const before = all.filter((e) => e.date < start)
    const inP = all.filter((e) => e.date.startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date) || String(a.created_at).localeCompare(String(b.created_at)))
    const opening = sum(before.filter((e) => e.kind === 'masuk')) - sum(before.filter((e) => e.kind === 'keluar'))
    const masuk = inP.filter((e) => e.kind === 'masuk' && e.source !== 'talangan')
    const keluar = inP.filter((e) => e.kind === 'keluar' && e.source !== 'pengembalian')
    const tal = sum(inP.filter((e) => e.source === 'talangan')), kembali = sum(inP.filter((e) => e.source === 'pengembalian'))
    const closing = opening + sum(inP.filter((e) => e.kind === 'masuk')) - sum(inP.filter((e) => e.kind === 'keluar'))
    const outstanding = sum(all.filter((e) => e.source === 'talangan' && e.date < start) ) - sum(all.filter((e) => e.source === 'pengembalian' && e.date < start)) + tal - kembali
    let bal = opening
    const rows = inP.map((e) => { bal += (e.kind === 'masuk' ? 1 : -1) * Number(e.amount); return { ...e, balance: bal } })
    // Rekap iuran per anggota (status tiap periode per tanggal asOf).
    const iuran = bills.filter((b) => b.org_id === org.id && b.kind === 'iuran').map((b) => {
      const due = months.filter((m) => isDueIn(b, m) && dueDate(b, m) <= asOf)
      const members = orgMembers.filter((m) => m.org_id === org.id).map((m) => {
        const c = { lunas: 0, sebagian: 0, bebas: 0, belum: 0 }
        let amount = 0, owed = 0, expected = 0
        due.forEach((period) => {
          const st = periodStatus(b, m.id, period, billPayments, asOf)
          amount += st.paid
          // Tunggakan hanya untuk anggota & tagihan yang masih aktif (sama dengan daftar tunggakan).
          if ((st.status === 'belum' || st.status === 'sebagian') && !(m.active && b.active)) { if (st.paid) { c.sebagian++; expected += st.paid } return }
          c[st.status]++
          if (st.status !== 'bebas') { expected += st.amount; owed += st.rest }
        })
        return { m, ...c, amount, owed, expected }
      }).filter((x) => x.m.active || x.amount)
      return { b, due, members, collected: members.reduce((s, x) => s + x.amount, 0), expected: members.reduce((s, x) => s + x.expected, 0), owed: members.reduce((s, x) => s + x.owed, 0) }
    }).filter((x) => x.due.length)
    const tunggakan = arrears(org.id, { members: orgMembers, bills, payments: billPayments, dues }, asOf)
    return { opening, closing, masuk, keluar, tal, kembali, outstanding: Math.max(0, outstanding), rows, iuran, tunggakan, totalMasuk: sum(masuk), totalKeluar: sum(keluar) }
  }, [orgEntries, orgMembers, bills, billPayments, dues, org.id, prefix, start, asOf, mode, month, year])

  // Keterangan tambahan tanpa mengulang yang sudah ada di judul.
  const detail = (e) => {
    const title = (e.note || e.category).toLowerCase()
    return [SOURCE[e.source], e.category, memberName(e.member_id)].filter((x, i, a) => x && !title.includes(x.toLowerCase()) && a.findIndex((y) => y && y.toLowerCase() === x.toLowerCase()) === i).join(' · ')
  }
  const memberName = (id) => orgMembers.find((m) => m.id === id)?.name || ''
  function csv() {
    const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`
    const lines = [['Tanggal', 'Jenis', 'Keterangan', 'Kategori', 'Anggota', 'Masuk', 'Keluar', 'Saldo'],
      ['', '', 'Saldo awal', '', '', '', '', r.opening],
      ...r.rows.map((e) => [e.date, SOURCE[e.source] || (e.kind === 'masuk' ? 'Uang masuk' : 'Uang keluar'), e.note, e.category, memberName(e.member_id), e.kind === 'masuk' ? Number(e.amount) : '', e.kind === 'keluar' ? Number(e.amount) : '', e.balance]),
      ['', '', 'Saldo akhir', '', '', '', '', r.closing],
      [], [`Tunggakan anggota per ${r.tunggakan.asOf}`], ['Anggota', 'Keterangan', 'Jatuh tempo', 'Status', 'Tagihan', 'Sudah dibayar', 'Belum dibayar'],
      ...r.tunggakan.rows.flatMap((x) => x.items.map((it) => [x.member.name, itemLabel(it, monthLabel), it.date, STATUS[it.status].label, it.amount, it.paid, it.rest])),
      ['', 'Total tunggakan', '', '', '', '', r.tunggakan.total]]
    const blob = new Blob(['﻿' + lines.map((l) => l.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `laporan-kas-${org.name.replace(/\W+/g, '-').toLowerCase()}-${prefix}.csv`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'bulan', label: 'Bulanan' }, { value: 'tahun', label: 'Tahunan' }]} />
        {mode === 'bulan' ? <MonthSwitcher value={month} onChange={setMonth} /> : (
          <div className="inline-flex h-9 items-center rounded-lg border border-edge">
            <button className="grid h-full w-8 place-items-center text-sub hover:text-ink" onClick={() => setYear(year - 1)} aria-label="Tahun sebelumnya"><ChevronLeft size={16} /></button>
            <span className="num w-12 text-center text-sm font-medium">{year}</span>
            <button className="grid h-full w-8 place-items-center text-sub hover:text-ink disabled:opacity-30" disabled={year >= Number(thisMonth().slice(0, 4))} onClick={() => setYear(year + 1)} aria-label="Tahun berikutnya"><ChevronRight size={16} /></button>
          </div>
        )}
        <span className="flex-1" />
        {actions}
        <button className="btn-secondary" onClick={csv}><Download size={15} /> CSV</button>
        <button className="btn-primary" onClick={() => window.print()}><Printer size={15} /> Cetak / PDF</button>
      </div>

      <article id="org-report" className="panel p-6 sm:p-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="text-sm text-sub">Laporan kas</p>
            <h2 className="text-2xl font-semibold tracking-tight">{org.name}</h2>
            <p className="text-sm text-sub">{[org.unit, periodLabel].filter(Boolean).join(' · ')}</p>
          </div>
          <p className="text-right text-xs text-sub">Disusun oleh {author}{org.role && ` (${org.role})`}<br />Dicetak {dateShort(todayISO())} · MoneyOut</p>
        </header>

        <section className="mt-6">
          <h3 className="mb-3 text-md font-semibold">Ringkasan</h3>
          <dl className="divide-y divide-line rounded-lg border border-line text-sm">
            {[['Saldo awal', r.opening], ['Uang masuk', r.totalMasuk, 'text-pos', '+'], ['Uang keluar', r.totalKeluar, '', '−'],
              ...(r.tal ? [['Talangan dari pengelola', r.tal, '', '+']] : []), ...(r.kembali ? [['Pengembalian talangan', r.kembali, '', '−']] : [])].map(([k, v, c, sg]) => (
              <div key={k} className="flex justify-between px-4 py-2.5"><dt className="text-sub">{k}</dt><dd className={`num ${c || ''}`}>{sg}{rupiah(v)}</dd></div>
            ))}
            <div className="flex justify-between bg-subtle px-4 py-3 font-semibold"><dt>Saldo akhir</dt><dd className={`num ${r.closing < 0 ? 'text-neg' : ''}`}>{rupiah(r.closing)}</dd></div>
          </dl>
          <p className="mt-2 text-xs text-sub">{r.totalMasuk >= r.totalKeluar ? `Surplus ${rupiah(r.totalMasuk - r.totalKeluar)} pada periode ini.` : `Defisit ${rupiah(r.totalKeluar - r.totalMasuk)} pada periode ini.`}{r.outstanding > 0 && ` Talangan pengelola yang belum dikembalikan: ${rupiah(r.outstanding)}.`}{r.tunggakan.total > 0 && ` Tunggakan anggota per ${dateShort(asOf)}: ${rupiah(r.tunggakan.total)} dari ${r.tunggakan.count} anggota.`}</p>
        </section>

        <section className="mt-8 grid gap-6 md:grid-cols-2">
          {[['Uang masuk per sumber', r.masuk, r.totalMasuk], ['Uang keluar per keperluan', r.keluar, r.totalKeluar]].map(([t, list, tot]) => (
            <div key={t}>
              <h3 className="mb-2 text-md font-semibold">{t}</h3>
              {list.length ? (
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-line">
                    {byCat(list).map((c) => <tr key={c.name}><td className="py-2">{c.name} <span className="text-xs text-faint">×{c.count}</span></td><td className="num py-2 text-right">{rupiah(c.amount)}</td><td className="num w-12 py-2 text-right text-xs text-sub">{Math.round((c.amount / tot) * 100)}%</td></tr>)}
                    <tr className="font-semibold"><td className="py-2">Total</td><td className="num py-2 text-right">{rupiah(tot)}</td><td /></tr>
                  </tbody>
                </table>
              ) : <p className="text-sm text-sub">Tidak ada.</p>}
            </div>
          ))}
        </section>

        {r.iuran.map(({ b, due, members, collected, expected, owed }) => (
          <section key={b.id} className="mt-8">
            <h3 className="text-md font-semibold">Rekap {b.name}</h3>
            <p className="mb-2 text-sm text-sub">{rupiah(b.amount)} per anggota · {due.length} kali tagih ({due.map(monthShort).join(', ')}) · terkumpul <span className="num text-ink">{rupiah(collected)}</span> dari <span className="num text-ink">{rupiah(expected)}</span>{owed > 0 && <> · belum dibayar <span className="num text-neg">{rupiah(owed)}</span></>}</p>
            <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-faint"><th className="py-2 font-medium">Anggota</th><th className="py-2 text-right font-medium">Lunas</th><th className="py-2 text-right font-medium">Sebagian</th><th className="py-2 text-right font-medium">Dibebaskan</th><th className="py-2 text-right font-medium">Belum</th><th className="py-2 text-right font-medium">Dibayar</th><th className="py-2 text-right font-medium">Tunggakan</th></tr></thead>
              <tbody className="divide-y divide-line">
                {members.map(({ m, lunas, sebagian, bebas, belum, amount, owed }) => (
                  <tr key={m.id}><td className="py-2">{m.name}{!m.active && <span className="text-xs text-faint"> (nonaktif)</span>}</td><td className="num py-2 text-right">{lunas}</td><td className={`num py-2 text-right ${sebagian ? 'text-warn' : 'text-sub'}`}>{sebagian || '—'}</td><td className="num py-2 text-right text-sub">{bebas || '—'}</td><td className={`num py-2 text-right ${belum ? 'font-medium text-neg' : 'text-sub'}`}>{belum || '—'}</td><td className="num py-2 text-right">{rupiah(amount)}</td><td className={`num py-2 text-right ${owed ? 'font-medium text-neg' : 'text-sub'}`}>{owed ? rupiah(owed) : '—'}</td></tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>
        ))}

        <section className="mt-8">
          <h3 className="text-md font-semibold">Tunggakan anggota</h3>
          <p className="mb-2 text-sm text-sub">Per {dateShort(asOf)} · semua tagihan yang sudah jatuh tempo tapi belum dibayar penuh, termasuk dari bulan-bulan sebelumnya.</p>
          {r.tunggakan.rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm">
                <thead><tr className="border-b border-line text-left text-xs text-faint"><th className="py-2 font-medium">Anggota</th><th className="py-2 font-medium">Tagihan</th><th className="py-2 font-medium">Jatuh tempo</th><th className="py-2 font-medium">Status</th><th className="py-2 text-right font-medium">Belum dibayar</th></tr></thead>
                {r.tunggakan.rows.map(({ member, items, total, since, days }) => (
                  <tbody key={member.id} className="border-b border-line">
                    {items.map((it, i) => (
                      <tr key={it.key} className="align-top">
                        <td className="py-1.5 pr-3">{i === 0 && <><span className="font-medium">{member.name}</span><span className="block text-xs text-sub">sejak {dateShort(since)}{days > 0 && ` · ${days} hari`}</span></>}</td>
                        <td className="py-1.5 pr-3">{itemLabel(it, monthLabel)}</td>
                        <td className="num whitespace-nowrap py-1.5 pr-3 text-sub">{dateShort(it.date)}</td>
                        <td className={`py-1.5 pr-3 ${STATUS[it.status].cls}`}>{STATUS[it.status].short}{it.paid > 0 && <span className="block text-xs text-sub">dibayar {rupiah(it.paid)} dari {rupiah(it.amount)}</span>}</td>
                        <td className="num py-1.5 text-right">{rupiah(it.rest)}</td>
                      </tr>
                    ))}
                    {items.length > 1 && <tr><td /><td colSpan={3} className="pb-2 text-xs text-sub">Jumlah {member.name}</td><td className="num pb-2 text-right font-medium text-neg">{rupiah(total)}</td></tr>}
                  </tbody>
                ))}
                <tfoot><tr className="font-semibold"><td className="py-2" colSpan={4}>Total tunggakan · {r.tunggakan.count} anggota</td><td className="num py-2 text-right text-neg">{rupiah(r.tunggakan.total)}</td></tr></tfoot>
              </table>
            </div>
          ) : <p className="text-sm text-sub">Tidak ada anggota yang menunggak per {dateShort(asOf)}.</p>}
        </section>

        <section className="mt-8">
          <h3 className="mb-2 text-md font-semibold">Rincian transaksi <span className="font-normal text-sub">({r.rows.length})</span></h3>
          {r.rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm">
                <thead><tr className="border-b border-line text-left text-xs text-faint"><th className="py-2 font-medium">Tanggal</th><th className="py-2 font-medium">Keterangan</th><th className="py-2 text-right font-medium">Masuk</th><th className="py-2 text-right font-medium">Keluar</th><th className="py-2 text-right font-medium">Saldo</th></tr></thead>
                <tbody className="divide-y divide-line">
                  <tr className="text-sub"><td className="py-2" /><td className="py-2">Saldo awal</td><td /><td /><td className="num py-2 text-right">{rupiah(r.opening)}</td></tr>
                  {r.rows.map((e) => (
                    <tr key={e.id}>
                      <td className="num whitespace-nowrap py-2 pr-3 text-sub">{dateShort(e.date)}</td>
                      <td className="py-2 pr-3">{e.note || e.category}<span className="block text-xs text-sub">{detail(e)}</span></td>
                      <td className="num py-2 text-right text-pos">{e.kind === 'masuk' ? rupiah(e.amount) : ''}</td>
                      <td className="num py-2 text-right">{e.kind === 'keluar' ? rupiah(e.amount) : ''}</td>
                      <td className="num py-2 text-right">{rupiah(e.balance)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold"><td /><td className="py-2">Saldo akhir</td><td className="num py-2 text-right">{rupiah(sum(r.rows.filter((e) => e.kind === 'masuk')))}</td><td className="num py-2 text-right">{rupiah(sum(r.rows.filter((e) => e.kind === 'keluar')))}</td><td className="num py-2 text-right">{rupiah(r.closing)}</td></tr>
                </tbody>
              </table>
            </div>
          ) : <p className="text-sm text-sub">Tidak ada transaksi pada {periodLabel.toLowerCase()}.</p>}
        </section>

        <footer className="mt-10 grid grid-cols-2 gap-8 text-center text-sm print:mt-16">
          <div><p className="text-sub">Mengetahui,</p><p className="mt-16 border-t border-edge pt-1">&nbsp;</p></div>
          <div><p className="text-sub">Pengelola kas{org.role && `, ${org.role}`}</p><p className="mt-16 border-t border-edge pt-1">{author}</p></div>
        </footer>
      </article>
    </div>
  )
}
