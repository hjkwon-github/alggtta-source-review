import type { Editor } from '@tiptap/core'
import { ArrowUturnLeftIcon, ArrowUturnRightIcon, ChatBubbleBottomCenterTextIcon, ListBulletIcon } from '@heroicons/react/24/outline'
import { useToolbarState } from '../hooks/useToolbarState'

export function Toolbar({ editor, locked }: { editor: Editor, locked: boolean }) {
  const tools = useToolbarState(editor)
  const actions = [
    ['undo', '실행 취소', <ArrowUturnLeftIcon />],
    ['redo', '다시 실행', <ArrowUturnRightIcon />],
    ['heading', '소제목', <b>H₂</b>],
    ['bold', '굵게', <b>B</b>],
    ['italic', '기울임꼴', <i>I</i>],
    ['underline', '밑줄', <u>U</u>],
    ['strike', '취소선', <s>S</s>],
    ['bulletList', '글머리 기호', <ListBulletIcon />],
    ['blockquote', '인용문', <ChatBubbleBottomCenterTextIcon />],
  ] as const
  return <div className="tools flex items-center" role="group" aria-label="서식">
    {actions.map(([key, label, icon]) => {
      const history = key === 'undo' || key === 'redo'
      return <button key={key} title={label} aria-label={label} type="button"
        className="ue-btn ue-btn-ghost ue-btn-sm ue-btn-square"
        onMouseDown={event => event.preventDefault()} onClick={tools[key]}
        aria-pressed={history ? undefined : tools.state[key]}
        disabled={locked || (history && !tools.state[key])}>{icon}</button>
    })}
  </div>
}
