import { useState, useEffect, useCallback } from 'react'
import { studentsService } from '@frontend/services/students.service'
import type { Student } from '@shared/types/student'

export function useStudents() {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true)
      const data = await studentsService.getAll()
      setStudents(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch students')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStudents()
  }, [fetchStudents])

  const addStudent = useCallback(async (data: Omit<Student, 'id' | 'joinedAt' | 'lastActivity'>) => {
    const created = await studentsService.create(data)
    setStudents(prev => [created, ...prev])
    return created
  }, [])

  const updateStudent = useCallback(async (id: string, data: Partial<Student>) => {
    const updated = await studentsService.update(id, data)
    setStudents(prev => prev.map(s => s.id === id ? updated : s))
    return updated
  }, [])

  const deleteStudent = useCallback(async (id: string) => {
    await studentsService.delete(id)
    setStudents(prev => prev.filter(s => s.id !== id))
  }, [])

  return { students, loading, error, refetch: fetchStudents, addStudent, updateStudent, deleteStudent }
}
