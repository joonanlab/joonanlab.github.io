'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useLang } from '@/contexts/LangContext'

/**
 * Opens the other language version when the reader uses the language switch on a note.
 * Arriving on a note never redirects: the address decides the language, so shared links
 * open what was shared and search engines can index both versions.
 */
export function NoteLangRedirect({
  noteLang,
  counterpartSlug,
}: {
  noteLang: 'en' | 'ko' | 'both'
  counterpartSlug: string | null
}) {
  const { lang, switchCount } = useLang()
  const router = useRouter()
  const countOnArrival = useRef(switchCount)

  useEffect(() => {
    if (!counterpartSlug || noteLang === 'both') return
    if (switchCount === countOnArrival.current || noteLang === lang) return
    router.replace(`/notes/${counterpartSlug}`)
  }, [lang, switchCount, noteLang, counterpartSlug, router])

  return null
}
