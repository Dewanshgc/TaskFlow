import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { calendarService, type CalendarEvent } from '../services/calendarService'

export function useCalendar(startDate: string, endDate: string, workspace: string) {
  return useQuery({ queryKey: ['calendar', startDate, endDate, workspace], queryFn: () => calendarService.list(startDate, endDate, workspace) })
}

export function useCalendarMutations() {
  const client = useQueryClient()
  const invalidate = () => client.invalidateQueries({ queryKey: ['calendar'] })
  return {
    create: useMutation({ mutationFn: (event: Omit<CalendarEvent, 'id'>) => calendarService.create(event), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Partial<CalendarEvent> }) => calendarService.update(id, patch), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: (id: string) => calendarService.remove(id), onSuccess: invalidate }),
  }
}
