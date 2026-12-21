import { useCallback, useEffect, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import type { Source } from '../data'
import { applySources, getTarget, isTargetCurrent, type ReviewTarget } from '../plugin/document'
import { highlightKey } from '../plugin/highlight'
import { useComparison } from './useComparison'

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

export function useReview() {
  const [editor, setEditor] = useState<Editor | null>(null)
  const [open, setOpen] = useState(true)
  const [readOnly, setReadOnly] = useState(false)
  const [target, setTarget] = useState<ReviewTarget | null>(null)
  const [visited, setVisited] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [preview, setPreview] = useState(false)
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [notice, setNotice] = useState('')
  const { data, error, retry } = useComparison(open)

  const onReady = useCallback((instance: Editor) => {
    setEditor(instance)
    setTarget(getTarget(instance))
    instance.view.dom.setAttribute('aria-label', '샘플 문서 본문')
  }, [])

  const onOpen = useCallback((instance: Editor) => {
    setTarget(getTarget(instance))
    setOpen(true)
    setMessage('')
    setPreview(false)
    showSection('review')
  }, [])

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      stale: !!target && (!current || !isTargetCurrent(current, target)),
      editable: current?.isEditable,
      cursor: current ? getTarget(current)?.pos : undefined,
      size: current && !current.isDestroyed ? current.getText().trim().length : 0,
    }),
  })
  const stale = !!state?.stale
  const locked = readOnly || !state?.editable

  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    editor.view.dispatch(editor.state.tr.setMeta(highlightKey, open && !stale ? target : null))
  }, [editor, open, stale, target])

  // Follow the cursor until a reviewer starts choosing sources. Never silently
  // replace a paragraph that was edited while the panel was open.
  useEffect(() => {
    if (editor && open && !stale && !selected.length && state &&
        state.cursor !== target?.pos) setTarget(getTarget(editor))
  }, [editor, open, stale, selected.length, state?.cursor, target?.pos])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  function close() {
    setOpen(false)
    setSelected([])
    setVisited([])
    setPreview(false)
    setFilter('all')
    setMessage('')
  }

  function retarget() {
    const next = editor && getTarget(editor)
    setTarget(next)
    setMessage(next ? '' : '본문 문단을 먼저 클릭해 주세요.')
    setPreview(false)
  }

  function toggle(domain: string) {
    if (locked || !visited.includes(domain)) return
    setSelected(items => items.includes(domain) ? items.filter(item => item !== domain) : [...items, domain])
  }

  const chosen = data?.sources.filter(s => selected.includes(s.domain) && visited.includes(s.domain)) ?? []
  const approved = chosen.map(({ domain: label, week, url }) => ({ label, week, url }))
  const canApply = !locked && !stale && !!target && !!approved.length

  function apply() {
    if (!editor || !preview || !canApply || !target) return
    const result = applySources(editor, target, approved)
    if (result !== 'applied') {
      setMessage(result === 'stale' ? '문단을 다시 선택해 주세요.' : '링크를 반영할 수 없습니다. 문서 상태를 확인해 주세요.')
      setPreview(false)
      return
    }
    const paragraph = editor.view.nodeDOM(target.pos)
    close()
    setNotice(`출처 ${approved.length}개를 반영했습니다.`)
    if (paragraph instanceof HTMLElement) {
      requestAnimationFrame(() => paragraph.scrollIntoView({ block: 'center' }))
    }
  }

  return {
    editor, onReady, onOpen, open, close, readOnly, locked, stale, target, retarget,
    size: state?.size ?? 0, different: state?.cursor !== target?.pos,
    toggleReadOnly() { setPreview(false); setReadOnly(value => !value) },
    data, error, retry, filter, setFilter, message, notice,
    visited, selected, toggle,
    visit(domain: string) {
      setVisited(items => items.includes(domain) ? items : [...items, domain])
    },
    preview, setPreview, chosen, approved, canApply, apply,
  }
}

export type Review = ReturnType<typeof useReview>
