import { useLayoutEffect, useMemo, useRef } from 'react'
import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import { COFFEE, TOPIC_LABELS, type Question } from '../questions'
import { tasteMatch } from '../plugin/coffeeTaste'
import { resolveContext } from '../plugin/context'
import { detectCategory } from '../plugin/subjects'
import type { Subject } from './useSubject'

// Build shortcuts from the live document. Immutable nodes keep their analysis
// through edits to other paragraphs, but offsets always come from the current doc.
export function useParagraphs(editor: Editor | null, questions: Question[] | undefined,
  pos: number | undefined, subject: Subject) {
  const doc = editor && !editor.isDestroyed ? editor.state.doc : undefined
  const { automatic, category, sample, tasteTitle, hint } = subject
  const labels = useMemo(() => new WeakMap<Node, string>(), [questions, automatic, category, tasteTitle, hint])
  const items = useMemo(() => {
    const rows: { pos: number, text: string, label: string }[] = []
    if (!doc || !questions?.length) return rows
    doc.descendants((node, start) => {
      if (!node.isTextblock) return
      const text = node.textContent.trim()
      if (node.type.name === 'paragraph' && text) {
        let label = labels.get(node)
        if (!label) {
          const other = automatic && detectCategory(text)
          const taste = category === COFFEE && tasteMatch(text, tasteTitle, hint)
          const { match, related } = resolveContext(text, questions)
          label = other && other !== category ? other.title
            : taste ? (taste.profile ? '맛' : taste.focus) + ' 비교'
            : match?.topic === 'espresso' && text.includes('반자동') ? '반자동'
            : match ? TOPIC_LABELS[match.topic]
            : related.length > 1 ? (sample ? '방식 비교' : '비교') : '본문'
          labels.set(node, label)
        }
        rows.push({ pos: start, text, label })
      }
      return false
    })
    return rows
  }, [doc, questions, labels, automatic, category, sample, tasteTitle, hint])

  function moveTo(start: number) {
    if (!editor || editor.isDestroyed || doc !== editor.state.doc) return
    editor.commands.setTextSelection(start + 1)
    if (matchMedia('(min-width: 901px)').matches) {
      const element = editor.view.nodeDOM(start)
      if (element instanceof HTMLElement) element.scrollIntoView({ block: 'nearest' })
    }
  }

  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const list = ref.current
    const current = list?.querySelector('[aria-pressed="true"]')
    if (!list || !current) return
    // Scroll only the strip. Moving the page would interrupt editing on mobile.
    const { left, right } = current.getBoundingClientRect()
    const bounds = list.getBoundingClientRect()
    if (right > bounds.right) list.scrollLeft += right - bounds.right
    else if (left < bounds.left) list.scrollLeft -= bounds.left - left
  }, [items, pos])

  return { ref, items, current: pos, moveTo }
}
