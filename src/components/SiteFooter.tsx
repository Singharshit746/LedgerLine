import { POSTAL_ADDRESS } from '../lib/compliance.ts'
import { navigate } from '../lib/nav.ts'

const links = [
  { href: '/#faq', label: 'FAQ' },
  { href: '/#authors', label: 'Authors' },
]

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap-wide site-footer-inner">
        <div>
          <p>Ledgerline · Prompt Engineering mini-project. Academic prototype.</p>
          <p className="site-footer-address">{POSTAL_ADDRESS}</p>
        </div>
        <p>
          {links.map((link, index) => (
            <span key={link.href}>
              {index > 0 ? ' · ' : null}
              <a
                href={link.href}
                onClick={(event) => {
                  event.preventDefault()
                  navigate(link.href)
                }}
              >
                {link.label}
              </a>
            </span>
          ))}
        </p>
      </div>
    </footer>
  )
}
