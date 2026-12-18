# Commuse 사이트 설정 계약 (개정판 3)

호스팅 버전: https://muse.ai/s/commuse-site-config-contract-xri6xq8xdxv3qxgxl/0TpcGoN7q26i3eypI6zcrvm7BYbzT7y3GJ-XxbpIPh8
앱 지원 상한은 개정판 3입니다. 이 문서는 그 계약의 레포 사본입니다.

## 스키마

JSON 객체입니다. 생략한 필드는 기본값을 쓰고, 모르는 키는 무시합니다.
정규식은 href 또는 글 행 HTML에 매칭하며, 필드 패턴은 캡처 그룹 1이 값입니다.
페이지에 없는 필드는 비워 둡니다 — 지어내지 않습니다.

```json
{
  "version": 1,
  "name": "사이트 이름",
  "baseURL": "https://example.com/",
  "menuURL": "https://example.com/boards",
  "boardLinkPattern": "/board/[a-z0-9_]+$",
  "groupHeadingPattern": null,
  "postLinkPattern": "/board/[a-z0-9_]+/\\d+$",
  "authorPattern": null,
  "datePattern": null,
  "viewsPattern": null,
  "likesPattern": null,
  "commentCountPattern": null,
  "paginationParam": "page",
  "readerHideSelectors": [".site-header", "#sidebar"]
}
```

| 필드 | 설명 |
|---|---|
| `version` | 스키마 버전: 1 = 정규식만, 2 = `script` 포함(아래 참고) |
| `name` | 커뮤니티 표시 이름 |
| `baseURL` | 사이트 루트 URL (필수) |
| `menuURL` | 게시판 메뉴/인덱스 페이지. null이면 `baseURL` |
| `boardLinkPattern` | 게시판 링크로 볼 href 정규식 (필수) |
| `groupHeadingPattern` | 그룹 제목 정규식(그룹 1=제목). null이면 h2/h3/h4 |
| `postLinkPattern` | 글 링크로 볼 href 정규식 (필수) |
| `authorPattern` | 작성자 정규식(그룹 1=값) 또는 null |
| `datePattern` | 날짜 정규식 또는 null |
| `viewsPattern` | 조회수 정규식 또는 null |
| `likesPattern` | 추천수 정규식 또는 null |
| `commentCountPattern` | 댓글수 정규식 또는 null |
| `paginationParam` | 페이지 N 쿼리 파라미터 이름. 기본 `page` |
| `readerHideSelectors` | 리더 모드에서 추가로 숨길 CSS 셀렉터 |
| `generatedBy` | 설정을 생성한 AI의 이름/모델, 자기 신고 (선택; 미리보기/편집에 표시, AI 피드백에 포함) |

게시판 그룹은 메뉴 페이지에서 제목과 게시판 링크가 나오는 문서 순서를
따릅니다. 글 제목은 링크 텍스트에서, 메타데이터는 행 HTML에 필드 패턴을
적용해 가져오며, 나머지는 범용 분류기가 채웁니다.

## 한계 (v1)

- **정적 HTML만.** JS로 렌더링되는 SPA나 JSON API는 표현할 수 없습니다.
  다모앙처럼 SPA 라우터·내장 데이터·메모 API를 쓰는 사이트는 내장 파서가
  계속 담당합니다.
- **메뉴 페이지 하나.** 게시판은 단일 `menuURL`에서, 그룹은 제목 순서로만.
  페이지네이션되는 게시판 인덱스나 큐레이션 목록은 담을 수 없습니다.
- **글 = 앵커 + 행 정규식.** 게시판별 변형, 공지/집계 게시판 특례 없음.
- **페이지네이션은 쿼리 파라미터 하나** (`?page=N`). 경로 방식(`/page/2`),
  커서, API 페이지네이션 불가.
- **리더 모드는 숨김 셀렉터만.** 재스타일링이나 본문 추출 규칙 없음.
- **동작 규칙 없음.** 글 보기 링크 라우팅, 로그인/세션, 커스텀 헤더/UA,
  검색은 설정할 수 없습니다.
- 딥링크 페이로드는 디코딩 후 **32KB** 상한.

클래식한 서버 렌더링 게시판(뽐뿌, 오늘의유머, 대부분의 phpBB/XenForo류)은
v1으로 잘 커버하고, SPA/API 기반 사이트는 아래 v2 스크립트 설정을 씁니다.

## 스크립트 설정 (v2)

상태: **구현됨 (1–5단계)** — 엔진, 스키마/배관, 미리보기 UI, 인수
테스트인 다모앙 스크립트 설정
([examples/다모앙.commuse.json](examples/다모앙.commuse.json)), AI
프롬프트 v2 모드까지 완료. 남은 것은 6단계 공유 다듬기입니다. 이
섹션은 v1으로 표현할 수 없는 사이트 — 다모앙처럼 내장 `menus:[...]`
JS 리터럴, `postsData`, JSON 게시판 API를 쓰는 SPA/API 사이트 — 의
스펙입니다.

### 왜 스크립트 필드인가

v1 패턴은 href와 행 HTML에 매칭합니다. 게시판/글이 정적 HTML에 아예
없으면 깨집니다. 메뉴 데이터가 JS 리터럴로 내장되거나, 글이 JSON API
뒤에 있거나, 페이지네이션이 `?page=`가 아닌 API 페이지인 경우입니다.
fetch한 텍스트를 행으로 변환하는 작은 스크립트는 이 모두를 사이트별
Swift 코드 없이 커버하고, AI는 지금 v1 패턴을 생성하듯 스크립트도
생성할 수 있습니다.

### Lua가 아니라 JavaScript

| | JavaScript | Lua |
|---|---|---|
| 런타임 | JavaScriptCore가 iOS/macOS 내장 — 의존성 없음 | 인터프리터를 번들하고 유지해야 함 |
| AI 생성 | 모델이 JS를 안정적으로 작성, JSON 기본 내장 | 덜 흔함, JSON은 라이브러리 필요 |
| 샌드박스 | 호스트 객체를 노출하지 않은 `JSContext`는 구조적으로 변환 전용 | 샌드박스 가능하지만 임베딩 작업이 우리 몫 |
| 사이트 적합성 | 사이트가 이미 JS/JSON을 씀, 내장 리터럴을 바로 파싱 | 웹 데이터에 이점이 없음 |

결정: **JavaScriptCore 기반 JavaScript.** Lua는 검토 후 기각했습니다.
AI가 더 못 쓰는 언어를 얻으려고 인터프리터를 번들하는 것은, 이미
JS 형태인 데이터에 아무 이득이 없습니다.

### 스키마 v2 형태

v2는 선택적 필드 하나를 추가합니다. 나머지는 v1 그대로이며,
`script`가 없는 설정은 v1 설정입니다.

```json
{
  "version": 2,
  "name": "다모앙",
  "baseURL": "https://damoang.net/",
  "menuURL": "https://damoang.net/",
  "script": "function boards(html, url) { ... }\nfunction posts(html, url, page, board) { ... }\nfunction fetchURL(url, page, board) { ... }",
  "readerHideSelectors": []
}
```

- `script`가 있으면 `version: 2`가 필수입니다. 구버전 빌드가 스크립트를
  조용히 무시하지 않고 설정을 깔끔히 거부하게 하기 위해서입니다.
- 정규식 필드가 함께 있어도 됩니다. 스크립트가 예외를 던지거나, 빈
  결과를 내거나, 타임아웃하면 v1 패턴으로, 그다음 내장 파서로
  폴백합니다 — 지금과 같은 단계적 저하입니다.
- 스크립트 크기 상한: 설정 JSON 안에서 64KB. 딥링크 32KB 상한을
  넘으므로 스크립트 설정은 `.commuse.json` 파일로 주고받습니다.
  상한을 재검토하지 않는 한 딥링크는 v1 크기 채널로 남습니다.

### 스크립트 API

fetch는 전부 **앱이** 합니다 — 쿠키/세션, UA, 인코딩(windows-949 등),
canonical URL 재작성, 리다이렉트. 스크립트는 앱이 이미 fetch한
텍스트를 변환만 합니다. 함수 세 개, 만드는 목록에 해당하는 것만
필수이고 나머지는 선택입니다.

```js
// 메뉴 페이지 텍스트 -> 게시판 목록. `html`은 fetch한 menuURL 본문
// (사이트가 주는 대로 HTML 또는 JSON). 표시 순서대로 반환하고,
// `group`은 선택입니다.
function boards(html, url) {
  return [{ name: "자유게시판", url: "https://…/free", group: "커뮤" }];
}

// 게시판 페이지 텍스트 -> 글 행. `page`는 1부터. `board`는
// 목록을 만드는 게시판의 {name, url}(집계 게시판처럼 URL만으로
// 정체성을 알 수 없는 경우용) 또는 null. 페이지에 없는 필드는
// 비워 둡니다 — 지어내지 않습니다(v1과 같은 규칙).
function posts(html, url, page, board) {
  return [{
    title: "…", url: "https://…/free/12345",
    author: "…", date: "…", views: "1.4k",
    likes: "12", comments: "3", notice: false
  }];
}

// 선택: 게시판 N페이지를 어디서 fetch할지. "게시판 URL +
// paginationParam"이 아닐 때 씁니다. null이면 "더 없음/해당 없음".
// 반환된 URL은 앱이 평소 세션/UA 처리로 fetch해 posts()에 넘깁니다.
function fetchURL(url, page, board) {
  return page === 1 ? url : "https://…/api/boards/free/posts?page=" + page;
}
```

호스트 헬퍼(개정판 3): `extractLiteral(html, name)`은 내장 JS/JSON
리터럴(`name = [...]`, `name: {...}`, `"name": [...]`)을 문자열·이스케이프를
고려한 괄호 균형 스캔으로 추출해 파싱된 값을 반환하고, 없으면 `null`입니다.
중첩 리터럴을 비탐욕 정규식으로 자르지 말고 이 헬퍼를 쓰세요. 샘플에서
확인한 이름만 넘기고, 예외를 삼켜 빈 배열을 반환하지 마세요.

```js
const menus = extractLiteral(html, "menus") || [];
const postsData = extractLiteral(html, "postsData");
```

규칙:

- **페이지네이션은 관찰 근거로 구현합니다.** 구조 요약의 "페이지네이션
  힌트"(실제 링크에서 본 `?page={n}`, `/board/{n}` 등) 패턴대로
  `fetchURL`을 구현하고, `?page={n}` 형태면 `paginationParam`도 그
  파라미터 이름으로 맞춥니다. 근거가 있는데도 페이지 2 이상에서
  무조건 `null`을 반환하면 1페이지 전용 설정이 됩니다. 힌트가 전혀
  없을 때만 흔한 `?page=N`을 `paginationParam`으로 두고 `fetchURL`은
  생략합니다. 요약의 "API URL 힌트"에 page 파라미터가 있는 API
  형태가 있고 페이지 링크 패턴이 관찰되지 않았으면, `?page=N`
  폴백보다 그 API 형태를 `fetchURL`의 2페이지 이상 URL로
  우선하고, `posts()`가 JSON 응답 형태도 처리하게 합니다.
- **집계 게시판 주의.** 새글/모아보기/공감글 등에서 글 id만으로
  "게시판 URL/id"를 만들면 원래 게시판이 아닌 집계 경로로 가서 404가
  될 수 있습니다. 샘플에 글별 URL/게시판 경로 필드(board, slug, url
  등)가 있으면 그걸로 글 URL을 만들고, 없으면 그 한계를 감수하되
  작성자는 비워 둡니다. 요약의 "필드 값 예시 (슬러그형만)"에
  `source_board` 같은 필드의 값이 게시판 슬러그로 보이면 그 값으로
  글 URL을 만들어도 됩니다(글별 URL 필드가 있으면 그쪽 우선).
- **댓글수는 필드 전체 목록으로 확인합니다.** 샘플 객체는 잘릴 수
  있으니, 요약의 "필드 전체" 목록에 댓글수 후보가 있으면 `comments`에
  연결하고, "댓글수 필드 없음"이라고 적혀 있으면 비워 둡니다.
- 반환값은 평범한 JSON 형태 데이터(배열/객체/문자열/숫자/불리언)입니다.
  앱이 모든 행을 검증합니다. `name`/`title`과 파싱 가능한 `url`이
  필수이고, 나머지는 선택적 텍스트입니다.
- 반환된 행의 상대 URL은 fetch한 페이지 URL 기준으로 풀고, v1 행과
  같은 네이티브 규칙으로 canonical화합니다.
- 비동기, 콜백 없음. 호스트 함수는 `extractLiteral`뿐입니다. 목록 하나에 fetch가 두 번 필요한
  사이트(예: 메뉴 JSON + 게시판 JSON)는 v2 범위 밖입니다.
  `fetchURL`이 URL 하나를 고르고, 스크립트는 응답 하나를 파싱합니다.
- 결정적이고 부작용이 없어야 합니다. 같은 입력에 같은 행. 앱이
  한 함수를 여러 번 부를 수 있습니다(미리보기, 그다음 적용).

### 샌드박스와 상한

- **호스트 객체 없음.** `JSContext`는 표준 JS와 순수 텍스트 변환 헬퍼
  `extractLiteral` 외에 아무것도 노출하지
  않습니다. 네트워크, 파일 시스템, Keychain, 앱 상태, 앱으로 돌아오는
  `console` 브리지 모두 없습니다. 입력은 문자열, 출력은 데이터입니다.
  닿을 수 있는 것이 없으니 유출할 수도 없습니다.
- **타임아웃.** 호출마다 하드 예산 500ms. JavaScriptCore에는 공개
  인터럽트 API가 없어, 백그라운드 큐에서 실행하고 초과 시
  컨텍스트를 버립니다(결과 폐기, 추출 폴백). 버려진
  `while (true) {}`는 스스로 끝날 때까지 스레드를 점유하지만
  목록을 멈추게 하지는 못합니다. 악성 스크립트를 반복 호출하면
  스레드가 쌓일 수 있어 예산을 작게 잡고 호출마다 새 컨텍스트를
  씁니다.
- **출력 상한.** 게시판 500 / 페이지당 글 200, 필드 500자, 필드
  텍스트 총량 약 256KB. 상한을 넘는 출력은 잘라내며, 통째로
  신뢰하지 않습니다.
- **결과 검증.** v1과 같은 행 검증에 더해 URL은 http(s)여야 합니다.
  타 호스트 행 URL은 **허용**합니다(CDN 호스팅 게시판 존재).
  가져오기 미리보기가 타 호스트 게시판/글 행 옆에 호스트를
  표시해 기만 링크가 적용 전에 보이게 합니다.
- **미리보기 게이트.** 스크립트 설정도 v1과 똑같은 가져오기 흐름을
  거칩니다 — 실제 게시판/글 행 라이브 미리보기, 글 보기로 탭 이동,
  명시적 적용. 게시판 0개거나 미리보기에서 예외를 던지는 스크립트는
  적용할 수 없고, 기존 설정은 건드리지 않습니다.

## 가져오기 형식

모든 경로는 미리보기 후 확인을 거치며, 자동 적용되지 않습니다.
잘못된 링크/정규식/게시판 0개는 오류를 표시하고 기존 설정을 건드리지
않습니다. 적용 시 호스트로 기존 커뮤니티와 매칭하고, 없으면 새로 추가합니다.

### 파일

`사이트명.commuse.json` 파일(내용은 위 스키마 JSON)을 Commuse로 공유/열면
가져오기 미리보기가 열립니다. 분석 시트에서 파일 선택도 됩니다.
AI에게 분석을 요청할 때는 파일 첨부로 답해 달라고 요청합니다.

### 딥링크

```
commuse://import?config=<base64url>
```

`<base64url>`은 설정 JSON을 UTF-8로 인코딩한 뒤 base64url(`+`→`-`,
`/`→`_`, 패딩 `=` 제거)로 바꾼 것입니다. 예시
`{"name":"테스트","baseURL":"https://example.com/","boardLinkPattern":"/board/[a-z]+$","postLinkPattern":"/board/[a-z]+/\\d+$"}`:

```
commuse://import?config=eyJuYW1lIjogIlx1ZDE0Y1x1YzJhNFx1ZDJiOCIsICJiYXNlVVJMIjogImh0dHBzOi8vZXhhbXBsZS5jb20vIiwgImJvYXJkTGlua1BhdHRlcm4iOiAiL2JvYXJkL1thLXpdKyQiLCAicG9zdExpbmtQYXR0ZXJuIjogIi9ib2FyZC9bYS16XSsvXFxkKyQifQ
```

링크는 코드 블록이나 마크다운으로 감싸지 말고 평문 한 줄로 적어야
탭할 수 있습니다. 스크립트 설정에는 딥링크가 없습니다: 생성하면 아무것도
나오지 않고, 스크립트가 든 링크 페이로드는 거부됩니다 —
`.commuse.json` 파일(또는 붙여넣은 JSON)로 같은 미리보기 게이트를
거칩니다.

### 클립보드 / 붙여넣기

링크나 설정 JSON을 복사한 채 앱으로 돌아오면 가져오기 제안 배너가 뜹니다.
분석 시트에 JSON/링크를 붙여넣는 것은 최후 폴백입니다.

