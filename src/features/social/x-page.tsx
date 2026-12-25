import { SocialPage } from "./social-page"
import type { Provider } from "./social-source"

const PROVIDER: Provider = { id: "x", name: "X" }

export default function XPage() {
  return <SocialPage key={PROVIDER.id} provider={PROVIDER} />
}
