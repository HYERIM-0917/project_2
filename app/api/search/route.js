export const runtime = 'nodejs';
export const maxDuration = 120;

const OPENAI_MODEL = 'gpt-5.6-luna';
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 120_000;
const MAX_SOURCES = 20;

const sourceInstructions = {
  public: '정부·공공기관 자료(가능하면 go.kr, gov.kr 및 공식 기관 사이트)',
  research: '연구·학술 자료(학술지, 연구기관, 대학, 공식 연구 데이터베이스)',
  news: '뉴스 자료(주요 언론사와 통신사)',
  company: '기업 자료(기업 공식 발표, 공시, 공식 보고서)',
  global: '국제기구 자료(UN, OECD, World Bank, IMF, WHO 등)',
};
const sourceDomains = {
  public: ['go.kr', 'gov.kr', 'gov.uk', 'europa.eu'],
  research: ['kci.go.kr', 'nih.gov', 'pubmed.ncbi.nlm.nih.gov', 'nature.com', 'sciencedirect.com'],
  news: ['yna.co.kr', 'reuters.com', 'apnews.com', 'bbc.com'],
  company: ['samsung.com', 'lg.com', 'microsoft.com', 'apple.com', 'google.com'],
  global: ['un.org', 'oecd.org', 'worldbank.org', 'imf.org', 'who.int'],
};

export async function POST(request) {
  let payload;
  try { payload = await request.json(); } catch { return json({ error: '요청 본문을 읽을 수 없습니다.' }, 400); }
  const { input = '', reportType = 'one-page', period = '30d', sources = [], openaiKey = '', geminiKey = '', template = null } = payload || {};
  if (!String(input).trim()) return json({ error: '키워드 또는 기사 본문을 입력해주세요.' }, 400);
  if (!openaiKey && !geminiKey) return json({ error: 'OpenAI 또는 Gemini API 키를 하나 이상 입력해주세요.', results: { openai: { ok: false, error: 'API 키가 입력되지 않았습니다.' }, gemini: { ok: false, error: 'API 키가 입력되지 않았습니다.' } } }, 400);

  const jobs = [];
  if (openaiKey) jobs.push(callOpenAI({ apiKey: openaiKey, input, reportType, period, sources, template }).then((result) => ['openai', result]));
  if (geminiKey) jobs.push(callGemini({ apiKey: geminiKey, input, reportType, period, sources, template }).then((result) => ['gemini', result]));
  const settled = await Promise.allSettled(jobs);
  const results = { openai: null, gemini: null };
  settled.forEach((entry) => {
    if (entry.status === 'fulfilled') results[entry.value[0]] = entry.value[1];
    else results[entry.reason?.provider || 'openai'] = { ok: false, error: safeError(entry.reason) };
  });
  const success = Object.values(results).some((result) => result?.ok);
  return json({ ok: success, results }, success ? 200 : 502);
}

async function callOpenAI({ apiKey, input, reportType, period, sources, template }) {
  try {
    const response = await fetchWithTimeout('https://api.openai.com/v1/responses', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ model: OPENAI_MODEL, store: false, tools: [{ type: 'web_search', search_context_size: 'high', filters: { allowed_domains: allowedDomains(sources) } }], input: buildPrompt({ input, reportType, period, sources, provider: 'OpenAI', template }) }) });
    const body = await readJson(response);
    if (!response.ok) return { ok: false, error: apiError(body, response.status) };
    const citations = extractOpenAICitations(body);
    return { ok: true, provider: 'OpenAI Web Search', model: OPENAI_MODEL, report: normalizeReport(body.output_text || extractText(body), citations), sources: citations };
  } catch (error) { return { ok: false, error: safeError(error) }; }
}

async function callGemini({ apiKey, input, reportType, period, sources, template }) {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetchWithTimeout(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: buildPrompt({ input, reportType, period, sources, provider: 'Gemini', template }) }] }], tools: [{ google_search: {} }] }) });
    const body = await readJson(response);
    if (!response.ok) return { ok: false, error: apiError(body, response.status) };
    const citations = extractGeminiCitations(body);
    return { ok: true, provider: 'Gemini Google Search', model: GEMINI_MODEL, report: normalizeReport(extractGeminiText(body), citations), sources: citations };
  } catch (error) { return { ok: false, error: safeError(error) }; }
}

function buildPrompt({ input, reportType, period, sources, provider, template }) {
  const periodText = { '7d': '최근 7일', '30d': '최근 30일', '1y': '최근 1년', all: '전체 기간' }[period] || '최근 30일';
  const sourceText = sources.map((source) => sourceInstructions[source]).filter(Boolean).join('; ') || '신뢰할 수 있는 공식 자료와 주요 언론';
  const templateText = template?.markdown ? `\n\n[업로드 양식 분석 결과]\n파일명: ${template.fileName || '업로드 문서'}\n파일 형식: ${template.fileType || 'unknown'}\n다음 Markdown의 제목·항목·문단 순서와 표 구조를 최대한 유지해 보고서 결과를 작성하세요. 양식의 빈칸이나 자리표시자는 검색 근거로 채우되, 원본 형식 자체를 설명하지 말고 양식을 따른 결과만 반환하세요.\n${String(template.markdown).slice(0, 30000)}` : '';
  return `당신은 한국어 정책·이슈 분석 보고서 작성자입니다. ${provider} 검색을 사용해 최신 근거를 확인하세요.\n\n주제/원문: ${String(input).slice(0, 12000)}\n보고서 유형: ${reportType === 'status' ? '현황-문제점-대응방향' : '보고용 1장 페이퍼'}\n검색 기간: ${periodText}. 검색 결과와 본문에 이 기간 조건을 반드시 반영하세요.\n검색 소스 유형: ${sourceText}. 이 유형에 맞는 자료를 우선 사용하세요.${templateText}\n\n다음 형식의 JSON만 반환하세요: {"title":"...","핵심 요약":"...","현황":"...","문제점":"...","대응방향":"...","효과성":"...","시사점":"..."}. 각 근거 문장 뒤에는 검색 출처 순서에 맞춰 [1], [2] 형태의 인용 번호를 붙이고, 확인되지 않은 수치나 사실은 단정하지 마세요.`;
}

function allowedDomains(sources) { return [...new Set(sources.flatMap((source) => sourceDomains[source] || []))]; }
function normalizeReport(raw, citations) {
  let data = null;
  try { data = JSON.parse(String(raw).replace(/^```json\s*|\s*```$/g, '').trim()); } catch { /* fallback to plain model output */ }
  const text = String(raw || '').trim();
  const sections = data || { title: '이슈 대응·성과 보고서 초안', '핵심 요약': text || '검색 결과가 없습니다.', '현황': '', '문제점': '', '대응방향': '', '효과성': '', '시사점': '' };
  const marker = citations.length ? ` [${Math.min(1, citations.length)}]` : '';
  return { title: sections.title || '이슈 대응·성과 보고서 초안', sections: ['핵심 요약', '현황', '문제점', '대응방향', '효과성', '시사점'].map((key) => ({ title: key, text: String(sections[key] || '검토된 자료에서 별도 내용이 확인되지 않았습니다.') + (marker && !String(sections[key] || '').match(/\[\d+\]/) ? marker : '') })) };
}
function extractOpenAICitations(body) { const found = []; walk(body, (value) => { if (value?.type === 'url_citation' && value.url) found.push({ title: value.title || value.url, url: value.url }); if (value?.type === 'url' && value.url && value.title) found.push({ title: value.title, url: value.url }); }); return uniqueSources(found); }
function extractGeminiCitations(body) { const found = []; for (const chunk of body?.candidates?.[0]?.groundingMetadata?.groundingChunks || []) { const web = chunk.web; if (web?.uri) found.push({ title: web.title || web.uri, url: web.uri }); } return uniqueSources(found); }
function extractGeminiText(body) { return (body?.candidates?.[0]?.content?.parts || []).map((part) => part.text || '').join('\n').trim(); }
function extractText(value) { let text = ''; walk(value, (item) => { if (item?.type === 'output_text' && item.text) text += `${item.text}\n`; }); return text.trim(); }
function walk(value, callback) { if (!value || typeof value !== 'object') return; callback(value); if (Array.isArray(value)) value.forEach((item) => walk(item, callback)); else Object.values(value).forEach((item) => walk(item, callback)); }
function uniqueSources(items) { const seen = new Set(); return items.filter((item) => { const url = canonicalUrl(item.url); if (!url || seen.has(url)) return false; seen.add(url); item.url = url; return true; }).slice(0, MAX_SOURCES); }
function canonicalUrl(value) { try { const url = new URL(value); [...url.searchParams.keys()].filter((key) => /^(utm_|fbclid$|gclid$)/i.test(key)).forEach((key) => url.searchParams.delete(key)); url.hash = ''; url.pathname = url.pathname.replace(/\/+$/, '') || '/'; return url.toString(); } catch { return ''; } }
async function fetchWithTimeout(url, options) { const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS); try { return await fetch(url, { ...options, signal: controller.signal }); } finally { clearTimeout(timer); } }
async function readJson(response) { try { return await response.json(); } catch { return {}; } }
function apiError(body, status) { return body?.error?.message || body?.error?.status || `API 요청 실패 (${status})`; }
function safeError(error) { return error?.name === 'AbortError' ? 'API 요청 시간이 초과되었습니다(120초).' : error?.message || '알 수 없는 API 오류가 발생했습니다.'; }
function json(body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } }); }
