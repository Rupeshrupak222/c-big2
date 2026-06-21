export type LeadStatus =
  | 'new'
  | 'connected'
  | 'interested'
  | 'demo_scheduled'
  | 'negotiation'
  | 'converted'
  | 'lost'

export interface Lead {
  id: string
  name: string
  email: string
  phone: string
  source: string
  status: LeadStatus
  assignedTo?: string        // TeamMember id
  value: number
  course: string
  notes?: string
  createdAt: Date
  lastContact?: Date
}
