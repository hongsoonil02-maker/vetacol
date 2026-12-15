import React from 'react';

/**
 * FaqSection — 자주 묻는 질문
 * - index.html의 FAQPage 구조화 데이터와 1:1로 일치해야 한다.
 *   (스키마 질문/답변을 바꾸면 index.html의 geo-dynamic-schema도 같이 수정)
 * - 검색·AI 크롤러가 읽을 수 있도록 클릭 없이 항상 본문에 노출한다.
 */
export default function FaqSection({ t }) {
  const faq = t?.faq;
  if (!faq || !Array.isArray(faq.items) || faq.items.length === 0) return null;

  return (
    <section
      id="faq"
      aria-labelledby="faqTitle"
      className="bg-white p-6 sm:p-10 rounded-3xl shadow-lg border border-gray-200"
    >
      <div className="text-center max-w-2xl mx-auto mb-8">
        <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold uppercase tracking-wider">
          {faq.badge}
        </span>
        <h2 id="faqTitle" className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-3">
          {faq.title}
        </h2>
        <p className="text-sm sm:text-base text-gray-600 mt-2 break-keep">{faq.subtitle}</p>
      </div>

      <dl className="space-y-4">
        {faq.items.map((item) => (
          <div key={item.q} className="p-5 rounded-2xl bg-slate-50 border border-gray-200">
            <dt className="text-base sm:text-lg font-bold text-[#00513b] mb-2 break-keep">
              <span aria-hidden="true">Q. </span>
              {item.q}
            </dt>
            <dd className="text-sm sm:text-base text-gray-700 leading-relaxed break-keep">{item.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
