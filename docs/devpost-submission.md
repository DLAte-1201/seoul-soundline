# Seoul Soundline — Devpost submission draft

## Tagline
Call Seoul. A bilingual voice concierge for travelers, on one phone number — no app, no account, no screen.

## Inspiration
Travelers in Seoul juggle maps, translation apps, weather apps, and transit cards while standing on a noisy street. Older travelers and anyone with low vision, busy hands, or a dead data plan are left out entirely. A phone call is the most universal interface on Earth, so we put a calm local friend on one phone line.

## What it does
Seoul Soundline answers a real phone number with Twilio Conversation Relay. Callers can plan a day that remembers their neighborhood, budget, companions, and food limits; hear live Seoul weather from a real tool call; learn Korean phrases syllable by syllable; get subway, airport, food, and rainy-day guidance; and switch between English and Korean mid-call with key 9. DTMF shortcuts (1 weather, 2 phrase, 3 subway, 4 plan, # repeat, 0 menu) work on noisy streets, and emergency questions are answered deterministically with 112, 119, 1330, and 1339 first.

## How we built it
Twilio Conversation Relay handles the call, speech-to-text with semantic turn detection, barge-in, DTMF, and text-to-speech. A Cloudflare Worker holds the conversation over WebSocket, streams Google Gemini tokens back as they arrive, calls Open-Meteo for live weather, and falls back to a built-in local concierge if the model is unreachable, so the line never goes dead. The landing page is a browser demo that speaks the exact Conversation Relay WebSocket protocol.

## Challenges
Voice is unforgiving: long answers, markdown, invented train times, and dead air all break trust. We capped replies at voice length, forbade invented facts in the system prompt, aborted Gemini generation the instant a caller interrupts, and made weather, phrases, emergencies, and Seoul time deterministic tools instead of model guesses.

## Accomplishments
A genuinely callable, bilingual agent with memory, live data, keypad shortcuts, and graceful degradation — built end to end on free tiers with no credit card.

## What we learned
Conversation Relay's turn detection, backchannel filtering, transcription hints for Korean place names, and mid-session language switching are what make a phone agent feel human rather than like a talking form.

## What's next
Outbound reminder calls, KakaoTalk handoff with a written itinerary after the call, more languages, and partnerships with guesthouses that can print the number at check-in.

## Built with
Twilio Conversation Relay, Google Gemini, Cloudflare Workers, Open-Meteo, JavaScript

## Demo video script (under 3 minutes)
0:00 Dial the number on speaker. Agent greets bilingually.
0:15 Ask: Plan one happy day in Seoul. I love history and cafes and I am staying in Hongdae.
0:45 Interrupt mid-answer: Wait — I am vegetarian and cannot handle spicy food. Agent adapts using memory.
1:10 Press 1 for live Seoul weather. Then press 2 and repeat gam-sa-ham-ni-da.
1:40 Press 9, ask in Korean for subway help, press 9 back to English.
2:05 Show the web demo and GitHub repo, name the stack, end with the phone number on screen.
