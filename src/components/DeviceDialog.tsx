import { ArrowTopRightOnSquareIcon, CpuChipIcon, SparklesIcon } from '@heroicons/react/24/outline'
import type { Review } from '../hooks/useReview'
import { Dialog } from './Dialog'

export function DeviceDialog({ review }: { review: Review }) {
  const { status, progress, close, start, result, isEditor } = review.device
  if (!status) return null
  return <Dialog title={isEditor ? '에디터 AI' : 'AI 검수 질문'} close={close}>
    <div className="device-dialog">
      <div className="device-label"><CpuChipIcon />기기 내 생성 · Qwen3 0.6B</div>
      {status === 'checking' && <p role="status">이 기기에서 모델을 실행할 수 있는지 확인 중입니다.</p>}
      {status === 'confirm' && <>
        <p>처음 실행할 때 약 350MB의 모델과 실행 도구를 다운로드합니다. 이 브라우저에 저장해 다음 실행에 사용합니다.</p>
        <p>{isEditor ? '선택한 글과 요청(선택이 없으면 현재 문단 또는 요약할 문서 전체)' : '현재 문단의 앞 600자'}만 이 브라우저에서 처리합니다. 문서와 요청은 서버로 전송하지 않습니다.</p>
        <p>{isEditor ? '직접 입력한 요청은 이 기기의 에디터 기록에 남을 수 있습니다. 모델이 용어나 수치를 바꿀 수 있으니 편집기에서 원문과 대조한 뒤 반영하세요.' : 'AI가 근거를 확인할 문장을 고르고, 해당 주제의 검수 질문과 GenRank 자료를 함께 표시합니다. 문서는 바뀌지 않습니다.'}</p>
      </>}
      {status === 'running' && <div role="status">
        <p>{progress >= 1 ? '기기에서 문장을 생성하고 있습니다.' : '기기에서 모델을 준비하고 있습니다.'}</p>
        <progress className="ue-progress ue-progress-primary" aria-label="모델 준비" value={progress || undefined} max={1} />
        {progress > 0 && <span>{Math.round(100 * progress)}%</span>}
      </div>}
      {status === 'unsupported' && <p role="status">이 브라우저에서 필요한 WebGPU 기능을 사용할 수 없습니다. 하드웨어 가속을 지원하는 브라우저에서 열어 주세요. GenRank 측정 결과와 출처는 그대로 확인할 수 있습니다.</p>}
      {status === 'failed' && <p role="alert">기기 내 생성을 마치지 못했습니다. 모델 다운로드 연결과 GPU 메모리를 확인해 주세요.</p>}
      {status === 'unmatched' && <p role="alert">AI가 고른 문장을 본문에서 찾지 못했습니다. 검수할 문단을 짧게 나눠 보세요.</p>}
      {status === 'result' && result && <>
        <p className="device-result" role="status"><b>AI가 고른 문장</b><br />{result.quote}</p>
        <p><strong>원문에서 확인하세요</strong><br />{result.check}</p>
        {result.source && <p><b>GenRank · {result.week}</b><br />
          {result.product && <>{result.service} 답변의 첫 항목은 {result.product}입니다. </>}
          {result.source.models.join(' · ')}에서 인용한 {result.source.domain}의 대표 원문이 이 문장을 뒷받침하는지 확인하세요.
        </p>}
      </>}
    </div>
    <div className="ue-modal-action">
      <button className="ue-btn" onClick={close}>{status === 'running' ? '중단' : status === 'confirm' ? '취소' : '닫기'}</button>
      {status === 'result' && result?.source && <a className="ue-btn ue-btn-primary" href={result.source.url}
        target="_blank" rel="noopener noreferrer" onClick={() => {
          review.visit({ ...result.source, week: result.week })
          close()
          review.research.showSources()
        }}>
        대표 원문 열기<ArrowTopRightOnSquareIcon />
      </a>}
      {status === 'confirm' && <button className="ue-btn ue-btn-primary" onClick={start}>
        <SparklesIcon />모델 불러와 생성
      </button>}
    </div>
  </Dialog>
}
