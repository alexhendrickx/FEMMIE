# Femmie medical disclaimer (DRAFT, needs owner and ideally lawyer review)

Status: draft for discussion. Not published. Not legal advice. Based on the risks and the 9.5 rules in `femmie/specs/business-plan.md` (risk 5, section 9.5).

## Text for the app and the site

**Femmie is not a medical device.**
Femmie is a tool to log your cycle and see estimates. It does not diagnose, treat, cure or prevent any condition.

**Do not use Femmie for contraception.**
Femmie cannot tell you when it is safe to have sex without a risk of pregnancy. Do not use it to avoid pregnancy. If you want contraception, talk to a doctor or pharmacist.

**Predictions are estimates.**
Femmie guesses your next period and your cycle phases from what you log. Bodies and cycles change with stress, illness, sleep, medication, age and more. A prediction can be wrong, and it gets better only as you log more. Do not rely on it for anything where a wrong answer would hurt you.

**Not medical advice.**
What you see in Femmie is not medical advice. Talk to a doctor or other health professional about your health, symptoms, medicines or fertility. If you have severe pain, very heavy bleeding, a missed period when you could be pregnant, or any symptom that worries you, contact a health professional. In an emergency, call your local emergency number.

**Health data from Apple Health or Health Connect.**
Femmie shows how sleep, heart rate and other signals relate to your cycle. These patterns are not a diagnosis. They can be wrong or incomplete.

## Where it must show

- App Store description and screenshots: no contraception, birth-control, "safe days" or "avoid pregnancy" wording. No accuracy claims.
- Onboarding: a short line and a link before the first prediction.
- Next to any prediction, ring or calendar state that shows a fertile or high-chance window: "Estimate. May not be accurate."
- Settings or You: the full text above.
- Site footer and terms: link to this text.

## Copy rules from the business plan (9.5)

- Say "predicted period" and "estimated cycle phase". Never say "contraception", "birth control", "safe days", "avoid pregnancy" or "prevent pregnancy".
- The code uses the names `fertile` for a calendar state (`femmie/src/types/calendar.ts:1`) and a cycle phase (`femmie/src/types/cycle.ts:1`). Check what users read. The plan asks to rename the user-facing label, for example "estimated fertile window", with the disclaimer next to it.
- Run the final wording past a lawyer. Check EU MDR and FDA general wellness rules for the markets we sell in.

## Open points for the owner

1. Which markets at launch. The wording may change for the US (FDA wellness guidance) and the EU (MDR).
2. Whether to show the disclaimer once in onboarding with a tap to accept, or only as text.
3. User-facing label for the fertile state (see above).
