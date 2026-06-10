// import { prisma } from '../configs/prisma'
import type { User } from '@shared/types/user'

export const userRepository = {
  async findByEmail(email: string): Promise<(User & { passwordHash: string }) | null> {
    // return prisma.user.findUnique({ where: { email } })
    return null
  },

  async findById(id: string): Promise<User | null> {
    // return prisma.user.findUnique({ where: { id } })
    return null
  },

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    // await prisma.user.update({ where: { id }, data: { passwordHash } })
  },
}
