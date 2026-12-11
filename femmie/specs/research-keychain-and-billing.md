# Research: keychain sync and native store billing

Date: 2026-12-05. Research only, no app code changed. "Fetched" dates are all 2026-12-05.
Anything I could not confirm is marked **Unverified**.

## 1. Keychain sync for the backup key (D-006)

Findings in this section come from a parallel session (2026-12-05), except the react-native-keychain check, which I did myself.

### Verdict: partial

Keychain sync works as a convenience on top of the password unwrap and the recovery code. It does not replace them. Effort: medium (two small native modules plus real-device tests).

### Today

The backup key BK is wrapped by a password-derived key. On the phone, BK sits in the keychain as `WHEN_UNLOCKED_THIS_DEVICE_ONLY` (`backupCrypto.ts:259`), which never syncs.

### iOS

| Question | Answer |
|---|---|
| Does `expo-secure-store` 57.0.4 expose `kSecAttrSynchronizable`? | No. Options are `keychainService`, `keychainAccessible`, `accessGroup`, `requireAuthentication`, `authenticationPrompt`. Source: https://docs.expo.dev/versions/latest/sdk/securestore/ (fetched 2026-12-05). |
| Can a config plugin add it? | No. It needs native code. |
| Smallest option A | Small Swift Expo module, about 80 lines. No new dependency. |
| Option B | `react-native-keychain` 11.0.0 (MIT, released 2026-11-06, needs RN >= 0.82 and React >= 19.1.1, so RN 0.86 fits). I read the package source: it has a `cloudSync?: boolean` option (iOS, default false) that sets `kSecAttrSynchronizable` in `RNKeychainManager.mm`. Sources: https://www.npmjs.com/package/react-native-keychain, package tarball inspected 2026-12-05. **Resolved: yes, it supports it.** |
| Catch with B | Apple forbids `...ThisDeviceOnly` accessibility on synced items ( https://developer.apple.com/documentation/security/ksecattrsynchronizable , via search, fetched 2026-12-05). The library would need a separate item under a non-device-only class. A new dependency also needs the owner's flag per CLAUDE.md. **Unverified:** I did not run it on a device or check how it handles `AccessibleAfterFirstUnlock` with sync. |
| Is iCloud Keychain end-to-end encrypted? | Yes, with standard protection and with Advanced Data Protection (ADP) on. https://support.apple.com/en-us/102651 (parallel session; not re-fetched by me). Needs two-factor authentication. If the user has iCloud Keychain off, the key stays on the phone silently. |
| App Review 5.1.3(ii) | The rule bans health information in iCloud. A random key is not health information, but Apple has not ruled on it. Low risk. Explain it in the review notes. |

Recommendation: A (own Swift module) if we want zero new dependencies and the same code for Android Block Store. B if we want less native code to write and accept a dependency.

### Android

- Block Store (`play-services-auth-blockstore`) fits a 32-byte key.
- No maintained React Native or Expo wrapper exists (parallel session). It needs a Kotlin module.
- The cloud copy is end-to-end encrypted only when `isEndToEndEncryptionAvailable()` is true: Android 9+ with a screen lock.
- Restore happens during device setup. It survives a reinstall only with Google Backup on.
- Devices without Google Play services get nothing.

### Risks and what the UI must say

| Risk | UI / handling |
|---|---|
| Changes the trust model: the key now lives in a cloud keychain | Opt-in only. Plain copy: "Your key also lives in iCloud Keychain / Google, protected by your Apple/Google account." |
| iCloud Keychain off, or no 2FA | Detect failure, say "Key stays on this phone only". Password and recovery code still work. |
| Android without screen lock | Do not sync. Say "Set a screen lock to enable this." |
| Android without Play services | Hide the option. |
| Account deletion | Must delete the synced Keychain item and the Block Store entry too. |
| Password change | The synced BK does not change, so no re-sync needed. Rotation of BK (if ever) must update both. |

## 2. Native store billing (D-017)

Products: monthly $1.99, yearly $14.99 with 14-day trial, lifetime $34.99, Founding lifetime $24.99.

### Library comparison

| | `expo-iap` | `react-native-iap` |
|---|---|---|
| Latest (npm) | 6.7.2, 2026-12-01 | 17.6.2, 2026-12-01 |
| Release pace | Several releases per week in Nov 2026 | Same |
| Licence | MIT | MIT |
| Config plugin | Yes (`app.plugin.js`, `plugin/`) | Yes (add `"react-native-iap"` to `plugins`) |
| Extra native dependency | None found | `react-native-nitro-modules` >= 0.36.5 (Nitro, v14+) |
| StoreKit 2 | Yes (openiap-apple 4.4.1) | Yes, iOS 15+ |
| Play Billing | Via openiap-google 4.4.1. Repo README says "Play Billing 8.x". | Play Billing 8.0.0+ (README) |
| Expo SDK 57 / RN 0.86 | Peer `expo: *`, `react-native: *`. Built against Expo ^58.1 in its dev deps. **Unverified** on SDK 57; needs a dev build test. | Peer `react-native: *`; 14.x needs RN 0.79+. **Unverified** on RN 0.86. |
| Expo Go | No (dev build needed) | No |
| Repo | Old repos archived. Development moved to the OpenIAP monorepo, https://github.com/hyodotdev/openiap | Same monorepo |

Sources: npm registry (`npm view`, 2026-12-05); https://github.com/hyochan/expo-iap and https://github.com/dooboolab-community/react-native-iap (fetched 2026-12-05); package tarball of expo-iap 6.7.2 inspected. The GitHub pages were archived stubs and gave no dates, so release data comes from npm.

Both libraries share the OpenIAP core, so the native layer is the same. Other maintained options: none worth listing. RevenueCat is excluded by D-017. `react-native-purchases` would also break the "no third party sees purchases" aim.

**Recommendation: `expo-iap`.** Reasons: Expo-first design, no extra Nitro dependency, same OpenIAP core, MIT. Both are one maintainer's project (bus-factor risk, same for either). Condition: a dev-build smoke test on SDK 57 / RN 0.86 before we commit. If it fails, fall back to `react-native-iap`. Note that expo-iap's `package.json` declares optional peer packages for Amazon Vega devices. Ignore them.

### Server check: how backup uploads require an entitlement

Principle: the phone's purchase result is never trusted. The server decides.

**Linking a purchase to a user.** Generate a random UUID per user (not derived from email). Pass it as `appAccountToken` on iOS purchases and as `obfuscatedAccountId` on Android. Both come back in server data, so we can map purchases to a user without sending Apple or Google anything personal. **Unverified:** I did not re-check that expo-iap exposes both parameters; the OpenIAP spec should.

**Apple** (App Store Server API plus Notifications V2)

- Phone sends the `transactionId` (or signed JWS transaction) to our edge function.
- Function calls `GET /inApps/v1/transactions/{transactionId}` or `GET /inApps/v1/subscriptions/{originalTransactionId}` on `api.storekit.itunes.apple.com` (sandbox: `api.storekit-sandbox.itunes.apple.com`), with an ES256 JWT (`iss` issuer ID, `kid` key ID, `aud: appstoreconnect-v1`, `bid` bundle ID, max 60 min).
- Responses are JWS. Verify the `x5c` chain against Apple's root. Apple's App Store Server Library has helpers.
- Notifications V2: Apple POSTs `signedPayload` to our URL. Types include `SUBSCRIBED`, `DID_RENEW`, `EXPIRED`, `DID_FAIL_TO_RENEW`, `DID_CHANGE_RENEWAL_STATUS`, `REFUND`, `REVOKE`. Check `bundleId` and `environment`, dedupe on `notificationUUID`, answer 200 fast, re-query before changing state.
- Source: https://developer.apple.com/documentation/appstoreserverapi (fetched 2026-12-05; the fetch returned only the page title, so the details above are **Unverified** against current Apple docs and come from general knowledge. Re-check endpoint and field names at plan time.)
- Lifetime: non-consumable, appears as a transaction with no expiry. Refund arrives as `REFUND` / `REVOKE`.

**Google** (Play Developer API plus RTDN)

- Phone sends the `purchaseToken` and product ID.
- Function calls `GET https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{packageName}/purchases/subscriptionsv2/tokens/{token}` with scope `https://www.googleapis.com/auth/androidpublisher`. Read `subscriptionState`, `lineItems[].expiryTime`, `acknowledgementState`, `externalAccountIdentifiers`. Source: https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2/get (fetched 2026-12-05).
- Lifetime products are one-time: use `purchases.productsv2` (Google's reference lists it, https://developer.android.com/google/play/billing/rtdn-reference , fetched 2026-12-05). **Unverified:** I did not fetch the productsv2 method page.
- RTDN: Cloud Pub/Sub push to our edge function. A message holds only the type and `purchaseToken`, so the function must call the API for the real state. Dedupe on `messageId`. Types cover subscriptions (renewed, canceled, on hold, expired, revoked), one-time (purchased, canceled) and `VoidedPurchaseNotification`. Source: https://developer.android.com/google/play/billing/rtdn-reference (fetched 2026-12-05).
- The app must acknowledge purchases within 3 days or Google refunds them. **Unverified** in this session (known Play rule); confirm at plan time.

**Credentials the owner must create** (name only, never shared with me)

| Store | Item |
|---|---|
| Apple | In-App Purchase API key (`.p8`), its Key ID, the Issuer ID, app bundle ID, App Store Connect products and a subscription group, Server Notifications V2 URL for production and sandbox, paid-apps agreement and tax/bank set up |
| Google | Play Console developer account, a Google Cloud service account with Play Console API access, the JSON key, a Pub/Sub topic and push subscription, RTDN topic set in Play Console, products and base plans, licence testers |
| Supabase | Edge function secrets to hold the above (set by the owner in the dashboard or CLI) |

**What Apple and Google receive and send**

- To Apple/Google: our function sends only a transaction ID or purchase token and our app credentials. The app sends the random account UUID with the purchase. No health data, no email, no device key material.
- From Apple/Google: transaction and subscription state, product ID, dates, environment, the account UUID, price/currency. No health data.
- Our rule: the entitlement tables hold no health data and nothing that links to cycle data beyond the user ID.

### Build outline (for a later /plan)

**Open product questions for /plan**

- Founding lifetime at $24.99 needs a cap or deadline. A server counter or a limited-time Play/Apple product; decide which.
- Trial: Apple introductory offer on yearly; Google offer on the yearly base plan.
- Grace/hold: does a lapsed subscriber keep read access to old backups? Suggest: restore allowed, new uploads blocked.
- Restore purchases on a new phone (store restore flow, then re-verify).

**Tables (Supabase, RLS on, user reads own rows only)**

| Table | Key columns |
|---|---|
| `entitlements` | `user_id`, `platform`, `product_id`, `kind` (sub / lifetime), `status`, `expires_at`, `original_transaction_id` / `purchase_token`, `environment`, `updated_at` |
| `store_events` | `event_id` (unique: notificationUUID / messageId), `platform`, `received_at`, `processed_at` |
| `billing_accounts` | `user_id`, `account_uuid` (random, passed to the stores) |
| Founding counter | row or view counting founding lifetime entitlements |

**Edge functions**

- `verify-purchase` (phone calls with signed-in user): verifies with Apple/Google, writes `entitlements`.
- `apple-notifications` (public URL, verifies JWS).
- `google-rtdn` (public URL, verifies the Pub/Sub push token). **Unverified:** whether the Apple library works in the Deno edge runtime; otherwise use `jose` and plain `fetch`.

**Gate**: backup upload paths check an active entitlement in RLS or an RPC, not only in the app. Files likely touched (names from CLAUDE.md layout, **not opened in this session** beyond `backupAccount.ts` and `secureStorage.ts`):

| Area | Files |
|---|---|
| New | `femmie/src/services/billing.ts`, `femmie/src/store/entitlementStore.ts`, paywall component, `femmie/src/lib/` pure entitlement-state logic with tests |
| Changed | `femmie/package.json` (expo-iap), `femmie/app.json` plugins, backup sync service (gate on entitlement), Settings/You screen (plan row, restore purchases), account deletion (cancel nothing, but remove `entitlements` and `billing_accounts` rows) |
| Backend | `supabase/migrations/*` (tables, RLS), `supabase/functions/*` (three above) |
| Docs | `docs/DECISIONS.md` entry, CODEMAP.md, store review notes (health app: state that purchases carry no health data) |

Tests: pure logic in `src/lib`; sandbox purchases on Apple (Sandbox/TestFlight) and Play (licence testers, test cards) on real devices. Drive the paywall end to end per global rule 13.

Rough effort: medium-large. Most time goes to store setup and sandbox testing, not code.
