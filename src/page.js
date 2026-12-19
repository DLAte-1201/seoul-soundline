// Landing page + browser demo for Seoul Soundline.
// The demo speaks the exact same WebSocket protocol as Twilio Conversation
// Relay, so judges can try the agent even before dialing the phone number.

export function landingPage(env) {
  const phone = env.PHONE_NUMBER_DISPLAY || 'Phone number announced on the Devpost submission';
  const repo = 'https://github.com/DLAte-1201/seoul-soundline';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Seoul Soundline — a voice concierge for Seoul</title>
<meta name="description" content="Call Seoul Soundline for a one-day plan, live Seoul weather, subway tips, and Korean phrase practice. Built with Twilio Conversation Relay and Google Gemini.">
<style>
  :root { --ink:#14213d; --paper:#fff8ec; --coral:#ff6b57; --teal:#0e9594; --gold:#f4b942; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:ui-rounded, system-ui, -apple-system, 'Segoe UI', sans-serif; background:var(--paper); color:var(--ink); }
  header { padding:56px 20px 28px; text-align:center; background:linear-gradient(160deg,#14213d 0%,#1d3557 55%,#0e9594 130%); color:#fff; }
  .badge { display:inline-block; padding:6px 14px; border:1px solid rgba(255,255,255,.45); border-radius:999px; font-size:13px; letter-spacing:.08em; text-transform:uppercase; }
  h1 { margin:18px 0 8px; font-size:clamp(40px,8vw,72px); line-height:1.02; }
  h1 .accent { color:var(--gold); }
  .tagline { max-width:640px; margin:0 auto; font-size:clamp(16px,2.6vw,20px); opacity:.92; }
  .phone { margin:26px auto 6px; display:inline-block; background:var(--coral); color:#fff; font-weight:800; font-size:clamp(17px,3vw,24px); padding:14px 26px; border-radius:999px; box-shadow:0 12px 30px rgba(0,0,0,.28); }
  .hint { opacity:.85; font-size:14px; margin-top:10px; }
  main { max-width:1060px; margin:0 auto; padding:34px 18px 60px; display:grid; grid-template-columns:1.15fr .85fr; gap:26px; }
  @media (max-width:820px){ main{grid-template-columns:1fr;} }
  .card { background:#fff; border-radius:22px; padding:24px; box-shadow:0 14px 40px rgba(20,33,61,.10); }
  h2 { margin:0 0 14px; font-size:24px; }
  #chat { height:340px; overflow-y:auto; display:flex; flex-direction:column; gap:10px; padding:6px 2px; }
  .bubble { max-width:86%; padding:11px 15px; border-radius:18px; line-height:1.45; font-size:15.5px; white-space:pre-wrap; }
  .agent { background:#eef6f6; border-bottom-left-radius:6px; align-self:flex-start; }
  .user { background:var(--ink); color:#fff; border-bottom-right-radius:6px; align-self:flex-end; }
  .system { align-self:center; font-size:12.5px; opacity:.65; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin:14px 0; }
  .chip { border:1.5px solid var(--teal); color:var(--teal); background:#fff; border-radius:999px; padding:7px 13px; cursor:pointer; font-size:13.5px; font-weight:600; }
  .chip:hover { background:var(--teal); color:#fff; }
  form { display:flex; gap:8px; }
  input[type=text] { flex:1; padding:13px 16px; border-radius:999px; border:1.5px solid #d8dee9; font-size:15px; }
  button.action { border:0; border-radius:999px; padding:13px 20px; font-weight:800; cursor:pointer; background:var(--coral); color:#fff; font-size:15px; }
  button.ghost { background:#eef1f6; color:var(--ink); }
  .row { display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }
  .pad { display:grid; grid-template-columns:repeat(3,1fr); gap:9px; margin-top:8px; }
  .key { padding:15px 0; border-radius:16px; border:1.5px solid #e2e7f0; background:#fbfcfe; font-size:18px; font-weight:800; cursor:pointer; }
  .key small { display:block; font-size:11px; font-weight:600; opacity:.6; margin-top:2px; }
  .key:hover { border-color:var(--gold); background:#fff7e6; }
  ul { padding-left:20px; line-height:1.65; }
  .arch { font-size:14.5px; line-height:1.65; }
  .arch b { color:var(--teal); }
  footer { text-align:center; padding:26px 16px 44px; font-size:14px; opacity:.85; }
  a { color:var(--teal); font-weight:700; }
</style>
</head>
<body>
<header>
  <span class="badge">Twilio Voice AI Hackathon</span>
  <h1>Seoul <span class="accent">Soundline</span></h1>
  <p class="tagline">A voice concierge for Seoul that you simply call. Plan your day, hear live weather, master the subway, and practice Korean phrases — in English or Korean, with barge-in anytime.</p>
  <div class="phone">☎ ${phone}</div>
  <p class="hint">Press 1 weather · 2 Korean phrase · 3 subway · 4 one-day plan · 9 switch language · # repeat</p>
</header>
<main>
  <section class="card">
    <h2>Try the agent right here</h2>
    <div id="chat" aria-live="polite"></div>
    <div class="chips">
      <button class="chip" data-say="Plan one happy day in Seoul for me. I love history and cafes.">Plan my day</button>
      <button class="chip" data-say="What is the weather in Seoul today?">Live weather</button>
      <button class="chip" data-say="Teach me how to say thank you in Korean">Teach me a phrase</button>
      <button class="chip" data-say="I am vegetarian and I cannot handle spicy food. What should I eat?">Vegetarian food</button>
      <button class="chip" data-say="How do I get from Incheon Airport to Hongdae?">Airport to Hongdae</button>
    </div>
    <form id="ask">
      <input type="text" id="text" placeholder="Ask about Seoul…" autocomplete="off">
      <button class="action" type="submit">Ask</button>
    </form>
    <div class="row">
      <button class="action ghost" id="mic" type="button">🎙 Speak</button>
      <button class="action ghost" id="voice" type="button">🔊 Voice on</button>
    </div>
  </section>
  <section>
    <div class="card">
      <h2>Phone keypad</h2>
      <p style="margin-top:0;opacity:.8">These buttons send real DTMF events to the same agent your phone call reaches.</p>
      <div class="pad">
        <button class="key" data-digit="1">1<small>weather</small></button>
        <button class="key" data-digit="2">2<small>phrase</small></button>
        <button class="key" data-digit="3">3<small>subway</small></button>
        <button class="key" data-digit="4">4<small>one-day plan</small></button>
        <button class="key" data-digit="9">9<small>한국어 / English</small></button>
        <button class="key" data-digit="#">#<small>repeat</small></button>
      </div>
    </div>
    <div class="card" style="margin-top:26px">
      <h2>How it works</h2>
      <p class="arch"><b>Twilio Conversation Relay</b> answers the call, transcribes speech with turn detection, and speaks streamed replies. A <b>Cloudflare Worker</b> holds the conversation over WebSocket, streams <b>Google Gemini</b> tokens back sentence by sentence, and calls a live <b>Open-Meteo</b> weather tool. Interruptions abort generation instantly, DTMF shortcuts cover noisy streets, and a built-in local concierge answers if the model is ever unreachable — the line never goes dead.</p>
      <ul>
        <li>Remembers your neighborhood, budget, and food limits during the call</li>
        <li>English and Korean, switchable mid-call with key 9</li>
        <li>Emergency numbers first, honest uncertainty, no invented train times</li>
      </ul>
    </div>
  </section>
</main>
<footer>Built for the Twilio Voice AI Hackathon · <a href="${repo}">Open-source code on GitHub</a> · MIT License</footer>
<script>
  var chat = document.getElementById('chat');
  var voiceOn = true;
  var currentBubble = null;
  var currentText = '';
  var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  function addBubble(text, who) {
    var div = document.createElement('div');
    div.className = 'bubble ' + who;
    div.textContent = text;
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;
    return div;
  }
  function speak(text) {
    if (!voiceOn || !('speechSynthesis' in window) || !text) return;
    speechSynthesis.cancel();
    var utter = new SpeechSynthesisUtterance(text);
    utter.lang = /[\u3131-\uD79D]/.test(text) ? 'ko-KR' : 'en-US';
    utter.rate = 1.02;
    speechSynthesis.speak(utter);
  }
  ws.addEventListener('open', function () {
    ws.send(JSON.stringify({ type: 'setup', sessionId: 'web-demo', callSid: 'web-demo', from: 'browser', to: 'seoul-soundline' }));
    addBubble('Annyeonghaseyo, and welcome to Seoul Soundline! Ask me for a one-day plan, the weather, a subway tip, or a Korean phrase.', 'agent');
  });
  ws.addEventListener('message', function (event) {
    var message = JSON.parse(event.data);
    if (message.type === 'text') {
      if (!currentBubble) { currentBubble = addBubble('', 'agent'); currentText = ''; }
      currentText += message.token || '';
      currentBubble.textContent = currentText;
      chat.scrollTop = chat.scrollHeight;
      if (message.last) { speak(currentText); currentBubble = null; currentText = ''; }
    } else if (message.type === 'language') {
      addBubble('Language switched to ' + message.ttsLanguage, 'system');
    } else if (message.type === 'end') {
      addBubble('Call ended. Refresh to call again.', 'system');
    }
  });
  ws.addEventListener('close', function () { addBubble('Connection closed. Refresh to reconnect.', 'system'); });
  function ask(text) {
    if (!text.trim()) return;
    addBubble(text, 'user');
    currentBubble = null; currentText = '';
    ws.send(JSON.stringify({ type: 'prompt', voicePrompt: text, lang: 'en-US', last: true }));
  }
  document.getElementById('ask').addEventListener('submit', function (event) {
    event.preventDefault();
    var input = document.getElementById('text');
    ask(input.value);
    input.value = '';
  });
  document.querySelectorAll('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () { ask(chip.getAttribute('data-say')); });
  });
  document.querySelectorAll('.key').forEach(function (key) {
    key.addEventListener('click', function () {
      currentBubble = null; currentText = '';
      ws.send(JSON.stringify({ type: 'dtmf', digit: key.getAttribute('data-digit') }));
    });
  });
  var voiceButton = document.getElementById('voice');
  voiceButton.addEventListener('click', function () {
    voiceOn = !voiceOn;
    voiceButton.textContent = voiceOn ? '🔊 Voice on' : '🔇 Voice off';
    if (!voiceOn && 'speechSynthesis' in window) speechSynthesis.cancel();
  });
  var micButton = document.getElementById('mic');
  micButton.addEventListener('click', function () {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { addBubble('Speech recognition is not available in this browser. Type instead, or dial the phone number.', 'system'); return; }
    var recognition = new Recognition();
    recognition.lang = 'en-US';
    micButton.textContent = '🎙 Listening…';
    recognition.onresult = function (event) { ask(event.results[0][0].transcript); };
    recognition.onend = function () { micButton.textContent = '🎙 Speak'; };
    recognition.onerror = function () { micButton.textContent = '🎙 Speak'; };
    recognition.start();
  });
</script>
</body>
</html>`;
}
