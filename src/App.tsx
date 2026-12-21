import { lazy, Suspense, useState } from 'react'
import { ArrowDownIcon, ChartBarIcon, ArrowPathIcon, ArrowTopRightOnSquareIcon, BookOpenIcon, CheckCircleIcon, ClipboardDocumentCheckIcon,
  CodeBracketIcon, DocumentTextIcon, EyeIcon, LockClosedIcon, PencilSquareIcon, PlayCircleIcon } from '@heroicons/react/24/outline'
import { DeviceDialog } from './components/DeviceDialog'
import { Dialog } from './components/Dialog'
import { Toolbar } from './components/Toolbar'
import { ReviewPanel } from './components/ReviewPanel'
import { topicLabels } from './hooks/useResearch'
import { useReview } from './hooks/useReview'

const sample = new URLSearchParams(location.search).get('sample') === 'coffee'
const sandbox = import.meta.env.VITE_SANDBOX === 'true'
const Host = sandbox ? lazy(() => import('./components/SandboxHost')) : lazy(() => import('./components/AlggttaHost'))

function Help({ close }: { close: () => void }) {
  return <Dialog title="출처 검수 사용법" close={close}>
    <ol>
      <li>빈 문서에서 주제를 선택하거나 제목과 본문을 작성하세요. ‘노트북 추천’을 입력하면 관련 질문이 나타납니다. 직접 선택한 주제는 ‘주제 변경’에서 바꿀 수 있습니다.</li>
      <li>본문에서 링크를 달 문단을 누르세요. 새 줄에서 <b>/출처검수</b>를 입력하고 Enter를 누르면 바로 위 문단이 선택됩니다.</li>
      <li><b>문단 분석</b>은 현재 문단의 표현을 이 브라우저에서 찾아 연결된 GenRank 질문과 대조합니다. 새 줄에 ‘게이밍 노트북 인용 수’를 입력한 뒤 ‘추이’를 덧붙여 보세요.</li>
      <li>막대나 교차표의 AI 이름을 누르면 관련 사이트만 남습니다. 추이에서 날짜를 누르면 그 주의 수치가 나옵니다. 아래 원문은 질문에 표시된 측정 주 기준입니다.</li>
      <li><b>AI 답변</b>은 GenRank가 측정한 서비스별 제품과 인용 수를 비교합니다. 기기 내 AI로 검수할 문장을 고르면 주제별 확인 질문이 나옵니다. 모델을 다운로드하기 전에 확인을 받습니다.</li>
      <li><b>주간 출처 변화</b>에서는 두 주의 출처를 비교합니다. ‘—’는 해당 주의 비교 목록 밖이라는 뜻입니다.</li>
      <li><b>원문</b>을 열고 내 글의 근거로 쓸 수 있는지 확인한 뒤 체크하세요. 편집자가 직접 내용을 판단해야 합니다.</li>
      <li>미리보기에서 링크와 측정 주를 확인하고 승인하세요. 실행 취소로 한 번에 되돌릴 수 있습니다.</li>
    </ol>
    <p>{sandbox ? '이 공개 체험판은 Tiptap에서 같은 검수 로직을 실행합니다. alggtta-ed 플러그인의 동작은 시연 영상에서 볼 수 있습니다.' : '이 문서는 alggtta-ed 8.1.0의 출처 검수 플러그인을 사용합니다.'}</p>
    <p>문서 본문은 브라우저에만 남으며 새로고침하면 초기화됩니다.</p>
    <div className="ue-modal-action"><button className="ue-btn ue-btn-primary" onClick={close}>확인</button></div>
  </Dialog>
}

function Workspace({ reset }: { reset: () => void }) {
  const review = useReview(sample)
  const resetLabel = sample ? '샘플 복원' : '새 문서'
  const { subject } = review
  const [confirmReset, setConfirmReset] = useState(false)
  const { editor, readOnly, locked, onReady, onOpen, research } = review
  const { question, chart } = research
  const liveLabel = subject.picking ? '주제 선택' : !subject.category ? '자유 주제'
    : review.error ? '자료 확인 필요' : !review.data ? '자료 확인 중' : question ? topicLabels[question.topic] + ' · ' + research.labels[chart]
    : research.summary.length ? '관련 질문 ' + research.summary.length + '개'
    : research.paragraphLength ? '일치하는 질문 없음' : '문단을 입력하세요'
  return <main className="wrap">
    <div className="workspace-bar flex items-center justify-between gap-3">
      <div className="doc-name flex items-center gap-2"><DocumentTextIcon />{sample ? '샘플 문서' : '새 문서'}
        <span className="ue-badge ue-badge-sm">{sandbox ? 'Tiptap 체험판' : 'alggtta-ed 8.1.0'}</span>
        {review.open && research.panel === 'context' &&
          <span className="switch-hint">입력한 문단에 맞춰 차트가 바뀝니다.</span>}
      </div>
      <div className="actions flex items-center gap-2">
        <button className="ue-btn ue-btn-ghost ue-btn-sm" data-testid="readonly" onClick={review.toggleReadOnly} aria-pressed={readOnly}>
          {readOnly ? <><PencilSquareIcon />편집하기</> : <><EyeIcon />읽기 전용</>}
        </button>
        <button className="ue-btn ue-btn-ghost ue-btn-sm" aria-label={resetLabel} title={resetLabel}
          onClick={() => setConfirmReset(true)} disabled={locked}><ArrowPathIcon /><span>{resetLabel}</span></button>
        <button data-testid="open-review" className="ue-btn ue-btn-sm ue-btn-primary" disabled={!editor}
          onClick={review.showResearch}><span>/</span> 출처검수</button>
      </div>
    </div>
    <div className={review.open ? 'workspace' : 'workspace single'}>
      <section id="document" className={sample ? 'ue-card paper' : 'ue-card paper draft'} aria-label={sample ? '샘플 문서' : '새 문서'}>
        <div className="paper-bar flex items-center justify-between">
          {editor && !editor.isDestroyed && <Toolbar editor={editor} locked={locked} />}
          <span className="length">{review.size.toLocaleString()}자</span>
        </div>
        <button className="jump-to-chart" data-collapsed={!review.open} disabled={!editor} onClick={review.showResearch}>
          <ChartBarIcon />문단 분석
          <span>{liveLabel}</span>
          <ArrowDownIcon />
        </button>
        <div className="article">
          {sample ? <header className="article-title flex items-center justify-between">
            <div>
              <span className="kicker">홈카페 가이드</span>
              <h1>우리 집에 맞는<br />커피머신 고르는 법</h1>
            </div>
            <img src="./coffee.png" alt="" width="200" height="133" />
          </header> : <header className="draft-head">
            <button className="subject-tag" onClick={review.showSubjects} aria-label="작성 주제 선택">
              <span className="truncate">{subject.label ?? '주제 선택'}</span>
              <PencilSquareIcon />
            </button>
            <textarea aria-label="문서 제목" placeholder="제목을 입력하세요" rows={1}
              value={subject.title} readOnly={readOnly} onChange={event => subject.setTitle(event.target.value.replace(/[\r\n]+/g, ' '))}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                  event.preventDefault()
                  editor?.commands.focus('start')
                }
              }} />
          </header>}
          <div className="editor">
            {sandbox && !sample && editor && !review.size && !readOnly && <div className="start-writing">본문을 입력하거나 /출처검수를 실행하세요.</div>}
            <Suspense fallback={<p>편집기를 준비하고 있습니다…</p>}>
              <Host blank={!sample} onAIRequestV2={review.device.onAIRequestV2} onReady={onReady} onOpen={onOpen} readOnly={readOnly} />
            </Suspense>
          </div>
        </div>
        <div className="paper-footer flex items-center gap-2">
          <LockClosedIcon />본문은 이 브라우저에서만 편집하며 새로고침하면 초기화됩니다.
        </div>
      </section>
      {review.open && <ReviewPanel review={review} />}
    </div>
    <DeviceDialog review={review} />
    {review.notice && <div className="notice flex items-center gap-2" role="status"><CheckCircleIcon />{review.notice}</div>}
    {confirmReset && <Dialog title={sample ? '샘플 문서를 복원할까요?' : '새 문서를 시작할까요?'} close={() => setConfirmReset(false)}>
      <p>편집한 내용과 추가한 출처, 실행 취소 기록이 사라집니다.</p>
      <div className="ue-modal-action">
        <button className="ue-btn" onClick={() => setConfirmReset(false)}>취소</button>
        <button className="ue-btn ue-btn-primary" onClick={reset}>{sample ? '복원' : '새 문서 시작'}</button>
      </div>
    </Dialog>}
  </main>
}

export default function App() {
  const [help, setHelp] = useState(false)
  const [instance, setInstance] = useState(0)
  return <>
    <header className="topbar">
      <div className="wrap flex items-center justify-between">
        <div className="brand flex items-center gap-3">
          <span className="logo"><ClipboardDocumentCheckIcon /></span>
          출처 검수<small>alggtta-ed 플러그인</small>
        </div>
        <nav className="flex items-center gap-2">
          {sample && <a className="ue-btn ue-btn-sm ue-btn-ghost" aria-label="빈 문서에서 시작" href="./" target="_blank" rel="noreferrer">
            <PencilSquareIcon /><span>빈 문서에서 시작</span>
          </a>}
          <button className="ue-btn ue-btn-ghost ue-btn-sm" aria-label="사용 방법" onClick={() => setHelp(true)}>
            <BookOpenIcon /><span>사용 방법</span>
          </button>
          <a className="ue-btn ue-btn-ghost ue-btn-sm" aria-label="시연 영상" href="./video.html" target="_blank" rel="noreferrer">
            <PlayCircleIcon /><span>시연 영상</span>
          </a>
          <a className="ue-btn ue-btn-sm repo" aria-label="GitHub" href="https://github.com/hjkwon-github/alggtta-source-review" target="_blank" rel="noreferrer">
            <CodeBracketIcon /><span>GitHub</span><ArrowTopRightOnSquareIcon />
          </a>
        </nav>
      </div>
    </header>
    <Workspace key={instance} reset={() => setInstance(i => i + 1)} />
    {help && <Help close={() => setHelp(false)} />}
  </>
}
