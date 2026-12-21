# 출처 검수 · alggtta-ed 플러그인

커피머신 예시에서 문단을 누르면 관련 GenRank 질문과 차트가 바뀝니다. 새 글은 **주제 새로 만들기**에서 시작하세요. 어느 AI가 어떤 사이트를 인용했는지, 지난 측정 주와 무엇이 달라졌는지 살펴보고 직접 확인한 원문만 글에 추가하세요.

[커피머신 예시 문서](https://hjkwon-github.github.io/alggtta-source-review/) · [주제 새로 만들기](https://hjkwon-github.github.io/alggtta-source-review/?new=1) · [플러그인 시연 영상](https://hjkwon-github.github.io/alggtta-source-review/video.html) · [출처 GenRank.com](https://www.genrank.com/ko-kr)

![첫 화면의 커피머신 예시와 세 질문별 인용 링크 수](docs/overview.png)

## 직접 검수해 보기

1. 첫 문단에는 커피머신 세 종류의 질문별 인용 링크 수가 표시됩니다. 본문이나 오른쪽 **문단 이동**의 번호를 눌러 전자동, 드립, 반자동 차트를 차례로 살펴보세요. 검수 패널을 닫았다면 **/ 출처검수** 버튼을 누르거나 문단 바로 아래 빈 줄에서 `/출처검수`를 입력하고 Enter를 누르세요.
2. **문단 분석**에서 질문과 차트를 확인합니다. 핵심 수치는 해당 차트에 표시된 자료에서만 계산합니다. 인용 수와 언급 비율은 가장 큰 값, 교차 인용은 같은 사이트를 인용한 AI 수, 주간 추이는 연속한 두 주 사이 변화 폭을 요약합니다. **주간 출처 변화**로 전환하면 선택한 카테고리 전체에서 두 측정 주의 출처를 비교할 수 있습니다.
3. **원문**을 새 탭에서 열어 작성자, 날짜와 문맥을 확인한 뒤 근거로 쓸 링크만 체크합니다. 플러그인은 링크를 누른 사실만 기록합니다. 주장을 뒷받침하는 자료인지는 편집자가 판단합니다.
4. **반영 전 미리보기**에서 문단과 링크를 확인하고 승인합니다. 문단 끝의 `[philips.co.kr · 2026-12-20]`처럼 도메인에 링크를 걸고 측정 주 시작일을 남깁니다. 여러 링크도 한 번에 실행 취소할 수 있습니다.

취소하거나 읽기 전용일 때는 링크를 추가하지 않습니다. 출처를 선택한 뒤 커서를 다른 문단으로 옮기거나 대상 문단의 위치·내용·서식을 바꾸면 반영을 차단합니다. 원하는 문단을 누르고 **문단 다시 선택**으로 확인하세요. 새로고침하면 본문과 검수 선택이 초기화됩니다. 출처를 반영한 뒤에도 패널은 열려 있습니다. 직접 닫은 경우에는 편집창 위의 문단 분석 요약을 눌러 다시 열 수 있습니다.

## 문단에 맞는 차트 읽기

**주제 새로 만들기**를 누르면 같은 탭에 빈 문서가 열립니다. 예시와 새 문서의 편집 내역은 현재 탭의 메모리에 따로 유지합니다. **커피머신 예시**로 돌아간 뒤 다시 **주제 새로 만들기**를 누르면 **이어서 쓰기**와 **새 주제로 시작** 중에서 고를 수 있습니다. 새로고침하면 두 문서의 편집 내역이 사라집니다.

![빈 문서 오른쪽에서 선택할 수 있는 GenRank 주제 9개](docs/subjects.png)

**노트북**을 고른 뒤 첫 문단에 ‘강의실에서 쓸 대학생 노트북’, 다음 문단에 ‘게이밍 노트북의 그래픽 성능’을 써 보세요. 첫 문단은 제품별 언급 비율, 다음 문단은 추천 답변의 교차 인용 표로 전환합니다. 문단에 ‘추이’나 ‘인용 수’를 덧붙이면 해당 차트가 우선합니다.

[연결 주제](src/questions.ts)는 한국어 전국 측정 9개 카테고리의 질문 19개입니다. 주간 출처는 개별 질문보다 넓은 범위입니다. 예를 들어 노트북의 주간 비교는 ‘컴퓨터 및 노트북’ 전체를 다룹니다.

| 주제 | 연결한 질문의 범위 |
| --- | --- |
| 노트북 | 대학생용, 게이밍 |
| 무선 이어폰 | 일반 추천, 노이즈 캔슬링 |
| 청소기 | 물걸레 로봇청소기, 무선청소기 흡입력 |
| 스마트폰 | 가성비, 카메라 |
| 러닝화 | 입문자용, 마라톤용 카본화 |
| 여행 예약 | 숙박 예약 앱, 항공권 가격 비교 |
| AI 챗봇 | 무료 도구, 리서치와 글쓰기 |
| 외국어 학습 | 회화 연습, 토익 공부 |
| 커피머신 | 전자동, 드립, 에스프레소 |

**주제 검색**에 직접 쓴 문구가 목록에 없으면 **입력한 주제로 쓰기**를 선택할 수 있습니다. 자유 주제는 GenRank 자료 없이 작성합니다. 주제 선택은 제목과 본문을 바꾸지 않습니다. 제목에서 Enter를 누르면 본문으로 이동합니다.

주제를 지정하지 않으면 [자동 감지](src/plugin/subjects.ts)가 현재 문단, 제목, 첫 문단 순으로 주제를 찾습니다. 주제를 직접 고르면 그 범위 안에서 [문단 분석 규칙](src/plugin/context.ts)이 질문과 차트를 고릅니다. 현재 문단에서 세부 질문을 찾지 못하면 제목과 주제 검색어를 참조합니다. 특정 질문으로 좁히기 어려우면 관련 질문별 인용 수를 비교합니다. **주제 변경**을 누르면 문서를 유지한 채 다른 주제를 고르거나 자동 감지로 돌아갈 수 있습니다. 분야가 달라지면 미승인 출처 선택과 필터는 초기화됩니다. 반영한 링크는 유지됩니다.

모바일에서는 본문 위의 **문단 분석**을 누르면 차트로 이동합니다. **검수할 원문 보기**를 누르면 원문 목록으로 이동합니다. 소제목을 눌러도 관련 차트를 볼 수 있지만, 링크를 추가하려면 본문 문단을 선택해야 합니다.

![alggtta-ed에서 반자동 커피머신 문단을 선택하고 주별 AI 언급 서비스 수의 변화를 확인하는 화면](docs/editor.png)

**커피머신 예시 문서**는 첫 화면에서 열립니다. 문단에 **커피머신 추천**을 입력하면 질문별 인용 링크 수가 막대로 표시됩니다. 여러 종류나 공통 브랜드가 감지되면 관련 질문만 비교합니다. 같은 사이트의 여러 링크가 합산되며 일부 응답이 없으면 확인된 서비스 수를 표시합니다. 막대를 누르면 세부 차트를 볼 수 있습니다. 문단을 다시 편집하면 자동으로 질문을 고릅니다.

글에 **드립 → 추이 → 인용 수**를 순서대로 덧붙여 보세요. 가장 나중에 입력한 차트 표현에 맞춰 제품 비교, 주간 추이, 인용 수로 바뀝니다. 주간 출처 변화 탭에서 다른 문단을 누르거나 글을 입력하면 문단 분석으로 돌아옵니다. AI 답변 탭에서도 새 문단에 맞춰 내용을 갱신합니다. 커피 맛 비교가 감지되면 문단 분석에서 연구를 먼저 보여 줍니다. `/출처검수` 실행 후에도 본문에 계속 입력할 수 있습니다. 문서 입력은 기기 AI 다운로드나 생성 요청을 시작하지 않습니다.

| 차트 | 샘플에서 눌러 볼 문단 | 읽는 방법 |
| --- | --- | --- |
| 인용 수 | 첫 문단의 질문 막대 선택 | 해당 주 AI 답변별 인용 링크 수입니다. 같은 사이트의 여러 링크도 셉니다. 막대를 누르면 해당 서비스가 인용한 사이트로 원문 목록을 좁힙니다. |
| 교차 인용 | 자동 세척·우유통 | 사이트별로 인용한 AI 서비스를 표시합니다. 서비스 이름을 눌러 필터링합니다. 같은 사이트에서도 AI가 인용한 페이지와 대표 원문은 다를 수 있습니다. |
| 제품 비교 | 주전자·종이 필터 | 최근 4주간 제품별 언급 횟수를 측정 횟수로 나눈 비율입니다. 한 답변이 여러 제품을 언급할 수 있습니다. |
| 주간 추이 | 분쇄도·추출 시간 | 날짜를 눌러 값을 비교합니다. 공개 예시는 제품 순위, API는 제품을 언급한 서로 다른 AI 서비스 수입니다. 빈 구간은 비교할 자료가 부족한 주입니다. |

## 커피의 산미와 맛 비교

[맛 비교 예시 열기](https://hjkwon-github.github.io/alggtta-source-review/?new=1&example=taste)에서 두 문장과 그래프를 바로 볼 수 있습니다. **새 문서**를 누르고 확인하면 빈 문서로 전환합니다.

[빈 문서](https://hjkwon-github.github.io/alggtta-source-review/?new=1)에서 제목에 **드립커피와 머신커피 산미 차이**를 쓰면 아라비카와 로부스타의 산미 점수를 나란히 보여 줍니다. ‘머신커피’는 여러 추출 방식을 뜻할 수 있어 우선 에스프레소로 표시합니다. 추출 방식 선택란에서 바꿀 수 있습니다.

본문에 **드립커피와 에스프레소의 맛 차이는**을 입력하면 산미, 쓴맛, 바디감, 향 강도, 떫은맛을 비교합니다. 품종을 바꾸거나 **산미만 보기**로 돌아갈 수 있습니다. **연구 원문 확인하기**를 눌러 논문을 열고 검수한 뒤 승인하면 문단에 `[Vezzulli 외 · 2022]` 링크가 들어갑니다.

![드립커피와 에스프레소의 맛을 비교하는 문단과 오른쪽의 품종별 강도 그래프](docs/taste.png)

이 데모에 연결된 GenRank 질문은 커피머신 추천과 인용 출처를 다룹니다. **AI 답변**과 **주간 출처 변화**에서 해당 측정치를 확인할 수 있습니다. 맛 그래프는 별도로 수록한 [Vezzulli, Rocchetti, Lambri, Lucini의 2022년 연구](https://doi.org/10.3390/foods11060807)에서 가져왔습니다. [표 2의 일부](https://mdpi-res.com/d_attachment/foods/foods-11-00807/article_deploy/foods-11-00807.pdf#page=13)를 한국어로 옮기고 [품종과 추출 방식별로 재구성](src/plugin/coffeeTaste.ts)했습니다. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

- 훈련된 평가자 6명이 느낀 강도를 0~9점으로 매긴 중앙값입니다. 산미는 pH나 선호도를 뜻하지 않습니다.
- 브라질산 아라비카와 인도산 로부스타를 사용했습니다. 자동 필터 드립과 에스프레소를 같은 회차에 평가하고 모카포트와 나폴리식 포트를 별도 회차에 평가했습니다. 분쇄도와 추출 농도가 달라 모든 원두나 핸드드립에 일반화하기 어렵습니다.
- 이 비교는 브라우저에서 미리 등록한 표현과 연구 자료를 연결합니다. 임의의 주제에 대해 새 논문을 검색하거나 점수를 생성하지 않습니다. GenRank 측정 자료를 불러올 수 없으면 오류를 표시하며 별도 연구는 계속 읽을 수 있습니다.

## AI 답변과 기기 내 생성

**AI 답변**을 누르면 선택한 문단에 연결된 질문의 서비스별 상위 제품과 인용 수를 비교합니다. [GenRank API](https://www.genrank.com/data/api)에서 받은 `responses[].entities` 중 `role`이 `answer`인 제품을 순위순으로 최대 세 개씩 표시합니다. 같은 이름은 한 번만 셉니다. 색칠된 칸은 해당 제품을 언급한 서비스입니다. 분모는 제품 목록이 있는 답변 수이며, 빈 목록을 포함하고 자료가 없는 답변은 제외합니다. 서비스 이름을 누르면 대표 원문 목록을 좁힙니다. 인용 수는 답변 전체의 값입니다. 개별 제품의 근거로 연결하려면 원문을 직접 확인하세요.

**기기 AI로 검수 문장 찾기**는 현재 문단의 첫 600자 안에서 근거 확인이 필요한 문장을 고릅니다. 모델은 [본문에서 추출한 문장](src/plugin/reviewQuestion.ts)의 번호 중 하나만 출력할 수 있습니다. 선택된 문장과 주제별로 미리 작성한 질문, 해당 측정 주의 대표 출처를 보여 줍니다. 대표 사이트는 표시 가능한 사이트 중 인용한 서비스가 가장 많은 곳을 먼저 제안합니다. 문장을 찾지 못하면 결과를 표시하지 않습니다. 이 기능은 문서나 승인 상태를 바꾸지 않습니다.

**alggtta-ed의 AI 명령**은 [공식 AI 플러그인과 호스트 콜백](src/components/AlggttaHost.tsx)을 사용합니다. 배포 도메인에 `ai` 권한이 있는 Enterprise 토큰이 필요합니다. 편집 상태에서 글을 선택하고 AI 메뉴에서 요약이나 문장 다듬기를 요청한 뒤 결과를 검토하세요. 대상은 최대 1,000자, 요청은 500자까지입니다. 선택이 없으면 현재 문단이나 명령에 따라 문서 전체가 대상이 됩니다. 결과는 텍스트 미리보기로 제공하며 이름이나 숫자가 달라질 수 있습니다. localhost의 기본 개발 라이선스와 Tiptap 체험판에서는 검수 패널의 기기 AI를 사용할 수 있습니다.

생성에는 GenRank 키를 사용하지 않습니다. [WebLLM](https://github.com/mlc-ai/web-llm)과 [Qwen3 0.6B](https://huggingface.co/mlc-ai/Qwen3-0.6B-q4f16_1-MLC/tree/8c14ce481d4c692769976ad52afea453a102df19)를 별도의 [브라우저 작업자](src/plugin/localModel.worker.ts)에서 실행합니다. WebGPU와 `shader-f16`, 충분한 GPU 메모리가 필요합니다. 사용자가 확인하면 최초 실행 시 Hugging Face와 GitHub에서 모델과 실행 파일 약 350MB를 받아 IndexedDB에 저장합니다. 다운로드가 끝나면 추가 파일 요청을 차단한 뒤에만 작업자에 텍스트를 전달합니다. 모델 실행 중단은 작업자를 종료합니다. 브라우저의 사이트 데이터를 지우면 모델 캐시와 에디터에 저장된 사용자 요청 기록도 지워집니다. 기기가 지원하지 않아도 측정 자료와 출처 검수는 계속 사용할 수 있습니다.

## 실행 환경과 데이터 구분

- 기본 로컬 실행과 시연 영상은 **@alggtta/editor 8.1.0**을 사용합니다. npm의 공개 플러그인 SDK와 React 호스트를 사용하며 에디터 원본 소스를 포함하지 않습니다.
- 배포용 에디터 토큰이 없으면 공개 사이트는 **Tiptap 체험판**으로 빌드합니다. 검수 패널과 문서 반영 코드를 공유하고 슬래시 입력은 별도 단축 명령으로 처리합니다. 이 빌드에는 Alggtta SDK가 포함되지 않습니다.
- **공개 자료 예시**와 **공개 순위 예시**는 2026년 12월 21일 확인한 [질문별 자료](src/questionSamples.ts)와 [카테고리 자료](src/sample.ts)입니다. 질문별로 12월 20일의 인용과 4주간의 제품 정보를 보여 줍니다. 12월 6일부터 한국어 측정 서비스가 8곳에서 6곳으로 바뀌었습니다. 주간 출처 변화는 12월 20일 상위 10곳 중 6곳의 순위를 13일과 비교합니다. 순위 하락이 인용 수 감소를 뜻하지는 않습니다. 키가 없는 기본 개발 환경에서 커피머신에 이 예시를 사용합니다.
- **API 측정 자료**와 **API 인용 답변 수**는 GitHub Actions에서 GenRank API로 받은 집계 자료입니다. 공개 체험판과 시연 영상은 이 자료를 사용합니다. 영상에서는 2026년 12월 13일과 20일의 주간 인용 출처를 비교합니다. 제품별 추이는 AI 서비스 구성이 일치하는 12월 6일, 13일, 20일의 측정치입니다. 배포 사이트의 값은 새 측정 주가 완료되면 달라질 수 있습니다.

## 로컬 개발

Node.js 22.23.2와 npm을 사용합니다. localhost에서는 에디터 SDK의 테스트 설정을 씁니다.

```sh
npm ci --ignore-scripts
npm run dev
```

**키 없이 실제 API 데이터로 실행**하려면 `npm run dev:live`를 사용하세요. 로컬 alggtta-ed가 공개 데모의 검증된 집계 자료를 읽습니다. GitHub Pages에 API 자료가 없으면 오류를 표시합니다. GenRank 호출 횟수는 추가되지 않습니다.

`npm run dev`는 키가 없으면 커피머신에는 고정 예시를 사용하고 다른 주제에는 공개 배포 자료를 사용합니다. GenRank를 직접 조회하려면 `.env.example`을 `.env.local`로 복사하고 서버 전용 `GENRANK_API_KEY`를 설정한 다음 개발 서버를 재시작하세요. 키를 `VITE_` 변수에 넣지 마세요.

```sh
npm test
npx playwright install chromium webkit
npm run test:e2e
npm run build
npm run snapshot
npm run preview
```

`npm run build:sandbox`는 체험판을 빌드하고 비교 JSON을 만듭니다. 브라우저 테스트는 외부 요청을 가로채고 테스트 데이터로 문단별 차트 전환, 명령 실행, 승인과 취소, 읽기 전용, 문단 변경, 여러 링크의 실행 취소, 오류와 모바일 레이아웃을 검사합니다. [Browser tests](.github/workflows/browser-tests.yml)를 수동 실행하면 배포나 API 키 없이 Chromium과 WebKit에서 같은 시나리오를 확인할 수 있습니다.

## 에디터 연결

[플러그인 진입점](src/plugin/index.ts)은 슬래시 명령을 등록합니다. [문서 반영](src/plugin/document.ts)은 기존 문단과 링크 마크를 사용합니다. [강조 표시](src/plugin/highlight.ts)는 편집 중에만 보이며 저장 형식을 변경하지 않습니다. 편집기의 스키마와 플러그인 목록은 마운트할 때 정합니다.

```tsx
import { useMemo } from 'react'
import { AlggttaEditor } from '@alggtta/editor'
import { createAIPlugin } from '@alggtta/editor/ai'
import { DeviceDialog } from './src/components/DeviceDialog'
import '@alggtta/editor/styles.css'
import { createSourceReviewPlugin } from './src/plugin'
import { reviewHighlight } from './src/plugin/highlight'
import { useReview } from './src/hooks/useReview'
import { ReviewPanel } from './src/components/ReviewPanel'

export function ReviewEditor({ token }: { token: string }) {
  const review = useReview(false)
  const extensionConfig = useMemo(() => ({
    plugins: [createSourceReviewPlugin(review.onOpen), createAIPlugin({ includeSkeleton: false })],
    customExtensions: [reviewHighlight],
    link: { openOnClick: false, autolink: false },
  }), [review.onOpen])
  return <>
    <AlggttaEditor token={token} locale="ko" onCreate={review.onReady}
      onAIRequestV2={review.device.onAIRequestV2} extensionConfig={extensionConfig} content="<p></p>" />
    {review.open && <ReviewPanel review={review} />}
    <DeviceDialog review={review} />
  </>
}
```

데모의 [호스트](src/components/AlggttaHost.tsx), [스타일](src/styles.css)과 [비교 자료 로더](src/hooks/useComparison.ts)를 함께 참고하세요. 화면 전체 스타일은 데모 전용입니다. 자체 호스트에는 패널 부분만 적용하고 같은 경로에 `comparison.json`과 `topics/{key}.json`을 제공하세요. React와 Tiptap은 호스트와 플러그인이 한 인스턴스를 공유해야 합니다.

## 데이터 처리와 한계

[서버](server/genrank.ts)가 [GenRank API v2](https://www.genrank.com/data/api)에 GET으로 요청합니다. 기준 주소는 `https://www.genrank.com/api/v2`입니다. 캐시가 비어 있을 때 한 번의 전체 갱신에 총 57회 호출합니다. 9개 주제에서 완료 주가 일치하고 검증을 통과한 기존 집계를 모두 재사용할 수 있으면 완료 주 확인 1회만 호출합니다.

| 경로 | 횟수 |
| --- | ---: |
| `/runs?language=ko&scope=national&weeks=26` | 1 |
| `/categories/{key}/citations?language=ko&week=YYYY-MM-DD&limit=50&urls=3` | 18 |
| `/questions/{slug}/results?language=ko&week=YYYY-MM-DD` | 19 |
| `/questions/{slug}/history?language=ko&weeks=5` | 19 |

- **주간 출처 변화**는 한국어 전국 측정 중 최근 두 `completed` 주를 비교합니다. 한국 시간 일요일이 시작일입니다. 주별 상위 50개 도메인의 `responses`는 해당 사이트를 인용한 서로 다른 답변 수입니다. ‘—’는 목록 밖이므로 0건으로 해석할 수 없습니다. 각 도메인의 상위 페이지 세 개 중 주소가 일치하는 HTTPS 원문 하나를 제안합니다. 목록에서 빠진 사이트는 이전 주 원문과 날짜를 씁니다.
- **문단 분석**은 [고정 질문 19개](src/questions.ts)의 최근 완료 주 답변을 [서버에서 집계](server/questions.ts)합니다. 인용 수에는 답변의 모든 인용 항목이 포함됩니다. 도메인과 일치하는 HTTPS 링크를 추려 서로 다른 AI 서비스의 인용처를 고르게 포함하도록 최대 8개 사이트를 고릅니다. 아직 표시되지 않은 서비스를 더 많이 포함하는 사이트를 우선하고, 동률이면 인용한 서비스 수와 원문 제목 유무로 구분합니다. 사이트마다 가장 많은 서비스가 인용한 페이지를 하나 고릅니다.
- 제품 비교는 `cells_4w`에서 모델별 측정 횟수를 확인할 수 있는 제품 중 언급 수 상위 5개까지 표시합니다. 추이는 5주를 조회해 최근 완료 주까지 최대 4주, 제품 3개를 표시합니다. 같은 모델 구성을 확인할 수 있는 주가 2개 이상일 때만 `mentioned`를 집계합니다. 측정값이 없으면 0으로 채우지 않습니다.
- 두 주의 모델 구성이 다르거나 답변이 누락되면 경고합니다. 필수 주간 자료가 없거나 API가 오류 또는 오래된 저장본을 반환하면 비교 생성을 중단합니다. 개별 질문이나 추이 조회만 실패하면 경고와 함께 나머지 자료를 유지합니다. API 실패 시 고정 예시로 전환하지 않습니다.
- [GenRank.com 측정 방법](https://www.genrank.com/methodology?hl=ko)에 따른 AI 답변 관측치로 제품 품질, 판매량 또는 주장의 사실성을 판정할 수 없습니다.

## 배포와 개인정보

[GitHub Actions](.github/workflows/pages.yml)가 집계 결과와 대표 원문 정보를 커피머신은 `comparison.json`, 나머지는 `topics/{key}.json`으로 만들어 정적 앱과 함께 GitHub Pages에 배포합니다. AI 답변 전문은 포함하지 않습니다. 방문자는 로그인이나 개인 API 키 없이 같은 파일을 사용합니다. **제목, 본문, 주제 검색어는 브라우저 안에서만 분석합니다.** 자료 요청에는 고정된 카테고리 파일 경로만 사용하므로 배포 서버는 선택된 카테고리를 알 수 있습니다. 원문을 열면 해당 사이트로 이동합니다. 에디터 라이선스 검증은 Alggtta SDK가 처리합니다.

| [저장소의 Actions Secrets](https://github.com/hjkwon-github/alggtta-source-review/settings/secrets/actions) | 용도 |
| --- | --- |
| `GENRANK_API_KEY` | [GenRank 키](https://www.genrank.com/api-key). 비교 JSON을 만드는 서버 단계에서만 사용합니다. |
| `VITE_ALGGTTA_TOKEN` | `hjkwon-github.github.io`에 허용된 Alggtta 브라우저용 토큰입니다. 빌드 후 방문자가 볼 수 있으므로 관리자 자격 증명을 사용하면 안 됩니다. |

도메인 토큰이 있으면 빌드 전에 Alggtta의 `/verify`에서 배포 주소의 사용 가능 여부를 검사합니다. 검증이 실패하면 기존 사이트를 유지합니다.

설정 후 [배포 워크플로](https://github.com/hjkwon-github/alggtta-source-review/actions/workflows/pages.yml)에서 **Run workflow**를 실행합니다. main에 푸시할 때도 배포합니다. 키가 있으면 매일 10시 23분 KST에 새 자료를 확인하도록 예약되어 있습니다. 완료 주 확인이나 기본 커피머신 비교 생성이 실패하면 기존 배포가 유지됩니다. 추가 주제에서 오류가 발생하면 해당 주제에만 오류를 표시합니다. 완료 주를 확인한 후 48시간이 지나면 화면에 경고가 표시됩니다.

개발 서버는 측정 목록을 2시간, 주별 인용 자료와 질문별 집계·이력을 24시간 동안 메모리에 캐시합니다. 동시에 들어온 같은 요청은 한 번만 처리하며, API 클라이언트당 분당 10회로 제한합니다. 공개 사이트 방문이나 문단 전환은 GenRank 요청을 추가하지 않습니다.

## 제작과 권리

OpenAI Codex를 사용해 설계, TypeScript와 React 구현, 테스트, 문서화, 시연 녹화를 진행했습니다. 실행 중 기기 내 AI는 사용자가 요청한 문장 선택과 글쓰기를 돕습니다. 외부 원문을 열거나 출처를 승인하는 일은 편집자가 합니다. 커피머신 삽화는 내장 이미지 생성 도구로 제작했습니다. [사용한 프롬프트](ARTWORK.md)

Alggtta Editor 사용에는 [공급사의 라이선스 및 도메인 정책](https://alggtta.com/ko/docs/tokens)이 적용됩니다. 글꼴은 [Pretendard](https://github.com/orioncactus/pretendard)이며 [OFL](public/Pretendard-LICENSE.txt)이 적용됩니다. 인용한 원문과 데이터의 권리는 각 권리자에게 있습니다.
