export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'completed'
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical'

export type Task = {
  id: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  assignee: string
  dueDate: string
  category: string
  starred: boolean
  archivedAt?: string
  reminderAt?: string
  assigneeId?: string
  workspaceId?: string
}
