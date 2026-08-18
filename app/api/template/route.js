import { detectFormat, parse } from 'kordoc';

export const runtime = 'nodejs';
export const maxDuration = 120;

const supportedExtensions = new Set(['hwp', 'hwpx', 'docx', 'pdf', 'xlsx', 'xls']);
const maxFileBytes = 25 * 1024 * 1024;

export async function POST(request) {
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!file || typeof file.arrayBuffer !== 'function') return json({ ok: false, error: '업로드된 파일을 찾을 수 없습니다.' }, 400);
    const fileName = String(file.name || '업로드 파일');
    const extension = fileName.toLowerCase().split('.').pop();
    if (!supportedExtensions.has(extension)) return json({ ok: false, fileName, error: `지원하지 않는 파일 형식입니다: .${extension || 'unknown'}. 지원 형식은 .hwp, .hwpx, .docx, .pdf, .xlsx, .xls입니다.` }, 415);
    if (file.size > maxFileBytes) return json({ ok: false, fileName, error: '파일 크기가 25MB를 초과했습니다.' }, 413);
    const buffer = Buffer.from(await file.arrayBuffer());
    let detected = extension;
    try { detected = detectFormat(buffer) || extension; } catch { /* parser will provide the detailed format error */ }
    if (!supportedExtensions.has(detected) && !(detected === 'hwp3' || detected === 'hwpml')) return json({ ok: false, fileName, fileType: detected, error: `파일 확장자와 실제 문서 형식이 일치하지 않습니다. 감지된 형식: ${detected}` }, 415);
    const result = await parse(buffer);
    if (!result.success) return json({ ok: false, fileName, fileType: detected, error: `${detected.toUpperCase()} 분석 실패: ${result.error || '문서 내용을 읽지 못했습니다.'}`, code: result.code || 'PARSE_ERROR' }, 422);
    const markdown = String(result.markdown || '').trim();
    if (!markdown) return json({ ok: false, fileName, fileType: detected, error: `${detected.toUpperCase()} 분석 실패: 추출된 텍스트가 없습니다. 이미지 기반 문서이거나 손상된 파일일 수 있습니다.` }, 422);
    const headings = (markdown.match(/^#{1,6}\s+.+$/gm) || []).slice(0, 100);
    const structure = { headings, outline: result.outline || [], pageCount: result.pageCount || null, warnings: (result.warnings || []).slice(0, 20).map((warning) => warning.message || String(warning)) };
    return json({ ok: true, fileName, fileType: detected, markdown: markdown.slice(0, 40000), structure, message: '문서 형식 분석이 완료되었습니다.' });
  } catch (error) {
    return json({ ok: false, error: `문서 분석 중 오류가 발생했습니다: ${error?.message || '알 수 없는 오류'}` }, 500);
  }
}

function json(body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } }); }
