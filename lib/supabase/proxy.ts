import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'

const PROTECTED_PREFIXES = [
  '/admin',
  '/dashboard',
  '/report',
  '/complaints',
  '/notifications',
  '/profile',
]

const AUTH_PAGES = ['/login', '/signup', '/forgot-password']

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

function redirectToLogin(request: NextRequest, response: NextResponse) {
  const { pathname, search } = request.nextUrl
  const url = request.nextUrl.clone()
  url.pathname = '/login'
  url.search = `?next=${encodeURIComponent(pathname + search)}`
  return withCookies(NextResponse.redirect(url), response)
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })
  const { pathname } = request.nextUrl

  // Without Supabase credentials no session can be verified: keep public pages
  // rendering and fail closed on anything that requires an account.
  if (!isSupabaseConfigured()) {
    return matches(pathname, PROTECTED_PREFIXES)
      ? redirectToLogin(request, supabaseResponse)
      : supabaseResponse
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { secure: process.env.NODE_ENV === 'production' },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  let user: { id: string } | null = null
  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()
    user = authUser
  } catch (error) {
    console.error('[v0] Supabase session check failed:', error)
  }

  if (!user && matches(pathname, PROTECTED_PREFIXES)) {
    return redirectToLogin(request, supabaseResponse)
  }

  if (user && matches(pathname, AUTH_PAGES)) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    url.search = ''
    return withCookies(NextResponse.redirect(url), supabaseResponse)
  }

  return supabaseResponse
}

function withCookies(target: NextResponse, source: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie))
  return target
}
