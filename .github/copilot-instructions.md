# TaskFlow workspace instructions

- Build the TaskFlow React/TypeScript application sequentially in the approved adaptive violet design system.
- Use semantic theme variables; never hardcode theme colors in components.
- Keep feature UI components separate from business logic, services, schemas, hooks, and types.
- Use TanStack Query for server state and Zustand only for appropriate client state.
- Use React Hook Form and Zod for forms.
- Use Lucide React icons consistently.
- Supabase credentials are not configured in this workspace. Real persistence must use documented service interfaces and environment variables; do not claim unavailable persistence works.
- Preserve responsive desktop sidebar and dedicated mobile bottom navigation behavior.
- Run linting, TypeScript checks, and the production build before completion.
