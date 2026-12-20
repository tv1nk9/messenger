# Messenger

[![Python](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.141-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=20232A)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-8-DC382D?logo=redis&logoColor=white)](https://redis.com/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

Messenger — полнофункциональное веб-приложение для обмена сообщениями с REST API, WebSocket-сообщениями в реальном времени и модулем анализа коммуникативной изоляции сотрудников.

Проект состоит из FastAPI-бэкенда и одностраничного React-приложения. База данных PostgreSQL хранит пользователей и историю чатов, Redis используется как кэш/брокер вспомогательных сервисов, а отдельный модуль Python строит граф коммуникаций и оценивает вовлеченность участников.

## Возможности

- Регистрация пользователей и JWT-аутентификация с access/refresh-токенами.
- Поиск пользователей и создание личных и групповых чатов.
- История переписки с курсорной пагинацией.
- Обмен сообщениями через WebSocket.
- Ролевая модель с возможностью администраторского запуска системы.
- Bootstrap-пользователя: первый администратор создается отдельной Docker-профилируемой командой.
- Анализ коммуникативной изоляции по графу взаимодействий.
- Генерация синтетического датасета и визуализаций для исследовательского модуля.
- Автоматически собираемая документация OpenAPI/Swagger.

## Технологический стек

| Область | Технологии |
| --- | --- |
| Бэкенд | Python, FastAPI, Uvicorn, SQLAlchemy, Alembic |
| База данных | PostgreSQL |
| Кэш и вспомогательные сервисы | Redis |
| Аутентификация | JWT, Argon2 |
| Фронтенд | React 18, Vite 5, React Router, Bootstrap 5 |
| Realtime | WebSocket |
| Графовый анализ | NetworkX, Pandas, NumPy, SciPy, Matplotlib |
| Тестирование | Pytest, pytest-asyncio, HTTPX, testcontainers |
| Развертывание | Docker, Docker Compose |

## Архитектура

```text
frontend/                 React-интерфейс мессенджера
app/
├── core/                 Конфигурация, JWT и логирование
├── db/                   Модели SQLAlchemy, сессии и Redis-клиент
├── domain/               Бизнес-логика
├── migration/            Миграции Alembic
└── web/
    ├── api/              REST-контроллеры
    └── websockets/       WebSocket-сессии и менеджер подключений
communication_graph_analysis/
                          Генератор данных, графовые метрики и анализ изоляции
tests/                    Интеграционные тесты FastAPI
static/react/             Собранное React-приложение
```

Основные REST-группы доступны с префиксом `/api/v1`:

- `/auth/register`, `/auth/login`, `/auth/refresh`
- `/chat/create_group_chat`, `/chat/create_private_chat`, `/chat/add_user_to_chat`
- `/info/find_user`, `/info/user_chats`, `/info/chat_history/{chat_id}`
- `/analysis/isolation`

Интерактивная документация: `http://localhost:8000/docs`.

## Быстрый запуск с Docker Compose

Требования:

- Docker Desktop или Docker Engine;
- Docker Compose;
- Node.js 18+ и npm — только для сборки веб-интерфейса.

1. Создайте файл конфигурации:

```bash
cp .env.example .env
```

2. Обновите значения в `.env`, особенно `JWT_SECRET_KEY`, пароли PostgreSQL и Redis. Для генерации секрета можно выполнить:

```bash
openssl rand -hex 32
```

3. Соберите React-приложение:

```bash
cd frontend
npm ci
npm run build
cd ..
```

4. Запустите PostgreSQL, Redis и бэкенд:

```bash
docker compose up --build
```

Приложение будет доступно по адресу `http://localhost:8000`, документация — `http://localhost:8000/docs`.

Для остановки контейнеров:

```bash
docker compose down
```

Данные PostgreSQL сохраняются в томе `pgdata`; файлы Redis сохраняются в локальном каталоге `redisdata/`.

## Создание первого администратора

Заполните параметры `FIRST_ADMIN_*` в `.env`, затем запустите bootstrap-сервис:

```bash
docker compose --profile bootstrap run --rm bootstrap-admin
```

Команда запускает миграции и создает первого пользователя с правами администратора. Повторный запуск не должен использоваться для сброса существующих пользователей.

## Локальная разработка

### Бэкенд

Требования: Python 3.14 и PostgreSQL.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

В `.env` установите рабочий `DATABASE_URL`, `JWT_SECRET_KEY` и параметры Redis/PostgreSQL. Запустите миграции и сервер:

```bash
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Проверка состояния бэкенда:

```bash
curl http://localhost:8000/health
```

Ответ:

```json
{"status":"ok"}
```

### Фронтенд

```bash
cd frontend
npm ci
npm run dev
```

Vite-сервер запускается на `http://localhost:5173` и проксирует `/api` и `/health` на бэкенд `http://localhost:8000`.

Для сборки в каталог `static/react/`:

```bash
npm run build
```

## Переменные окружения

Основные переменные описаны в `.env.example`.

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | Асинхронный URL подключения SQLAlchemy к PostgreSQL |
| `POSTGRES_USER` | Пользователь базы данных контейнера PostgreSQL |
| `POSTGRES_PASSWORD` | Пароль базы данных контейнера PostgreSQL |
| `POSTGRES_DB` | Имя рабочей базы данных |
| `JWT_SECRET_KEY` | Ключ подписи access/refresh-токенов |
| `REDIS_PASSWORD` | Пароль Redis |
| `REDIS_USER` | Дополнительный пользователь Redis |
| `REDIS_USER_PASSWORD` | Пароль дополнительного пользователя Redis |
| `ENV_TYPE` | Режим окружения: `dev` или `prod` |
| `TEST_DATABASE_URL` | Отдельная база данных для интеграционных тестов |
| `FIRST_ADMIN_*` | Данные учетной записи bootstrap-администратора |

Не используйте демонстрационные секреты и пароль администратора в реальном развертывании.

## Тестирование

Интеграционные тесты требуют отдельной PostgreSQL-базы данных. Пример переменной для базы, опубликованной через `docker-compose.yml`:

```dotenv
TEST_DATABASE_URL=postgresql+asyncpg://username:password@localhost:5431/messenger_test
```

Перед запуском тестов создайте базу `messenger_test`, затем выполните:

```bash
pytest
```

## Анализ коммуникативной изоляции

Исследовательский модуль генерирует синтетический датасет переписки, строит графовые метрики и оценивает пользователей по дефициту инициативы, асимметрии взаимодействий, временной фрагментации и периферийности.

Запуск из корня репозитория:

```bash
python -m communication_graph_analysis.run_research --days 30 --seed 42 --window-days 7
```

Артефакты сохраняются в `communication_graph_analysis/results/`:

- `messages.csv` — сгенерированный журнал сообщений;
- `metrics_global.json` и `node_metrics.csv` — метрики графа;
- `isolation_report.csv` — оценки изоляции пользователей;
- `baseline_comparison.csv` — сравнение с базовыми методами;
- `graph.png`, `scores.png`, `graph.gexf` — граф и визуализации;
- `scores_by_profile.csv` — агрегированные оценки по профилям.

Администраторы также могут вызвать анализ через API:

```text
GET /api/v1/analysis/isolation?days=30&window_days=7
Authorization: Bearer <access-token>
```

Подробности исследовательского модуля приведены в [`communication_graph_analysis/README.md`](communication_graph_analysis/README.md).

## Миграции базы данных

Создать новую миграцию после изменения моделей:

```bash
alembic revision --autogenerate -m "describe changes"
```

Применить миграции:

```bash
alembic upgrade head
```

Откатить последнюю миграцию:

```bash
alembic downgrade -1
```

## Структура проекта

```text
messenger/
├── app/                         # FastAPI-приложение
├── communication_graph_analysis/# Модуль SNA-анализа
├── frontend/                    # React-приложение
├── tests/                       # Тесты бэкенда
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
└── pytest.ini
```