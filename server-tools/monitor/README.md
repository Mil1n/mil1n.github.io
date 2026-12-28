# MIL1N Server Monitor — локальный сборщик / local collector

Сборщик только агрегирует ресурсы Linux (включая Raspberry Pi OS / Ubuntu ARM): загрузку CPU по разнице счётчиков, память и swap из `/proc/meminfo`, занятый и доступный объём корневой файловой системы, температуру CPU/SoC при наличии известного датчика, uptime. Отсутствующий показатель обозначается как недоступный; при отсутствии первой пары отсчётов CPU нужно обновить снимок позднее. Имена хоста, процессы, файлы и IP-адреса не выдаются.

**Не установлен на реальном сервере.** Для GitHub Pages доступен явно помеченный демонстрационный пример с синтетическими данными. Страница сама ничего не опрашивает, пока владелец не введёт адрес и токен. У сервиса нет API изменения конфигурации, запуска команд, управления контейнерами или платежами.

## 1. Локальный запуск на Linux

Нужен Python 3.10+; внешние пакеты не требуются. Сначала в доверенном терминале владельца сгенерируйте случайный токен и сохраните его в менеджере паролей:

```bash
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

Не вставляйте его в исходный код, URL, скриншоты, историю команд или GitHub. Затем в том же доверенном терминале прочитайте токен без отображения:

```bash
read -rsp 'Monitor token: ' MIL1N_MONITOR_TOKEN; echo
export MIL1N_MONITOR_TOKEN
# По умолчанию разрешён ровно https://mil1n.github.io.
python3 monitor.py
```

Сервис слушает **только 127.0.0.1:8766**, а не внешний интерфейс. Не открывайте порт на маршрутизаторе и не публикуйте его напрямую. Смена локального порта возможна через `--port 8766`. Для перезапуска остановите процесс Ctrl+C. При новой установке или компрометации токена сгенерируйте новый и перезапустите.

Переменные среды:

| Имя | Назначение |
|---|---|
| `MIL1N_MONITOR_TOKEN` | Случайный URL-безопасный токен 32–128 символов; обязателен. |
| `MIL1N_MONITOR_ORIGIN` | Один точный разрешённый origin. По умолчанию `https://mil1n.github.io`. Без конечного слеша, wildcard или пути. |
| `MIL1N_MONITOR_DOCKER` | Необязательное значение `1` включает только подсчёт уже запущенных контейнеров через фиксированную команду `docker ps --format '{{.Status}}'` с локальным Unix-сокетом. По умолчанию выключено. Если Docker или существующий доступ отсутствуют, результат недоступен. Не добавляйте права/группы Docker ради монитора. |

## 2. Подключение из MIL1N OS

Сначала владелец самостоятельно настраивает безопасный HTTPS reverse proxy или доступ к доверенному серверу через защищённую инфраструктуру. Здесь не изменяются сетевые настройки, не открываются порты и не настраивается реальный прокси. Прокси должен перенаправлять только нужный GET/OPTIONS путь `/v1/metrics` на loopback-сервис, передавать `Authorization` и `Origin` без изменения, отключать запись чувствительных заголовков в логи, не кэшировать ответ и не подменять CORS wildcard. Обслуживайте его только через TLS, с ограничениями доступа владельца. Точное имя origin не является аутентификацией; токен всё равно обязателен для каждой выборки.

В приложении **Server Monitor** введите базовый HTTPS-адрес или адрес с путём `/v1/metrics`, затем токен. При каждом запросе он передаётся только в заголовке `Authorization: Bearer …` указанному серверу. Токен хранится только в памяти вкладки, не в LocalStorage, SessionStorage, URL или базе данных. Разрешение автообновления на 15 секунд отдельное; по умолчанию запросы ручные. Отключение, закрытие или новая загрузка вкладки очищают токен и историю. При сбое монитор показывает это явно и останавливает опрос; последний успешный снимок помечается как устаревший.

Для локальной разработки на том же компьютере можно раздать статические файлы на `http://127.0.0.1:8000`:

```bash
cd ../../apps/server-monitor
python3 -m http.server 8000 --bind 127.0.0.1
```

В отдельном терминале сборщика явно задайте `MIL1N_MONITOR_ORIGIN=http://127.0.0.1:8000` перед запуском. Откройте локальную страницу и укажите `http://127.0.0.1:8766`; HTTP разрешён только между локальной тестовой страницей и loopback-адресом. Публичная страница не подключается по HTTP.

## 3. Локальные проверки

В каталоге `server-tools/monitor`:

```bash
python3 -m unittest -v test_monitor.py
node --test test_model.mjs
# При наличии Playwright и Chromium:
CHROMIUM_PATH=/path/to/chromium python3 browser_smoke.py
```

Тесты используют синтетические файлы Linux, имитацию Docker, отдельный loopback HTTP-сборщик и новый профиль браузера. Реальный Raspberry Pi не проверялся; никакие сетевые службы не развертывались.

---

**English summary.** Run `monitor.py` on Linux with Python 3.10+ using a randomly generated `MIL1N_MONITOR_TOKEN`. It binds only to 127.0.0.1:8766. The owner must provide a trusted HTTPS reverse proxy and exact origin (default `https://mil1n.github.io`); no firewall, port forwarding or real deployment is configured by this package. All metrics need bearer authentication and only aggregates are exposed. Docker is optional, local read-only, and never needs additional permissions. The browser does not connect automatically; demo data is synthetic, tokens and history are session-memory-only, and polling is opt-in. Local development may explicitly allow HTTP loopback on both page and service. Tests use synthetic fixtures instead of real Raspberry Pi data.
