import { useEffect, useMemo, useRef, useState } from 'react'
import type { Comparison } from '../data'
import { matchContext, type ContextMatch } from '../plugin/context'
import type { Question } from '../questions'

export type Chart = ContextMatch['chart']
export const chartLabels: Record<Chart, string> = {
  links: '인용 수', matrix: '교차 인용', mentions: '제품 비교', history: '주간 추이',
}

function available(q: Question) {
  return {
    links: q.services.some(s => s.links !== null),
    matrix: q.sources.length > 0,
    mentions: q.mentions.length > 0,
    history: !!q.history?.series.some(row => row.values.filter(n => n !== null).length >= 2),
  }
}

// No document or derived search terms are sent to the server. Even changing
// the active question only reads the snapshot already in memory.
export function useResearch(data: Comparison | undefined, text: string, pos: number | undefined) {
  const sourcesRef = useRef<HTMLDivElement>(null)
  const [panel, setPanel] = useState<'context' | 'answers' | 'weekly'>('context')
  const [manual, setManual] = useState<{
    scope: string, chart: Chart, service?: string, week?: number
  }>()
  const match = useMemo(() => matchContext(text, data?.questions ?? []), [text, data])
  const question = data?.questions?.find(q => q.topic === match?.topic)
  const choices = question ? available(question) : undefined
  const scope = [pos, match?.topic, match?.chart].join('/')
  // Leaving a paragraph also clears temporary service and week filters.
  useEffect(() => setManual(undefined), [scope])
  const recommended = match?.chart
  const active = manual?.scope === scope ? manual : undefined
  const override = active?.chart
  const chart = override && choices?.[override] ? override
    : recommended && choices?.[recommended] ? recommended : 'links'
  const service = active?.service
  const sources = question?.sources.filter(s => !service || s.models.includes(service)) ?? []
  const comparable = question?.services.filter(s => s.products !== undefined) ?? []
  const groups = new Map<string, string[]>()
  for (const s of comparable) {
    for (const product of s.products ?? []) {
      groups.set(product, [...(groups.get(product) ?? []), s.name])
    }
  }
  const sharedProducts = [...groups].filter(([, names]) => names.length > 1)
    .sort((a, b) => b[1].length - a[1].length).slice(0, 3)
  function showSources() {
    const section = sourcesRef.current
    if (!section) return
    section.scrollIntoView({ block: 'nearest' })
    // When the list is taller than the panel, align its top within the panel.
    const scroll = section.parentElement
    if (scroll) scroll.scrollTop += section.getBoundingClientRect().top - scroll.getBoundingClientRect().top
    section.focus({ preventScroll: true })
  }
  return {
    sources, sourcesRef, comparable, sharedProducts, showSources,
    viewService(name: string) {
      setManual({ scope, chart: 'links', service: name })
      setPanel('context')
      requestAnimationFrame(showSources)
    },
    panel, setPanel, question, match, chart, choices, recommended, scope,
    service, week: active?.week,
    focusService: (name: string) => setManual({ scope, chart, service: name === active?.service ? undefined : name }),
    focusWeek: (week: number) => setManual({ scope, chart, week }),
    chooseChart: (chart: Chart) => setManual({ scope, chart }),
    follow: () => { setPanel('context'); setManual(undefined) },
  }
}
