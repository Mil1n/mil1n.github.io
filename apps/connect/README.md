# MIL1N Connect · Device Hub

Локальный центр устройств: компьютеры, Raspberry Pi, серверы, NAS и другие системы. В отличие от социальной сети MIL1N Connect, Device Hub — это список собственной инфраструктуры.

- Создавай, переименовывай, удаляй записи, назначай тип и роль, фильтруй список. Данные устройств при этом не удаляются.
- Хранение списка только в браузере (до 50 записей): название, тип, роль. Не записывай секреты в названиях.
- Демо-режим — строго синтетические данные; он не изменяет личный список.
- Разовая проверка выбранного устройства использует уже настроенный Server Monitor, только агрегированные метрики CPU, ОЗУ и диска. Метка «Снимок получен» относится к конкретному времени, это не непрерывное подключение. Ошибка означает отсутствие проверенного ответа, а не доказанный отказ устройства.
- Быстрые переходы в **Server Monitor** и **MIL1N Sync**; никаких токенов, параметров адреса или приватных данных в ссылках.
- RU/EN, мобильная адаптация, обычная работа без сервера.

## Подключение существующего монитора

Настройка реального Raspberry Pi/сервера не входит в эту версию. Если владелец уже установил MIL1N Server Monitor, введи HTTPS-адрес этого монитора и его токен. Подтверди разовый запрос. При каждом новом запросе токен вводится вручную; он сразу очищается из поля. Адрес, токен, состояния и снимки не сохраняются после перезагрузки. Кнопка «Очистить сеанс» очищает эти данные и отменяет запрос. Никаких фоновых опросов, обнаружения сети, SSH, команд, проброса портов, передачи файлов или управления устройствами. Образец ответа валидируется по существующей схеме Monitor, GET-only, ограничение 64 КиБ, тайм-аут 10 секунд, без перенаправлений.

HTTP разрешён только при локальной разработке, если и страница, и монитор на loopback. Публичный сайт использует HTTPS. Адрес без логина, пароля, параметров или фрагмента. Не открывай порт сборщика напрямую. Смотри инструкции [Server Monitor](../../server-tools/monitor/README.md).

## Проверка

`node --test model.test.mjs`

`CHROMIUM_PATH=/path/to/chromium python3 browser_test.py` (Playwright installed; optional real Chromium fixture, no real devices accessed).

**English:** Device Hub is a user-managed, browser-local inventory and read-only health-check launcher, separate from the MIL1N Connect social network. Only device names, roles and types are stored. Demo is synthetic; an explicit, confirmed single request to an already configured HTTPS Monitor may return validated resource aggregates. Credentials, endpoint and results stay in page memory. No remote commands, discovery or deployment.

![Интерфейс с демонстрационными данными](../../docs/device-hub.webp)
