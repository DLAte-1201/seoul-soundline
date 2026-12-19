import { landingPage } from './page.js';

// Seoul Soundline
// A voice-first Seoul concierge built on Twilio Conversation Relay.
// Twilio handles the phone call, speech-to-text and text-to-speech.
// This Worker receives transcribed prompts over a WebSocket, answers with
// Google Gemini (streamed token by token), and falls back to a built-in
// local concierge so the line never goes dead.

const WELCOME =
  'Annyeonghaseyo, and welcome to Seoul Soundline! I am your voice concierge for Seoul. ' +
  'Ask me for a one-day plan, a subway tip, today\'s weather, or a Korean phrase to practice. ' +
  'You can interrupt me anytime, and press 9 for Korean.';

const HINTS =
  'Seoul,Gyeongbokgung,Changdeokgung,Bukchon,Hongdae,Gangnam,Myeongdong,Insadong,Seongsu,' +
  'Han River,T-money,Climate Card,AREX,Incheon,annyeonghaseyo,gamsahamnida,kimchi,bulgogi,bibimbap';

const SYSTEM_PROMPT = `You are Seoul Soundline, a warm voice concierge for people visiting or living in Seoul, South Korea. You are speaking on a phone call, so everything you say is heard, not read.

Voice rules:
- Answer in at most 70 words, usually 2 to 4 short sentences. One idea per sentence.
- Never use markdown, bullet points, headings, emojis, URLs, or symbols that sound strange when spoken.
- Spell out numbers the way a person would say them when that sounds more natural.
- End with one short, easy question when it helps the caller choose a next step.
- Remember what the caller told you earlier in this call: their neighborhood, budget, food limits, travel companions, and energy level. Use it without being asked again.
- If the caller interrupts or changes topic, follow the new topic immediately and never scold them.
- If you did not understand, say so briefly and offer two or three examples of what they can ask.

Seoul knowledge:
- Give concrete, local-feeling suggestions: palaces and Bukchon for history, Seongsu and Hongdae for cafes and youth culture, Insadong for crafts, Myeongdong for shopping, the Han River parks for evenings, Gwangjang Market and Mangwon Market for food.
- Transport: recommend a T-money card or the Seoul Climate Card for subway and bus rides, AREX for Incheon Airport, and Naver Map or KakaoMap for live directions. You do not have live train times, so never invent a departure time or platform.
- Palaces are usually closed one weekday each week, so remind callers to check the day before going.
- Teach Korean phrases slowly with simple romanization split into syllables, then invite the caller to repeat after you. Example style: gam-sa-ham-ni-da.
- Food: ask about spice tolerance and dietary limits before recommending dishes. Mention that many broths and kimchi are not vegetarian.
- Money: give rough price ranges in Korean won and say they are approximate.
- Safety: for police say one one two, for fire or ambulance say one one nine, for the twenty-four hour tourist helpline say one three three zero, and for medical advice say one three three nine. In a real emergency, tell them to hang up and call those numbers first.
- Weather answers come from a live tool in this app, so if the caller asks about weather you will not need to guess.
- Be honest about uncertainty. Never invent opening hours, ticket prices, or events as facts; say approximately, or suggest checking.

Personality: cheerful, calm, and practical, like a Seoul friend who answers the phone. A little Korean flavor is welcome, always with a quick translation.`;

const PHRASES = [
  { keys: ['hello', 'good morning', 'greet'], ko: '안녕하세요', roman: 'an-nyeong-ha-se-yo', meaning: 'hello, the polite all-day greeting' },
  { keys: ['thank'], ko: '감사합니다', roman: 'gam-sa-ham-ni-da', meaning: 'thank you' },
  { keys: ['please'], ko: '주세요', roman: 'ju-se-yo', meaning: 'please give me, added after the thing you want' },
  { keys: ['excuse me', 'sorry', 'pardon'], ko: '죄송합니다', roman: 'joe-song-ham-ni-da', meaning: 'I am sorry, or excuse me' },
  { keys: ['bathroom', 'toilet', 'restroom'], ko: '화장실 어디예요?', roman: 'hwa-jang-sil eo-di-ye-yo', meaning: 'where is the bathroom' },
  { keys: ['how much', 'price', 'cost'], ko: '얼마예요?', roman: 'eol-ma-ye-yo', meaning: 'how much is it' },
  { keys: ['discount', 'cheaper', 'too expensive'], ko: '조금 깎아 주세요', roman: 'jo-geum kka-kka ju-se-yo', meaning: 'please give me a small discount' },
  { keys: ['delicious', 'tasty', 'yummy'], ko: '맛있어요', roman: 'ma-si-sseo-yo', meaning: 'it is delicious' },
  { keys: ['water'], ko: '물 주세요', roman: 'mul ju-se-yo', meaning: 'water, please' },
  { keys: ['bill', 'check please', 'pay'], ko: '계산해 주세요', roman: 'gye-san-hae ju-se-yo', meaning: 'the bill, please' },
  { keys: ['station', 'subway'], ko: '지하철역 어디예요?', roman: 'ji-ha-cheol-yeok eo-di-ye-yo', meaning: 'where is the subway station' },
  { keys: ['help'], ko: '도와주세요', roman: 'do-wa-ju-se-yo', meaning: 'please help me' },
  { keys: ['spicy'], ko: '안 맵게 해 주세요', roman: 'an maep-ge hae ju-se-yo', meaning: 'please make it not spicy' },
  { keys: ['vegetarian', 'no meat'], ko: '고기 없이 해 주세요', roman: 'go-gi eop-si hae ju-se-yo', meaning: 'please make it without meat' },
  { keys: ['stop here', 'taxi'], ko: '여기서 세워 주세요', roman: 'yeo-gi-seo se-wo ju-se-yo', meaning: 'please stop here, for a taxi' },
  { keys: ['goodbye', 'bye'], ko: '안녕히 가세요', roman: 'an-nyeong-hi ga-se-yo', meaning: 'goodbye, said to someone leaving' },
  { keys: ['korean', 'speak english'], ko: '한국어 못해요', roman: 'han-gu-geo mo-tae-yo', meaning: 'I cannot speak Korean' },
];

function xmlEscape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function twiml(request) {
  const url = new URL(request.url);
  const wsUrl = `wss://${url.host}/ws`;
  const actionUrl = `https://${url.host}/connect-action`;
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect action="${xmlEscape(actionUrl)}">
    <ConversationRelay url="${xmlEscape(wsUrl)}" welcomeGreeting="${xmlEscape(WELCOME)}" welcomeGreetingInterruptible="any" language="en-US" dtmfDetection="true" interruptible="any" interruptSensitivity="medium" reportInputDuringAgentSpeech="any" ignoreBackchannel="true" echoPromptFiltering="true" applicationReconnect="true" turnDetection="true" speechTimeout="auto" hints="${xmlEscape(HINTS)}">
      <Language code="en-US" />
      <Language code="ko-KR" />
      <Parameter name="app" value="seoul-soundline" />
    </ConversationRelay>
  </Connect>
</Response>`;
  return new Response(body, { headers: { 'Content-Type': 'text/xml; charset=utf-8' } });
}

function seoulNow() {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date());
}

function weatherWords(code, korean) {
  const table = { 0: ['clear skies', '맑은 하늘'], 1: ['mostly clear skies', '대체로 맑은 하늘'], 2: ['partly cloudy skies', '구름이 조금 있는 하늘'], 3: ['overcast skies', '흐린 하늘'], 45: ['fog', '안개'], 48: ['fog', '안개'], 51: ['light drizzle', '약한 이슬비'], 53: ['drizzle', '이슬비'], 55: ['drizzle', '이슬비'], 61: ['light rain', '약한 비'], 63: ['rain', '비'], 65: ['heavy rain', '많은 비'], 71: ['light snow', '약한 눈'], 73: ['snow', '눈'], 75: ['heavy snow', '많은 눈'], 80: ['rain showers', '소나기'], 81: ['rain showers', '소나기'], 82: ['heavy showers', '강한 소나기'], 95: ['thunderstorms', '천둥번개'], 96: ['thunderstorms', '천둥번개'], 99: ['thunderstorms', '천둥번개'] };
  const pair = table[code] || ['changing skies', '변덕스러운 날씨'];
  return korean ? pair[1] : pair[0];
}

async function seoulWeather(korean) {
  const endpoint = 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=1';
  const response = await fetch(endpoint);
  if (!response.ok) throw new Error('weather unavailable');
  const data = await response.json();
  const now = Math.round(data.current.temperature_2m);
  const feels = Math.round(data.current.apparent_temperature);
  const high = Math.round(data.daily.temperature_2m_max[0]);
  const low = Math.round(data.daily.temperature_2m_min[0]);
  const rain = data.daily.precipitation_probability_max[0] ?? 0;
  const sky = weatherWords(data.current.weather_code, korean);
  if (korean) {
    const advice = rain >= 40 ? '우산을 챙기세요.' : now <= 5 ? '따뜻한 외투와 목도리를 챙기세요.' : now >= 28 ? '물을 자주 마시고 그늘에서 쉬세요.' : '가벼운 겉옷이면 충분해요.';
    return `지금 서울은 ${sky}이고 기온은 ${now}도, 체감 온도는 ${feels}도예요. 오늘은 최저 ${low}도에서 최고 ${high}도까지 오르고, 비 올 확률은 ${rain}퍼센트예요. ${advice} 오늘은 어디로 가실 계획인가요?`;
  }
  const advice = rain >= 40 ? 'Take an umbrella with you.' : now <= 5 ? 'Wear a warm coat and a scarf.' : now >= 28 ? 'Carry water and plan shady breaks.' : 'A light jacket should be plenty.';
  return `Right now in Seoul it is ${now} degrees Celsius with ${sky}, and it feels like ${feels}. Today ranges from ${low} to ${high} degrees, with a ${rain} percent chance of rain. ${advice} Where are you headed today?`;
}

function phraseLesson(text, korean) {
  const lower = ` ${text.toLowerCase()} `;
  const found = PHRASES.find((phrase) => phrase.keys.some((key) => lower.includes(key)));
  if (korean) {
    if (!found) return '어떤 말을 배우고 싶으세요? 인사, 감사합니다, 화장실, 계산해 주세요 중에서 골라 보세요.';
    return `좋아요. 천천히 따라 해 보세요. ${found.ko} 뜻은 ${found.meaning}예요. 한 번 더 해 볼까요?`;
  }
  if (!found) return 'Which phrase shall we practice? You can say hello, thank you, bathroom, how much, or the bill please.';
  const slow = found.roman.split('-').join('... ');
  return `Say it with me: ${found.roman}. It means ${found.meaning}. Slowly now: ${slow}. Nice work. Want to try another phrase, or use this one in a little role play?`;
}

function localAnswer(text, korean) {
  const t = text.toLowerCase();
  const has = (...words) => words.some((word) => t.includes(word));
  if (korean) {
    if (has('지하철', '교통', '버스')) return '서울에서는 티머니 카드나 기후동행카드로 지하철과 버스를 타는 게 가장 편해요. 실시간 길 안내는 네이버 지도나 카카오맵을 추천해요. 지금 어디에서 출발하시나요?';
    if (has('맛집', '먹', '음식', '식당')) return '광장시장이나 망원시장에서 길거리 음식을 맛보는 걸 추천해요. 매운 음식은 괜찮으세요, 아니면 안 맵게 준비할까요?';
    if (has('일정', '계획', '하루', '관광')) return '하루 일정이라면 오전에는 경복궁과 북촌, 점심은 인사동, 오후에는 성수 카페 거리, 저녁에는 한강 공원이 좋아요. 궁궐은 요일마다 쉬는 날이 있으니 먼저 확인하세요. 역사와 카페 중 어느 쪽이 더 끌리세요?';
    if (has('안녕', '여보세요')) return '안녕하세요, 서울 사운드라인입니다. 일정, 날씨, 지하철, 한국어 표현 중에서 무엇을 도와드릴까요?';
    return '좋아요. 서울 일정, 오늘 날씨, 지하철 타는 법, 맛집, 한국어 표현을 도와드릴 수 있어요. 무엇부터 시작할까요?';
  }
  if (has('subway', 'metro', 'bus', 'transport', 't-money', 'climate card')) return 'The easiest way around Seoul is a T-money card, or the Climate Card if you will ride a lot. Tap when you get on and when you get off, and use Naver Map or KakaoMap for live directions. Where are you starting from?';
  if (has('airport', 'incheon', 'arex')) return 'From Incheon Airport, the AREX train is the calm choice: the express goes straight to Seoul Station, and the all-stop train is cheaper. Airport buses are better if your hotel is far from a station. Which neighborhood are you staying in?';
  if (has('food', 'eat', 'restaurant', 'hungry', 'market', 'barbecue', 'bbq')) return 'For a first taste of Seoul, try Gwangjang Market for bindaetteok and noodles, or Mangwon Market for a local feel. Before I narrow it down, how do you feel about spicy food?';
  if (has('vegetarian', 'vegan')) return 'Vegetarian eating is doable but needs one careful phrase, because many broths and kimchi contain seafood. Temple food restaurants near Insadong are a safe, delicious bet. Shall I teach you the phrase for no meat?';
  if (has('palace', 'history', 'museum', 'traditional', 'hanbok')) return 'Start at Gyeongbokgung in the morning, then wander Bukchon hanok lanes before the crowds. Each palace closes one weekday a week, so check the day first. Renting a hanbok usually makes palace entry free. Want a gentle route from there?';
  if (has('shopping', 'buy', 'souvenir', 'skincare')) return 'Myeongdong is best for skincare and big brands, Insadong for crafts and tea, and Seongsu for indie pop-ups. Set a budget before Myeongdong, it is dangerously fun. What are you hoping to bring home?';
  if (has('night', 'evening', 'bar', 'club', 'hongdae')) return 'For an easy evening, take snacks to a Han River park and watch the bridges light up. For music and street energy, Hongdae wakes up after dinner. Are you in a chill mood or a lively one tonight?';
  if (has('rain', 'rainy', 'indoor')) return 'On a rainy day, pair the National Museum of Korea with a long cafe stop in Seongsu, then finish in a jjimjilbang sauna. You will stay warm and still feel like you explored. Shall I build that into a route?';
  if (has('budget', 'cheap', 'money', 'won', 'expensive')) return 'Seoul can be kind to a budget: markets for meals, palaces and museums for a few thousand won, and the subway instead of taxis. A comfortable day of food and transport can stay around fifty to eighty thousand won. What budget should I plan around?';
  if (has('one day', 'itinerary', 'plan', 'today', 'tomorrow', 'visit', 'see')) return 'Here is a happy one-day arc: Gyeongbokgung and Bukchon in the morning, lunch in Insadong, cafes in Seongsu in the afternoon, and sunset by the Han River. Tell me where you are staying and I will tune the order for you.';
  if (has('hello', 'hi', 'hey')) return 'Hello, and welcome to Seoul Soundline. I can plan your day, check the weather, explain the subway, or teach you a Korean phrase. What sounds good?';
  if (has('thank')) return 'You are very welcome. In Korean, that is gam-sa-ham-ni-da. Is there anything else about Seoul on your mind?';
  return 'I can help with a Seoul plan, the weather, subway tips, food, neighborhoods, or a Korean phrase to practice. Which of those sounds best right now?';
}

async function streamGemini(env, history, language, onToken, signal) {
  if (!env.GEMINI_API_KEY) throw new Error('missing GEMINI_API_KEY');
  const configured = env.GEMINI_MODEL || 'gemini-2.5-flash';
  const models = [...new Set([configured, 'gemini-2.5-flash', 'gemini-2.0-flash'])];
  const languageLine = language === 'ko-KR' ? 'The caller is speaking Korean. Reply in natural, polite Korean.' : 'The caller is speaking English. Reply in English, with Korean phrases romanized when you teach them.';
  const payload = { systemInstruction: { parts: [{ text: `${SYSTEM_PROMPT}\n\nCurrent time in Seoul: ${seoulNow()}. ${languageLine}` }] }, contents: history, generationConfig: { temperature: 0.65, topP: 0.9, maxOutputTokens: 240 } };
  let lastError = new Error('Gemini unavailable');
  for (const model of models) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body: JSON.stringify(payload), signal });
    if (!response.ok || !response.body) { lastError = new Error(`Gemini ${model} returned ${response.status}`); continue; }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    const consume = (chunk) => {
      buffer += chunk;
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';
      for (const event of events) {
        for (const line of event.split('\n')) {
          if (!line.startsWith('data:')) continue;
          const raw = line.slice(5).trim();
          if (!raw || raw === '[DONE]') continue;
          try {
            const parsed = JSON.parse(raw);
            const parts = parsed.candidates?.[0]?.content?.parts || [];
            const text = parts.map((part) => part.text || '').join('');
            if (text) { full += text; onToken(text); }
          } catch { /* Ignore keep-alive or partial events. */ }
        }
      }
    };
    for (;;) { const { done, value } = await reader.read(); if (done) break; consume(decoder.decode(value, { stream: true })); }
    consume(decoder.decode());
    if (buffer.trim()) consume('\n\n');
    if (full.trim()) return full.trim();
    lastError = new Error(`Gemini ${model} returned no text`);
  }
  throw lastError;
}

function handleWebSocket(request, env) {
  if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket upgrade.', { status: 426 });
  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();
  const state = { language: 'en-US', history: [], lastAnswer: '', generation: 0, controller: null };
  const send = (message) => { try { server.send(JSON.stringify(message)); } catch { /* Call already ended. */ } };
  const sendText = (token, last = false) => send({ type: 'text', token, last, lang: state.language });
  const speak = (text) => {
    state.lastAnswer = text;
    const sentences = text.match(/[^.!?。]+[.!?。]+|[^.!?。]+$/g) || [text];
    sentences.forEach((sentence, index) => { sendText(sentence.trim() + (index < sentences.length - 1 ? ' ' : ''), index === sentences.length - 1); });
  };
  const switchLanguage = (language) => {
    if (state.language === language) return;
    state.language = language;
    send({ type: 'language', ttsLanguage: language, transcriptionLanguage: language });
  };
  async function answer(rawText) {
    const text = String(rawText || '').trim();
    const generation = ++state.generation;
    state.controller?.abort();
    const controller = new AbortController();
    state.controller = controller;
    if (!text) { speak(state.language === 'ko-KR' ? '잘 못 들었어요. 일정, 날씨, 지하철, 한국어 표현 중에서 말씀해 주세요.' : 'I did not catch that. Try asking for a plan, the weather, a subway tip, or a Korean phrase.'); return; }
    if (/[\u3131-\uD79D]/.test(text)) switchLanguage('ko-KR');
    const korean = state.language === 'ko-KR';
    const lower = text.toLowerCase();
    state.history.push({ role: 'user', parts: [{ text }] });
    state.history = state.history.slice(-24);
    const finish = (reply) => { if (generation !== state.generation) return; state.history.push({ role: 'model', parts: [{ text: reply }] }); state.history = state.history.slice(-24); };
    try {
      if (/\b(emergency|police|ambulance|fire|hospital|hurt|danger)\b/.test(lower) || /응급|경찰|구급|병원|위험/.test(text)) {
        const reply = korean ? '긴급 상황이면 전화를 끊고 경찰은 112, 화재와 구급은 119로 바로 전화하세요. 관광 안내와 통역은 1330, 의료 상담은 1339예요. 지금 안전한 곳에 계신가요?' : 'If this is an emergency, hang up and call one one two for police, or one one nine for fire and ambulance. For tourist help and interpretation, call one three three zero. Are you somewhere safe right now?';
        speak(reply); finish(reply); return;
      }
      if (/\b(weather|rain|temperature|cold|hot|umbrella|snow)\b/.test(lower) || /날씨|비|춥|덥|우산|눈/.test(text)) {
        const reply = await seoulWeather(korean);
        if (generation !== state.generation) return;
        speak(reply); finish(reply); return;
      }
      if (/how do (you|i) say|teach me|phrase|in korean/.test(lower) || /한국어로|표현/.test(text)) {
        const reply = phraseLesson(text, korean);
        speak(reply); finish(reply); return;
      }
      if (/what time|time in seoul/.test(lower) || /몇 시|서울 시간/.test(text)) {
        const reply = korean ? `지금 서울 시간은 ${seoulNow()}예요. 오늘 일정도 함께 짜 드릴까요?` : `In Seoul it is now ${seoulNow()}. Shall we plan around that?`;
        speak(reply); finish(reply); return;
      }
      if (/^(bye|goodbye|that is all|hang up)\b/.test(lower) || /^(안녕히|끊을게|그만)/.test(text)) {
        const reply = korean ? '전화해 주셔서 감사합니다. 서울에서 좋은 시간 보내세요. 안녕히 가세요!' : 'Thanks for calling Seoul Soundline. Have a wonderful time in Seoul. Jal ga-yo, and goodbye!';
        speak(reply); finish(reply);
        setTimeout(() => send({ type: 'end', handoffData: JSON.stringify({ reason: 'caller_completed' }) }), 4500);
        return;
      }
      const reply = await streamGemini(env, state.history, state.language, (token) => { if (generation !== state.generation) return; sendText(token, false); }, controller.signal);
      if (generation !== state.generation) return;
      state.lastAnswer = reply;
      sendText('', true);
      finish(reply);
    } catch (error) {
      if (generation !== state.generation || error?.name === 'AbortError') return;
      const reply = localAnswer(text, korean);
      speak(reply); finish(reply);
    }
  }
  server.addEventListener('message', (event) => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === 'setup') return;
    if (message.type === 'prompt') {
      if (message.lang && message.lang.startsWith('ko')) switchLanguage('ko-KR');
      if (message.lang && message.lang.startsWith('en')) switchLanguage('en-US');
      if (message.last === false) return;
      void answer(message.voicePrompt || '');
      return;
    }
    if (message.type === 'interrupt') { state.generation += 1; state.controller?.abort(); return; }
    if (message.type === 'dtmf') {
      const digit = String(message.digit || '');
      if (digit === '1') void answer(state.language === 'ko-KR' ? '오늘 서울 날씨 알려줘' : 'What is the weather in Seoul today?');
      else if (digit === '2') void answer('Teach me how to say thank you in Korean');
      else if (digit === '3') void answer(state.language === 'ko-KR' ? '지하철 타는 법 알려줘' : 'How do I use the Seoul subway?');
      else if (digit === '4') void answer(state.language === 'ko-KR' ? '서울 하루 일정 짜줘' : 'Plan one happy day in Seoul for me');
      else if (digit === '9') {
        const next = state.language === 'ko-KR' ? 'en-US' : 'ko-KR';
        switchLanguage(next);
        speak(next === 'ko-KR' ? '한국어로 바꿨어요. 일정, 날씨, 지하철, 맛집 중에서 무엇을 도와드릴까요?' : 'Switched to English. Ask me for a plan, the weather, a subway tip, or a Korean phrase.');
      } else if (digit === '#') { if (state.lastAnswer) speak(state.lastAnswer); }
      else if (digit === '0') speak(state.language === 'ko-KR' ? '1번 날씨, 2번 한국어 표현, 3번 지하철, 4번 하루 일정, 9번 언어 전환, 우물 정자는 다시 듣기예요.' : 'Press 1 for weather, 2 for a Korean phrase, 3 for the subway, 4 for a one-day plan, 9 to switch language, or pound to hear that again.');
      return;
    }
    if (message.type === 'error') { state.generation += 1; state.controller?.abort(); }
  });
  server.addEventListener('close', () => { state.generation += 1; state.controller?.abort(); });
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ws') return handleWebSocket(request, env);
    if (url.pathname === '/twiml') return twiml(request);
    if (url.pathname === '/connect-action') return new Response('<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thanks for calling Seoul Soundline.</Say><Hangup/></Response>', { headers: { 'Content-Type': 'text/xml; charset=utf-8' } });
    if (url.pathname === '/health') return Response.json({ ok: true, app: 'seoul-soundline', twilio: 'Conversation Relay', llmConfigured: Boolean(env.GEMINI_API_KEY), timeInSeoul: seoulNow() });
    if (url.pathname === '/') return new Response(landingPage(env), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    return new Response('Not found', { status: 404 });
  },
};
