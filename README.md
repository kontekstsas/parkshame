<img width="588" height="1280" alt="photo_2026-06-26_10-13-38" src="https://github.com/user-attachments/assets/bec61602-2426-4669-8965-b30e56ab28be" /># 🅿️ ParkShame

> Приложение-помощник парковки, которое запоминает, где ты бросил машину, — и осуждает тебя за это.

Пассивно-агрессивная PWA: жмёшь одну кнопку (или подносишь телефон к NFC-метке) — приложение сохраняет геопозицию машины и выдаёт едкий комментарий. Возвращаешься — хвалит.

Изначально — учебный пет-проект, чтобы разобраться в аналитике приложений руками (Firebase → GA4 → BigQuery). В итоге вырос в полноценный продукт с авторизацией, облачной базой, серверной функцией и тихой парковкой через NFC.

📝 **Подробный разбор проекта — в статье:** [ссылка на Хабр]

> ⚠️ Тон приложения — с лёгким матом (by design). 18+.

---

## ✨ Возможности

- **Одна кнопка** «Я припарковался» → сохраняет геолокацию + едкая фраза
- **Вход через Google** и облачное хранение (данные следуют за тобой на любом устройстве)
- **Гараж на несколько машин**
- **Карта** с меткой авто, **фото места**, заметки, шеринг
- **Статистика**: стрик «дней подряд», ачивки, экран-возвращение после прогула
- **Тихая парковка по NFC** — через iOS Shortcuts + Cloud Function, без открытия приложения
- **Аналитика** всех действий (Firebase/GA4) с экспортом в BigQuery

---

## 🛠️ Стек

| Слой | Технология |
|---|---|
| Фронтенд | HTML + CSS + ванильный JS (PWA) |
| Карта | Leaflet + OpenStreetMap |
| Авторизация | Firebase Authentication (Google) |
| База данных | Cloud Firestore |
| Хостинг | Firebase Hosting |
| Серверный код | Cloud Functions (Node.js) |
| Аналитика | Firebase Analytics (GA4) → BigQuery |
| Автоматизация | iOS Shortcuts + NFC |

---

## 📸 Скриншоты

<!-- Залей сюда скрины: перетащи картинки в этот файл прямо в веб-редакторе GitHub,
     или положи в папку /screenshots и сошлись так: --><img width="588" height="1280" alt="photo_2026-06-26_10-12-29" src="https://github.com/user-attachments/assets/ca7ffe8a-6be9-485e-97a1-3c0194e5c3e9" />

<!-- ![Экран парковки](screenshots/park.png) -->

![Uploading photo_2026-06-26_10-12-29.jpg…]()
<img width="588" height="1280" alt="photo_2026-06-26_10-13-38" src="https://github.com/user-attachments/assets/9e60c266-ec25-4039-895a-08362b150c06" />
<img width="588" height="1280" alt="photo_2026-06-26_10-13-26" src="https://github.com/user-attachments/assets/3f60478d-1f23-4db0-8e82-d57ae4a95ce0" />


| Парковка | История и ачивки | Карта |
|---|---|---|
| _скрин_ | _скрин_ | _скрин_ |

---

## 🏗️ Как это устроено

```
Пользователь
   ├─ кнопка в приложении ──► геолокация браузера ──┐
   │                                                ├──► Firestore (users/{uid}/...)
   └─ NFC-метка ──► iOS Shortcuts (GPS) ──► Cloud Function ──┘

Каждое действие ──► Firebase Analytics (GA4) ──► BigQuery
Firestore ──(расширение)──► BigQuery
```

**Модель данных (Firestore):**
```
users/{uid}/
   meta/active          ← текущая активная парковка
   cars/{carId}         ← машина
   parkings/{parkingId} ← завершённая парковка (dur, lat, lng, source, ...)
nfc/{token}             ← привязка NFC-токена к пользователю
```

Парковка — это переход состояния: «припарковался» создаёт `meta/active`, «забрал» переносит её в `parkings` с подсчётом длительности.

---

## 📊 Немного аналитики

Когда данные долетели в BigQuery, нашлись интересные вещи:

- **~42%** парковок сохранялись без геолокации → подтвердило известный баг iOS-PWA (геопозиция не отдаётся из приложения, запущенного с иконки).
- **~⅓** всех парковок идёт через NFC-метку → фича используется.
- Аномалия длительности NFC-парковок оказалась **артефактом тестирования**, а не багом — хороший урок про то, что важно смотреть, *как* собраны данные.

Пример запроса (доля парковок без гео, GA4-экспорт):
```sql
SELECT
  COUNTIF((SELECT value.string_value FROM UNNEST(event_params)
           WHERE key='has_location')='false') AS no_geo,
  COUNT(*) AS total
FROM `project.analytics_XXX.events_*`
WHERE event_name = 'park_saved';
```

---

## 🚀 Запуск у себя

1. Создай проект в [Firebase Console](https://console.firebase.google.com).
2. Включи **Authentication** (Google), **Firestore**, **Hosting**.
3. Подставь свой `firebaseConfig` в `index.html`.
4. Опубликуй правила Firestore (см. ниже) и задеплой:
   ```bash
   firebase deploy
   ```
5. Для тихой NFC-парковки — задеплой функцию (нужен тариф Blaze):
   ```bash
   cd functions && npm install && cd ..
   firebase deploy --only functions
   ```

**Правила Firestore:**
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
    match /nfc/{token} {
      allow read: if false;
      allow write: if request.auth != null && request.resource.data.uid == request.auth.uid;
    }
  }
}
```

> `firebaseConfig` в коде содержит публичные ключи — их безопасно хранить в репозитории, они и так уходят в браузер. А вот сервисные ключи (`key.json`) коммитить нельзя — они в `.gitignore`.

---

## 📄 Лицензия

MIT — делай что хочешь.

---

_Пет-проект, написанный аналитиком, чтобы разобраться в аналитике приложений. И заодно перестать терять машину во дворе._ 🚗
