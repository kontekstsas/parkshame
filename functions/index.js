// ParkShame — тихий приёмник парковки для NFC + Shortcuts
const {onRequest} = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();

const ROASTS = [
  "Запомнила. Надеюсь, ты встал не как мудак, занявший два места.",
  "Готово. Только не говори, что припарковался на газоне, животное.",
  "Сохранила. Колёса хоть в разметке, гений парковки?",
  "Машина на месте. В отличие от твоего, блин, глазомера.",
  "Ну наконец-то. Опять полчаса задом елозил, да?",
];
const PRAISES = [
  "Свободен. Машина цела — уже чудо.",
  "Забирай. И да, ты выжил в этом дворе, красавчик.",
  "Нашёл же. Видишь, можешь, когда захочешь.",
];
const pick = a => a[Math.floor(Math.random() * a.length)];

exports.nfcPark = onRequest({region: 'us-central1', cors: true}, async (req, res) => {
  try {
    const b = (req.method === 'POST' ? req.body : req.query) || {};
    const token = b.token;
    const action = b.action || 'toggle';
    const lat = (b.lat !== undefined && b.lat !== '') ? Number(b.lat) : null;
    const lng = (b.lng !== undefined && b.lng !== '') ? Number(b.lng) : null;
    if (!token) return res.status(400).json({ok: false, message: 'Нет токена'});

    const tokSnap = await db.doc('nfc/' + token).get();
    if (!tokSnap.exists) return res.status(403).json({ok: false, message: 'Неизвестный токен'});
    const {uid, carId, carName, carEmoji} = tokSnap.data();

    const activeRef = db.doc(`users/${uid}/meta/active`);
    const activeSnap = await activeRef.get();
    const parked = activeSnap.exists;

    const wantRetrieve = action === 'retrieve' || (action === 'toggle' && parked);
    const wantPark = action === 'park' || (action === 'toggle' && !parked);

    if (wantRetrieve) {
      if (!parked) return res.json({ok: true, mode: 'none', message: 'Машина и так не запаркована 🤷'});
      const p = activeSnap.data();
      const dur = Math.max(0, Math.round((Date.now() - p.ts) / 60000));
      await db.collection(`users/${uid}/parkings`).add({...p, retrieved: Date.now(), dur});
      await activeRef.delete();
      return res.json({ok: true, mode: 'retrieved', message: pick(PRAISES) + ` Простоял ${dur} мин.`});
    }

    if (wantPark) {
      if (parked) return res.json({ok: true, mode: 'already', message: 'Уже запаркована 😉'});
      const roast = pick(ROASTS);
      await activeRef.set({
        carId, carName, carEmoji: carEmoji || null,
        ts: Date.now(), lat, lng, roast, note: '', photo: null, source: 'nfc'
      });
      return res.json({ok: true, mode: 'parked', message: roast});
    }

    return res.json({ok: false, message: 'Неизвестное действие'});
  } catch (e) {
    console.error(e);
    return res.status(500).json({ok: false, message: 'Ошибка сервера'});
  }
});
