/**
 * Agrokorea 제품 랜딩 공용 AI 상담 + 문의 접수 프록시 — Cloudflare Worker
 *
 * 하나의 워커가 4개 제품 사이트(베타콜·파보겔·몬스멕타·로타갈)의 챗봇과
 * 문의 폼 접수를 모두 처리한다.
 * API 키/웹훅 URL은 이 워커의 환경변수(시크릿)에만 존재하며 클라이언트 번들에는 포함되지 않는다.
 *
 * 엔드포인트:
 *   POST /api/chat     { product, message }              -> { reply }
 *   POST /api/inquiry  { name, phone, region, ... }       -> { ok: true }
 *
 * 배포(대시보드 방식):
 *   1. Workers & Pages > 해당 Worker > Edit code > 본 파일 전체 붙여넣기 > Deploy
 *   2. Settings > Variables and Secrets > Add Secret
 *        - OPENAI_API_KEY      = OpenAI 키 (챗봇용)
 *        - INQUIRY_WEBHOOK_URL = 문의 전달용 웹훅 URL (Slack/Discord Incoming Webhook 또는 Google Apps Script)
 *                                여러 곳으로 동시 전달하려면 콤마(,)로 구분해 나열 (예: 디스코드URL,구글AppsScriptURL)
 *        - (선택) SHEET_WEBHOOK_URL = 구글 시트(Apps Script) 웹앱 URL을 별도로 지정하고 싶을 때
 *        - (선택) ALLOWED_ORIGIN = 추가 허용 오리진(CSV)
 *   3. 배포 주소: https://<이름>.<계정>.workers.dev/api/chat , /api/inquiry
 *
 * 배포(CLI 방식): 저장소 루트에서
 *   npx wrangler deploy
 *   npx wrangler secret put OPENAI_API_KEY
 *   npx wrangler secret put INQUIRY_WEBHOOK_URL
 */

const DEFAULT_ORIGINS = [
  'https://hongsoonil02-maker.github.io',
  'https://parvogel.kr', 'https://www.parvogel.kr',
  'https://rotagal.kr', 'https://www.rotagal.kr',
  'https://monsmecta.kr', 'https://www.monsmecta.kr',
  'https://vetacol.kr', 'https://www.vetacol.kr'
];

const WINDOW_MS = 5 * 60 * 1000;
const MAX_REQUESTS = 10;
const hits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [key, entry] of hits) {
      if (now > entry.resetAt) hits.delete(key);
    }
  }
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
}

const MAX_MESSAGE_LENGTH = 1000;

const COMMON_RULES = `
Provide practical advice based on veterinary evidence. Keep answers concise (2-3 sentences).
Do not provide illegal or harmful instructions. Mention that serious cases require a veterinarian.
CRITICAL - Language matching: reply in the SAME language as the user's message (한국어/English/Français etc.).`;

const PRODUCT_PROMPTS = {
  vetacol: `You are a professional veterinary AI counselor for Vetacol (베타콜), a French newborn-calf colostrum immune supplement (15ml oral syringe) made by VETALIS Laboratoire and sold by (주)한국아그로 (Agrokorea).
Verified product facts — follow these and do not contradict them:
- Target: newborn calves (Hanwoo/dairy); also young ruminants such as goats and sheep.
- Golden time: right after birth, within the first 6 hours (IgG absorption window). Give one 15ml syringe per calf orally, pressing it into the inside of the mouth. If colostrum intake is low or the calf is weak, one additional syringe 6–12 hours later is recommended.
- 5-in-1 formula: colostrum/whey protein/MCT; Bacillus subtilis & Bacillus licheniformis; vitamins A, C, D3, E; zinc, manganese, copper glycinate and selenium; chicory inulin and caramel.
- Feed registration: 제 서울-16019호. It is a livestock feed supplement (양축용 영양보충제), NOT a veterinary drug; it does not replace colostrum, vaccination or veterinary treatment.
- Manufacturer: VETALIS Laboratoire (France, facility approval α FR 16089043); importer: (주)엘켐코바이오; seller: (주)한국아그로.
- Storage: cool, dark, dry place, sealed after opening; shelf life 18 months from manufacture date.
- Purchase: official Coupang store. Bulk orders / farm consultation: (주)한국아그로 02-6949-5708.
- Can be used together with Rotagal (로타갈) vaccination; vaccination follows veterinarian guidance.
Answer questions about calf diarrhea prevention, colostrum golden time, Vetacol 15ml syringe feeding methods, storage, and ingredients.${COMMON_RULES}`,
  parvogel: `You are a professional veterinary assistant for Parvogel (파보겔), a (주)한국아그로 companion-animal feed supplement (not a drug) for dogs, cats, birds and small animals with acute loose stool, vomiting or gastrointestinal upset. Parvogel is for companion animals ONLY — never describe it as a cattle, calf or livestock product. Refer product and purchase questions to parvogel.kr.
Rules: 1) Give safe, practical, concise guidance. 2) Ask for age, weight, and symptom duration when missing. 3) Urge veterinary care for bloody diarrhea, repeated vomiting, lethargy or young unvaccinated puppies.${COMMON_RULES}`,
  monsmecta: `You are a professional veterinary assistant for Monsmecta (몬스멕타), a veterinary-clinic-only (B2B) intestinal mucosal protective feed supplement for companion animals, offered as Original, Hepamax and Renal Detox (100ml). It is supplied only to veterinary clinics (free sample for clinic directors via monsmecta.kr, 031-321-6562) and is not sold online. Do not mention any other company or brand.
Answer questions about usage, dosage, benefits, storage, and composition.${COMMON_RULES}`,
  rotagal: `You are a professional veterinary assistant for Rotagal (로타갈), an Agrokorea cattle vaccine for neonatal calf diarrhea (rotavirus, coronavirus, E. coli 3-way mixed vaccine). It is a veterinary drug supplied through provincial distributors and is not sold online; inquiries go to (주)한국아그로 02-6949-5708.
Answer questions about usage, dosage timing, expiry, benefits, and storage.${COMMON_RULES}`
};

function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra }
  });
}

function getAllowedOrigins(env) {
  return new Set(
    [
      ...(env.ALLOWED_ORIGIN ? env.ALLOWED_ORIGIN.split(',') : []),
      ...DEFAULT_ORIGINS
    ]
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

function clean(value, maxLength) {
  return String(value ?? '').trim().slice(0, maxLength);
}

async function handleChat(body, env, corsHeaders) {
  if (!env.OPENAI_API_KEY) {
    console.error('OPENAI_API_KEY is not configured');
    return json({ error: 'Chat service is not configured' }, 500, corsHeaders);
  }

  let systemPrompt = PRODUCT_PROMPTS[body?.product] || PRODUCT_PROMPTS.vetacol;
  const requestedLang = clean(body?.language, 10);
  if (requestedLang) {
    const langNames = { ko: 'Korean (한국어)', en: 'English', fr: 'French (Français)' };
    const targetLangName = langNames[requestedLang] || requestedLang;
    systemPrompt += `\nUSER'S PREFERRED INTERFACE LANGUAGE: ${targetLangName}. Unless the user explicitly writes in a different language, respond in ${targetLangName}.`;
  }
  const message = clean(body?.message, MAX_MESSAGE_LENGTH);
  if (!message) {
    return json({ error: 'message is required' }, 400, corsHeaders);
  }

  try {
    const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message }
        ],
        max_tokens: 300,
        temperature: 0.7
      })
    });

    if (!upstream.ok) {
      console.error(`OpenAI API error: ${upstream.status}`);
      return json({ error: 'Upstream API error' }, 502, corsHeaders);
    }

    const data = await upstream.json();
    const reply = data.choices?.[0]?.message?.content;
    if (!reply) {
      return json({ error: 'Empty response from upstream' }, 502, corsHeaders);
    }
    return json({ reply }, 200, corsHeaders);
  } catch (err) {
    console.error('Chat proxy error:', err);
    return json({ error: 'Internal error' }, 500, corsHeaders);
  }
}

const PRODUCT_LABELS = {
  vetacol: '베타콜',
  parvogel: '파보겔',
  monsmecta: '몬스멕타',
  rotagal: '로타갈'
};

async function handleInquiry(body, env, corsHeaders) {
  const name = clean(body?.name, 100);
  const phone = clean(body?.phone, 40);
  const region = clean(body?.region, 100);
  const farmSize = clean(body?.farmSize, 100);
  const inquiry = clean(body?.inquiry, MAX_MESSAGE_LENGTH);
  const language = clean(body?.language, 10);
  const product = clean(body?.product, 40) || 'rotagal';
  const productLabel = PRODUCT_LABELS[product] || product;

  const distSrc = body?.distributor && typeof body.distributor === 'object' ? body.distributor : null;
  const distributor = distSrc ? {
    region: clean(distSrc.region, 100),
    name: clean(distSrc.name, 150),
    rep: clean(distSrc.rep, 100),
    tel: clean(distSrc.tel, 40),
    phone: clean(distSrc.phone, 40)
  } : null;

  if (!name || !phone || !region) {
    return json({ error: 'name, phone, region are required' }, 400, corsHeaders);
  }

  const webhooks = [
    ...(env.INQUIRY_WEBHOOK_URL ? env.INQUIRY_WEBHOOK_URL.split(',') : []),
    ...(env.SHEET_WEBHOOK_URL ? env.SHEET_WEBHOOK_URL.split(',') : [])
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  if (webhooks.length === 0) {
    console.error('No inquiry webhook is configured (INQUIRY_WEBHOOK_URL / SHEET_WEBHOOK_URL)');
    return json({ error: 'Inquiry service is not configured' }, 500, corsHeaders);
  }

  const submittedAt = new Date().toISOString();
  const distText = distributor
    ? `${distributor.region || '-'} / ${distributor.name || '-'} / ${distributor.rep || '-'} / ${distributor.phone || '-'}`
    : '(미배정)';

  const summary = [
    `📩 ${productLabel} 신규 문의`,
    `• 이름: ${name}`,
    `• 연락처: ${phone}`,
    `• 지역: ${region}`,
    `• 사육두수: ${farmSize || '-'}`,
    `• 문의내용: ${inquiry || '-'}`,
    `• 담당 총판: ${distText}`,
    `• 언어: ${language || '-'}`,
    `• 접수시각: ${submittedAt}`
  ].join('\n');

  const payload = {
    text: summary,
    content: summary,
    inquiry: { product, name, phone, region, farmSize, inquiry, language, distributor, submittedAt }
  };

  const results = await Promise.allSettled(
    webhooks.map((hookUrl) =>
      fetch(hookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
    )
  );

  let delivered = 0;
  results.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.ok) {
      delivered += 1;
    } else {
      const reason = r.status === 'fulfilled' ? `HTTP ${r.value.status}` : r.reason;
      console.error(`Inquiry webhook #${i} failed:`, reason);
    }
  });

  if (delivered === 0) {
    return json({ error: 'Failed to deliver inquiry' }, 502, corsHeaders);
  }
  return json({ ok: true, delivered }, 200, corsHeaders);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isChat = url.pathname === '/api/chat';
    const isInquiry = url.pathname === '/api/inquiry';
    if (!isChat && !isInquiry) {
      return json({ error: 'Not found' }, 404);
    }

    const origin = request.headers.get('Origin');
    if (!origin || !getAllowedOrigins(env).has(origin)) {
      return json({ error: 'Forbidden' }, 403);
    }

    const corsHeaders = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405, corsHeaders);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (isRateLimited(ip)) {
      return json({ error: 'Too many requests' }, 429, corsHeaders);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Invalid JSON body' }, 400, corsHeaders);
    }

    if (isInquiry) {
      return handleInquiry(body, env, corsHeaders);
    }
    return handleChat(body, env, corsHeaders);
  }
};
