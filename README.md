# 출처 검수 · alggtta-ed 플러그인

비교 글을 발행하기 전에 AI 답변이 인용한 사이트가 어떻게 달라졌는지 살펴보고, 직접 읽은 원문만 문단에 추가합니다.

[공개 체험판](https://hjkwon-github.github.io/alggtta-source-review/) · [플러그인 시연 영상](https://hjkwon-github.github.io/alggtta-source-review/video.html) · [출처 GenRank.com](https://www.genrank.com/ko-kr/c/products-home-coffee-machines)

![커피머신 구매 가이드에서 사용하는 출처 검수](public/cover.png)

## 사용 방법

1. 커피머신 구매 가이드에서 출처를 달 문단을 클릭합니다. **/ 출처검수** 버튼을 누르거나 바로 아래 빈 줄에서 `/출처검수`를 입력하고 Enter를 누릅니다. 데모는 처음부터 검수 목록이 열립니다.
2. 두 측정 주와 출처별 변화를 비교합니다. **원문**을 새 탭에서 열고 문장과 맥락, 작성 주체와 날짜를 직접 확인합니다.
3. 근거로 사용할 출처만 체크하고 **반영 전 미리보기**에서 대상 문단과 링크를 확인합니다. 원문을 열었는지는 기록하지만 실제로 읽었는지, 주장이 맞는지는 편집자가 판단합니다.
4. 승인하면 선택한 링크와 해당 측정 주 시작일이 문단 끝에 붙습니다. 예를 들어 `[blog.alacartemall.com · 2026-12-20]`에서 도메인만 링크입니다. 여러 건을 한 번에 되돌릴 수 있습니다.

목록을 닫거나 미리보기를 취소해도 링크가 들어가지 않습니다. 읽기 전용이거나 대상 문단의 위치, 내용, 서식이 바뀌면 반영을 차단합니다. 본문을 다시 클릭하고 **문단 다시 선택**을 누르세요. 문서와 검수 선택은 새로고침하면 초기화됩니다.

## 실행 환경과 데이터 구분

- 기본 로컬 실행과 시연 영상은 **@alggtta/editor 8.1.0**을 사용합니다. npm 패키지의 공개 플러그인 SDK와 React 호스트를 사용하며 에디터 원본 소스를 포함하지 않습니다.
- 배포용 에디터 토큰이 없는 경우 공개 사이트는 **Tiptap 체험판**으로 빌드합니다. 같은 검수 패널과 문서 반영 코드를 사용하며 명령 입력은 별도 단축 명령으로 처리합니다. 이 빌드에는 Alggtta SDK가 포함되지 않습니다.
- **공개 순위 예시**는 2026년 12월 21일 [GenRank.com 한국어 커피머신](https://www.genrank.com/ko-kr/c/products-home-coffee-machines) 공개 표와 질문별 출처에서 확인한 6곳입니다. 12월 13일과 20일의 상위 10곳 내 순위를 비교합니다. 이전 주의 인용 수가 공개 표에 없으므로 순위 하락을 인용 수 감소로 해석할 수 없습니다. 영상도 이 고정 예시를 사용합니다. [원문별 질문 정보](src/sample.ts)
- **API 인용 답변 수**는 서버 환경에 키가 있을 때만 표시됩니다. 실측 API 자료가 필요한 공모전 제출 전에는 이 표시와 두 측정 주, 도메인 토큰 적용 여부를 확인하고 해당 화면으로 영상을 다시 녹화해야 합니다.

## 로컬 개발

Node.js 22.23.2와 npm을 사용합니다. 로컬 개발에서 에디터는 SDK가 지원하는 localhost용 테스트 설정을 사용합니다.

```sh
npm ci --ignore-scripts
npm run dev
```

키 없이 실행하면 공개 순위 예시가 표시됩니다. 실측값을 사용하려면 `.env.example`을 `.env.local`로 복사하고 서버 전용 `GENRANK_API_KEY`를 설정한 다음 개발 서버를 재시작하세요. 키를 `VITE_` 변수에 넣지 마세요.

```sh
npm test
npx playwright install chromium webkit
npm run test:e2e
npm run build
npm run snapshot
npm run preview
```

`npm run build:sandbox`는 체험판을 빌드하고 비교 JSON을 만듭니다. 브라우저 테스트는 외부 요청을 가로채고 테스트 데이터로 명령 실행, 승인과 취소, 읽기 전용, 문단 변경, 여러 링크의 실행 취소, 오류와 모바일 레이아웃을 검사합니다.

## 에디터 연결

[플러그인 진입점](src/plugin/index.ts)은 슬래시 명령을 등록합니다. [문서 반영](src/plugin/document.ts)은 기존 문단과 링크 마크를 사용합니다. [강조 표시](src/plugin/highlight.ts)는 편집 중에만 보이며 저장 형식을 변경하지 않습니다. 편집기의 스키마와 플러그인 목록은 마운트할 때 정합니다.

```tsx
import { useMemo } from 'react'
import { AlggttaEditor } from '@alggtta/editor'
import '@alggtta/editor/styles.css'
import { createSourceReviewPlugin } from './src/plugin'
import { reviewHighlight } from './src/plugin/highlight'
import { useReview } from './src/hooks/useReview'
import { ReviewPanel } from './src/components/ReviewPanel'

export function ReviewEditor({ token }: { token: string }) {
  const review = useReview()
  const extensionConfig = useMemo(() => ({
    plugins: [createSourceReviewPlugin(review.onOpen)],
    customExtensions: [reviewHighlight],
  }), [review.onOpen])
  return <>
    <AlggttaEditor token={token} locale="ko" onCreate={review.onReady}
      extensionConfig={extensionConfig} content="<p>검수할 문단입니다.</p>" />
    {review.open && <ReviewPanel review={review} />}
  </>
}
```

데모의 [호스트](src/components/AlggttaHost.tsx), [스타일](src/styles.css)과 [비교 자료 로더](src/hooks/useComparison.ts)를 함께 참고하세요. 화면 전체 스타일은 데모 전용입니다. 자체 호스트에는 패널 부분만 적용하고 같은 경로에 `comparison.json`을 제공하세요. React와 Tiptap은 호스트와 플러그인이 한 인스턴스를 공유해야 합니다.

## 데이터 처리와 한계

[GenRank API v2](https://www.genrank.com/data/api)의 다음 경로를 서버에서 GET으로 요청합니다.

```text
https://www.genrank.com/api/v2/runs?language=ko&scope=national&weeks=26
https://www.genrank.com/api/v2/categories/products-home-coffee-machines/citations?language=ko&week=YYYY-MM-DD&limit=50&urls=3
```

- 한국어 전국 측정에서 서로 다른 최근 두 `completed` 주를 선택합니다. 두 번째 경로는 각 주에 한 번씩 요청합니다. 한국 시간 일요일이 측정 주 시작일입니다.
- 비교 단위는 도메인입니다. `responses`는 그 도메인을 인용한 서로 다른 AI 답변 수입니다. 상위 50곳의 진입·이탈과 증가·감소·유지를 구분합니다. ‘—’는 목록 밖이며 0건을 의미하지 않습니다.
- 도메인별 상위 원문 세 개 중 주소와 도메인이 일치하는 HTTPS 원문 한 개를 제안합니다. 이번 주에 목록을 벗어난 출처는 이전 주 원문과 날짜로 기록합니다. 추천한 개별 페이지의 인용 수와 도메인 전체 수는 다를 수 있습니다.
- 두 주의 모델 구성이 다르거나 답변이 누락되면 경고합니다. 비교할 주나 자료가 부족하거나 API가 오류 또는 오래된 응답을 반환하면 새 비교를 중단합니다. API 실패를 예시로 대체하지 않습니다.
- [측정 방법](https://www.genrank.com/ko-kr/methodology)에 따른 관측치로 제품 품질, 판매량 또는 원문의 사실성을 판정할 수 없습니다.

## 배포와 개인정보

[GitHub Actions](.github/workflows/pages.yml)가 비교 결과만 JSON으로 만들어 정적 앱과 함께 GitHub Pages에 배포합니다. 한 번 갱신할 때 일반적으로 3회 요청하며 방문자가 늘어도 GenRank 요청이 추가되지 않습니다. 상시 서버와 별도의 데이터베이스는 사용하지 않습니다.

| [저장소의 Actions Secrets](https://github.com/hjkwon-github/alggtta-source-review/settings/secrets/actions) | 용도 |
| --- | --- |
| `GENRANK_API_KEY` | [GenRank 키](https://www.genrank.com/api-key). 비교 JSON을 만드는 서버 단계에서만 사용합니다. |
| `VITE_ALGGTTA_TOKEN` | `hjkwon-github.github.io`에 허용된 Alggtta 브라우저용 토큰입니다. 빌드 후 방문자가 볼 수 있으므로 관리자 자격 증명을 사용하면 안 됩니다. |

설정 후 [배포 워크플로](https://github.com/hjkwon-github/alggtta-source-review/actions/workflows/pages.yml)에서 **Run workflow**를 실행합니다. main에 푸시할 때도 배포합니다. 키가 있으면 매일 10시 23분 KST에 새 자료를 확인하도록 예약되어 있습니다. 새 비교 생성이 실패하면 기존 배포가 유지됩니다. API 자료를 조회한 후 48시간이 지나면 화면에 경고가 표시됩니다.

개발 서버는 측정 목록을 2시간, 완료된 각 주의 응답을 24시간 동안 메모리에 캐시합니다. 공개 사이트에서는 갱신 사이에 정적 JSON 한 개를 모든 방문자가 공유합니다. 브라우저는 비교에 필요한 고정 파일만 요청합니다. 문서 본문을 GenRank에 보내지 않으며 원문을 열 때는 외부 사이트로 이동합니다. 에디터의 라이선스 검증은 Alggtta SDK에서 처리합니다.

## 제작과 권리

OpenAI Codex를 사용해 설계, TypeScript와 React 구현, 테스트, 문서화, 시연 녹화를 진행했습니다. 실행 중 생성형 AI가 원문을 판독하거나 출처를 승인하지 않습니다. 커피머신 삽화는 내장 이미지 생성 도구로 제작했습니다. [사용한 프롬프트](ARTWORK.md)

Alggtta Editor 사용에는 [공급사의 라이선스 및 도메인 정책](https://alggtta.com/ko/docs/tokens)이 적용됩니다. 글꼴은 [Pretendard](https://github.com/orioncactus/pretendard)이며 [OFL](public/Pretendard-LICENSE.txt)이 적용됩니다. 인용한 원문과 데이터의 권리는 각 권리자에게 있습니다.
