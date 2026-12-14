# Progress

_Updated after every step. After a restarted conversation: read `CLAUDE.md`, `design/DESIGN.md` and this file, then continue from "Next"._

## Current milestone

**M8 done (5/5).** Next: M7 security review (free), then the paid items (server, Eskiz, Play Store). (Order changed by Botir on 2026-12-04: M8 now, because the remaining M7 items need money — server, Eskiz, Google Play, lawyer. The M7 security review costs nothing and must be done before the pilot.)

M8 feature 1 done (2026-12-04): "Call this master again" (finished job, master profile, home "Your masters"); the request goes only to that master until the customer opens it to all.

M8 feature 2 done (2026-12-05): home "Hozir {district}da N ta usta ishda" — GET /masters/nearby counts verified + available + not blocked masters of the district, cached 3 min per district; count is null below 3 and the block is hidden (also hidden while loading or on error).

M8 feature 3 done (2026-12-14): master QR card — GET /master/qr-card (verified masters only) gives the public link {PUBLIC_WEB_URL or request host}/m/:id; the API serves /m/:id as a small 3-language web page ("open in the app" via intent:// on Android with Play Store fallback, "install the app"; no phone number). The master app has "Mening QR kartam" (Tuzat logo, name, trade, rating, QR) with save to gallery, share image and share link.

M8 feature 4 done (2026-12-14): "For another person" in the request form (name + phone of who meets the master). Masters see a "for another person" tag in the feed; the name and phone appear only after their offer is accepted (job screen, normal phone call button). The customer keeps getting all statuses and photos. Deleting the account clears the recipient contact.

M8 feature 5 done (2026-12-14): Telegram notifications for masters. Master app → "Telegram xabarlari" → one-time t.me deep link (15 min, only the hash stored) → "Start" in the bot links the chat. New matching requests (also emergency and "call again") send a short message: trade, district, region, time, "for another person"; never the address or the customer. Off in the app, or /stop and /on in the bot; a blocked bot switches it off. Button "open in the app" → PUBLIC_WEB_URL/r/:id (only when PUBLIC_WEB_URL is set). Development uses polling; a real server uses the webhook (TELEGRAM_WEBHOOK_SECRET + PUBLIC_WEB_URL).

## Status by milestone

| Milestone              | Status                             | What is missing                                                                                                          |
| ---------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| M0 Setup               | ✅ done                            | —                                                                                                                        |
| M1 Auth and roles      | 🟡 logic done                      | Language picker rebuilt from `design/screens/Main.html` + `theme.ts` + Inter font (needs design files)                   |
| M2 Catalog             | 🟡 logic done                      | Customer Home rebuilt from `design/screens/Home.html` (needs design files)                                               |
| M3 Requests            | ✅ done (incl. Yandex map pin)     | Restyle to the design when it arrives                                                                                    |
| M4 Master side         | ✅ done                            | Restyle to the design                                                                                                    |
| M5 Jobs                | 🟡 mostly done                     | Master profile: "prices" block; restyle                                                                                  |
| M6 Trust + admin       | 🟡 mostly done                     | Review **tags**; **master earnings** screen                                                                              |
| M6.5 Chat and calls    | 🟡 code done, needs dev build test | Full-screen ringing when the app is closed (CallKit / ConnectionService) is a follow-up; now a loud "calls" notification |
| M6.7 Payments          | ⬜ not started                     | Backend can be built now (fake provider); screens need design                                                            |
| M6.9 Growth            | ⬜ not started                     | —                                                                                                                        |
| M7 Release prep        | 🟡 steps 1–4 done                  | Security review (free, before pilot); server deploy, Eskiz, Play Store wait for money                                    |
| M8 Retention and reach | ✅ done                            | —                                                                                                                        |

## Next

1. M6 gaps that need no design: review tags (API + tests), master earnings (API + tests).
2. M6.7 payments backend: data model, cash flow, commission to master balance, fake provider, tests.
3. When the design arrives: rebuild screens M1 → M6 to match it, then continue M6.5.

## Decisions

- 2026-12-14: Telegram messages show the district, not the distance in km (same rule as the feed: no live master location yet, the exact address stays private).

- 2026-12-14: "For another person": the address district is chosen with the usual district picker (it also changes the home district, like saved addresses do). The recipient gets no SMS/push (not an app user; SMS costs money); the master calls them with a normal phone call after being chosen.

- 2026-12-14: QR link host = PUBLIC_WEB_URL (set it when we have a domain); without it the API uses the host of the request, so in development the QR opens http://<laptop-ip>:3000/m/<id>.

- 2026-12-04: "Call this master again" = a request with preferredMasterId: only that master sees it (even outside his districts) and gets a push; he accepts by sending an offer as usual. The customer can open it to all masters at any time. "Your masters" = masters from the customer's finished jobs.

- 2026-12-04: Animated splash (SplashAnimation, Botir's design): native splash (#111111) until fonts and saved data load, then the animation on top; "full" only on the first launch (AsyncStorage splashSeen, set when it ends or is skipped), "short" afterwards and always with Reduce Motion; tap skips. Slogan comes from i18n (welcome.tagline). Test builds: Settings → "Show the intro animation again".
- 2026-12-04: M8 (5 retention features from Botir) is planned AFTER the M7 pilot MVP; not started.

- 2026-12-04: SMS: EskizSmsSender (SMS_PROVIDER=eskiz + ESKIZ_EMAIL/PASSWORD/FROM). The only SMS text is otpSmsText() in apps/api/src/sms/sms.ts: "Tuzat: tasdiqlash kodi 123456. Uni hech kimga aytmang." It must be approved in the Eskiz cabinet. If sending fails the user sees SMS_FAILED and can retry at once (the unsent code is deleted).

- 2026-11-30: "Delete my account" anonymizes (name, phone → deleted:<id>, addresses, appliances, push tokens, master profile) and keeps finished jobs/payments/reviews without the name; refused while a job or held money is open. Public pages /privacy and /account-deletion (3 languages) for the Play listing; a lawyer must review the text.

- 2026-11-30: Brand (brand/, from Botir): icon black #111111 with white T + gold u; splash = logo on #111111. App green #0F6B5C matches the design; the brand gold #F7C548 is close to the design gold #F2B544 — screens keep design/theme.ts. Brand slogan "Buzildimi? Tuzatamiz." is the welcome tagline (ru: "Сломалось? Починим."); support stays @tuzat_uz (Botir, 2026-11-30).

- 2026-11-30: Test APK = EAS "preview" build (no Expo Go). It talks to the laptop over http (cleartext allowed via expo-build-properties; REMOVE when the API gets HTTPS on a real server in M7). The server address can be changed in Settings (test builds only, EXPO_PUBLIC_SERVER_SETTING=1).
- 2026-11-30: .easignore sends apps/mobile/.env (public Yandex key) to EAS Build; apps/api/.env stays private.

- 2026-11-30: "On time" badge = at least 5 reviews and 70%+ of them tagged "On time"; TOP = rating 4.8+ with 10+ reviews. Computed by the API.
- 2026-11-30: Support ("Yordam markazi 24/7") opens a Telegram account; Botir's account @tuzat_uz.
- 2026-11-30: Customer tabs: Home, Orders, Bonuses, My home; Settings open from My home.

- 2026-11-23: Levels by finished orders: Bronze 0–4 (3%), Silver 5–14 (5%), Gold 15+ (7%). Order cashback only for online payments (CLAUDE.md 7a); in the cash pilot bonus comes from referrals (30 000) and photo reviews (+3 000).
- 2026-11-23: Promo and bonus discounts are paid by the platform: the master still earns the full price; the discount is credited to the master's balance (negative owed = we owe the master). Commission is counted on the full labor.
- 2026-11-23: A friend's referral code can be entered once, on the Bonuses screen, before the first finished order.

- 2026-11-23: Commission = COMMISSION_PERCENT (5%) of labor only (parts are not charged); first 90 days free. Cash jobs: commission is recorded as the master's debt; an admin records when it is paid.
- 2026-11-23: Guarantee stays for cash jobs during the pilot (open question answered by default: we keep it until online payment is on). Payment.html shows cash as "to the master after the job", not "no guarantee".
- 2026-11-23: After choosing a master the customer lands on the Payment screen; cash is the default and only choice until the flag is on.
- 2026-11-23: Auto-release and reminders run in the API every 5 minutes (and on reads), no extra job queue.

- 2026-11-23: Chat uses simple polling (every 4 s while open) + push, not websockets. Boring and works on 3G; switch later if needed.
- 2026-11-23: In Expo Go the call screen offers a normal phone call (no native WebRTC there). In-app calls work in the development build / store app.
- 2026-11-23: An incoming call rings as a MAX-importance notification on the "calls" channel; when the app is open, the call screen opens by itself. Native full-screen call UI is a follow-up.

- 2026-11-23: Dispute.html "money frozen" banner is shown only after online payments exist (M6.7); with cash there is nothing to freeze.
- 2026-11-23: Master settings open from the gear button on the Earnings screen (the Earnings tab replaced Settings).
- 2026-11-23: Admin cases table shows the complaint reason and attachment count inside the text column (no admin UI change needed).

- 2026-11-23: The design canvas (claude.ai artifact) has a broken JobStatus: its body was pasted into Chat.dc.html. The app follows the intact copy in design/ (design.zip). Botir can fix the canvas or ask Claude to.
- 2026-11-23: MasterProfile "Prices" = the price list of the master's trades (region prices), not personal prices; "years of experience" and "reply time" are not collected, so the stats show rating, jobs done and reviews.
- 2026-11-23: TOP badge = rating ≥ 4.8 with ≥ 10 reviews (until admin-managed badges in M6.9).

- 2026-11-23: Feed cards show the district, not the distance in km: the exact address stays hidden until the offer is accepted. Distance needs the master's live location (Phase 2).
- 2026-11-23: Master tab bar: Orders, My jobs, Settings. The "Earnings" tab (MasterFeed.html) replaces Settings in M6.

- 2026-11-21: Maps stay on the Yandex **JavaScript API in a WebView** (works in Expo Go). DESIGN.md mentions Yandex MapKit (native SDK); switch when we move to the dev build (M6.5), the screen layout stays the same.
- 2026-11-21: Apartment and floor are added to the address line sent to the API (no new DB fields).

- 2026-11-21: Categories.html lists **36** trades (8+12+8+8), not 35; the app uses exactly the file.
- 2026-11-21: Customer tab bar has 3 tabs (Home, Orders, Profile). The "Bonuses" tab from Home.html comes with M6.9.
- 2026-11-21: Home search opens "All services" with a search field (searches trade names in all 3 languages). Voice search needs speech-to-text (Phase 3).
- 2026-11-21: Dev DB and storage use 127.0.0.1 instead of localhost (localhost hit a broken IPv6 WSL relay on this laptop).

- 2026-11-20: design files arrived (design.zip) and live in `design/`.
- 2026-11-20: Main.html shows language + role on one screen, so the old separate language-first step is gone; `/language` stays only for changing the language from Settings.
- 2026-11-20: Screens not rebuilt yet keep working with the restyled shared components (BigButton, Notice, Screen, TextField, ListItem, Chips now follow the design).
- Guarantee during the cash-only pilot: _waiting for Botir_ (see open questions). Current code gives every DONE job a 14-day guarantee.

## Open questions (for Botir)

2. **Guarantee and cash:** CLAUDE.md 7a says only online-paid jobs get the guarantee, but the pilot is cash-only. Proposal: cash jobs keep the guarantee until online payment is switched on.

## Botir must do

- [ ] Eskiz.uz: open an account (needs the company documents), submit the SMS template "Tuzat: tasdiqlash kodi 123456. Uni hech kimga aytmang.", then put ESKIZ_EMAIL / ESKIZ_PASSWORD into the server .env.
- [x] Docker disk moved to `D:Docker` (2026-12-04): C: has ~9 GB free again.

- [ ] Lawyer: review the privacy policy text (apps/api/src/legal/texts.ts) together with data localization and the Click/Payme contract.

- [x] Support Telegram account: @tuzat_uz (SUPPORT_TELEGRAM_URL).

- [x] Put the `design/` folder into the repo root.
- [x] LiveKit Cloud account + project `usta`; keys in apps/api/.env (checked: API answers 200).
- [ ] Before the Play Store release: delete the LiveKit key APIBo4kQyx5ws4X and create a new one (it was shown in a chat screenshot). Also delete the unused key APIkgKgktjQMetu.
- [ ] Before M6.7 real payments: MChJ, bank account, Click/Payme marketplace contract, lawyer check.
