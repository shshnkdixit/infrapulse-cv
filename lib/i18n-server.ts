import 'server-only'
import { cookies } from 'next/headers'
import { dictionary, isLocale, LOCALE_COOKIE, type Dictionary, type Locale } from '@/lib/i18n'

export async function getLocale(): Promise<Locale> {
  const store = await cookies()
  const value = store.get(LOCALE_COOKIE)?.value
  return isLocale(value) ? value : 'en'
}

export async function getDictionary(): Promise<{ locale: Locale; dict: Dictionary }> {
  const locale = await getLocale()
  return { locale, dict: dictionary(locale) }
}
