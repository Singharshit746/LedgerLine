import { POSTAL_ADDRESS } from '../lib/compliance.ts'

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap-wide site-footer-inner">
        <div>
          <p>Ledgerline</p>
          <p className="site-footer-address">{POSTAL_ADDRESS}</p>
        </div>
      </div>
    </footer>
  )
}
