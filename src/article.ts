import type { Editor } from '@tiptap/core'

export const article = `
<p>전자동, 드립, 반자동 커피머신 중 어떤 방식이 우리 집에 맞을까요? 아침에 몇 잔을 내리는지, 세척과 맛 조절에 얼마나 시간을 쓸 수 있는지부터 생각해 보세요.</p>
<h2>매일 아침 간편하게, 전자동 머신</h2>
<p>버튼 한 번으로 원두를 갈고 커피를 내릴 수 있습니다. 자동 세척 기능이 있다면 어디까지 씻어 주는지, 추출기와 우유통은 따로 분리할 수 있는지 확인하세요.</p>
<h2>여럿이 함께 마신다면, 드립 머신</h2>
<p>여러 잔을 한 번에 내리기 좋습니다. 주전자 용량과 보온 방식, 종이 필터를 구하기 쉬운지를 비교해 보세요.</p>
<h2>직접 맛을 조절하는 재미, 반자동 머신</h2>
<p>반자동 머신은 원두의 분쇄도와 양, 추출 시간을 바꿔 가며 취향에 맞는 맛을 찾을 수 있습니다. 그라인더를 둘 자리와 예산도 함께 고려하세요.</p>
<p></p>`

// Only this bundled example may prefill a draft, never text from a URL.
export const tasteExample = {
  title: '드립커피와 머신커피 산미 차이',
  content: '<p>드립커피와 에스프레소의 맛 차이는</p>',
}

export interface HostProps {
  content: string
  blank: boolean
  onReady: (editor: Editor) => void
  onOpen: (editor: Editor) => void
  readOnly: boolean
  onAIRequestV2: import('@alggtta/editor/ai').OnAIRequestV2
}
