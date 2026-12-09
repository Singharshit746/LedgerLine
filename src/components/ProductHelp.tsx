import { Authors } from './Authors.tsx'
import { Faq } from './Faq.tsx'
import { SiteFooter } from './SiteFooter.tsx'

export default function ProductHelp() {
  return (
    <details className="product-panel help-panel">
      <summary>Help and original contributors</summary>
      <Faq />
      <Authors />
      <SiteFooter />
    </details>
  )
}
