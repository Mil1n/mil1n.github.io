# MIL1N Image Studio

Локальная творческая студия / Local creative studio. Открывается из MIL1N OS, без сборки и внешних зависимостей.

## Локальная графика / Local graphics

- Описание на русском или английском распознаётся по ключевым словам. Например «горный лес под северным сиянием», «планета и звёзды», «ocean waves», «abstract poster».
- Генератор рисует пейзажи, космос, волны, геометрические композиции, постеры и аватары из SVG-фигур; восемь палитр, пять пропорций, необязательный текст/инициалы.
- Пропорции: квадрат 1080×1080, широкие обои 1920×1080, вертикальные 1080×1920, 1536×1024 и 1024×1536. Экспортируются SVG и настоящий растровый PNG указанного размера.
- Seed и описание вместе с параметрами дают воспроизводимый рисунок; кнопка «Вариант» выбирает новый seed.
- Это **процедурный редактор, не нейросеть**. Он не понимает произвольный сложный сюжет и не обещает фотореализм. Неизвестные слова влияют на вариацию композиции, но не гарантируют изображение названного предмета.
- Локальная генерация и экспорт не делают сетевых запросов, запросы и изображения не сохраняются автоматически. В браузере сохраняется только выбор языка (по умолчанию язык MIL1N OS).

*The local editor is a keyword-aware procedural SVG generator, not neural image synthesis. It can produce vector illustrations, wallpapers, posters and avatars. The same description, seed, ratio and settings reproduce the same picture. Local generation and PNG/SVG exports make no network requests.*

## Необязательный настоящий ИИ / Optional AI

Для настоящей текстовой генерации нужен отдельно настроенный пользователем **приватный** шлюз OpenAI в `server-tools/image/gateway.py`; смотрите [инструкцию](../../server-tools/image/README.md). Самостоятельно приложение не включает сеть, не использует API ключ и не развёртывает сервер.

1. Разверните и настройте шлюз в доверенной среде владельца. Он слушает только loopback и требует отдельный bearer-токен; API key OpenAI остаётся на сервере.
2. Раскройте «Настоящий ИИ через свой сервер». Включите режим только на текущую сессию.
3. Укажите точный URL приватного шлюза (HTTPS либо loopback HTTP для разработки) с путём `/v1/generate`, отдельный bearer-токен, размер и качество.
4. Нажмите «Запросить ИИ». Подтвердите возможность платного запроса именно на этот адрес. При отмене запрос не отправляется. Уже отправленный запрос может быть оплачен даже после отмены ожидания.
5. ИИ возвращает PNG, если пользователь настроил совместимую GPT Image модель и API успешно ответил. Выбранные параметры локального генератора (seed, SVG, палитра и надпись) отдельно от AI; в AI отправляется только описание, размер и качество. SVG доступен только для локального результата.

Не вводите OpenAI API key в браузере. Токен шлюза и адрес не записываются в storage, режим и токен очищаются при перезагрузке/выключении. Цена зависит от модели и тарифов OpenAI; автоматически повторять оплачиваемые запросы студия не будет. Ссылка на [официальный API](https://developers.openai.com/api/reference/resources/images/methods/generate). Доступность реального сервера/модели не проверялась: тесты используют заглушку, без платных вызовов.

*AI mode is disabled by default; no hosted backend is deployed by this app. Each request requires explicit potential-charge confirmation, uses the one owner-configured OpenAI gateway, and returns validated PNG only. No fallback or automatic paid retries.*

## Tests

```sh
node --test core.test.mjs
CHROMIUM=/path/to/chromium python ui-smoke.py
```

UI smoke requires Python Playwright, the gateway test fixture in the repository and Chromium. Tests run on loopback, confirm/cancel mocked AI generation, export SVG/PNG, and check 320–1050 px layouts. No real API call.

![Интерфейс приложения](../../docs/image-studio.webp)
