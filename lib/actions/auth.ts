'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import {
  passwordSchema,
  profileSchema,
  resetRequestSchema,
  signInSchema,
  signUpSchema,
} from '@/lib/validation'
import { fail, firstError, type FormState } from '@/lib/forms'

async function getOrigin() {
  const headerList = await headers()
  const origin = headerList.get('origin')
  if (origin) return origin
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host')
  const proto = headerList.get('x-forwarded-proto') ?? 'https'
  return `${proto}://${host}`
}

const GENERIC_AUTH_ERROR = 'Could not create the account. Try again.'
const AUTH_NOT_CONFIGURED = 'Accounts are not available on this deployment yet.'

function friendlyAuthError(message: string | undefined) {
  const text = (message ?? '').toLowerCase()
  if (text.includes('rate limit') || text.includes('too many')) {
    return 'Too many sign-up attempts right now. Wait a few minutes and try again.'
  }
  if (text.includes('already') && (text.includes('registered') || text.includes('exists'))) {
    return 'An account with this email already exists. Sign in instead.'
  }
  if (text.includes('email') && (text.includes('invalid') || text.includes('validate'))) {
    return 'Enter a valid email address.'
  }
  return GENERIC_AUTH_ERROR
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return fail('Check the highlighted fields.', firstError(parsed.error.issues))
  }

  if (!isSupabaseConfigured()) {
    return fail(AUTH_NOT_CONFIGURED)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error) {
    return fail('Those credentials did not match an account.')
  }

  revalidatePath('/', 'layout')

  const next = formData.get('next')
  const safeNext =
    typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'

  redirect(safeNext)
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phone: formData.get('phone') ?? '',
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return fail('Check the highlighted fields.', firstError(parsed.error.issues))
  }

  if (!isSupabaseConfigured()) {
    return fail(AUTH_NOT_CONFIGURED)
  }

  const supabase = await createClient()
  const origin = await getOrigin()

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone || null,
      },
    },
  })

  if (error) {
    return fail(friendlyAuthError(error.message))
  }

  if (!data.session) {
    return {
      status: 'success',
      message: 'Check your inbox for a confirmation link to finish creating your account.',
    }
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signOutAction() {
  if (!isSupabaseConfigured()) {
    redirect('/')
  }

  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}

export async function requestPasswordResetAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetRequestSchema.safeParse({ email: formData.get('email') })
  if (!parsed.success) {
    return fail('Enter a valid email address.', firstError(parsed.error.issues))
  }

  if (!isSupabaseConfigured()) {
    return fail(AUTH_NOT_CONFIGURED)
  }

  const supabase = await createClient()
  const origin = await getOrigin()

  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  })

  return {
    status: 'success',
    message: 'If that email belongs to an account, a reset link is on its way.',
  }
}

export async function updatePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = passwordSchema.safeParse(formData.get('password'))
  if (!password.success) {
    return fail('Choose a stronger password.', firstError(password.error.issues))
  }

  const confirm = formData.get('confirmPassword')
  if (typeof confirm !== 'string' || confirm !== password.data) {
    return fail('Passwords do not match.', { confirmPassword: 'Passwords do not match.' })
  }

  if (!isSupabaseConfigured()) {
    return fail(AUTH_NOT_CONFIGURED)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password: password.data })

  if (error) {
    return fail(error.message || 'Could not update the password.')
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) {
    return fail(AUTH_NOT_CONFIGURED)
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return fail('Your session expired. Sign in again.')
  }

  const parsed = profileSchema.safeParse({
    fullName: formData.get('fullName'),
    phone: formData.get('phone') ?? '',
    city: formData.get('city'),
  })

  if (!parsed.success) {
    return fail('Check the highlighted fields.', firstError(parsed.error.issues))
  }

  // RLS restricts this update to the caller's own profile row.
  const { error } = await supabase
    .from('user_profiles')
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || null,
      city: parsed.data.city,
    })
    .eq('id', user.id)

  if (error) {
    return fail('Could not save your profile. Try again.')
  }

  revalidatePath('/profile')
  revalidatePath('/dashboard')
  return { status: 'success', message: 'Profile updated.' }
}
