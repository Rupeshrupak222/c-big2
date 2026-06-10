import type { Lead, LeadStatus } from '@shared/types/lead'
// import { leadRepository } from '../repositories/lead.repository'  ← uncomment when Prisma is set up

export const leadService = {
  async findAll(): Promise<Lead[]> {
    // return leadRepository.findAll()
    return []
  },

  async findById(id: string): Promise<Lead | null> {
    // return leadRepository.findById(id)
    return null
  },

  async create(data: Omit<Lead, 'id' | 'createdAt'>): Promise<Lead> {
    // return leadRepository.create(data)
    return { id: Date.now().toString(), createdAt: new Date(), ...data }
  },

  async update(id: string, data: Partial<Lead>): Promise<Lead> {
    // return leadRepository.update(id, data)
    return { id, ...data } as Lead
  },

  async updateStatus(id: string, status: LeadStatus): Promise<Lead> {
    return this.update(id, { status })
  },

  async assign(id: string, teamMemberId: string): Promise<Lead> {
    return this.update(id, { assignedTo: teamMemberId })
  },

  async delete(id: string): Promise<void> {
    // await leadRepository.delete(id)
    console.log(`Lead ${id} deleted`)
  },
}
