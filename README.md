# Seoul Soundline ☎️🇰🇷

**License: [MIT](LICENSE)** · Built for the [Twilio Voice AI Hackathon](https://twilio.devpost.com/) with **Twilio Conversation Relay** + **Google Gemini**

> Annyeonghaseyo! Seoul Soundline is a voice concierge for Seoul that you simply call. No app, no account, no screen — just a phone number and a conversation.

Travelers in Seoul juggle maps, translation apps, weather apps, and transit cards while standing on a noisy street. Seoul Soundline puts a calm local friend on one phone line: plan a day, hear live weather, master the subway, find food that fits your limits, and practice the Korean phrase you need — in English or Korean, interrupting anytime.

## What the caller can do

- **Plan a day** — "Plan one happy day in Seoul. I love history and cafes, and I am staying in Hongdae." The agent remembers your neighborhood, budget, companions, and food limits for the whole call.
- **Hear live weather** — a real Open-Meteo tool call for Seoul, spoken with clothing advice, never a guessed forecast.
- **Practice Korean** — slow, syllable-by-syllable phrase lessons (thank you, bathroom, the bill, not spicy…) with an invitation to repeat and role-play.
- **Get around** — T-money and Climate Card guidance, AREX airport choices, neighborhood picks, rainy-day and budget plans.
- **Stay safe** — emergency intent is answered deterministically with 112 / 119 / 1330 / 1339 first, before any model output.
- **Use the keypad** — DTMF shortcuts for noisy streets: `1` weather · `2` phrase · `3` subway · `4` one-day plan · `9` English/한국어 switch · `#` repeat · `0` menu.

## How it works

```text
Caller ──phone──▶ Twilio Programmable Voice
                    │  TwiML <Connect><ConversationRelay>  (GET/POST /twiml)
                    ▼
              Conversation Relay
              STT + turn detection + TTS, barge-in, DTMF, language switch
                    │  WebSocket prompt / interrupt / dtmf messages
                    ▼
              Cloudflare Worker  (src/worker.js)
              ├─ deterministic tools: live weather, phrasebook, emergency, Seoul time
              ├─ Google Gemini streaming (SSE) → text tokens back to Twilio
              └─ local concierge fallback if the model is unreachable
```

Voice-design details that matter on a real call:

- **Streaming both ways** — Gemini tokens are forwarded to Conversation Relay as they arrive, so speech starts fast.
- **Barge-in** — an `interrupt` message aborts the in-flight Gemini request immediately; backchannel and echo filtering are enabled in TwiML.
- **Turn detection** — semantic end-of-turn instead of a fixed silence timer, so callers are not cut off mid-thought.
- **Hints** — Seoul place names and Korean phrases are passed as transcription hints.
- **Bilingual sessions** — English and Korean `<Language>` elements are declared; key `9` sends a language-switch message mid-call.
- **Never dead air** — if Gemini is missing or fails, a built-in local concierge answers the same topics.
- **Honest agent** — the system prompt forbids inventing train times, prices, or opening hours, and caps replies at voice-friendly length with no markdown.

The landing page (`src/page.js`) is also a **browser demo that speaks the exact Conversation Relay WebSocket protocol** — same `setup`, `prompt`, `dtmf`, `text`, and `language` messages — with speech recognition and speech synthesis, so anyone can try the agent before dialing.

## Run it yourself

Prerequisites: a Twilio account with Conversation Relay onboarding completed, a Google AI Studio Gemini API key, and a Cloudflare account. All three have free tiers; no credit card was used to build this project.

```bash
npm install
cp .dev.vars.example .dev.vars   # add GEMINI_API_KEY for local dev
npx wrangler dev                 # local Worker
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy              # prints your https://seoul-soundline.<you>.workers.dev URL
```

Then in the Twilio Console, point your phone number's **Voice webhook** to:

```text
https://seoul-soundline.<you>.workers.dev/twiml   (HTTP POST)
```

Call the number and say hello. Useful endpoints: `/` landing + web demo, `/twiml` Conversation Relay TwiML, `/ws` agent WebSocket, `/health` status JSON.

Optional configuration: `GEMINI_MODEL` (default `gemini-2.5-flash`, with automatic fallback models) and `PHONE_NUMBER_DISPLAY` (shown on the landing page).

## Project structure

```text
src/worker.js   Conversation Relay WebSocket agent, Gemini streaming, tools, TwiML
src/page.js     Landing page and browser voice demo
wrangler.toml   Cloudflare Worker configuration
LICENSE         MIT License
```

## Built with

[Twilio Conversation Relay](https://www.twilio.com/docs/voice/conversationrelay) · [Google Gemini API](https://ai.google.dev/) · [Cloudflare Workers](https://workers.cloudflare.com/) · [Open-Meteo](https://open-meteo.com/)

## License

[MIT](LICENSE) — free to use, learn from, and remix.
