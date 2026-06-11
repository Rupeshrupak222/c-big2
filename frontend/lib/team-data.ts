export type TeamInfo = {
  slug: string
  name: string
  leader: string
  email: string
  phone: string
  location: string
}

export const teamList: TeamInfo[] = [
  {
    slug: 'marvel',
    name: 'Team Marvel',
    leader: 'Rupesh Kumar Rupak',
    email: 'rupesh.rupak@adyapan.com',
    phone: '+91 98765 43021',
    location: 'Patna, Bihar',
  },
  {
    slug: 'angry-bird',
    name: 'Team Angry Bird',
    leader: 'Aman Verma',
    email: 'aman.verma@adyapan.com',
    phone: '+91 98765 43022',
    location: 'Delhi',
  },
  {
    slug: 'rudra',
    name: 'Team Rudra',
    leader: 'Raj Patel',
    email: 'raj.patel@adyapan.com',
    phone: '+91 98765 43023',
    location: 'Bengaluru',
  },
  {
    slug: 'bazz',
    name: 'Team Bazz',
    leader: 'Priya Nair',
    email: 'priya.nair@adyapan.com',
    phone: '+91 98765 43024',
    location: 'Kochi',
  },
  {
    slug: 'marsal',
    name: 'Team Marsal',
    leader: 'Catherine Francisco',
    email: 'catherine.f@adyapan.com',
    phone: '+91 98765 43025',
    location: 'Mumbai',
  },
  {
    slug: 'mahesawra',
    name: 'Team Mahesawra',
    leader: 'Mahesh Kumar',
    email: 'mahesh.kumar@adyapan.com',
    phone: '+91 98765 43026',
    location: 'Jaipur',
  },
  {
    slug: 'coex',
    name: 'Team Coex',
    leader: 'Neha Singh',
    email: 'neha.singh@adyapan.com',
    phone: '+91 98765 43027',
    location: 'Pune',
  },
]

export function getTeamBySlug(slug: string | null): TeamInfo {
  return teamList.find(team => team.slug === slug) ?? teamList[0]
}
