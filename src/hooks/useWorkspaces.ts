import { tasteExample } from '../article'
import { useEffect, useState } from 'react'

const isDraft = () => new URLSearchParams(location.search).get('new') === '1'

// Keep each editor and its undo stack alive in this tab. History only records
// the view, never the title, subject, body or selected sources.
export function useWorkspaces() {
  const [draft, setDraft] = useState(isDraft)
  const [example] = useState(() => draft && new URLSearchParams(location.search).get('example') === 'taste'
    ? tasteExample : undefined)
  const [visited, setVisited] = useState({ draft, sample: !draft })
  const [sampleId, setSampleId] = useState(0)
  const [draftId, setDraftId] = useState(0)
  const [confirm, setConfirm] = useState(false)

  function activate(next: boolean) {
    setConfirm(false)
    setVisited(views => ({ ...views, [next ? 'draft' : 'sample']: true }))
    setDraft(next)
  }
  useEffect(() => {
    function navigate() { activate(isDraft()) }
    window.addEventListener('popstate', navigate)
    return () => window.removeEventListener('popstate', navigate)
  }, [])

  function switchTo(next: boolean) {
    history.pushState(null, '', next ? '?new=1' : location.pathname)
    activate(next)
    window.scrollTo(0, 0)
  }
  return {
    draft, visited, draftId, sampleId, confirm,
    resetSample() { setSampleId(n => n + 1) },
    draftExample: draftId === 0 ? example : undefined,
    resetDraft() {
      if (example) history.replaceState(null, '', '?new=1')
      setDraftId(n => n + 1)
    },
    newTopic() { if (visited.draft) setConfirm(true); else switchTo(true) },
    replace() { setDraftId(n => n + 1); switchTo(true) },
    resume() { switchTo(true) },
    cancel() { setConfirm(false) },
    example() { switchTo(false) },
  }
}
