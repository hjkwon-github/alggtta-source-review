import { useCallback, useEffect, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import type { Source } from '../data'
import { applySources, getTarget, isTargetCurrent, type ReviewTarget } from '../plugin/document'
import type { study } from '../plugin/coffeeTaste'
import { highlightKey } from '../plugin/highlight'
import { useDeviceAI } from './useDeviceAI'
import { useResearch } from './useResearch'
import { useSubject } from './useSubject'
import { useComparison } from './useComparison'

export type Candidate = Pick<Source, 'domain' | 'title' | 'url' | 'week'> | typeof study
export const sourceId = (source: Candidate) => JSON.stringify([source.domain, source.url, 'year' in source ? source.year : source.week])

export type Filter = 'all' | Source['kind']

function showSection(id: string) {
  requestAnimationFrame(() => {
    const area = document.getElementById(id)
    if (matchMedia('(max-width: 900px)').matches) {
      area?.scrollIntoView({ block: 'start' })
    } else if (area && area.getBoundingClientRect().top < 0) {
      area.scrollIntoView({ block: 'start' })
    }
    area?.focus({ preventScroll: true })
  })
}

export function useReview(sample: boolean, initialTitle = '') {
  const [editor, setEditor] = useState<Editor | null>(null)
  const [open, setOpen] = useState(true)
  const [readOnly, setReadOnly] = useState(false)
  const [target, setTarget] = useState<ReviewTarget | null>(null)
  const [visited, setVisited] = useState<string[]>([])
  const [selected, setSelected] = useState<Candidate[]>([])
  const [preview, setPreview] = useState(false)
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [notice, setNotice] = useState('')

  const onReady = useCallback((instance: Editor) => {
    setEditor(instance)
    setTarget(getTarget(instance))
    instance.view.dom.setAttribute('aria-label', sample ? '샘플 문서 본문' : '문서 본문')
  }, [sample])

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const cursor = current && getTarget(current)
      const selection = current && !current.isDestroyed && current.state.selection
      // A heading can inform research, but only a paragraph can receive links.
      const heading = selection && selection.$from.sameParent(selection.$to) &&
        selection.$from.parent.type.name === 'heading' ? selection.$from.parent.textContent : ''
      return {
        stale: !!target && (!current || !isTargetCurrent(current, target)),
        editable: current?.isEditable,
        cursor: cursor?.pos,
        analysisPos: cursor?.pos ?? (selection && heading ? selection.$from.before() : undefined),
        paragraph: cursor?.text ?? heading,
        first: selection ? selection.$from.doc.firstChild?.textContent ?? '' : '',
        firstHeading: !!selection && selection.$from.doc.firstChild?.type.name === 'heading',
        size: current && !current.isDestroyed ? current.getText().trim().length : 0,
      }
    },
  })
  const device = useDeviceAI()
  const subject = useSubject({
    sample, initialTitle, paragraph: state?.paragraph ?? '',
    firstParagraph: state?.first ?? '', firstHeading: state?.firstHeading,
  })
  const { data, error, retry } = useComparison(open, subject.category)
  const research = useResearch(editor, data, state?.paragraph ?? '', state?.analysisPos, subject)
  const { follow } = research
  const onOpen = useCallback((instance: Editor) => {
    setTarget(target => target ?? getTarget(instance))
    follow()
    setOpen(true)
    setMessage('')
    setPreview(false)
  }, [follow])

  // A slash command belongs to the editing flow. Only the explicit panel
  // controls should move keyboard focus away from the editor.
  const onSlash = useCallback((instance: Editor) => {
    onOpen(instance)
    if (!instance.isDestroyed && !instance.view.hasFocus()) instance.view.focus()
  }, [onOpen])

  const stale = !!state?.stale
  const different = state?.cursor !== target?.pos
  const locked = readOnly || !state?.editable

  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    editor.view.dispatch(editor.state.tr.setMeta(highlightKey, open && !stale ? target : null))
  }, [editor, open, stale, target])

  // Follow typing for research. Pin an immutable target after the first
  // selection so a later edit cannot redirect a pending approval.
  useEffect(() => {
    if (editor && open && !selected.length && state && (stale || different)) {
      setTarget(getTarget(editor))
    }
  }, [editor, open, stale, different, selected.length, state?.cursor, state?.paragraph])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  const clearSelection = useCallback(() => {
    follow()
    setSelected([])
    setVisited([])
    setPreview(false)
    setFilter('all')
    setMessage('')
  }, [follow])

  useEffect(clearSelection, [clearSelection, subject.category])

  function close() {
    subject.cancel()
    clearSelection()
    setOpen(false)
    setTarget(null)
  }

  function retarget() {
    const next = editor && getTarget(editor)
    setTarget(next)
    setMessage(next ? '' : '본문 문단을 먼저 클릭해 주세요.')
    setPreview(false)
  }

  function toggle(source: Candidate) {
    const key = sourceId(source)
    if (locked || !visited.includes(key)) return
    setSelected(items => items.some(item => sourceId(item) === key)
      ? items.filter(item => sourceId(item) !== key) : [...items, source])
  }

  const chosen = selected.filter(s => visited.includes(sourceId(s)))
  const approved = chosen.map(source => 'year' in source
    ? { label: source.author, year: source.year, url: source.url }
    : { label: source.domain, week: source.week, url: source.url })
  const canApply = (!!data || chosen.every(s => 'year' in s)) && !subject.picking && !locked && !stale && !different && !!target && !!approved.length

  function apply() {
    if (!editor || !preview || !canApply || !target) return
    const result = applySources(editor, target, approved)
    if (result !== 'applied') {
      setMessage(result === 'stale' ? '문단을 다시 선택해 주세요.' : '링크를 반영할 수 없습니다. 문서 상태를 확인해 주세요.')
      setPreview(false)
      return
    }
    const paragraph = editor.view.nodeDOM(target.pos)
    clearSelection()
    setNotice(`출처 ${approved.length}개를 반영했습니다.`)
    if (paragraph instanceof HTMLElement) {
      requestAnimationFrame(() => paragraph.scrollIntoView({ block: 'center' }))
    }
  }

  return {
    editor, onReady, onOpen: onSlash, open, close, readOnly, locked, stale, target, retarget,
    size: state?.size ?? 0, different, research, device, subject,
    askDevice() {
      if (research.question && research.paragraphLength) device.review(research.question, state?.paragraph ?? '')
    },
    showSubjects() {
      subject.change()
      setOpen(true)
      showSection('review')
    },
    showResearch() {
      if (editor) onOpen(editor)
      showSection('review')
    },
    toggleReadOnly() { setPreview(false); setReadOnly(value => !value) },
    data, error, retry, filter, setFilter, message, notice,
    visited, selected, toggle,
    visit(source: Candidate) {
      const key = sourceId(source)
      setVisited(items => items.includes(key) ? items : [...items, key])
    },
    preview, setPreview, chosen, approved, canApply, apply,
  }
}

export type Review = ReturnType<typeof useReview>
