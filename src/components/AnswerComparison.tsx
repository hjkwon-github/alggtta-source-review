import { ArrowRightIcon, SparklesIcon } from '@heroicons/react/24/outline'
import type { Question } from '../questions'
import type { Review } from '../hooks/useReview'

export function AnswerComparison({ question, review }: { question: Question, review: Review }) {
  const { sharedProducts, comparable, viewService } = review.research
  return <section className="answer-comparison" aria-label="AI 답변 비교">
    <div className="answer-summary">
      <div className="flex items-center justify-between">
        <h4>여러 답변에 나온 제품</h4>
        <small>상위 3개 안에 언급</small>
      </div>
      {!sharedProducts.length && <p>{comparable.length < 2 ? '제품을 비교할 수 있는 답변이 부족합니다.' : '두 곳 이상에서 함께 언급한 제품이 없습니다.'}</p>}
      {sharedProducts.map(([name, hits]) => <div key={name} className="answer-score">
        <span>{name}</span>
        <span className="answer-marks" aria-hidden="true">
          {comparable.map(s => <i key={s.name} data-hit={hits.includes(s.name)} />)}
        </span>
        <b>{hits.length}/{comparable.length}곳</b>
      </div>)}
    </div>
    <button className="ue-btn ue-btn-block generate-check" onClick={review.askDevice}>
      <SparklesIcon />기기 AI로 검수 문장 찾기
    </button>
    <p className="answer-hint">아래는 GenRank가 수집한 답변별 제품과 인용 링크 수입니다. 서비스 이름을 누르면 인용 사이트를 볼 수 있습니다.</p>
    {question.services.map(service => {
      const count = question.sources.filter(s => s.models.includes(service.name)).length
      return <div className="answer-row" key={service.name}>
        <button className="flex items-center" disabled={!count} onClick={() => viewService(service.name)}>
          <strong>{service.name}</strong>
          <span>{service.links === null ? '자료 없음' : '인용 ' + service.links + '개'}</span>
          {count > 0 && <ArrowRightIcon />}
        </button>
        <div className="answer-list">
          {!service.products ? <span>제품 정보 없음</span> : !service.products.length ? <span>언급 제품 없음</span> :
            service.products.map(name => <span key={name}>{name}</span>)}
        </div>
      </div>
    })}
    <p className="answer-hint">각 답변에서 순위가 높은 제품을 최대 3개씩 표시합니다. 인용 수는 답변 전체의 수치로, 각 제품의 출처로 볼 수 없습니다.</p>
    {question.warnings.map(w => <p key={w} className="chart-note">{w}</p>)}
  </section>
}
