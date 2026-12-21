import { useMemo } from 'react'
import { AlggttaEditor } from '@alggtta/editor'
import '@alggtta/editor/styles.css'
import { article, type HostProps } from '../article'
import { createSourceReviewPlugin } from '../plugin'
import { reviewHighlight } from '../plugin/highlight'

export default function AlggttaHost({ onReady, onOpen, readOnly }: HostProps) {
  const config = useMemo(() => ({
    plugins: [createSourceReviewPlugin(onOpen)],
    customExtensions: [reviewHighlight],
    link: { openOnClick: false, autolink: false },
  }), [onOpen])
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  return <AlggttaEditor variant="bare" theme="light" locale="ko"
    token={import.meta.env.VITE_ALGGTTA_TOKEN || (local ? 'tok_dev' : '')}
    licenseFallback={<p role="alert">이 주소에서 에디터 라이선스를 확인할 수 없습니다.</p>}
    onCreate={onReady} extensionConfig={config} content={article}
    placeholder="새 문단에서 /출처검수를 입력하세요" editable={!readOnly} />
}
