import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { translations } from './translations';
import { COUPANG_URL, VETALIS_URL, AGROKOREA_URL, CONTACT } from './constants';
import { CHAT_API_URL } from './config';
import GoldenTimeTimer from './components/GoldenTimeTimer';
import StickyBottomCTA from './components/StickyBottomCTA';
import SkipNav from './components/SkipNav';
import AccessibilityWidget from './components/AccessibilityWidget';
import FaqSection from './components/FaqSection';



const VetacolLanding = () => {
  // 브라우저 언어 자동 감지 및 localStorage 저장값 복원
  const detectLang = () => {
    // 프리렌더(SSR)에는 window/localStorage가 없다 → 한국어 기본값
    if (typeof window === 'undefined') return 'ko';
    try {
      const saved = localStorage.getItem('vetacol_lang');
      if (saved && (saved === 'ko' || saved === 'en' || saved === 'fr')) {
        return saved;
      }
    } catch {}
    const nav = (navigator.language || navigator.userLanguage || 'ko').toLowerCase();
    if (nav.startsWith('fr')) return 'fr';
    if (nav.startsWith('en')) return 'en';
    return 'ko';
  };
  const [lang, setLang] = useState(detectLang);
  const t = translations[lang] || translations.ko;

  // 언어 변경 핸들러 (localStorage 저장 동기화)
  const handleLanguageChange = (newLang) => {
    setLang(newLang);
    try {
      localStorage.setItem('vetacol_lang', newLang);
    } catch {}
  };

  // html lang 속성 및 SEO meta 동적 설정 (문화권 존중 & 스크린리더 언어 전환)
  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('dir', 'ltr');
    if (t?.meta?.title) {
      document.title = t.meta.title;
    }
    if (t?.meta?.desc) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute('content', t.meta.desc);
      }
    }
  }, [lang, t]);


  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { id: 'init', role: 'ai', content: t.chatbot.initialMsg }
  ]);
  const [chatInput, setChatInput] = useState('');
  const chatMessagesEndRef = useRef(null);

  // 챗봇 열릴 때 Esc 키로 닫기 지원 (접근성 향상)
  useEffect(() => {
    if (!isChatOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsChatOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isChatOpen]);

  useEffect(() => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // 언어 전환 시 대화가 아직 시작 전(초기 인사말만 있는 상태)이면
  // 초기 인사말을 새 언어로 갱신한다. 이미 대화가 진행 중이면 덮어쓰지 않는다.
  useEffect(() => {
    setChatMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'init') {
        return [{ id: 'init', role: 'ai', content: t.chatbot.initialMsg }];
      }
      return prev;
    });
  }, [lang, t.chatbot.initialMsg]);

  const sendMessage = async (text) => {
    const userMessage = text.trim();
    if (!userMessage) return;

    setChatMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', content: userMessage }]);

    const typingId = `typing-${Date.now()}`;
    const errorMsg = t.chatbot.error;
    setChatMessages(prev => [...prev, { id: typingId, role: 'ai', content: t.chatbot.typing, isTyping: true }]);

    let aiResponse = null;
    try {
      if (!CHAT_API_URL) {
        console.warn('Chat API URL not configured');
      } else {
        const response = await fetch(CHAT_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ product: 'vetacol', message: userMessage, language: lang })
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        aiResponse = data.reply || null;
      }
    } catch {
      console.error('Chat API error');
      aiResponse = null;
    }

    setChatMessages(prev => {
      const filtered = prev.filter(msg => msg.id !== typingId);
      return [...filtered, { id: `${typingId}-reply`, role: 'ai', content: aiResponse || errorMsg }];
    });
  };

  const handleChatSubmit = (e) => {
    e.preventDefault();
    sendMessage(chatInput);
    setChatInput('');
  };

  return (
    <div className="min-h-screen font-sans text-gray-800 bg-slate-50 selection:bg-[#00513b] selection:text-white relative break-keep">

      {/* ♿ 건너뛰기 링크 (키보드/스크린리더 최우선) */}
      <SkipNav t={t} />

      {/* ♿ 좌측 고정 접근성 위젯 */}
      <AccessibilityWidget t={t} />

      {/* 1. 최상단 신뢰도 배너 (모바일 줄바꿈 및 아이콘 찌그러짐 방지 최적화) */}
      <div className="bg-[#002b1f] text-emerald-300 text-xs sm:text-sm py-2 sm:py-2.5 px-3 sm:px-4 text-center font-medium tracking-wide border-b border-emerald-800/40">
        <div className="flex items-center justify-center gap-1.5 max-w-5xl mx-auto">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="leading-snug break-keep">{t.banner}</span>
        </div>
      </div>

      {/* 2. 로타갈(Rotagal) 스타일 상단 내비게이션 헤더 바 (모바일 최적화: 토글 20% 축소 및 레이아웃 깨짐 방지) */}
      <nav id="main-nav" className="sticky top-0 z-50 bg-[#00513b]/95 backdrop-blur-md border-b border-white/15 px-2.5 sm:px-8 py-2 sm:py-3 shadow-lg transition-all" aria-label="주요 네비게이션">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3">
          {/* 좌측: 로고 및 제품명 (Rotagal 스타일 브랜딩 - 모바일에서 유연한 너비 적용) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center shadow-md border border-yellow-200 shrink-0">
              <span className="text-base sm:text-2xl">🐮</span>
            </div>
            <div className="flex flex-col text-left min-w-0">
              <div className="flex items-center gap-1 sm:gap-1.5">
                <span className="text-base sm:text-2xl font-black tracking-tight text-white drop-shadow leading-none">
                  VETACOL
                </span>
                <span className="px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-xs font-extrabold bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded leading-none shrink-0">
                  {lang === 'ko' ? '베타콜' : 'Colostrum'}
                </span>
              </div>
              <span className="text-[8px] sm:text-xs font-semibold text-emerald-200/80 tracking-tighter sm:tracking-wide truncate">
                VETALIS France × Agrokorea
              </span>
            </div>
          </div>

          {/* 우측: 외국어 토글 스위치 (모바일에서 버튼 크기 20% 이상 축소 및 간격 최적화로 잘림 100% 해결) */}
          <div className="inline-flex items-center bg-black/35 backdrop-blur-md border border-white/20 p-0.5 sm:p-1 rounded-full shadow-inner shrink-0">
            <button
              onClick={() => handleLanguageChange('ko')}
              className={`px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-sm font-extrabold tracking-tight sm:tracking-normal transition-all duration-300 ${lang === 'ko'
                ? 'bg-gradient-to-r from-emerald-500 to-[#00513b] text-white shadow-md scale-105'
                : 'text-emerald-100/70 hover:text-white'
                }`}
            >
              한국어
            </button>
            <button
              onClick={() => handleLanguageChange('en')}
              className={`px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-sm font-extrabold tracking-tight sm:tracking-normal transition-all duration-300 ${lang === 'en'
                ? 'bg-gradient-to-r from-emerald-500 to-[#00513b] text-white shadow-md scale-105'
                : 'text-emerald-100/70 hover:text-white'
                }`}
            >
              English
            </button>
            <button
              onClick={() => handleLanguageChange('fr')}
              className={`px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-sm font-extrabold tracking-tight sm:tracking-normal transition-all duration-300 ${lang === 'fr'
                ? 'bg-gradient-to-r from-emerald-500 to-[#00513b] text-white shadow-md scale-105'
                : 'text-emerald-100/70 hover:text-white'
                }`}
            >
              Français
            </button>
          </div>
        </div>
      </nav>

      {/* 3시간 골든타임 시계 타이머 */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8" aria-label="골든타임 카운트다운">
        <GoldenTimeTimer t={t} />
      </div>

      {/* ===== 메인 콘텐츠 영역 (스크린리더 id 앵커) ===== */}
      <main id="main-content" aria-label="메인 콘텐츠">



      {/* 3. 히어로 섹션 (상단 여백 pt-24 -> pt-8 sm:pt-12로 대폭 최적화하여 공백 제거) */}
      <header className="relative bg-gradient-to-br from-[#00513b] via-[#00664a] to-[#003828] text-white pt-8 pb-16 sm:pt-12 sm:pb-24 px-6 overflow-hidden shadow-xl">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-80 bg-gradient-to-r from-emerald-400/10 via-teal-300/10 to-transparent rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10 space-y-4">
          {/* 1. 타겟 배지 (한우/젖소 송아지 및 어린 반추가축 안내) */}
          <div className="flex flex-col items-center gap-1.5 pt-2">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500/25 via-yellow-500/25 to-amber-500/25 backdrop-blur-md rounded-full text-xs sm:text-base font-extrabold tracking-wide border border-amber-400/50 shadow-lg text-amber-200">
              <span>{t.hero.targetBadge}</span>
            </div>
            <p className="text-[11px] sm:text-xs text-emerald-200/90 font-medium tracking-tight text-center max-w-xl break-keep">
              {t.hero.ruminantNote}
            </p>
          </div>

          {/* 2. 유럽 선택 초유 영양제 배지 */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/10 backdrop-blur-md rounded-full text-xs sm:text-sm font-semibold tracking-wide border border-white/20 shadow-inner mt-2">
            <span>{t.hero.badge}</span>
          </div>

          {/* 3. 명확한 5초 인지 메인 타이틀 (초유 전면 강조 & 모바일 고대비 가독성) */}
          <h1 className="text-3xl sm:text-6xl font-black tracking-tight text-white drop-shadow-lg leading-tight break-keep pt-2">
            {t.hero.title1} <br className="sm:hidden" />
            <span className="text-amber-300 font-extrabold drop-shadow-md">{t.hero.title2}</span>{' '}
            <span className="text-2xl sm:text-4xl font-black text-emerald-100">{t.hero.title3}</span>
          </h1>

          <p className="text-base sm:text-2xl text-white/95 font-medium max-w-2xl mx-auto pt-3 leading-relaxed break-keep drop-shadow">
            {t.hero.subtitle1} <strong className="text-amber-300 font-bold underline decoration-amber-400 decoration-3 underline-offset-4">{t.hero.subtitleHighlight}</strong>{t.hero.subtitle2}
            <br className="hidden sm:inline" /> {t.hero.subtitle3}
          </p>

          {/* 4. 프랑스 VETALIS 공식 신뢰 보증 박스 (Why Vetacol? - 첫 화면 직관적 보증 및 URL 노출) */}
          <div className="max-w-xl mx-auto mt-6 p-4 rounded-2xl bg-black/40 backdrop-blur-md border border-emerald-400/40 shadow-2xl text-left sm:text-center space-y-1.5 transition-all hover:border-emerald-400/70">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-bold text-white">
              <span>{t.hero.trustTitle}</span>
              <a
                href={VETALIS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-300 hover:text-amber-300 underline underline-offset-2 transition-colors font-semibold"
              >
                {t.hero.trustUrlText} <span className="text-[10px]">↗</span>
              </a>
            </div>
            <p className="text-[11px] sm:text-xs text-emerald-200/90 leading-normal break-keep">
              {t.hero.trustSub}
            </p>
          </div>

          {/* 5. 간편 요약 배지 (모바일 1열 카드/2열 그리드 최적화로 가독성 극대화) */}
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap justify-center gap-2.5 sm:gap-3 pt-6 text-xs sm:text-sm font-semibold max-w-md sm:max-w-none mx-auto">
            <div className="bg-black/30 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-white/20 flex items-center justify-center sm:justify-start gap-2 text-white shadow-sm">
              <span className="text-base">💉</span> <span>{t.hero.badge1}</span>
            </div>
            <div className="bg-black/30 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-white/20 flex items-center justify-center sm:justify-start gap-2 text-white shadow-sm">
              <span className="text-base">⚡</span> <span>{t.hero.badge2}</span>
            </div>
            <div className="bg-black/30 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-white/20 flex items-center justify-center sm:justify-start gap-2 text-white shadow-sm">
              <span className="text-base">🏆</span> <span>{t.hero.badge3}</span>
            </div>
          </div>

          {/* 쿠팡 즉시 구매 CTA 버튼 — 좌우 대칭 rounded-full 패턴 (파보겔/로타갈 통일 디자인) */}
          <div className="pt-8 flex flex-col sm:flex-row justify-center items-stretch gap-3 sm:gap-4">
            <a
              href={COUPANG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-initial w-full sm:w-auto px-6 sm:px-8 py-4 sm:py-5 bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-500 text-slate-900 font-black text-base sm:text-lg rounded-full shadow-xl hover:shadow-amber-500/30 transform hover:-translate-y-1 transition-all duration-300 flex items-center justify-center gap-2.5 group border-2 border-yellow-200 animate-bounce sm:animate-none"
            >
              <span className="text-xl">🚀</span>
              <span>{t.hero.coupangBtn}</span>
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </a>
            <div className="flex-1 sm:flex-initial w-full sm:w-auto text-xs sm:text-sm text-emerald-200 font-semibold flex items-center justify-center gap-1.5 bg-black/30 px-5 py-4 sm:py-5 rounded-full border border-white/20 whitespace-nowrap">
              <span className="text-amber-400 text-base">⚡</span> {t.hero.coupangSub}
            </div>
          </div>
        </div>
      </header>

      {/* 헤더 침범(-mt-12) 제거 및 간격 조정(py-12) */}
      <div className="max-w-5xl mx-auto px-4 py-12 relative z-20 space-y-16 pb-32">

        {/* 3. 4대 특장점 (Why Vetacol?) */}
        <section className="bg-white p-6 sm:p-10 rounded-3xl shadow-xl border border-gray-100">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-xs font-bold text-emerald-600 tracking-widest uppercase mb-1">{t.benefits.why}</h2>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              {t.benefits.title1} <span className="text-[#00513b]">{t.benefits.title2}</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {t.benefits.items.map((item, idx) => (
              <div key={idx} className="p-6 rounded-2xl bg-gradient-to-b from-slate-50 to-white border border-gray-200/80 shadow-sm hover:shadow-md hover:border-emerald-500/50 transition-all duration-300 group">
                <div className="text-4xl mb-3 transform group-hover:scale-110 transition-transform duration-200">{item.icon}</div>
                <h4 className="text-lg font-bold text-gray-900 group-hover:text-[#00513b] transition-colors">{item.title}</h4>
                <p className="text-xs font-semibold text-emerald-700 mt-0.5 mb-2">{item.sub}</p>
                <p className="text-xs text-gray-500 leading-relaxed break-keep">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3.5. 공식 해설 동영상 (비디오 플레이어) */}
        <section className="bg-gradient-to-br from-slate-900 via-[#003828] to-slate-900 text-white p-6 sm:p-10 rounded-3xl shadow-2xl border border-emerald-500/30 relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-32 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

          <div className="text-center max-w-2xl mx-auto mb-8 relative z-10">
            <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-full text-xs font-semibold uppercase tracking-wider">
              {t.video.badge}
            </span>
            <h2 className="text-2xl sm:text-4xl font-black mt-3 mb-2">
              <span className="text-emerald-400">{t.video.title1}</span> {t.video.title2}
            </h2>
            <p className="text-xs sm:text-sm text-gray-300 leading-relaxed break-keep">
              {t.video.desc}
            </p>
          </div>

          {/* 16:9 비디오 플레이어 컨테이너 */}
          <div className="max-w-4xl mx-auto rounded-2xl overflow-hidden shadow-2xl border-2 border-emerald-500/40 bg-black aspect-video relative z-10 group">
            <video
              className="w-full h-full object-cover"
              controls
              preload="metadata"
              playsInline
              poster="./og_image.png"
            >
              <source src="./vetacol_video3.mp4" type="video/mp4" />
              {t.video.noSupport}
            </video>
          </div>

          {/* 영상 핵심 하이라이트 요약 */}
          <div className="max-w-4xl mx-auto mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 relative z-10 text-center">
            <div className="bg-slate-800/80 p-3.5 rounded-xl border border-white/10 flex flex-col items-center">
              <span className="text-xs font-bold text-amber-400 mb-0.5">{t.video.step1Title}</span>
              <p className="text-[11px] text-gray-300">{t.video.step1Desc}</p>
            </div>
            <div className="bg-slate-800/80 p-3.5 rounded-xl border border-white/10 flex flex-col items-center">
              <span className="text-xs font-bold text-emerald-400 mb-0.5">{t.video.step2Title}</span>
              <p className="text-[11px] text-gray-300">{t.video.step2Desc}</p>
            </div>
            <div className="bg-slate-800/80 p-3.5 rounded-xl border border-white/10 flex flex-col items-center">
              <span className="text-xs font-bold text-teal-300 mb-0.5">{t.video.step3Title}</span>
              <p className="text-[11px] text-gray-300">{t.video.step3Desc}</p>
            </div>
          </div>

          {/* 영상 시청 후 구매 유도 CTA */}
          <div className="mt-8 text-center relative z-10">
            <a
              href={COUPANG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-500 text-slate-900 font-black text-sm sm:text-base rounded-xl shadow-lg hover:shadow-xl transition-all border border-yellow-200"
            >
              <span>{t.video.cta}</span>
              <span>→</span>
            </a>
          </div>
        </section>

        {/* 4. 추천 송아지 타겟 섹션 */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              {t.targets.title1} <span className="bg-gradient-to-r from-[#00513b] to-emerald-600 bg-clip-text text-transparent">{t.targets.title2}</span>
            </h2>
            <p className="text-sm sm:text-base text-gray-600 mt-2">{t.targets.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {t.targets.items.map((target, idx) => (
              <div key={idx} className={`bg-white p-6 rounded-2xl border-2 ${target.borderColor} shadow-md hover:shadow-xl transition-all duration-300 relative overflow-hidden flex flex-col justify-between`}>
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-3xl font-black text-gray-200">{target.num}</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${target.badgeBg}`}>{target.tag}</span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-1">{target.title}</h3>
                  <p className="text-xs font-semibold text-gray-500 mb-3">{target.sub}</p>
                  <p className="text-sm text-gray-600 leading-relaxed break-keep">{target.desc}</p>
                </div>
                <div className="mt-6 pt-4 border-t border-gray-100 flex items-center text-xs font-bold text-[#00513b]">
                  <span>{t.targets.bottomText}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. 5대 핵심 성분 & 포뮬러 (인터랙티브 그리드) */}
        <section className="bg-slate-900 text-white p-8 sm:p-12 rounded-3xl shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="max-w-3xl mx-auto text-center mb-10 relative z-10">
            <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-full text-xs font-semibold uppercase tracking-wider">
              {t.ingredientsSection.badge}
            </span>
            <h2 className="text-2xl sm:text-4xl font-black mt-3 mb-2">
              {t.ingredientsSection.title1} <span className="text-emerald-400">{t.ingredientsSection.title2}</span>
            </h2>
            <p className="text-sm sm:text-base text-gray-300">
              {t.ingredientsSection.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 relative z-10">
            {t.ingredientsSection.items.map((ing, idx) => (
              <div key={idx} className="bg-slate-800/80 backdrop-blur-md p-6 rounded-2xl border border-slate-700 hover:border-emerald-500/50 transition-all duration-300 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <span className="text-3xl">{ing.icon}</span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-700/80 text-emerald-300 text-[11px] font-bold">
                      {ing.badge}
                    </span>
                  </div>
                  <div className="text-xs text-emerald-400 font-semibold mb-1">{ing.category}</div>
                  <h3 className="text-base font-bold text-white mb-2 leading-snug">{ing.title}</h3>
                  <p className="text-xs sm:text-sm text-gray-300 leading-relaxed break-keep">{ing.description}</p>
                </div>
              </div>
            ))}

            {/* 6번째 카드: 기호성 및 제조기술 약속 */}
            <div className="bg-gradient-to-br from-[#00513b] to-emerald-800 p-6 rounded-2xl border border-emerald-600/50 flex flex-col justify-center text-center items-center shadow-lg">
              <div className="text-3xl mb-2">🇫🇷</div>
              <h3 className="text-lg font-extrabold text-white mb-1">{t.ingredientsSection.card6Title}</h3>
              <p className="text-xs text-emerald-100 mb-3">{t.ingredientsSection.card6Sub}</p>
              <span className="px-3 py-1 bg-white text-[#00513b] rounded-full text-xs font-black shadow">
                {t.ingredientsSection.card6Badge}
              </span>
            </div>
          </div>
        </section>

        {/* 6. 급여 방법 및 사용 가이드 */}
        <section className="bg-white p-8 sm:p-10 rounded-3xl shadow-lg border border-gray-200">
          <h2 className="text-2xl font-extrabold text-gray-900 mb-6 text-center">
            {t.directions.title} <span className="text-xs font-normal text-gray-500 block sm:inline mt-1 sm:mt-0">{t.directions.sub}</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
            <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100 flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-[#00513b] text-white flex items-center justify-center font-bold text-lg mb-3 shadow-md">1</div>
              <h3 className="font-bold text-gray-900 mb-1">{t.directions.step1Title}</h3>
              <p className="text-sm text-gray-600 break-keep">{t.directions.step1Desc1} <strong className="text-[#00513b]">{t.directions.step1Strong}</strong> {t.directions.step1Desc2}<br />{t.directions.step1Sub}</p>
            </div>

            <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100 flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-[#00513b] text-white flex items-center justify-center font-bold text-lg mb-3 shadow-md">2</div>
              <h3 className="font-bold text-gray-900 mb-1">{t.directions.step2Title}</h3>
              <p className="text-sm text-gray-600 break-keep">{t.directions.step2Desc1} <strong className="text-[#00513b]">{t.directions.step2Strong}</strong>{t.directions.step2Desc2}</p>
            </div>

            <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100 flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-[#00513b] text-white flex items-center justify-center font-bold text-lg mb-3 shadow-md">3</div>
              <h3 className="font-bold text-gray-900 mb-1">{t.directions.step3Title}</h3>
              <p className="text-sm text-gray-600 break-keep"><strong className="text-[#00513b]">{t.directions.step3Strong}</strong> {t.directions.step3Desc1}<br />{t.directions.step3Desc2}</p>
            </div>
          </div>
        </section>

        {/* 8. 자주 묻는 질문 (FAQPage 구조화 데이터와 1:1 일치) */}
        <FaqSection t={t} />

        {/* 8-1. 쿠팡 공식 구매 & 1:1 상담 안내 (투트랙 CTA) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 좌측: 쿠팡 온라인 즉시 구매 */}
          <div className="bg-gradient-to-br from-amber-700 via-amber-600 to-yellow-600 rounded-3xl p-8 text-white shadow-2xl flex flex-col justify-between border border-yellow-300/40 relative overflow-hidden group">
            <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />
            <div className="space-y-4 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-black/20 backdrop-blur-md rounded-full text-xs font-extrabold tracking-wide text-yellow-200 border border-yellow-300/30">
                <span>{t.cta.leftBadge}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                {t.cta.leftTitle1}<br />
                <span className="text-yellow-200">{t.cta.leftTitle2}</span>
              </h2>
              <p className="text-xs sm:text-sm text-amber-100 leading-relaxed break-keep">
                {t.cta.leftDesc1}<br />
                <strong>{t.cta.leftDesc2}</strong>{t.cta.leftDesc3}
              </p>
              <div className="bg-black/30 p-3 rounded-xl text-xs space-y-1 border border-white/10">
                <div className="font-bold text-yellow-300">{t.cta.leftBoxTitle}</div>
                <div className="text-amber-100">{t.cta.leftBoxSub}</div>
              </div>
            </div>
            <div className="mt-8 relative z-10">
              <a
                href={COUPANG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-4 bg-white hover:bg-emerald-50 text-[#00513b] hover:text-emerald-900 rounded-2xl text-base sm:text-lg font-black shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 transform group-hover:translate-y-[-2px] border-2 border-emerald-600/10"
              >
                <span>{t.cta.leftBtn}</span>
                <span>→</span>
              </a>
            </div>
          </div>

          {/* 우측: 1:1 수의사 상담 및 대량 구매 문의 */}
          <div className="bg-gradient-to-br from-emerald-900 via-[#00513b] to-teal-900 rounded-3xl p-8 text-white shadow-2xl flex flex-col justify-between border border-emerald-700/50 relative overflow-hidden">
            <div className="space-y-4 relative z-10">
              <span className="inline-block px-3 py-1 bg-emerald-500/30 text-emerald-200 rounded-full text-xs font-semibold">
                {t.cta.rightBadge}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                {t.cta.rightTitle1}<br />
                <span className="text-emerald-300">{t.cta.rightTitle2}</span>
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed break-keep">
                {t.cta.rightDesc1}<br />
                <strong className="text-white">{t.cta.rightStrong}</strong>{t.cta.rightDesc2}
              </p>

              {/* 공식 QR 코드 스캔 박스 */}
              <div className="my-3 p-3 sm:p-4 bg-white/95 backdrop-blur-md rounded-2xl flex items-center gap-3.5 border border-emerald-400/40 text-slate-900 shadow-lg">
                <img src="./vetacol_qr.png" alt={t.a11y.qrAlt} className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl shrink-0 border border-slate-200 shadow" />
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-[#00513b] text-[11px] font-extrabold">
                    <span>{t.cta.qrBadge}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight">
                    {t.cta.qrTitle}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed break-keep">
                    {t.cta.qrDesc}
                  </p>
                </div>
              </div>

              <div className="pt-1 flex flex-col gap-1.5 text-xs text-emerald-200">
                <span className="flex items-center gap-1.5">
                  {t.cta.phone1}{" "}
                  <a href={`tel:${(t.cta.phone1Val || CONTACT.tel).replace(/[^0-9+]/g, "")}`} className="text-white text-sm font-bold hover:text-amber-300 transition-colors">
                    {t.cta.phone1Val || CONTACT.tel}
                  </a>
                </span>
                <span className="flex items-center gap-1.5">
                  {t.cta.phone2}{" "}
                  <a href={`tel:${(t.cta.phone2Val || CONTACT.mobile).replace(/[^0-9+]/g, "")}`} className="text-white text-sm font-bold hover:text-amber-300 transition-colors">
                    {t.cta.phone2Val || CONTACT.mobile}
                  </a>
                </span>
                <span className="flex items-center gap-1.5">{t.cta.web}</span>
              </div>
            </div>

            {/* 하단 상담 연결 버튼 / 간편 안내 */}
            <div className="mt-8 pt-4 border-t border-emerald-800/80 flex items-center justify-between gap-4">
              <div className="text-xs text-emerald-300">
                {t.cta.footerNote1}<br />
                {t.cta.footerNote2}
              </div>
              <a
                href={AGROKOREA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs sm:text-sm rounded-xl shadow transition-colors flex items-center gap-1 shrink-0"
              >
                <span>{t.cta.visitBtn}</span>
                <span>→</span>
              </a>
            </div>
          </div>
        </section>

      </div>

      {/* 9. 상세 푸터 (법적 공지 및 판매원 정보, 하단 스티키 바 높이만큼 여백 확보) */}
      <footer className="bg-slate-900 text-slate-400 pt-12 pb-32 sm:pb-24 px-6 border-t border-slate-800 text-xs">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div className="space-y-2">
            <h4 className="text-white font-bold text-sm">{t.footer.company}</h4>
            <p className="leading-relaxed">
              {t.footer.address}<br />
              {t.footer.tel}<br />
              {t.footer.web} <a href={AGROKOREA_URL} className="text-emerald-400 hover:underline">www.agrokorea.net</a>
            </p>
          </div>
          <div className="space-y-1 text-slate-400">
            <p><strong className="text-slate-300">{t.footer.manufacturer}</strong> {t.footer.manufacturerVal}</p>
            <p><strong className="text-slate-300">{t.footer.importer}</strong> {t.footer.importerVal}</p>
            <p><strong className="text-slate-300">{t.footer.regNum}</strong> {t.footer.regNumVal} | <strong className="text-slate-300">{t.footer.name}</strong> {t.footer.nameVal}</p>
            <p><strong className="text-slate-300">{t.footer.ingredients}</strong> {t.footer.ingredientsVal}</p>
          </div>
        </div>
        <div className="max-w-5xl mx-auto pt-6 border-t border-slate-800 text-center text-slate-500 space-y-1">
          <p>{t.footer.notice}</p>
          <p>{t.footer.copyright}</p>
        </div>
      </footer>

      {/* AI Chatbot Floating Action Button & Window — 우측 하단 고정 (♿버튼과 대칭)
          (모바일: 56px 크기 & 하단 스티키 CTA 바 간섭 최소화) */}
      <div className="fixed bottom-20 sm:bottom-8 right-4 sm:right-8 z-[60] flex flex-col items-end">
        {isChatOpen ? (
          <div className="bg-white w-[320px] max-w-[calc(100vw-2rem)] sm:w-[400px] sm:max-w-none h-[450px] sm:h-[550px] max-h-[75vh] rounded-3xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden transform transition-all duration-300 origin-bottom-right mb-2 sm:mb-4" role="dialog" aria-label={t.a11y.chatDialog}>
            <div className="bg-[#00513b] p-3 sm:p-4 flex justify-between items-center text-white">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-white/20 rounded-full flex items-center justify-center">
                  <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base">{t.chatbot.title}</h3>
                  <p className="text-[10px] sm:text-xs text-emerald-200">{t.chatbot.status}</p>
                </div>
              </div>
              <button onClick={() => setIsChatOpen(false)} className="text-emerald-100 hover:text-white transition-colors" aria-label={t.a11y.chatClose}>
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>

            <div className="flex-1 p-3 sm:p-4 overflow-y-auto bg-gray-50 flex flex-col gap-3 sm:gap-4" role="log" aria-live="polite">
              {chatMessages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] p-2.5 sm:p-3 rounded-2xl text-xs sm:text-sm leading-relaxed break-keep ${msg.role === 'user'
                    ? 'bg-[#00513b] text-white rounded-tr-sm'
                    : 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm shadow-sm'
                    }`}>
                    {msg.content}
                  </div>
                </div>
              ))}

              {/* Quick Replies */}
              <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-2 sm:mt-4" role="group" aria-label={t.a11y.quickGroup}>
                <button onClick={() => sendMessage(t.chatbot.quick1)} className="bg-white border border-[#00513b] text-[#00513b] text-[10px] sm:text-xs px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full hover:bg-emerald-50 transition-colors shadow-sm">{t.chatbot.quick1Label}</button>
                <button onClick={() => sendMessage(t.chatbot.quick2)} className="bg-white border border-[#00513b] text-[#00513b] text-[10px] sm:text-xs px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full hover:bg-emerald-50 transition-colors shadow-sm">{t.chatbot.quick2Label}</button>
                <button onClick={() => sendMessage(t.chatbot.quick3)} className="bg-white border border-[#00513b] text-[#00513b] text-[10px] sm:text-xs px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full hover:bg-emerald-50 transition-colors shadow-sm">{t.chatbot.quick3Label}</button>
              </div>
              <div ref={chatMessagesEndRef} />
            </div>

            <form onSubmit={handleChatSubmit} className="p-3 sm:p-4 bg-white border-t border-gray-100 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t.chatbot.placeholder}
                className="flex-1 bg-gray-100 rounded-full px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-[#00513b]"
                aria-label={t.chatbot.placeholder}
              />
              <button
                type="submit"
                className="w-8 h-8 sm:w-10 sm:h-10 bg-[#00513b] text-white rounded-full flex items-center justify-center hover:bg-[#003828] transition-colors shrink-0 shadow-md"
                aria-label={t.a11y.chatSend}
              >
                <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 ml-0.5 sm:ml-1" />
              </button>
            </form>
          </div>
        ) : (
          <button
            onClick={() => setIsChatOpen(true)}
            className="w-14 h-14 sm:w-16 sm:h-16 bg-[#00513b] hover:bg-[#003828] text-white rounded-full shadow-2xl flex items-center justify-center transform transition-all hover:scale-105 active:scale-95 ring-4 ring-white/30 focus:outline-none focus:ring-4 focus:ring-amber-400"
            aria-label={t.a11y.chatOpen}
          >
            <MessageCircle className="w-7 h-7 sm:w-8 sm:h-8" />
          </button>
        )}
      </div>

      {/* 메인 콘텐츠 영역 닫기 */}
      </main>

      {/* 모바일 반응형 스티키 CTA 바 */}
      <StickyBottomCTA t={t} />
    </div>
  );
};




export default VetacolLanding;
