import { ArrowTopRightOnSquareIcon, BeakerIcon } from '@heroicons/react/24/outline'
import { methods, study, varieties, type Method, type TasteMatch, type Variety } from '../plugin/coffeeTaste'
import { sourceId, type Review } from '../hooks/useReview'
import { useTasteComparison } from '../hooks/useTasteComparison'

const methodKeys = Object.keys(methods) as Method[]
const beans = Object.keys(varieties) as Variety[]

export function TasteComparison({ review, match }: { review: Review, match: TasteMatch }) {
  const { pair, select, changed, reset, rows, profile, setProfile, focus, leader, difference, variety, setVariety } = useTasteComparison(match)
  const visited = review.visited.includes(sourceId(study))
  const checked = review.selected.some(s => sourceId(s) === sourceId(study))
  const { research, data } = review
  return <section className="review-scroll taste" aria-label="커피 맛 비교" ref={research.scrollRef}>
    <div className="taste-meta flex items-center justify-between gap-2">
      <span><BeakerIcon />관능 평가 연구</span>
      <span>{match.basis}에서 감지 · Foods 2022</span>
    </div>
    <div className="taste-title flex items-center justify-between gap-2">
      <h3 aria-live="polite">{profile ? '맛과 향' : focus.name} 비교</h3>
      {match.focus && <button onClick={() => setProfile(!profile)}>
        {profile ? match.focus + '만 보기' : '맛 전체 보기'}
      </button>}
    </div>
    {match.assumed && !changed && <p className="taste-assumed">‘머신커피’는 우선 에스프레소로 표시했습니다. 아래에서 추출 방식을 바꿀 수 있어요.</p>}
    <div className="taste-methods">
      {pair.map((id, index) =>
        <label key={index}>
          <i />
          <select aria-label={index === 0 ? '첫 번째 추출 방식' : '두 번째 추출 방식'}
            value={id} onChange={event => select(index, event.target.value as Method)}>
            {methodKeys.map(key => <option key={key} value={key} disabled={pair[1 - index] === key}>{methods[key]}</option>)}
          </select>
        </label>)}
    </div>
    {changed && <button className="taste-reset" onClick={reset}>글에서 찾은 방식으로 복원</button>}
    {profile && <div className="bean-select" role="group" aria-label="커피 품종">
      {beans.map(bean => <button key={bean} aria-pressed={bean === variety}
        onClick={() => setVariety(bean)}>{varieties[bean]}</button>)}
    </div>}
    <div className="taste-finding" role="status">
      {profile ? <>
        <b>{variety === 'arabica' ? '브라질산 아라비카' : '인도산 로부스타'} · {focus.name}</b>
        <div>{focus.delta ? <>{leader} 쪽이 <strong>{difference}점</strong> 높았습니다.</> : '두 방식의 점수가 같았습니다.'}</div>
      </> : <>
        <b>두 품종의 {focus.name} 점수 차이</b>
        {rows.map(row => <div key={row.name}>{row.name} · {row.delta
          ? <>{methods[row.delta > 0 ? pair[1] : pair[0]]} 쪽이 <strong>{Math.abs(row.delta).toFixed(1)}점</strong> 높음</>
          : '같은 점수'}</div>)}
      </>}
    </div>
    <figure aria-label="추출 방식별 맛과 향의 강도">
      <figcaption>{profile ? '느껴지는 강도' : focus.name + ' 강도'} <span>훈련된 6명 · 중앙값 · 0~9점</span></figcaption>
      {rows.map(({ name, left, right }) => <div className="taste-row" key={name}>
        <b>{name}</b>
        {[left, right].map((score, i) => <div key={i}>
          <span className="sr-only">{methods[pair[i]]} </span>
          <span className="track"><span className="fill" style={{ width: (score / 9 * 100) + '%' }} /></span>
          <span>{score.toFixed(1)}</span>
        </div>)}
      </div>)}
    </figure>
    <p className="taste-note">
      {pair.includes('filter') && '이 연구에서는 자동 필터 머신으로 드립 커피를 내렸습니다. '}
      {pair.some(id => id === 'moka' || id === 'neapolitan') && '모카포트와 나폴리식 포트는 드립 및 에스프레소와 다른 회차에 평가했습니다. '}
      산미는 사람이 느낀 강도이며 pH나 선호도를 뜻하지 않습니다. 분쇄도와 농도가 달라 이 결과를 모든 커피에 적용하기는 어렵습니다.
    </p>
    <div className="taste-paper" ref={research.sourcesRef} tabIndex={-1}>
      <b>Vezzulli 외 (2022) · Foods 11(6), 807</b>
      <p>표 2 일부를 번역해 그래프로 구성했습니다. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
      <a className="ue-btn ue-btn-sm ue-btn-block" aria-label="연구 원문 열기" href={study.url} target="_blank" rel="noreferrer"
        onClick={() => review.visit(study)} onAuxClick={event => { if (event.button === 1) review.visit(study) }}>
        {visited ? '연구 원문 다시 열기' : '연구 원문 열기'} · PDF 13쪽 <ArrowTopRightOnSquareIcon />
      </a>
      <label>
        <input className="ue-checkbox ue-checkbox-sm ue-checkbox-primary" type="checkbox" aria-label="연구 원문 확인 및 선택"
          checked={checked} disabled={!visited || review.locked || !review.target} onChange={() => review.toggle(study)} />
        {review.target ? '원문 확인 후 논문을 출처로 선택' : '본문을 작성한 후 출처를 선택하세요'}
      </label>
    </div>
    <div className="taste-genrank">
      <b>GenRank · 머신 추천 질문</b>
      <p>연결된 GenRank 질문은 커피머신 추천을 다룹니다. 위의 맛 평가 수치는 별도 연구에서 가져왔습니다.</p>
      {review.error ? <p role="alert">{review.error} <button onClick={review.retry}>다시 시도</button></p> :
        data && <a className="origin" href={data.sourceUrl} target="_blank" rel="noreferrer">{data.currentWeek} · GenRank.com <ArrowTopRightOnSquareIcon /></a>}
    </div>
  </section>
}
