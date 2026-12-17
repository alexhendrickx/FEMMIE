# Backup test on the phone, TestFlight build 14

Owner's on-device test for encrypted backup and restore. Derived from the code at `main` 77e97d4 (the commit build 14 is made from, PR #67). The old file name in the queue (`TEST-backup-build-10-11.md`) no longer fits: builds 10 to 13 are replaced by 14.

**You need:** a phone with TestFlight build 14 of Femmie, a test email you can use, a backup password (at least 10 characters, not equal to the email), a pen or a password manager for the recovery code, Wi-Fi.
**Use test data only.** Log invented days, not real health data. Do not use "Delete all my data" in this test: it deletes the backup too.
**Quoted words are the exact English labels in the app.** The steps are in Dutch.

## What the code does (so you know what to expect)

- Backup is off until you turn it on in **You → Settings → Backup**. It needs an email and a password. Logs are encrypted on the phone before they are sent.
- **Restored:** your daily logs (days with entries, and deletions). **Not restored:** Apple Health data and app settings (app lock, daily reminder, mute phase content). The app says so on the "Turn on backup" screen.
- On a new phone the backup opens with the password. The recovery code only works on a phone that is still signed in. Forget the password and have no signed-in phone: nobody can open the backup, including us.
- Build 14 still shows the link "Sign in the old way" after a wrong password. The branch `fix/remove-legacy-signin` removes it. It is not in build 14, so step 12 depends on which build you test.

## Steps

### A. Backup aanzetten

| # | Doen | Verwacht | Anders? |
|---|------|----------|---------|
| 1 | Open Femmie. Log in **Today** een paar dagen met verzonnen gegevens (minstens 3 verschillende dagen, via **Calendar** kan ook). Schrijf op welke dagen en wat je logde. | De dagen staan in **Calendar** gemarkeerd. | Opslaan lukt niet: noteer de dag en stop, dit is geen backupfout. |
| 2 | Tab **You** → **Settings** → blok **Backup**. | Kaart "Backup is off" met tekst "Your logs are only on this phone…" en de knoppen "Turn on backup" en "I already have a backup". | Andere kaart (bv. "Finish setting up backup" of "Signed out of backup"): deze telefoon heeft nog een oud account. Noteer de kaarttitel en het e-mailadres, ga naar stap 15. |
| 3 | Tik **Turn on backup**. Lees de drie punten. | Scherm "Turn on backup" met velden Email, Password, Repeat password, en de schakelaar "Back up my cycle logs". De knop is grijs tot alles ingevuld is en de schakelaar aan staat (hint: "Switch on “Back up my cycle logs” to continue"). | Knop blijft grijs terwijl alles klopt: noteer welk veld leeg of rood is. |
| 4 | Vul je test-e-mail en wachtwoord (2×) in, zet "Back up my cycle logs" aan, tik **Turn on backup**. | Knop toont "Securing your backup…", daarna scherm met titel "Backup is on" en tekst "There was nothing to restore yet." (een nieuwe backup, niets terug te zetten) en knop **Done**. Fout "This email already has a backup. Sign in instead." betekent dat dit adres al bestaat: gebruik een nieuw adres. | Andere foutregel: noteer de tekst letterlijk. Bij "You're offline…" eerst wifi controleren. |
| 5 | Tik **Done**. In Settings → Backup staat onder de kaart "Recovery code not saved" met **Create recovery code**. Tik dat, schrijf de 24 tekens (scherm "Save your recovery code") op papier of tik **Share or save…** naar je wachtwoordmanager, vink "I've saved my recovery code" aan, tik **Done**. | Terug in Settings → Backup. Kaart "Backup is on" met "Last backed up today at HH:MM." (of eerst kort "Backing up…" met "x of y days"). Onder de kaart "Signed in as <jouw e-mail>". "Recovery code not saved" is verdwenen. | "Done" blijft grijs: het vinkje ontbreekt. "Recovery code not saved" staat er nog: herhaal **Create recovery code**. |
| 6 | Tik **Back up now** en wacht tot de kaart weer rustig is. | Kaart "Backup is on", "Last backed up today at <nu>." zonder regel "days waiting to back up". | "Waiting for a connection" of "Backup is unavailable right now": noteer de titel, probeer na een minuut "Try again". Blijft het zo, noteer en stop. |
| 7 | Noteer wat nu in de app staat: aantal gelogde dagen, een dag met een opvallend detail. Wacht minstens 1 minuut zonder iets te loggen. | Je hebt een lijst om straks mee te vergelijken. | n.v.t. |

### B. App verwijderen en terugkomen

| # | Doen | Verwacht | Anders? |
|---|------|----------|---------|
| 8 | Houd het Femmie-icoon ingedrukt → **Verwijder app** → bevestig. Installeer Femmie opnieuw via TestFlight (build 14). | Femmie start met het introscherm met de knop "Sounds good →" en de link "Restore from backup". Geen logs zichtbaar. | De app opent direct op Today met je oude dagen: noteer dat, het is geen restore. Toont de app "Backup is on" of een Backup-kaart zonder dat je iets deed, noteer de kaarttitel. |
| 9 | Tik **Restore from backup**. | Scherm "Restore your backup" ("Sign in to bring your logs back to this phone."), velden Email en Password, schakelaar "Back up my cycle logs", knop "Sign in". | Een ander scherm: noteer welk. |
| 10 | Vul e-mail en wachtwoord van stap 4 in, zet de schakelaar aan, tik **Sign in**. | Knop toont eerst "Unlocking your backup…", daarna "Restoring x of y days…". Daarna "Your logs are back" en "<n> days restored to this phone." met knop **Done**. | Zie stap 12 en 13 voor foutregels. Blijft de voortgang langer dan 2 minuten staan: noteer x en y, stop. |
| 11 | Tik **Done**. | Je komt op **Today** (met gelogde dagen), niet in de twee cyclus-vragen. Tab **Calendar**: dezelfde dagen gemarkeerd als in stap 7. Tab **You → Settings → Backup**: "Backup is on", "Signed in as <jouw e-mail>". | Je krijgt de twee cyclus-vragen: de backup was leeg of de dagen kwamen niet terug (n = 0, "Backup is on" + "There was nothing to restore yet."). Noteer n. Ontbreken er enkele dagen: noteer de data, en kijk of er onder de kaart staat "<n> entries in your backup couldn't be read and were skipped." |

### C. Foutpaden (korte checks, op de herstelde telefoon of in stap 9)

| # | Doen | Verwacht | Anders? |
|---|------|----------|---------|
| 12 | Sign out en in met een **fout** wachtwoord: **You → Settings → Backup → Sign out** → bevestig → kaart "Signed out of backup" → **Sign in** → juist e-mail, fout wachtwoord → **Sign in**. | Rode regel "That email and password don't match." In build 14 verschijnt daaronder "Made your account before backup existed?" met "Sign in the old way". Na de verwijder-oud-login-branch verschijnt alleen de rode regel. | Een andere regel, of de oude-manier-link in een build zonder die branch: noteer. Tik de link niet aan met je echte wachtwoord. |
| 13 | Log opnieuw in met het **juiste** wachtwoord. | Zelfde herstelscherm als stap 10: "Restoring…", dan "<n> days restored" of "Your logs are back"; logs op de telefoon blijven (zie "Logs on this phone are kept…"). | Foutregel: "Too many attempts. Wait a few minutes and try again." na veel pogingen: wacht 5 minuten. Andere regel: noteer letterlijk. |
| 14 | Nieuwe recovery code: **You → Settings → Backup → New recovery code** → **Create**. Schrijf hem op, vink aan, **Done**. | Alert "Create a new recovery code?" met "Your old code will stop working." Daarna het codescherm, na Done weer Settings. | Geen alert of geen code: noteer. |
| 15 | Alleen als stap 2 een oude kaart liet zien: kaart "Finish setting up backup" → **Finish setup** → wachtwoord invullen. Kaart "Signed out of backup": **Sign in**. | "Finish setup": je wachtwoord opent de backup (fout wachtwoord geeft "That password doesn't match this backup."). Daarna "Backup is on". | Noteer kaarttitel en foutregel. Maak geen nieuw account aan op de plek van een oud: eerst melden. |

## Wat in een bugrapport moet

- **Build:** 14 (TestFlight → Femmie → het buildnummer) en de datum van installeren.
- **Toestel:** model en iOS-versie, Wi-Fi of mobiel.
- **Stap:** het stapnummer uit deze lijst en wat je deed, wat je verwachtte, wat je zag.
- **Letterlijk:** de titel van de kaart en de rode foutregel, plus een schermafbeelding.
- **Cijfers:** hoeveel dagen je logde (stap 7), hoeveel de app terugzette ("<n> days restored").
- **Niet meesturen:** wachtwoord, recovery code, echte gezondheidsgegevens.

## Wat deze lijst niet test

- Geen echte gebruikersdata en geen controle in Supabase: je kijkt alleen in de app.
- Een nieuwe telefoon (alleen verwijderen en opnieuw installeren op dezelfde telefoon). Op iOS kan de Keychain (waar de app de login en de backupsleutel bewaart) een herinstallatie overleven. Dat verklaart een afwijking in stap 8. De dagen komen toch van de server: AsyncStorage is leeg na het verwijderen.
- Het scherm "We can't unlock this backup" en de recovery-code-invoer ("Enter your recovery code"): die verschijnen alleen als het wachtwoord de sleutel niet kan openen (de kaart "Unlock your backup"). Zo'n toestand is met deze stappen niet op te wekken.
- Kapotte verbinding midden in een sync, en het verwijderen van het account.
