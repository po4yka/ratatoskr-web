import { SocialPage } from "./social-page"
import type { Provider } from "./social-source"

const PROVIDER: Provider = { id: "instagram", name: "Instagram" }

export default function InstagramPage() {
  return <SocialPage key={PROVIDER.id} provider={PROVIDER} />
}
