/**
 * 빌드 후 프리렌더(정적 HTML 생성) 스크립트
 *
 * 왜 필요한가:
 *   이 사이트는 Vite + React CSR이라 dist/index.html 에 <div id="root"></div> 만 남는다.
 *   GPTBot·ClaudeBot·PerplexityBot 등 JS를 실행하지 않는 크롤러는 본문을 0자로 받아
 *   AI 검색·생성형 엔진에 인용될 수 없다. 빌드 시 React 트리를 문자열로 렌더해
 *   #root 안에 넣어 두면, 크롤러는 완성된 본문·제목·FAQ를 그대로 읽는다.
 *
 * 동작:
 *   1) vite build            → dist/ (클라이언트 번들 + 빈 #root)
 *   2) vite build --ssr ...   → dist-ssr/entry-server.js
 *   3) 이 스크립트가 render() 결과를 dist/index.html 의 #root 에 주입
 *
 * 주의:
 *   - 앱은 createRoot 로 마운트되므로 브라우저에서는 프리렌더 내용을 그대로 대체한다.
 *     (하이드레이션 불일치 없음. 크롤러·저사양 환경에서는 정적 본문이 그대로 보인다.)
 *   - 화면 문구를 바꾸면 프리렌더 결과도 자동으로 따라온다(빌드마다 재생성).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distIndex = path.join(rootDir, 'dist', 'index.html');
const ssrEntry = path.join(rootDir, 'dist-ssr', 'entry-server.js');
const EMPTY_ROOT = /<div id="root">\s*<\/div>/;

function fail(message) {
  console.error(`[prerender] ${message}`);
  process.exit(1);
}

function textLength(html) {
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return body.replace(/\s+/g, ' ').trim().length;
}

if (!fs.existsSync(distIndex)) fail('dist/index.html 이 없습니다. 먼저 vite build 를 실행하세요.');
if (!fs.existsSync(ssrEntry)) fail('dist-ssr/entry-server.js 가 없습니다. vite build --ssr 를 먼저 실행하세요.');

const { render } = await import(pathToFileURL(ssrEntry).href);
const appHtml = render();

const baseHtml = fs.readFileSync(distIndex, 'utf-8');
if (!EMPTY_ROOT.test(baseHtml)) {
  fail('dist/index.html 의 <div id="root"></div> 를 찾지 못했습니다. 빈 루트가 아니면 중복 주입을 피하려 중단합니다.');
}

const prerenderedHtml = baseHtml.replace(EMPTY_ROOT, () => `<div id="root">${appHtml}</div>`);
fs.writeFileSync(distIndex, prerenderedHtml, 'utf-8');

const before = textLength(baseHtml);
const after = textLength(prerenderedHtml);
console.log(`[prerender] dist/index.html 본문 ${before}자 → ${after}자 (주입 ${appHtml.length}바이트)`);
if (after < before + 1000) {
  console.warn('[prerender] 경고: 주입된 본문이 예상보다 짧습니다. 렌더 결과를 확인하세요.');
}
console.log('[prerender] 완료: JS 미실행 크롤러도 본문·FAQ를 읽을 수 있습니다.');
