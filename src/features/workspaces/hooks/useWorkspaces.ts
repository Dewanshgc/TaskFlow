import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { workspaceService, type Workspace, type WorkspaceRole } from '../services/workspaceService'

export function useWorkspaces() {
  return useQuery({ queryKey: ['workspaces'], queryFn: () => workspaceService.list() })
}

export function useWorkspaceMutations() {
  const client = useQueryClient()
  const invalidate = () => client.invalidateQueries({ queryKey: ['workspaces'] })
  return {
    create: useMutation({ mutationFn: (input: Pick<Workspace,'name'|'type'|'description'>) => workspaceService.create(input), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Partial<Workspace> }) => workspaceService.update(id, patch), onSuccess: invalidate }),
    invite: useMutation({ mutationFn: ({ id, email, role }: { id: string; email: string; role: WorkspaceRole }) => workspaceService.invite(id, email, role), onSuccess: invalidate }),
    role: useMutation({ mutationFn: ({ id, memberId, role }: { id: string; memberId: string; role: WorkspaceRole }) => workspaceService.updateMemberRole(id, memberId, role), onSuccess: invalidate }),
  }
}
