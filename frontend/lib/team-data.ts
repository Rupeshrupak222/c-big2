export type TeamInfo = {
  slug: string
  name: string
  leader: string
  email: string
  phone: string
  location: string
}

export const teamList: TeamInfo[] = []

export function getTeamBySlug(slug: string | null): TeamInfo | null {
  return teamList.find(team => team.slug === slug) ?? null
}
