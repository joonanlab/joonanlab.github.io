import { L } from './L'

function initials(name: string) {
  return name
    .split(/[\s-]+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
}

/** Stands in for the photo of a member who has none. Place inside .member-photo. */
export function MemberInitials({ name, nameKo }: { name: string; nameKo?: string }) {
  return (
    <span className="member-initials" aria-hidden="true">
      <L en={initials(name)} ko={(nameKo || name).slice(0, 1)} />
    </span>
  )
}
