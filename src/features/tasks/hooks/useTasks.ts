import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Task } from '../../../types/task'
import { taskService, type TaskQuery } from '../services/taskService'

export function useTasks(query: TaskQuery) {
  return useQuery({ queryKey: ['tasks', query], queryFn: () => taskService.list(query) })
}

export function useCreateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (task: Omit<Task, 'id'>) => taskService.create(task),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useUpdateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Task> }) => taskService.update(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
