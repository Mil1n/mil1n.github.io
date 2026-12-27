# Сторонние материалы MilinPass

Все перечисленные файлы поставляются локально. Для запуска приложения их не нужно скачивать отдельно.

## Словари

[words.js](words.js) содержит данные двух списков Diceware. Из исходных таблиц удалены индексы бросков кубиков. В каждом списке по 7776 уникальных слов.

- **English** · [EFF Large Wordlist](https://www.eff.org/dice), Electronic Frontier Foundation, [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/). Источник данных — [diceware-wordlist-en-eff 1.0.1](https://www.npmjs.com/package/diceware-wordlist-en-eff/v/1.0.1), Glenn Rempe, ISC. Для однозначного разделения слов убраны дефисы из `drop-down`, `felt-tip` и `t-shirt`. Слово `yo-yo` заменено на `yodeler`, поскольку `yoyo` уже есть в списке.
- **Русский** · [diceware-wordlist-ru 1.0.0](https://www.npmjs.com/package/diceware-wordlist-ru/v/1.0.0), kitten, ISC. Сокращения `и.о.` и `т.е.` заменены на `коала` и `маячок`, чтобы точка могла служить разделителем.

### ISC License

Copyright (c) Glenn Rempe (diceware-wordlist-en-eff)<br>
Copyright (c) kitten (diceware-wordlist-ru)

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## Код и шрифты

| Материал | Файлы | Лицензия |
| --- | --- | --- |
| [uqr 0.1.2](https://www.npmjs.com/package/uqr/v/0.1.2) · Project Nayuki и Anthony Fu | `dist/index.mjs` переименован в [vendor/uqr.js](vendor/uqr.js) | [MIT](vendor/uqr.LICENSE) |
| [Manrope 5.3.2](https://www.npmjs.com/package/@fontsource-variable/manrope/v/5.3.2) · The Manrope Project Authors | `fonts/manrope-*.woff2`, латиница и кириллица | [SIL OFL 1.1](fonts/manrope.LICENSE) |
| [JetBrains Mono 5.3.1](https://www.npmjs.com/package/@fontsource-variable/jetbrains-mono/v/5.3.1) · The JetBrains Mono Project Authors | `fonts/jetbrains-mono-*.woff2`, латиница и кириллица | [SIL OFL 1.1](fonts/jetbrains-mono.LICENSE) |
