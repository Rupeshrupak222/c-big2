import type { Payment } from '@shared/types/payment'
// import { paymentRepository } from '../repositories/payment.repository'

export const paymentService = {
  async findAll(): Promise<Payment[]> {
    // return paymentRepository.findAll()
    return []
  },

  async findById(id: string): Promise<Payment | null> {
    // return paymentRepository.findById(id)
    return null
  },

  async markAsPaid(id: string): Promise<Payment> {
    // return paymentRepository.update(id, { status: 'paid', paidDate: new Date() })
    return { id, status: 'paid', paidDate: new Date() } as unknown as Payment
  },

  async sendReminder(id: string): Promise<void> {
    // TODO: integrate email/SMS notification service
    console.log(`Reminder sent for payment ${id}`)
  },
}
