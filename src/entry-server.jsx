import { renderToString } from 'react-dom/server';
import App from './App.jsx';

/**
 * 프리렌더 전용 엔트리 (빌드 시에만 사용)
 * - scripts/prerender.mjs 가 dist-ssr/entry-server.js 를 불러 render()를 실행한다.
 * - 결과 HTML을 dist/index.html 의 <div id="root"> 안에 주입해
 *   JS를 실행하지 않는 크롤러(GPTBot·ClaudeBot·PerplexityBot·Yeti 등)도 본문을 읽게 한다.
 */
export function render() {
  return renderToString(<App />);
}
