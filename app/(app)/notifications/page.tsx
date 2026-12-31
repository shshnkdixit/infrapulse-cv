import type { Metadata } from 'next'
import Link from 'next/link'
import { Bell, Check, CheckCheck, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState, PageHeader } from '@/components/layout-kit'
import { requireUser } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  markAllNotificationsReadFormAction,
  markNotificationReadFormAction,
} from '@/lib/actions/account'
import { formatDateTime, timeAgo } from '@/lib/domain'
import type { AppNotification } from '@/lib/types'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Notifications',
  description: 'Updates on your road damage complaints in Kanpur.',
}

export default async function NotificationsPage() {
  const session = await requireUser('/notifications')
  const admin = createAdminClient()

  const { data } = await admin
    .from('notifications')
    .select('id, user_id, report_id, title, body, read_at, created_at')
    .eq('user_id', session.id)
    .order('created_at', { ascending: false })
    .limit(80)

  const notifications = (data ?? []) as AppNotification[]
  const unread = notifications.filter((item) => !item.read_at).length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Status changes, authority assignments and repair confirmations for your complaints."
        actions={
          unread > 0 ? (
            <form action={markAllNotificationsReadFormAction}>
              <Button type="submit" variant="outline" className="h-10 rounded-lg px-4 text-sm font-semibold">
                <CheckCheck className="size-4" aria-hidden="true" />
                Mark all read
              </Button>
            </form>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="When a reviewer verifies your report or an authority picks it up, the update will appear here."
          action={
            <Button asChild className="h-10 rounded-lg px-4 text-sm font-semibold">
              <Link href="/complaints">View my complaints</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {notifications.map((item) => {
            const isUnread = !item.read_at
            return (
              <li
                key={item.id}
                className={cn(
                  'flex items-start gap-3 rounded-xl border bg-card p-4 shadow-[0_1px_2px_rgba(16,27,45,0.04)]',
                  isUnread ? 'border-brand/35' : 'border-border',
                )}
              >
                <span
                  className={cn(
                    'mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg',
                    isUnread ? 'bg-brand/10 text-brand' : 'bg-muted text-muted-foreground',
                  )}
                  aria-hidden="true"
                >
                  <Bell className="size-4" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    {isUnread && (
                      <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">
                        New
                      </span>
                    )}
                  </div>
                  {item.body && (
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span title={formatDateTime(item.created_at)}>{timeAgo(item.created_at)}</span>
                    {item.report_id && (
                      <Link
                        href={`/complaints/${item.report_id}`}
                        className="inline-flex items-center gap-0.5 font-semibold text-brand hover:underline"
                      >
                        View complaint
                        <ChevronRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>

                {isUnread && (
                  <form action={markNotificationReadFormAction.bind(null, item.id)}>
                    <button
                      type="submit"
                      aria-label={`Mark "${item.title}" as read`}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-brand/40 hover:text-brand"
                    >
                      <Check className="size-4" aria-hidden="true" />
                    </button>
                  </form>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
