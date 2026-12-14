'use client'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Eye, LinkIcon } from 'lucide-react'
import { backend } from '@/lib/backend'
import OrgReport from '@/components/OrgReport'
import Logo from '@/components/Logo'

export default function Page() { return <Suspense fallback={null}><PublicReport /></Suspense> }

// Laporan kas instansi untuk anggota: hanya-lihat, tanpa login.
function PublicReport() {
  const token = useSearchParams().get('t')
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    if (!token) return setState({ error: 'Link tidak lengkap.' })
    backend.publicReport(token)
      .then((r) => setState(r ? { r } : { error: 'Link ini tidak berlaku lagi atau sudah dimatikan oleh pengelola.' }))
      .catch((e) => setState({ error: e.message }))
  }, [token])
  const r = state.r
  return (
    <div className="min-h-dvh bg-subtle">
      <header className="no-print border-b border-line bg-canvas">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo />
          <span className="flex items-center gap-1.5 rounded-full bg-well px-2.5 py-1 text-xs font-medium text-sub"><Eye size={13} /> Hanya lihat</span>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        {state.loading && <div className="h-96 animate-pulse rounded-xl bg-well" />}
        {state.error && (
          <div className="panel mx-auto max-w-md p-8 text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-subtle text-sub"><LinkIcon size={18} /></span>
            <h1 className="mt-4 text-lg font-semibold">Laporan tidak bisa dibuka</h1>
            <p className="mt-1 text-sm text-sub">{state.error} Minta link terbaru ke pengelola kas.</p>
          </div>
        )}
        {r && (
          <>
            <p className="no-print mb-4 text-sm text-sub">Laporan kas yang dibagikan <span className="text-ink">{r.author}</span>{r.org.role && ` (${r.org.role})`}. Kamu bisa melihat, mencetak, dan mengunduhnya, tapi tidak bisa mengubah isinya.</p>
            <OrgReport org={r.org} author={r.author} data={{ entries: r.entries, members: r.members, bills: r.bills, payments: r.payments, dues: r.dues || [] }} />
          </>
        )}
        <p className="no-print mt-8 text-center text-xs text-faint">© {new Date().getFullYear()} gammaproject · MoneyOut</p>
      </main>
    </div>
  )
}
