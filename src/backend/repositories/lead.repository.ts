/**
 * Lead Repository
 * All DB queries for leads go here.
 * Wire up Prisma client when database/prisma/schema.prisma is ready.
 */
// import { prisma } from '../configs/prisma'
import type { Lead } from '@shared/types/lead'

export const leadRepository = {
  async findAll(): Promise<Lead[]> {
    // return prisma.lead.findMany({ orderBy: { createdAt: 'desc' } })
    return []
  },

  async findById(id: string): Promise<Lead | null> {
    // return prisma.lead.findUnique({ where: { id } })
    return null
  },

  async create(data: Omit<Lead, 'id' | 'createdAt'>): Promise<Lead> {
    // return prisma.lead.create({ data })
    return { id: Date.now().toString(), createdAt: new Date(), ...data }
  },

  async update(id: string, data: Partial<Lead>): Promise<Lead> {
    // return prisma.lead.update({ where: { id }, data })
    return { id, ...data } as Lead
  },

  async delete(id: string): Promise<void> {
    // await prisma.lead.delete({ where: { id } })
  },
}
