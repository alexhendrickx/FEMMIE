# Femmie: business and growth plan

Date stamp: 2026-11-29. All prices and ratings below are App Store or vendor snapshots from this date and move often. Re-check before you quote them publicly.
Convention: "Source" = fetched or searched on the stamp date. "Assumption" = my number, not sourced. "Unverified" = I could not confirm it. Do not repeat unverified items as fact.

Product context: `femmie/specs/app-vision.md` (daily ritual, two destinations Today and You, the daily flow is never gated, premium unlocks depth) and `CLAUDE.md` (no plaintext health data leaves the device, ever; new dependencies need flagging).

---

## 0. The plan on one page

- **Position:** the period tracker that cannot read your data. No account to start, data encrypted on the phone, optional zero-knowledge backup. Polished like Clue, private like Euki, priced at a third of Clue.
- **Money:** free core tracking forever. Femmie Plus = encrypted backup and sync, plus depth features. $1.99/mo, $14.99/yr, $34.99 lifetime. Launch "Founding Member" lifetime at $24.99 for the first 500 buyers.
- **Cost base:** $8.25/mo fixed today (Apple fee). $33.25/mo once Supabase Pro is on for backup. Break-even is 37 annual subscribers (section 5).
- **Growth:** $0 spend. Privacy-community trust first (first 100 testers), then short-form privacy content, then reviews and referrals. A 90-day week-by-week plan is in section 6.
- **AI:** on-device only (Apple Foundation Models on iOS 26+ capable devices) for health features. Claude for marketing and ops, never fed health or cycle data.
- **Biggest risks:** (1) Euki is free and already trusted on privacy. (2) A privacy brand is destroyed by one bad claim. (3) EU and FDA medical-device exposure if we imply contraception or fertile-window safety.

---

## 1. Competitors

### 1.1 Table

| App | Model and price | Rating (App Store US) | Privacy record | Source |
|---|---|---|---|---|
| **Flo** | Free tier plus Premium subscription. The listing shows IAP tiers from $1.99 up to $59.99 (Premium: 1.99, 7.49, 14.99, 47.99, 59.99). Third-party sites quote $39.99 to $59.99/yr, so treat the real price as a range. | 4.7 from about 2M ratings | FTC action 2021 for sharing health data with Facebook, Google and others despite privacy promises. 2025 jury found Meta liable over Flo SDK data. Privacy label lists Health, Location, Identifiers, Search History and more as data linked to you. Mozilla scored it 7/10. | [App Store](https://apps.apple.com/us/app/flo-period-pregnancy-tracker/id1038369065), [price range](https://eathealthy365.com/a-breakdown-of-the-flo-membership-cost/), [FTC](https://www.ftc.gov/news-events/news/press-releases/2021/01/developer-popular-womens-fertility-tracking-app-settles-ftc), [TechCrunch on verdict](https://techcrunch.com/2025/08/05/jury-rules-meta-violated-california-privacy-laws-by-collecting-menstrual-health-data-from-flo) |
| **Clue** | Free tier plus Clue Plus. US listing: $39.99/yr, $9.99/mo. Region pricing varies; Clue's help page says the in-app screen is authoritative. | 4.8 from 409K ratings | German company, GDPR-bound. Mozilla scored it 8/10 in the newer review, but gave it a "Privacy Not Included" warning in 2022. | [App Store](https://apps.apple.com/us/app/clue-period-cycle-tracker/id657189652), [Clue help](https://support.helloclue.com/hc/en-us/articles/115005215266-How-much-does-Clue-Plus-cost), [Mozilla 2022](https://www.mozillafoundation.org/en/blog/in-post-roe-v-wade-era-mozilla-labels-18-of-25-popular-period-and-pregnancy-tracking-tech-with-privacy-not-included-warning/) |
| **Stardust** | Free download plus subscription. Snapshots disagree: $24.99/yr and $3.99/mo (Bustle), $29.99/yr and $6.99/mo (aggregator), and a $39.99 tier on the US listing. | About 4.6 to 4.8 (sources differ, 28K to 99K ratings) | Surged after Roe reversal on privacy claims. In 2022 TechCrunch found it removed E2E-encryption wording and passed phone numbers to an analytics firm. In July 2026 Mozilla found it shares sensitive health data with RudderStack, the only app of six that did. Mozilla score 2/10. | [App Store](https://apps.apple.com/us/app/id1495829322), [TechCrunch 2022](https://techcrunch.com/2022/06/27/stardust-period-tracker-phone-number), [TechCrunch 2026](https://techcrunch.com/2026/07/16/period-tracker-stardust-shares-users-health-data-with-analytics-firm-says-mozilla-research), [Mozilla](https://www.mozillafoundation.org/en/nothing-personal/stardust-privacy-review/) |
| **Natural Cycles** | Subscription only, FDA-cleared contraception. US listing: $21.99/mo, $149/yr. Other sources quote $79.99 to $149.99/yr, so the range is wide and region-dependent. | 4.8 from 30K | Mozilla 2022: no warning label, commended. Regulatory history: UK ad regulator banned a Facebook ad in 2018 for misleading accuracy claims. Swedish agency asked for clearer pregnancy-risk wording. | [App Store](https://apps.apple.com/us/app/natural-cycles/id765535549), [TechCrunch ad ban](https://techcrunch.com/2018/08/29/contraception-app-natural-cycles-facebook-ad-banned-for-being-misleading), [digitalhealth.net](https://www.digitalhealth.net/2018/09/swedish-authorities-natural-cycles-app-assessment/) |
| **Euki** | Free, nonprofit, open source. Privacy label: "Data Not Collected". Has a duress PIN. | 4.2 from 166 ratings | Mozilla 10/10, best of its category. Lets you open resources in an in-app browser where normal web tracking applies. | [App Store](https://apps.apple.com/us/app/euki/id1469213846), [Mozilla](https://www.mozillafoundation.org/en/nothing-personal/euki-privacy-review/), [Digital Trends scores](https://www.digitaltrends.com/?p=5991260) |
| **Drip** | Free, open source, data stays on device, no ads. Privacy label: "Data Not Collected". | 4.0 from 59 ratings | Recommended by Consumer Reports alongside Euki and Periodical. | [App Store](https://apps.apple.com/us/app/drip/id1584564949), [Consumer Reports via search](https://www.consumerreports.org/health/health-privacy/period-tracker-apps-privacy-a2278134145) |
| **Periodical** | Not verified. I did not fetch a listing, so I have no price or rating. | Unverified | Recommended by Consumer Reports as a local-storage app. | [Consumer Reports](https://www.consumerreports.org/health/health-privacy/period-tracker-apps-privacy-a2278134145) |
| **Apple Cycle Tracking** | Free, built into Health. Predictions use your logged cycles, plus Apple Watch heart rate or wrist temperature when available. Apple says not to use it to diagnose. | n/a (the standalone Watch listing has 28 ratings, ignore) | Health data synced to iCloud is end-to-end encrypted with two-factor auth and a passcode. Apple cannot read it. | [Apple support](https://support.apple.com/en-us/HT210407), [Apple Health Privacy Overview](https://apple.com.cn/health/pdf/Health_Privacy_Overview_May_2023.pdf) |

Not researched (add if useful): Ovia, Glow, Period Calendar, Spot On. The search showed Ovia's policy allows disclosure to law enforcement on subpoena ([Axios context](https://www.axios.com/2023/03/01/post-roe-unprotected-reproductive-health-data)).

### 1.2 Pricing bands

- Clue $39.99/yr and Flo up to $59.99/yr set the "mainstream" band. Stardust sits at $24.99 to $39.99. Natural Cycles is a medical product at $149.
- The free privacy apps (Euki, Drip) have tiny rating counts (166 and 59) next to Clue's 409K. That is the gap: trusted privacy, near-zero polish and reach.

### 1.3 Gaps users complain about

- **Flo:** features pushed behind the paywall, frequent upsell prompts and ads, confusing cancellation, and data loss when switching phones. The data-loss point comes from a third-party review blog, so treat it as secondhand. Trustpilot shows about 4.0 from roughly 4,100 reviews. Source: [Unstar review roundup](https://unstar.app/blog/is-flo-legit-safe-period-tracker-app-reviews-2026).
- **Stardust:** privacy claims that did not hold up under testing (sources in the table).
- **Euki, Drip:** privacy is strong but they are low-polish and low-reach. No encrypted multi-device backup is mentioned in any listing I read. That is an inference from the listings, not a tested fact.
- **Clue gaps:** not researched. Do a pass on App Store 1 to 3 star reviews in week 1 (free, 2 hours).

---

## 2. Blue ocean and the primary position

### 2.1 Candidate positions

1. **Zero-knowledge as the product** ("we cannot read your data, and you can verify it").
2. **No-account, local-first.** Already true in Femmie today. Apple's own rule backs the pattern: guideline 5.1.1(v) says apps without significant account features should work without a login ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)).
3. **Low price.** Feasible, but price is copyable and weak as a lone moat.
4. **Niches:** PCOS, perimenopause, athletes, teens.

### 2.2 Decision: position 1 plus 2, priced per 3

**"The period tracker that can't read your data."** Message hierarchy:

1. No account needed. Your data is encrypted on your phone.
2. Optional backup that is end-to-end encrypted. We hold ciphertext we cannot open.
3. $14.99 a year, not $39.99 to $59.99.

Why this and not the niches:

- Every large competitor has a documented privacy failure (Flo FTC and Meta verdict, Stardust x2). "Trust" is the open slot among apps with real polish. The incumbent privacy apps are free and small, so there is room for a polished, funded-by-subscription privacy leader.
- Niches (PCOS, perimenopause) are the vision doc's Phase 3 modes. They come later as content and modes on the same brand. Do not build them now.
- **Teens: avoid for now.** Apple guideline 1.3 and 5.1.4 restrict analytics in Kids-targeted apps, and minors raise consent questions in GDPR. Revisit only with legal advice.

### 2.3 Honest limits of the claim

- **Euki already owns "privacy, 10/10" in Mozilla's review.** We are not uncontested on privacy alone. Our edge must be polish, the Duolingo-calm daily ritual, and encrypted backup. Do not attack Euki publicly. Recommend it where it fits (it is free and nonprofit); that builds credibility.
- **"Nothing to subpoena" is a risky phrase.** My sources found no documented case of a period-app subpoena as of 2024 reporting ([Stateline](https://stateline.org/?p=13361)). Phones can still be seized, and local data is exposed that way. Once backup ships, the server holds ciphertext plus account metadata (email, timestamps, blob sizes). Use the safe wording: **"We hold nothing readable. We can't hand over what we can't open."** Never say "nothing to subpoena" or "can't be used against you".
- **The Flo lesson:** the FTC case was about promises that were not true. One false sentence in marketing is worse than no sentence. Every privacy claim on the site and App Store page must map to a line of code. Keep a `docs/claims.md` table: claim, code location, test.
- **Publish what you can prove.** The project is not open source today. If you can afford it, publish the encryption design and key flow, and later get a third-party audit when revenue allows. Unverified claims are what sank Stardust.

---

## 3. AI under the hard constraint

**Rule:** no cycle, symptom, mood or any health data goes to an LLM API or any third party. Ever. Health-touching AI runs on the device only. Cloud LLMs are allowed only on non-health content (marketing, support macros, code).

### 3.1 Feasibility facts

- Apple's Foundation Models framework gives apps the on-device model behind Apple Intelligence on iOS 26, iPadOS 26 and macOS 26, with free inference and offline use ([Apple newsroom](https://www.apple.com/newsroom/2025/09/apples-foundation-models-framework-unlocks-new-intelligent-app-experiences/)).
- Device requirement: Apple Intelligence hardware (iPhone 15 Pro, all iPhone 16 and newer) ([Apple support](https://support.apple.com/en-gb/guide/iphone/aside/iph275f4d617/26/ios/26)). I could not confirm that Foundation Models availability matches that list exactly, so check `SystemLanguageModel.default.availability` at runtime. Every feature must have a non-AI fallback.
- No official React Native binding exists ([Apple forums](https://developer.apple.com/forums/thread/833676)). Community packages exist: `expo-apple-foundation-models` (iOS 26, Expo SDK 53+, which matches this repo's SDK 53), `@react-native-ai/apple` (Callstack), `react-native-apple-llm`. Source: [search results](https://github.com/deveix/react-native-apple-llm). I did not check maintenance, downloads or licences. **New dependency: flag and approve per CLAUDE.md.** The alternative is a small own Expo native module (Swift), which removes third-party code from a health-data path. For a privacy product I would weigh that seriously.
- Check that whichever package you pick makes no network calls. Read its source before shipping.

### 3.2 Features that fit (ranked by value over effort)

1. **Free-text note to structured log.** The user types "bad cramps, tired, headache after lunch"; the on-device model maps it to the user's own symptom tags. Guided generation into a fixed tag list, so output is constrained. Fits the 10-second ritual. Plus tier.
2. **Weekly recap sentence.** Local stats (average cycle, symptom frequency) go in, a calm two-line recap comes out in the end-of-flow insight slot from the vision doc. Plus tier.
3. **"Ask your history" (local Q&A).** "When did I last have a headache before my period?" Tool-calling against local SQLite via the decrypted in-memory store. Phase 2, after the model proves reliable.
4. **Doctor-visit summary.** One page generated locally and exported as a PDF the user controls.
5. **Prediction stays deterministic.** Cycle math in `src/domain/cycle.ts` is rules-based and explainable. Do not replace it with a model. Core ML is optional later for personalised prediction trained on-device only, but it is not needed for launch.

Guardrails: never give medical advice or diagnoses, show "not medical advice, talk to a doctor" (Apple 1.4.1 says medical apps should remind users to check with a doctor, [guidelines](https://developer.apple.com/app-store/review/guidelines/)). Log nothing from prompts or outputs. Never put prompts in crash reports or analytics.

### 3.3 AI on non-health work (allowed)

Claude for: ASO keyword research, App Store copy drafts, social post drafts, blog and newsletter drafts, support macros, competitor monitoring, Reddit reply drafting (you post by hand). Never paste real user data, TestFlight feedback that includes health details, or screenshots of real logs into any cloud model.

---

## 4. Pricing and monetization

### 4.1 Free vs paid

Follows the vision doc: the daily flow is never gated, and premium adds depth.

- **Free forever:** full logging, predictions, history, reminders, local encryption, passkey or biometric lock, full export of your own data. Never hold data hostage; it is the brand.
- **Femmie Plus:** encrypted cloud backup and restore, multi-device sync, longer-range insights, on-device AI recap and note parsing, doctor-visit PDF, widgets and app icons.
- Apple 3.1.2(a) lists "cloud support" and apps with "consistent, substantive updates" as valid subscription value, so backup is a clean fit ([guidelines](https://developer.apple.com/app-store/review/guidelines/)). It also says subscribers must get what they paid for without extra tasks like posting on social media, so referral rewards must stay a bonus, not a condition.
- Existing TestFlight users: grandfather them (Apple says do not take away functionality existing users already have).

### 4.2 Prices (recommendation)

| SKU | Price | Why |
|---|---|---|
| Monthly | $1.99 | Low-friction entry. Mostly an anchor to make annual look cheap. |
| Annual | $14.99 | 63% below Clue's $39.99 and 75% below Flo's $59.99 (listing prices). Roughly $1.25/mo. The main SKU. |
| Lifetime | $34.99 (Founding Member $24.99 for the first 500) | Privacy-minded buyers dislike subscriptions. Backup cost per user is small (section 5), so lifetime is safe. Founding price creates a cash spike and a story. |
| Free trial | 14 days on annual | Apple allows auto-renewable trials ([3.1.2](https://developer.apple.com/app-store/review/guidelines/)). Trial reminders need no streak language. |
| Family | No separate SKU. Turn on Family Sharing for the subscription in App Store Connect. | Unverified in this research: check Apple's docs that your SKU type supports it. |

- Test $19.99 annual against $14.99 in weeks 9 to 10 using RevenueCat offerings or two App Store Connect price points. Keep whichever earns more per install, not per subscriber.
- Regional pricing: let Apple's price tiers handle it; check that EU prices land at sensible local points.

### 4.3 Apple's cut

- App Store Small Business Program: 15% commission on paid apps and in-app purchases if your prior-year proceeds are up to $1M ([Apple](https://developer.apple.com/app-store/small-business-program/)). Enrol before the first sale. The page also mentions a 10% rate for some cases but the wording is ambiguous, so I model 15% only.
- Net per $14.99 annual before tax: $12.74. Apple handles VAT on sales in most regions, which reduces proceeds further. **Assumption:** I use $11.00 net per annual sub in the maths below to stay conservative. Check real proceeds in the first App Store Connect sales report.

### 4.4 RevenueCat vs StoreKit 2 directly (new dependency)

- RevenueCat charges nothing until monthly tracked revenue passes $2.5K, then 1% of MTR ([RevenueCat pricing](https://www.revenuecat.com/pricing/)). That covers paywalls, receipt validation, entitlements and experiments.
- It is a **new third-party SDK in a health app**. It receives purchase events and an app user ID. Use an anonymous random ID, never an email or any health field, and declare "Purchases" in the privacy label. Apple holds you responsible for third-party SDKs ([guidelines](https://developer.apple.com/app-store/review/guidelines/)).
- Alternative: StoreKit 2 plus your own Supabase receipt check. No third party, but more code and more risk for a solo builder. **Recommendation:** RevenueCat now, reassess at $2.5K MTR. Needs your explicit approval first.

---

## 5. Unit economics

### 5.1 Costs (sources)

| Item | Cost | Source |
|---|---|---|
| Apple Developer Program | $99/yr = $8.25/mo | [Apple](https://developer.apple.com/programs/) |
| Supabase Free | $0. 500 MB DB, 1 GB storage, 50K MAU, 5 GB egress. **Pauses after a week of inactivity. No automatic backups.** | [Supabase pricing](https://supabase.com/pricing) |
| Supabase Pro | $25/mo. 8 GB DB, 100 GB storage, 100K MAU, 250 GB egress, no pausing, daily backups kept 7 days. | [Supabase pricing](https://supabase.com/pricing) |
| Resend | Free: 3,000 emails/mo, 100/day. Pro: $20/mo for 50,000. | [Resend](https://resend.com/pricing) |
| EAS (Expo builds) | Free: 15 iOS and 15 Android builds, low-priority queue (waits of 90+ minutes at peak), 45 min timeout. Starter $19/mo plus usage. | [Expo pricing](https://expo.dev/pricing) |
| RevenueCat | $0 under $2.5K MTR, then 1% | [RevenueCat](https://www.revenuecat.com/pricing/) |
| Analytics (optional) | Aptabase free 20K events/mo. TelemetryDeck free tier 50K events/mo for accounts created after 1 July 2026. | [Aptabase](https://aptabase.com/pricing), [TelemetryDeck](https://telemetrydeck.com/blog/pricing-update-2026/) |
| Domain, support mailbox | About $15/yr (assumption, not sourced) | n/a |

### 5.2 When Pro is needed

Do not wait for the size limit. Switch to Pro on the day backup goes to anyone other than you:

1. Free projects pause after a week of inactivity, so a user's restore would fail on a sleeping project. A backup service that sometimes sleeps is not a backup.
2. Free has no automatic backups. Losing the ciphertext of a paying user's history is a trust-ending event.
3. Size: **assumption** of up to 1 MB of ciphertext per user (measure it). At that size 500 MB holds about 500 users. Pro's 8 GB holds about 8,000. Beyond that, overage is $0.125/GB.

### 5.3 Break-even

Net per annual sub: $11.00 per year = $0.92/mo (assumption, see 4.3).

| Scenario | Fixed cost/mo | Annual subs to cover it |
|---|---|---|
| Today (Apple fee only) | $8.25 | 9 |
| Backup live (Apple + Supabase Pro) | $33.25 | 37 |
| Plus Resend Pro and EAS Starter (growth stack) | $72.25 | 79 |
| Founder pays himself $1,000/mo on top of the growth stack | $1,072.25 | about 1,170 |

- Lifetime buyers: $34.99 gross is about $27 net (assumption, same tax haircut). That covers roughly 2.5 years of the fixed cost per head at 37-sub scale, so it works only while per-user backup cost stays tiny. Cap lifetime exposure by watching storage per lifetime user.
- Funnel assumptions (not sourced, replace with real data by week 8): 3% of installs reach paid in 30 days. Then 37 subs need about 1,230 installs. 1,170 subs need about 39,000 installs. The first number is reachable on $0; the second needs the loops in section 7 to compound.

---

## 6. Go-to-market with about $0

### 6.1 Positioning assets (week 1)

- One-line pitch: "The period tracker that can't read your data."
- A single landing page with: plain-language privacy explanation, a diagram of what lives where, TestFlight public link, email capture (no health data in the form).
- TestFlight public link: up to 10,000 external testers via link ([Apple](https://developer.apple.com/programs/)).
- ASO keyword set (to test, I have no volume data): "private period tracker", "period tracker no account", "encrypted period tracker", "offline period tracker", "period tracker no ads", "cycle tracker private", "period tracker without data sharing". Put the strongest in the title and subtitle, the rest in the hidden keyword field (100 characters, standard App Store Connect field). Check each against Apple Search Ads keyword popularity (free with an account, no spend needed) once the app is live.
- Press angle: "Post-Roe, a solo EU developer built a period tracker that can't read your data," anchored on the Flo FTC case, the 2025 Meta verdict, and Mozilla's 2026 finding on Stardust. Pitch it to privacy and women's-health reporters who covered those stories. Do not attack named apps; cite the public reporting.

### 6.2 First 100 TestFlight testers

Reddit rules: I could not retrieve the rules for r/PCOS, r/privacy, r/periods or r/TwoXChromosomes (Reddit blocked the fetch). **Unverified. Read each sidebar and wiki before posting anything. Message the mods first and ask what is allowed.** General approach: be a member first, answer questions for a week, offer the app only where a mod says it is fine or in a feedback thread.

Tactics, ordered by expected yield for the effort:

1. **Your own network (target 20 to 30).** Direct messages to people who will test and give honest feedback. Ask for one screenshot-free written note each.
2. **r/privacy, r/PrivacyGuides, r/degoogle-type communities (target 20 to 30).** Lead with the technical story (libsodium, local-first, what the server sees). Post in a "feedback" or "project" thread if allowed. Mods first.
3. **Women's health and period communities (target 15 to 25).** Ask mods about a feedback thread. Lead with "I built this, here is exactly what it does with your data, tell me what is wrong."
4. **PCOS and perimenopause forums (target 10 to 20).** Same approach, smaller scale. These are the future modes.
5. **Hacker News "Show HN" and Product Hunt (target 20 to 40).** Show HN suits the encryption story. A Product Hunt launch needs preparation; guides recommend weeks of groundwork ([example guide](https://dev.to/iris1031/product-hunt-launch-the-complete-2026-playbook-for-1-39ai)). Treat PH as a week-8 event, not week 1.
6. **Privacy newsletters and blogs (target 10 to 20).** Email 20 writers with a two-sentence pitch and a TestFlight link. Names to research in week 1. PrivacyGuides forum, Mozilla community, EFF-adjacent newsletters. I have not verified specific contacts.
7. **University groups (target 10 to 20).** Women's health societies, feminist and public-health clubs, CS privacy groups. A short email to officers with a link and an offer to present for 10 minutes.
8. **TikTok and Instagram privacy content (target 10 to 30 over 90 days).** See 6.4.
9. **Referral (from the first build).** Every tester gets a share link. See 7.

TestFlight feedback hygiene: ask testers not to send screenshots with real data. Add a note on the tester page and in-app feedback screen.

### 6.3 Creator outreach

Micro creators (5K to 50K) in privacy, digital wellness and women's health. Offer a free lifetime code and a plain request: honest review, no script. Keep a spreadsheet of 50 targets and send 5 DMs a week. Per Apple 3.1.2 you cannot make the product conditional on posting; the code is a gift, the review is theirs.

### 6.4 Content plan (4 pillars, 3 posts a week)

1. "What your period app shares" explainers using public sources (FTC order, Mozilla review).
2. "How Femmie works" (diagram of the encryption, no jargon).
3. Build in public (founder, solo, EU).
4. Product moments (10-second check-in clip, no real data shown).

Use only demo data in every screenshot and video.

### 6.5 Week-by-week plan (90 days, starting the week after approval)

**Phase A: foundations and first 100 testers (weeks 1 to 4)**

- **Week 1:** Fix claims table. Read 1 to 3 star reviews of Clue and Flo, write the top 10 complaints. Landing page live. Privacy policy draft. Enrol in App Store Small Business Program. Set up the public TestFlight link. DM 30 friends and contacts.
- **Week 2:** Read each target subreddit's rules, message mods. Join and participate, no promo. Email 20 privacy writers. Record 3 short demo videos with demo data.
- **Week 3:** Post to the communities that said yes. Show HN draft. Start 3 posts a week on TikTok and Instagram. Collect structured feedback (what confused you, what would make you trust it more).
- **Week 4:** Hit 100 testers (about 40 active). Ship the top 5 fixes. Write a "what testers told us" post. Decide go or no-go for backup launch.

**Phase B: backup, pricing, launch prep (weeks 5 to 8)**

- **Week 5:** Supabase to Pro. Backup in TestFlight for 30 to 50 testers. RevenueCat setup (after approval). Paywall under You, Settings.
- **Week 6:** Pricing live in TestFlight sandbox. ASO listing drafted: title, subtitle, keywords, 6 screenshots, a short preview video. Privacy label review.
- **Week 7:** App Review submission. Prepare launch assets: press email, Product Hunt page, Show HN text, 10 creator codes.
- **Week 8:** Public release. Founding Member lifetime offer opens. Show HN and Product Hunt same week. Press emails. First review prompt (see 7).

**Phase C: loops and compounding (weeks 9 to 13)**

- **Week 9:** Fix issues from App Review and early reviews. Answer every review. Start the $19.99 price test.
- **Week 10:** Creator wave 1: 10 codes out, 5 DMs a week continue. Publish "What we don't collect" page with the claims table.
- **Week 11:** Referral link live. First weekly metrics review with real numbers. Replace funnel assumptions in 5.3.
- **Week 12:** ASO iteration: swap keywords and screenshots based on conversion. Newsletter pitch round 2.
- **Week 13:** 90-day review. Decide: Android, a PCOS mode, or deeper AI, based on which request is loudest in feedback.

Targets (assumptions, adjust at week 4): 100 testers by week 4, 1,000 installs by week 12, 30 paying by week 13.

---

## 7. The system that runs itself

### 7.1 Loops

1. **Content to installs.** Weekly posts and explainers feed the landing page and App Store page. Each post links to the same one-line pitch.
2. **Installs to reviews.** Ask for a rating once, after a value moment (for example the third completed check-in or the first restored backup), not on a schedule or streak. Use Apple's standard review prompt (SKStoreReviewController, standard iOS API). Never gate features on a review.
3. **Reviews to installs.** Reply to every review within 48 hours. Reviews drive App Store conversion, and the privacy claim in reviews is the best proof.
4. **Referrals.** A share link inside You that gives both sides a free month of Plus. The link carries no identity or health data. Keep it a bonus. Do not upload contacts and do not ask users to post (Apple 3.1.2 forbids requiring social posts). Promo codes use Apple's offer-code system (standard App Store Connect feature; check the current limits).
5. **Trust loop.** Public claims table, public changelog of anything touching data. Every future privacy story in the news is a content peg.

### 7.2 Weekly founder routine (about 6 hours)

- **Monday (1h):** read metrics (7.3), pick the week's one goal.
- **Tuesday (1h):** batch-create content for the week (Claude drafts, you edit and approve).
- **Wednesday (1h):** community and creator outreach. Five DMs, replies in communities.
- **Thursday (1h):** reviews and support. Answer every review and email.
- **Friday (1h):** ship one product improvement from feedback, update changelog.
- **Sunday (1h):** write the three-line weekly note: what shipped, what moved, what is next.

### 7.3 Metrics

| Metric | Source | Health data? |
|---|---|---|
| Impressions, product page views, installs, conversion | App Store Connect Analytics (Apple, no SDK needed) | No |
| Trial starts, trial to paid, MRR, churn | RevenueCat dashboard (if approved) | No |
| Ratings and review count, average rating | App Store Connect | No |
| Landing page visits, TestFlight joins | Plausible-type cookieless analytics or none | No |
| Tester feedback count and top themes | Manual log | No |
| Referral shares and referral installs | RevenueCat or a counter table with no identity | No |
| D1 and D7 retention | App Store Connect (cohorts) | No |

Rule: **no analytics SDK in the app at launch.** App Store Connect and RevenueCat cover installs, retention and revenue without any in-app event stream, and that keeps the "Data Not Collected" style claim as close to true as it can be. If you later need in-app events, use Aptabase or TelemetryDeck with an allowlist of event names (for example `app_opened`, `paywall_viewed`, `backup_enabled`), never symptoms, dates, cycle length or anything from the log. I did not verify that either has a maintained Expo SDK. Check before adopting.

North-star: weekly active check-ins per 100 installs (from App Store retention proxies), with paid conversion and review rating as the two guardrails.

---

## 8. Automation: tools and MCP servers

I installed, signed up for, posted, and spent nothing. This is research only. Costs are the plan prices I found.

| Job | Tool | Cost | MCP exists? | Notes and source |
|---|---|---|---|---|
| Social scheduling (Instagram, TikTok, X, others) | **Buffer** | Free plan has limited channels. Paid price not verified. | **Yes**, hosted MCP, on every plan including Free | [Buffer MCP](https://buffer.com/mcp). Reaches Instagram and TikTok per Buffer's Claude page. |
| Threads and X drafting | **Typefully** | Free: 10 posts/mo. Creator listed at $99/yr. | **Yes**, `mcp.typefully.com/mcp`. Connecting from the Claude app needs Claude Pro or Max per Typefully. | [Typefully support](https://support.typefully.com/en/articles/13128440-typefully-mcp-server). Does not publish to Instagram or TikTok. |
| Open source scheduler | **Postiz** | Free if self-hosted (needs a server you pay for). Cloud price not found. | **Yes**, built into the backend, API-key auth | [GitHub](https://github.com/gitroomhq/postiz-app), [MCP listing](https://mcpservers.org/servers/postiz-mcp). Published API rate limit of 30 requests/hour was noted by one community wrapper. |
| Design | **Canva** | Plan needed for MCP not verified | **Yes**, remote MCP, self-serve via Developer Portal | [Canva MCP GA](https://www.canva.dev/blog/developers/canva-mcp-ga/) |
| Notes, content calendar | **Notion** | Free plan exists (not verified here) | **Unverified.** My search did not return a Notion-hosted MCP. Check Notion's docs. | n/a |
| Email (waitlist, auth mails, launch mail) | **Resend** | Free 3,000/mo, 100/day. Pro $20/mo. | Listed in Notion's gallery as a Resend MCP, vendor docs **unverified** | [Resend pricing](https://resend.com/pricing), [listing](https://www.notion.com/connections/resend-mcp) |
| Build, review and TestFlight automation | **App Store Connect API** via community MCPs | $0 (included in the $99 fee) | **Yes, community only, none official.** Examples: `asc-mcp` (about 208 tools), `pofky/asc-mcp` (41 tools). | [mcp.so listing](https://chat.mcp.so/server/asc-mcp/zelentsov-dev), [pofky](https://mcpservers.org/servers/pofky/asc-mcp). **Security:** needs a team API key (.p8). Give the key the lowest role that works and keep it out of the repo and out of chat. Read the server source first. |
| Subscriptions and revenue | **RevenueCat** | $0 under $2.5K MTR, then 1% | Cursor marketplace lists one, **unverified** for Claude | [RevenueCat](https://www.revenuecat.com/pricing/) |
| Backend ops | **Supabase MCP** and **Vercel MCP** | Already connected in this environment (Supabase Pro $25/mo for backup) | Yes | Use for migrations and logs on the backup backend. Only ever touch ciphertext tables. |
| In-app analytics (only if you must) | **Aptabase** / **TelemetryDeck** | Aptabase free 20K events, TelemetryDeck free 50K (new accounts) | No MCP found | [Aptabase](https://aptabase.com/pricing), [TelemetryDeck](https://telemetrydeck.com/blog/pricing-update-2026/) |
| Store analytics | **App Store Connect Analytics** | $0 | Via the community MCPs above | [Apple](https://developer.apple.com/programs/) |

Suggested minimum stack (about $0 extra now): Buffer free (with MCP) or Typefully free for X, Canva free for visuals, App Store Connect MCP for review and TestFlight chores, Resend free for mail. Everything else waits for revenue.

Guardrails for automation:

- Claude drafts, **you approve and post**. No unattended posting from any account until three weeks of drafts have needed no edits.
- Never put real user data, tester health details or screenshots of real logs into a prompt for any cloud model.
- Every connector token lives in your keychain or env, never in the repo.

---

## 9. Legal and compliance basics

This is research, not legal advice. Book 1 to 2 hours with a privacy lawyer before public launch. It is worth the money for a health app.

### 9.1 Documents

- **Privacy policy**, in plain language, matching the code line by line: what is stored on the device, what the server sees (ciphertext, email if backup, timestamps), retention, deletion, your EU contact details.
- **Terms of use**, including the subscription terms Apple requires you to show (see 3.1.2(c)).
- **Medical disclaimer**: "Femmie is not a medical device and does not diagnose or prevent pregnancy. Talk to a doctor."
- **Claims table** (section 2.3), kept in the repo.

### 9.2 App Store rules (official text)

- **5.1.3(i)**: health data may not be used or disclosed to third parties for advertising, marketing or use-based data mining. We do none, which should be said plainly in the policy.
- **5.1.3(ii)**: apps "may not store personal health information in iCloud". Do not use CloudKit or iCloud Drive for the backup. Supabase ciphertext is outside this wording, but explain the design in review notes.
- **5.1.1(v)**: if the app supports account creation, in-app account deletion is required. Add it when backup ships.
- **1.4.1**: medical apps get more scrutiny and should tell users to check with a doctor. Do not claim accuracy numbers you cannot show.
- Source for all four: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).
- **Privacy nutrition label**: "Data Not Collected" is only honest if the app collects nothing. Once backup, RevenueCat or any SDK is added, review every category. Declare what is collected and say "encrypted" in your own copy.

### 9.3 GDPR (EU founder, Belgium or the Netherlands)

- Health data is special-category data under Article 9. The lawful route for an app is usually explicit consent for a specified purpose ([GDPR Art. 9 text](https://gdpr-text.com/read/article-9/)). Member states can add conditions for health data (Art. 9(4)).
- While data stays only on the phone, you may hold little or nothing. With backup you hold an email address and encrypted blobs. Whether ciphertext you cannot decrypt counts as personal data is a legal question I could not settle from these sources. **Ask the lawyer. Assume the email is personal data.**
- Do a short DPIA anyway (a written risk assessment). The Belgian authority publishes a DPIA guide (version 4.0, 2021, Dutch and French); see [Loyens and Loeff summary](https://www.loyensloeff.com/nl/belgium-privacy-impact-assessment-guidance-note.pdf). I did not confirm it is still current.
- Operational basics (standard GDPR, confirm with counsel): data-subject requests (access, deletion, export), breach notification to the regulator within 72 hours (Art. 33), processor agreement with Supabase, data location (choose an EU region for Supabase).
- Business setup in Belgium or the Netherlands (self-employed status, VAT registration, how Apple payouts are taxed): **not researched. Ask an accountant.**

### 9.4 US state law

- Washington's My Health My Data Act requires opt-in consent for collection or sharing of consumer health data beyond what the service needs, gives access and deletion rights, and has a private right of action through the state consumer protection law ([Baker Hostetler](https://www.bakerlaw.com/insights/examining-the-private-right-of-action-in-washingtons-my-health-my-data-act), [IAPP](https://iapp.org/resources/article/washington-my-health-my-data-act-overview)). I did not retrieve the policy-content rules. A US user base makes this relevant, so ask the lawyer.
- The 2025 Flo/Meta verdict turned on California wiretap-style law and medical privacy law for an embedded SDK ([TechCrunch](https://techcrunch.com/2025/08/05/jury-rules-meta-violated-california-privacy-laws-by-collecting-menstrual-health-data-from-flo)). The lesson: **no third-party SDK in the app touches health screens.** One more reason to launch without analytics.

### 9.5 Medical device rules

- **FDA (US):** the January 2026 general wellness guidance supersedes the 2019 version. Low-risk wellness products are outside the device definition or covered by enforcement discretion, and intended use drives the answer. Disease-related claims push toward device status ([Troutman summary](https://www.troutman.com/insights/fdas-2026-guidance-on-general-wellness-devices-policy-for-low-risk-devices/)). Enforcement discretion can be withdrawn. I found nothing specific on period trackers.
- **EU MDR:** the MDCG 2019-11 software guidance is the reference. Secondary sources say a fertility-prediction app supporting conception can fall in Class I, and that contraception use triggers a higher class (Rule 15, IIb per the Johner Institute) ([Johner](https://blog.johner-institute.com/regulatory-affairs/class-i-software/), [guidance](https://health.ec.europa.eu/document/download/b45335c5-1679-4c71-a91c-fc7a4d37f12b_en)). Read the primary guidance before relying on this.
- Natural Cycles shows the path if you ever want contraception: FDA clearance and CE marking, years and real money ([Natural Cycles](https://naturalcycles.com/)). Not in scope.
- **Rules for us:**
  - Never say "contraception", "birth control", "safe days", "avoid pregnancy" or "prevent pregnancy".
  - Say "estimated cycle phase" and "predicted period", with a "may not be accurate" note.
  - The vision doc's colour-adaptive ring uses a "blue fertile" state. Rename it in copy to something like "Likely high-energy phase / estimated fertile window", and add the disclaimer next to it. Run the final wording past the lawyer.
  - No health claims in the App Store description. UK regulators banned a Natural Cycles ad for accuracy claims in 2018 ([TechCrunch](https://techcrunch.com/2018/08/29/contraception-app-natural-cycles-facebook-ad-banned-for-being-misleading)).

---

## 10. Risks and open decisions

Risks:

1. **Euki and Drip are free, trusted and open source.** Mitigation: polish, daily ritual, backup, and never attacking them.
2. **A single false privacy claim** (the Stardust and Flo pattern). Mitigation: the claims table and a code-to-claim check before each release.
3. **Supabase free tier pauses and has no backups** ([pricing](https://supabase.com/pricing)). Mitigation: Pro the day backup ships.
4. **Solo-founder bus factor and support load.** Mitigation: a short FAQ and macros (non-health content only).
5. **Regulatory drift** into medical claims through AI or the ring copy. Mitigation: section 9.5 rules and lawyer review.
6. **Key loss is data loss in zero-knowledge backup.** If the user loses the recovery key, you cannot recover the data. Design the recovery flow and warn the user clearly. This is also the top support risk.

Decisions needed from the founder:

1. Approve RevenueCat as a new dependency (section 4.4)?
2. Approve a Foundation Models bridge: community package or own native module (section 3.1)?
3. Ship with zero in-app analytics (recommended) or add Aptabase or TelemetryDeck?
4. Founding Member lifetime at $24.99: yes or no?
5. Budget for 1 to 2 hours of legal review before launch?
6. Is the product open source or at least publishing its crypto design? This changes the trust story most.
7. Which Reddit and forum communities does the founder already belong to? That is a better start than cold entry.
