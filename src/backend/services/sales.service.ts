import type { Sale, SalesSummary } from '@shared/types/sale'

export const salesService = {
  async findAll(): Promise<Sale[]> {
    return []
  },

  async findById(id: string): Promise<Sale | null> {
    return null
  },

  async getSummary(_period?: string): Promise<SalesSummary> {
    return { total: 0, monthly: 0, growth: 0, chartData: [] }
  },

  async create(data: Omit<Sale, 'id' | 'date'>): Promise<Sale> {
    return { id: Date.now().toString(), date: new Date(), ...data }
  },
}
