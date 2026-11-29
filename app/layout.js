import './globals.css'
import Providers from './providers'
import Splash, { SPLASH_SCRIPT } from '@/components/Splash'
import { BASE } from '@/lib/config'

export const metadata = {
  title: { default: 'MoneyOut · Catat uang masuk & keluar', template: '%s · MoneyOut' },
  description: 'Catatan keuangan pribadi: pemasukan, pengeluaran, simpanan, hutang dan piutang.',
  authors: [{ name: 'gammaproject' }],
  creator: 'gammaproject',
  icons: { icon: BASE + '/ikon-dompet.svg' },
}
export const viewport = { themeColor: "#0E7A5F", width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} /></head>
      <body className="min-h-dvh"><Splash /><Providers>{children}</Providers></body>
    </html>
  )
}
