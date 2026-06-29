# RehabGym — деплой на GitHub Pages

## Порядок сборки (обязательный)

```bash
npm ci
npm test
npm run data:build
PREFETCH_LIMIT=0 npm run data:prefetch   # скачивает ~462 FREE-гифки (~47.5 MB) в public/cache/
npm run build
```

Результат деплоя — папка `dist/`.

## Зачем именно такой порядок

| Шаг | Что делает | Почему сначала |
|-----|-----------|----------------|
| `npm ci` | чистая установка зависимостей | детерминированный lockfile |
| `npm test` | юнит + компонент-тесты | fail fast до долгой загрузки |
| `data:build` | генерирует `public/data/exercises.annotated.json` | prefetch и vite build читают его |
| `data:prefetch` | скачивает GIF-файлы в `public/cache/` | workbox precaching их при деплое |
| `build` | Vite + vite-plugin-pwa, SW + manifest | финальный артефакт |

## Важные параметры

### BASE и GH Pages subpath

В `vite.config.ts`:
```ts
const BASE = '/rehab-ai-project/'
```

`BASE` должен **точно** совпадать с именем репозитория на GitHub Pages:
- Для project site (`username.github.io/repo/`) → `BASE = '/repo/'`
- Для user/org site (`username.github.io/`) → `BASE = '/'`

Манифест и SW используют тот же `BASE` как `start_url` и `scope` — иначе PWA не установится.

### Размер прекэша

`PREFETCH_LIMIT=0` скачивает все FREE-упражнения (462 штуки, ~47.5 MB GIF).
Это **однократная загрузка при установке PWA**. После этого — полностью офлайн.

Для быстрого CI-теста без гифок: `PREFETCH_LIMIT=5` (5 гифок вместо 462).

## GitHub Pages — настройка репозитория

1. Settings → Pages → Source: **GitHub Actions** (не branch)
2. Пушь в `main` → workflow запускается автоматически

## Локальный превью собранного артефакта

```bash
npm run preview
```

Открывает `http://localhost:4173/rehab-ai-project/`.
