'use client'
import { useState } from 'react'
import { Link2, Copy, Check, MessageCircle, RefreshCw, Ban, ExternalLink } from 'lucide-react'
import { useData } from './DataProvider'
import { useAuth } from '@/app/providers'
import { BASE } from '@/lib/config'

const newToken = () => {
  const a = new Uint8Array(24); crypto.getRandomValues(a)
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export const shareUrl = (token) => `${window.location.origin}${BASE}/laporan-instansi/?t=${token}`

// Link laporan hanya-lihat untuk anggota (tanpa login).
export default function ReportShare({ org }) {
  const { reportShares, missing, save, remove } = useData()
  const { mode } = useAuth()
  const share = reportShares.find((s) => s.org_id === org.id && s.active)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState('')
  if (missing.includes('reportShares')) return <p className="no-print mb-4 rounded-lg border border-line bg-subtle p-4 text-sm text-sub">Link laporan untuk anggota belum aktif di database. Jalankan ulang <code className="rounded bg-well px-1">supabase/moneyout.sql</code>.</p>

  async function create() {
    setBusy(true); setErr('')
    try {
      for (const s of reportShares.filter((s) => s.org_id === org.id)) await remove('reportShares', s.id)
      await save('reportShares', { org_id: org.id, token: newToken(), active: true })
    } catch (e) { setErr(e.message) }
    setBusy(false); setConfirm(false)
  }
  async function revoke() {
    setBusy(true)
    try { await remove('reportShares', share.id) } catch (e) { setErr(e.message) }
    setBusy(false); setConfirm(false)
  }
  async function copy() {
    try { await navigator.clipboard.writeText(shareUrl(share.token)); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { setErr('Salin manual dari kotak link.') }
  }
  const wa = share && `https://wa.me/?text=${encodeURIComponent(`Laporan kas ${org.name}${org.unit ? ` – ${org.unit}` : ''} bisa dilihat di sini (tanpa login):\n${shareUrl(share.token)}`)}`

  return (
    <section className="no-print panel mb-4 p-5">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-subtle"><Link2 size={16} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-medium">Bagikan ke anggota</p>
          <p className="text-sm text-sub">{share ? 'Siapa pun yang memegang link ini bisa melihat laporan kas instansi ini tanpa login, tapi tidak bisa mengubah apa pun.' : 'Buat link hanya-lihat agar anggota bisa membuka laporan ini tanpa perlu akun.'}</p>
        </div>
        {!share && <button className="btn-primary" onClick={create} disabled={busy}><Link2 size={15} /> {busy ? 'Membuat…' : 'Buat link'}</button>}
      </div>
      {share && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <input readOnly value={shareUrl(share.token)} onFocus={(e) => e.target.select()} className="input h-9 min-w-[16rem] flex-1 bg-subtle text-sm text-sub" aria-label="Link laporan" />
            <button className="btn-primary" onClick={copy}>{copied ? <><Check size={15} /> Tersalin</> : <><Copy size={15} /> Salin</>}</button>
            <a className="btn-secondary" href={wa} target="_blank" rel="noopener"><MessageCircle size={15} /> WhatsApp</a>
            <a className="btn-secondary" href={shareUrl(share.token)} target="_blank" rel="noopener"><ExternalLink size={15} /> Buka</a>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {confirm === 'new' ? <><span className="text-sub">Link lama berhenti berfungsi.</span><button className="font-medium underline" onClick={create} disabled={busy}>Ya, ganti link</button><button className="text-sub" onClick={() => setConfirm(false)}>Batal</button></>
              : confirm === 'off' ? <><span className="text-sub">Anggota tidak bisa membuka laporan lagi.</span><button className="font-medium text-neg underline" onClick={revoke} disabled={busy}>Ya, matikan</button><button className="text-sub" onClick={() => setConfirm(false)}>Batal</button></>
              : <><button className="flex items-center gap-1 text-sub hover:text-ink" onClick={() => setConfirm('new')}><RefreshCw size={14} /> Ganti link</button><button className="flex items-center gap-1 text-sub hover:text-neg" onClick={() => setConfirm('off')}><Ban size={14} /> Matikan link</button></>}
          </div>
          <p className="text-xs text-faint">Yang terlihat: nama & jabatan anggota, catatan kas, dan iuran instansi ini. Nomor HP anggota dan keuanganmu pribadi tidak ikut.{mode === 'local' && ' Mode lokal: link hanya bisa dibuka di browser ini.'}</p>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-neg">{err}</p>}
    </section>
  )
}
