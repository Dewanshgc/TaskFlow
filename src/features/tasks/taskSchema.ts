import { z } from 'zod'

export const taskSchema = z.object({
  title: z.string().trim().min(1, 'Enter a task title'),
  description: z.string().trim(),
  workspaceId: z.string(),
  status: z.enum(['todo', 'in-progress', 'review', 'completed']),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  dueDate: z.string(),
  reminderAt: z.string(),
  assigneeId: z.string(),
  category: z.string().trim().min(1, 'Enter a category'),
  starred: z.boolean(),
})

export type TaskFormValues = z.infer<typeof taskSchema>
