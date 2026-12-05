import { z } from 'zod'

export const taskSchema = z.object({
  title: z.string().trim().min(1, 'Enter a task title'),
  description: z.string().trim(),
  status: z.enum(['todo', 'in-progress', 'review', 'completed']),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  dueDate: z.string(),
  category: z.string().trim().min(1, 'Enter a category'),
  starred: z.boolean(),
})

export type TaskFormValues = z.infer<typeof taskSchema>
