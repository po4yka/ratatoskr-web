import { SocialPage } from "./social-page"
import type { Provider } from "./social-source"

const PROVIDER: Provider = { id: "threads", name: "Threads" }

export default function ThreadsPage() {
  return <SocialPage key={PROVIDER.id} provider={PROVIDER} />
}
