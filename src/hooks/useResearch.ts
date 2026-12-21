import type { Editor, EditorEvents } from '@tiptap/core'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Subject } from './useSubject'
import type { Comparison } from '../data'
import { useParagraphs } from './useParagraphs'
import { chartFinding } from '../plugin/finding'
import { chartIntent, resolveContext, type ContextMatch } from '../plugin/context'
import { TOPIC_LABELS, type Question, type Topic } from '../questions'

export type Chart = ContextMatch['chart']
export const chartLabels: Record<Chart, string> = {
  links: '인용 수', matrix: '교차 인용', mentions: '제품 비교', history: '주간 추이',
}

export const topicLabels = TOPIC_LABELS

function available(q: Question) {
  return {
    links: q.services.some(s => s.links !== null),
    matrix: q.sources.length > 0,
    mentions: q.mentions.length > 0,
    history: !!q.history?.series.some(row => row.values.filter(n => n !== null).length >= 2),
  }
}

// Switching categories reads a fixed snapshot. No text or search terms leave the editor.
export function useResearch(editor: Editor | null, data: Comparison | undefined, text: string, pos: number | undefined, subject: Subject) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const sourcesRef = useRef<HTMLDivElement>(null)
  const [panel, setPanel] = useState<'context' | 'answers' | 'weekly'>('context')
  const [manual, setManual] = useState<{
    scope: string, chart: Chart, service?: string, week?: number
  }>()
  const [picked, setPicked] = useState<Topic>()
  const { sample, title, hint, suggestions, reference } = subject
  const paragraphs = useParagraphs(editor, data?.questions, pos, subject)
  const entity = subject.category?.key.startsWith('products-') ? '제품' : '서비스'
  const labels = { ...chartLabels, mentions: entity + ' 비교' }
  const { automatic, options, basis } = useMemo(() => {
    const questions = data?.questions ?? []
    if (suggestions) return { automatic: null, options: [], basis: '관련 질문' }
    const resolved = resolveContext(text, questions)
    let automatic = resolved.match
    let basis = '문단'
    if (!sample && !automatic && !resolved.related.length) {
      const headline = resolveContext(title, questions).match
      const fallback = headline ?? resolveContext(hint, questions).match
      if (fallback) {
        automatic = { ...fallback, chart: chartIntent(text.toLowerCase()) ?? fallback.chart }
        basis = headline ? '제목' : '주제'
      }
    }
    const topics = sample || resolved.related.length ? resolved.related : questions.map(q => q.topic)
    const options = questions.filter(q => topics.includes(q.topic)).map(q => {
      const measured = q.services.filter(s => s.links !== null)
      return { topic: q.topic, title: q.question, services: q.services.length, measured: measured.length,
        links: measured.reduce((sum, s) => sum + (s.links ?? 0), 0) }
    })
    return { automatic, options, basis }
  }, [text, data, sample, title, hint, suggestions])
  const manualTopic = reference?.topic ?? (!automatic && picked && options.some(q => q.topic === picked) ? picked : undefined)
  const showingSuggestions = !!suggestions && !reference
  useEffect(() => {
    if (showingSuggestions) setPanel('context')
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [showingSuggestions, reference?.topic])
  const match: ContextMatch | null = manualTopic
    ? { topic: manualTopic, terms: [], chart: chartIntent((text || title).toLowerCase()) ?? (reference ? 'mentions' : 'links') }
    : automatic
  const maxLinks = Math.max(1, ...options.map(q => q.links))
  const summary = options.map(q => ({ ...q, percent: 100 * q.links / maxLinks }))
  const question = data?.questions?.find(q => q.topic === match?.topic)
  const choices = question ? available(question) : undefined
  const scope = [data?.category, pos, match?.topic, match?.chart].join('/')
  const follow = useCallback(() => {
    setPanel('context')
    setPicked(undefined)
    setManual(undefined)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [])
  // The weekly view is category-wide. A new paragraph or an edit should
  // bring its own chart into view. Moving the caret within a paragraph
  // leaves the chosen tab alone. AI answers already follow the paragraph.
  useEffect(() => {
    setPicked(undefined)
    setPanel(value => value === 'weekly' ? 'context' : value)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [pos])
  useEffect(() => {
    if (!editor) return
    function onEdit({ transaction }: EditorEvents['update']) {
      if (!editor?.isFocused || !editor.isEditable || !transaction.docChanged) return
      const { $from } = transaction.selection
      if (!$from.parent.isTextblock || $from.parent.textContent.startsWith('/')) return
      const before = transaction.before.resolve(transaction.mapping.invert().map($from.pos))
      if (before.parent.textContent === $from.parent.textContent) return
      setPanel(value => value === 'weekly' ? 'context' : value)
      setManual(undefined)
      if (scrollRef.current) scrollRef.current.scrollTop = 0
    }
    editor.on('update', onEdit)
    return () => { editor.off('update', onEdit) }
  }, [editor])
  useEffect(() => {
    if (sample || automatic) setPicked(undefined)
  }, [pos, text, sample, automatic])
  useEffect(() => {
    setPicked(undefined)
    setPanel(value => value === 'weekly' ? 'context' : value)
  }, [title, hint])
  // Leaving a paragraph also clears temporary service and week filters.
  useEffect(() => setManual(undefined), [scope])
  const recommended = match?.chart
  const active = manual?.scope === scope ? manual : undefined
  const override = active?.chart
  const chart = override && choices?.[override] ? override
    : recommended && choices?.[recommended] ? recommended : 'links'
  const service = active?.service
  const finding = question && (chartFinding(question, chart, active?.week, service) ??
    (chart === 'history' && active?.week !== undefined ? {
      label: question.history?.weeks[active.week] ?? '선택 주',
      detail: '직전 주와 비교할 수 있는 자료가 없습니다.',
      value: '비교 불가',
    } : null))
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
    paragraphs, finding, sources, sourcesRef, scrollRef, comparable, sharedProducts, showSources,
    summary, basis, entity, labels, manualTopic, showingSuggestions,
    pickTopic(topic?: Topic) {
      if (suggestions) subject.selectReference(topic)
      else setPicked(topic)
    },
    paragraphLength: text.trim().length,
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
    follow,
  }
}
