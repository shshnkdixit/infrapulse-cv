'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { fail, type FormState } from '@/lib/forms'

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireUser('/profile')

  const fullName = String(formData.get('full_name') ?? '').trim()
  const phone = String(formData.get('phone') ?? '').trim()

  if (fullName.length < 2 || fullName.length > 80) {
    return fail('Enter your full name (2 to 80 characters).', {
      full_name: 'Enter your full name (2 to 80 characters).',
    })
  }

  if (phone && !/^[+]?[0-9\s-]{8,16}$/.test(phone)) {
    return fail('Enter a valid phone number, or leave it blank.', {
      phone: 'Enter a valid phone number, or leave it blank.',
    })
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('user_profiles')
    .update({ full_name: fullName, phone: phone || null })
    .eq('id', session.id)

  if (error) {
    console.log('[v0] profile update failed:', error.message)
    return fail('Could not save your profile. Try again.')
  }

  revalidatePath('/profile')
  revalidatePath('/dashboard')
  return { status: 'success', message: 'Profile updated.' }
}

export async function markNotificationReadAction(notificationId: string): Promise<FormState> {
  const session = await requireUser('/notifications')
  const admin = createAdminClient()

  const { error } = await admin
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('user_id', session.id)
    .is('read_at', null)

  if (error) return fail('Could not update the notification. Try again.')

  revalidatePath('/notifications')
  revalidatePath('/dashboard')
  return { status: 'success' }
}

export async function markAllNotificationsReadAction(): Promise<FormState> {
  const session = await requireUser('/notifications')
  const admin = createAdminClient()

  const { error } = await admin
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', session.id)
    .is('read_at', null)

  if (error) return fail('Could not update your notifications. Try again.')

  revalidatePath('/notifications')
  revalidatePath('/dashboard')
  return { status: 'success' }
}

/** Form-action wrappers for the notifications page, which posts plain forms. */
export async function markNotificationReadFormAction(notificationId: string): Promise<void> {
  await markNotificationReadAction(notificationId)
}

export async function markAllNotificationsReadFormAction(): Promise<void> {
  await markAllNotificationsReadAction()
}
