# Add a string or a language

Text a person reads lives in `locales/`, one `key: "text"` per line, in a pair of files per area: `<area>.en.yml` and `<area>.zh-CN.yml`. (`en.yml` and `zh-CN.yml` hold the unnamed pair.) A key lives in one pair only.

## A string

1. Add the key to both files of the pair. Start it with the screen's name. From `locales/pages.en.yml`:

   ```yaml
   diagnostics.title: "Diagnostics"
   ```

2. Read it with `t` from `nsh/i18n`, inside JSX so it follows a language change:

   ```tsx
   import { t } from "nsh/i18n";

   <SectionTitle>{t("diagnostics.actions.title")}</SectionTitle>
   ```

   Values go in a second argument: `t("shell.first_run.welcome", { name })`, with `%{name}` in the string.

   Keys are typed. Write them out: a key built from a template string fails `nsh check`, and a new key type-checks after the next run.

3. Sentence case, short and plain.

## A language

1. Copy every `*.en.yml` (and `en.yml`) to the new code and translate the values.
2. Add the code to `locales` in `nsh.json`, and the code with the language's own name to `CHOICES` in `src/store/locale.ts`.
3. `just rules && just check && just test settings`.
