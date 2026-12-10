# Materialrapport – första arbetsversion

## Öppna
Öppna `index.html` i en modern webbläsare. För lokal testning går det bra att använda en enkel statisk webbserver.

## Ingår
- Grunduppgifter och villkorsstyrda orsakstexter.
- Arbetsförklaring och faktureringsstatus.
- Skattereduktion: Ingen, ROT, RUT, Grönt avdrag.
- Dynamiska materialrader med E-nummer, benämning, antal och uttagskälla.
- Autosparning och tidigare rapporter i webbläsarens lokala lagring.
- Utskriftsvänlig materialredovisning som kan sparas som PDF via webbläsarens utskriftsdialog.

## Kvar innan skarp drift
1. SEG E-nummerbanken: teknisk åtkomst/API och användningsvillkor måste verifieras. Ingen automatisk uppslagning är påslagen.
2. PDF-filen och delning: nuvarande delningsknapp är en grundlösning. Web Share-stöd för PDF behöver implementeras och testas på iPhone, Android och dator.
3. Synkronisering/backup: lagringen är lokal i webbläsaren. Export/import eller central lagring behövs för att undvika dataförlust och dela rapporter mellan enheter.
4. Testa på riktiga enheter innan den gamla webbplatsen ersätts.

Projektet är fristående från Kundregistrering.


Version 6: Ämnesraden skickas även som första raden i delningstexten eftersom Outlook på iOS inte använder navigator.share title som ämnesrad. Cacheversion uppdaterad.
