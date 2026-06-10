// import { prisma } from '../configs/prisma'
import type { Sale } from '@shared/types/sale'

export const salesRepository = {
  async findAll(): Promise<Sale[]> {
    // return prisma.sale.findMany({ orderBy: { date: 'desc' } })
    return []
  },

  async findById(id: string): Promise<Sale | null> {
    // return prisma.sale.findUnique({ where: { id } })
    return null
  },

  async create(data: Omit<Sale, 'id' | 'date'>): Promise<Sale> {
    // return prisma.sale.create({ data })
    return { id: Date.now().toString(), date: new Date(), ...data }
  },
}
