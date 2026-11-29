// Animasi pembuka: dompet muncul, uang "Rp" keluar, nama MoneyOut tampil, lalu memudar.
// Tampil sekali per tab baru (sessionStorage). Murni CSS — tidak menunda pemuatan aplikasi.
export const SPLASH_SCRIPT = `try{var h=document.documentElement;if(sessionStorage.getItem('moneyout:splash')||matchMedia('(prefers-reduced-motion: reduce)').matches){h.classList.add('no-splash')}else{sessionStorage.setItem('moneyout:splash','1');setTimeout(function(){h.classList.add('no-splash')},1900)}}catch(e){document.documentElement.classList.add('no-splash')}`

export default function Splash() {
  return (
    <div id="splash" aria-hidden="true">
      <div className="splash-inner">
        <svg viewBox="0 0 64 64" className="splash-mark">
          <defs><clipPath id="splash-clip"><rect x="-20" y="-30" width="104" height="86" /></clipPath></defs>
          <g clipPath="url(#splash-clip)">
          <g className="splash-bill splash-bill-back"><g transform="rotate(-24 30 22)"><rect x="10" y="10" width="40" height="22" rx="3" fill="#0E7A4F" /></g></g>
          <g className="splash-bill splash-bill-front">
            <g transform="rotate(-9 34 17)">
              <rect x="13" y="5" width="42" height="24" rx="3" fill="#16A34A" />
              <rect x="15.5" y="7.5" width="37" height="19" rx="1.5" fill="none" stroke="#BBF7D0" strokeWidth="1.3" opacity=".85" />
              <text x="34" y="22.6" textAnchor="middle" fontFamily="Geist,Arial,sans-serif" fontWeight="800" fontSize="13.5" letterSpacing="-.3" fill="#fff">Rp</text>
            </g>
          </g>
          </g>
          <g className="splash-wallet">
            <path d="M4 33a5 5 0 0 1 5-5h45a6 6 0 0 1 6 6v21a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V33z" fill="#111" />
            <path d="M4 33a5 5 0 0 1 5-5h45a6 6 0 0 1 3.6 1.2H9.5A3.5 3.5 0 0 0 6 32.7V40H4z" fill="#2E2E2E" />
            <rect x="41" y="38" width="21" height="13" rx="4" fill="#2A2A2A" />
            <circle className="splash-clasp" cx="48" cy="44.5" r="2.7" fill="#22C55E" />
          </g>
        </svg>
        <p className="splash-word">Money<span>Out</span></p>
      </div>
    </div>
  )
}
