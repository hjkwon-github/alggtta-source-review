import { questionSamples } from './questionSamples.ts'
import { CATEGORY_URL, type Comparison } from './data.ts'

// Source: GenRank.com, Korean coffee machines, 2026-12-20 edition.
// https://www.genrank.com/ko-kr/c/products-home-coffee-machines
// The public table gives ranks for 2026-51 and 2026-52, not historical counts.
// Each original URL is from the cited sources of a question in the latter week.
// Question slugs below are relative to https://www.genrank.com/ko-kr/q/.
// Labels are shortened for the editor. Never substitute this for an API result.
const currentWeek = '2026-12-20'

export const sample: Comparison = {
  mode: 'sample',
  questions: questionSamples,
  category: '커피머신',
  sourceUrl: CATEGORY_URL,
  previousWeek: '2026-12-13',
  currentWeek,
  fetchedAt: '2026-12-21',
  warnings: ['공개 순위 상위 10곳 중 원문을 확인할 수 있는 일부 출처입니다. 순위 하락이 인용 수 감소를 뜻하지는 않습니다.'],
  sources: [
    // home-coffee-machines-best-fully-automatic
    {
      domain: 'blog.alacartemall.com',
      title: '알아서 청소하는 전자동 커피머신의 비밀',
      url: 'https://blog.alacartemall.com/easy-clean-coffee-machines/',
      week: currentWeek, previous: null, current: 9, kind: 'new',
    },
    // home-coffee-machines-best-drip-filter
    {
      domain: 'philips.co.kr',
      title: '드립 필터 커피 머신 제품 비교',
      url: 'https://www.philips.co.kr/c-m-ho/coffee/drip-filter-coffee-machines/latest',
      week: currentWeek, previous: null, current: 7, kind: 'new',
    },
    // espresso-machines-home-baristas-ko
    {
      domain: 'influencenews.co.kr',
      title: '집에서도 카페처럼 즐기는 에스프레소 머신 추천 TOP 5',
      url: 'https://www.influencenews.co.kr/news/articleView.html?idxno=20750',
      week: currentWeek, previous: null, current: 10, kind: 'new',
    },
    // coffee-machines-overall-ko
    {
      domain: 'plan.danawa.com',
      title: '2026 상반기 결산 커피머신 순위',
      url: 'https://plan.danawa.com/info/?nPlanSeq=12707',
      week: currentWeek, previous: 6, current: 8, kind: 'decreased',
    },
    // coffee-machines-overall-ko
    {
      domain: 'grabitcoffee.co.kr',
      title: '2025년 30만 원 이하 커피머신 추천 BEST 5',
      url: 'https://grabitcoffee.co.kr/coffee-blog/?bmode=view&idx=167656888',
      week: currentWeek, previous: 4, current: 5, kind: 'decreased',
    },
    // home-coffee-machines-best-drip-filter
    {
      domain: 'news.jkn.co.kr',
      title: '2026 가성비 커피머신 추천 BEST 5 비교',
      url: 'https://news.jkn.co.kr/post/1021043',
      week: currentWeek, previous: 8, current: 4, kind: 'increased',
    },
  ],
}
