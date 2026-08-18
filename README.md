# Briefly · 이슈 대응·성과 보고서 초안 생성기

키워드, 기사 본문, 검색 범위와 문서 양식을 바탕으로 이슈 대응 보고서 초안을 만드는 웹 애플리케이션입니다.

## 주요 기능

- OpenAI Web Search와 Gemini Google Search Grounding 병렬 검색
- HWP, HWPX, DOCX, PDF, XLSX, XLS 문서 양식 분석
- 업로드 양식의 제목·항목·문단 구조를 보고서 생성 프롬프트에 반영
- OpenAI·Gemini 결과와 참고 출처를 별도 표시
- API 키는 브라우저 `sessionStorage`에만 저장

## 실행

Node.js 18 이상이 필요합니다.

```bash
npm install
npm run build
npm run dev
```

브라우저에서 http://localhost:4173 을 엽니다.

## 보안

API 키는 소스 코드, 서버 로그, 보고서 결과에 저장하지 않습니다. 실제 API 키는 `.env` 파일이나 GitHub에 커밋하지 말고, 화면의 세션 입력 영역에서만 사용하세요. `.env.example`에는 빈 값만 포함되어 있습니다.
