import { useMemo } from 'react'
import { AlggttaEditor } from '@alggtta/editor'
import '@alggtta/editor/styles.css'
import { createAIPlugin } from '@alggtta/editor/ai'
import { article, type HostProps } from '../article'
import { createSourceReviewPlugin } from '../plugin'
import { reviewHighlight } from '../plugin/highlight'

export default function AlggttaHost({ blank, onReady, onOpen, readOnly, onAIRequestV2 }: HostProps) {
  const config = useMemo(() => ({
    plugins: [createSourceReviewPlugin(onOpen), createAIPlugin({ includeSkeleton: false })],
    customExtensions: [reviewHighlight],
    link: { openOnClick: false, autolink: false },
  }), [onOpen])
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  return <AlggttaEditor variant="bare" theme="light" locale="ko"
    token={import.meta.env.VITE_ALGGTTA_TOKEN || (local ? 'tok_dev' : '')}
    licenseFallback={<p role="alert">이 주소에서 에디터 라이선스를 확인할 수 없습니다.</p>}
    onCreate={onReady} onAIRequestV2={onAIRequestV2} extensionConfig={config} content={blank ? '<p></p>' : article}
    placeholder={blank ? '본문을 입력하거나 /출처검수를 실행하세요.' : '새 문단에서 /출처검수를 입력하세요'} editable={!readOnly} />
}
