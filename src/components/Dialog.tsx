import { useEffect, useRef, type ReactNode } from 'react'
import { XMarkIcon } from '@heroicons/react/24/outline'

export function Dialog({ title, close, children }: { title: string, close: () => void, children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="ue-modal" onCancel={close} aria-label={title}>
    <div className="ue-modal-box">
      <div className="flex items-center justify-between">
        <h2>{title}</h2>
        <button aria-label="닫기" className="ue-btn ue-btn-ghost ue-btn-square ue-btn-sm" onClick={close}><XMarkIcon /></button>
      </div>
      {children}
    </div>
    <form method="dialog" className="ue-modal-backdrop"><button onClick={close}>닫기</button></form>
  </dialog>
}
