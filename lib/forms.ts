export type FormState = {
  status: 'idle' | 'error' | 'success'
  message?: string
  fieldErrors?: Record<string, string>
  /** Set when an action created a record the UI should navigate to. */
  redirectTo?: string
}

export const initialFormState: FormState = { status: 'idle' }

export function firstError(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {}
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form')
    if (!fieldErrors[key]) fieldErrors[key] = issue.message
  }
  return fieldErrors
}

export function fail(message: string, fieldErrors?: Record<string, string>): FormState {
  return { status: 'error', message, fieldErrors }
}
