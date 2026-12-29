# БАНКРОТ ЧИ КОРОЛЬ 3D

Інтерактивне кіберпанк-телешоу у форматі **3D Wheel of Fortune** для українського **TikTok LIVE** з живим віддаленим ведучим, WebRTC-голосом та двома режимами роботи (Demo-симулятор одразу на Vercel або реальний TikTok LIVE через `/server` на Render).

## Архітектура
- **`/`** — екран трансляції 9:16 (TikTok Safe Zones, Three.js + UnrealBloomPass, 3D-табло літер, 3D-барабан із фізичним клацанням штирів, медальйон із реакцією на голос ведучого, послідовна черга подій).
- **`/admin`** — mobile-first пульт ведучого (мікрофон WebRTC ON/OFF або Push-to-Talk, секретне слово, підказки, жива стрічка TikTok, шпаргалка ведучого, 8-кнопковий саундборд, загадування власного слова, симулятор чату).
- **`/api/avatar`** — Vercel serverless CORS-проксі для аватарів TikTok.
- **`/server`** — Node.js + Express + `socket.io` + `tiktok-live-connector` + WebRTC signaling + `render.yaml` для деплою на Render в 1 клік.

## Локальний запуск
```bash
npm install
npm run dev
```

Для запуску бекенду (`/server`):
```bash
cd server
npm install
npm start
```
