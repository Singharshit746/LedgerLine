import { navigate } from '../lib/nav.ts'

const links = [
  { href: '/#workspace', label: 'Workspace' },
  { href: '/#architecture', label: 'Architecture' },
  { href: '/#evaluation', label: 'Evaluation' },
  { href: '/#authors', label: 'Authors' },
]

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="wrap-wide site-header-inner">
        <a
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault()
            navigate('/')
          }}
        >
          <img
            className="brand-mark"
            src="/favicon.svg"
            width={22}
            height={22}
            alt=""
            decoding="async"
          />
          <span>
            <span className="brand-name">Ledgerline</span>
            <span className="brand-meta">Bennett University</span>
          </span>
        </a>
        <nav className="nav" aria-label="Primary">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(event) => {
                event.preventDefault()
                navigate(link.href)
              }}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  )
}
