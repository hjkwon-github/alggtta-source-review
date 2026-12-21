import { ArrowTopRightOnSquareIcon, ChevronRightIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import type { Review } from '../hooks/useReview'
import { SLUGS, TOPIC_LABELS, type Topic } from '../questions'

const urlFor = (topic: Topic) => 'https://www.genrank.com/ko-kr/q/' + SLUGS[topic]

// Short labels for navigating to questions outside the active snapshot.
// Only show numbers and full measured question text from a validated snapshot.
const shortTitles: Partial<Record<Topic, string>> = {
  rtdCoffee: '편의점 컵커피 추천', coffeeBrands: '커피 브랜드 추천',
  lowAcidBeans: '산미가 적고 고소한 원두 추천', homeCoffee: '홈카페용 커피 추천',
  automatic: '관리하기 쉬운 전자동 커피머신', espresso: '홈바리스타용 에스프레소 머신',
  drip: '드립 커피머신 추천',
}

export function QuestionSuggestions({ review }: { review: Review }) {
  const { subject, data, research, error } = review
  if (!subject.suggestions) return null
  const { note, rows } = subject.suggestions
  return <section className="review-scroll suggestions" ref={research.scrollRef} aria-label="관련 GenRank 질문">
    <div className="flex items-center justify-between gap-2">
      <span className="suggestion-caption"><MagnifyingGlassIcon />GenRank.com</span>
      <span className="scope">관련도순</span>
    </div>
    <h3 aria-live="polite">참고할 만한 질문 <span>{rows.length}개</span></h3>
    <p>{note}</p>
    <ol>
      {rows.map(({ topic, category, term }, index) => {
        const measured = data?.questions?.find(q => q.topic === topic)
        const title = measured?.question ?? subject.index[topic]?.title ?? shortTitles[topic] ?? TOPIC_LABELS[topic] + ' 추천'
        const missing = category === subject.category && (error || (data && !measured))
        return <li key={topic}>
          <button className="related-question" onClick={() => research.pickTopic(topic)}>
            <span className="suggestion-order">{index + 1}</span>
            <span className="suggestion-body">
              <span className="clue">{category.title} · <span>{term}</span></span>
              <b>{title}</b>
              {measured ? <small>{measured.week} · 인용 사이트 {measured.sources.length}곳</small>
                : <small>{missing ? '측정 자료 확인 불가' : '질문 자세히 보기'}</small>}
            </span>
            <ChevronRightIcon />
          </button>
          <a className="question-origin" href={urlFor(topic)} target="_blank" rel="noreferrer"
            title="GenRank 질문 열기" aria-label={title + ' · GenRank에서 열기'}><ArrowTopRightOnSquareIcon /></a>
        </li>
      })}
    </ol>
    {error && <p className="question-error" role="alert">{error} <button onClick={review.retry}>다시 시도</button></p>}
  </section>
}

export function MissingQuestion({ review }: { review: Review }) {
  const reference = review.subject.reference
  if (!reference) return null
  return <div className="failure missing-question">
    <h3>{TOPIC_LABELS[reference.topic]}</h3>
    <p role="alert">{review.error ?? '이 질문의 측정 자료를 확인할 수 없습니다.'}</p>
    <a className="origin" href={urlFor(reference.topic)} target="_blank" rel="noreferrer">
      GenRank에서 질문 열기 <ArrowTopRightOnSquareIcon />
    </a>
    {review.error && <button className="ue-btn ue-btn-sm" onClick={review.retry}>다시 시도</button>}
    <button className="ue-btn ue-btn-sm" onClick={() => review.research.pickTopic(undefined)}>관련 질문 다시 보기</button>
  </div>
}
