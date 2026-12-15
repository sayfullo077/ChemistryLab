# Virtual kimyo laboratoriyasi — 3D prototip (v0.5)

Maktab dasturiga mos, o‘zbek tilidagi 3D virtual kimyo laboratoriyasi.
Brauzerda va interaktiv elektron doskada (sensorli ekran) ishlaydi.

## Tez ishga tushirish

```bash
npm install
npm run dev
```
Brauzerda `http://localhost:5173` ni oching. Batafsil qo‘llanma: [QOLLANMA.md](QOLLANMA.md).

**Production (Docker, HTTPS, bitta komanda):** `./deploy.sh` — batafsil [DEPLOY.md](DEPLOY.md).

## Buyruqlar

| Buyruq | Vazifasi |
|---|---|
| `npm run dev` | Ishlab chiqish serveri (o‘zgarishlar darhol ko‘rinadi) |
| `npm run build` | Production build (`dist/`), CSP bilan |
| `npm run preview` | Build natijasini lokal ko‘rish |
| `npm test` | Unit testlar (Vitest) |
| `npm run test:e2e` | E2E test (Playwright; avval `npx playwright install chromium`) |
| `npm run lint` / `npm run typecheck` | ESLint va TypeScript tekshiruvi |
| `npm run validate:data` | Reaksiyalar JSON tekshiruvi (balans, zaryad, stexiometriya, manbalar) |
| `npm run review:apply -- fayl.json` | Ustoz tekshiruvi hisobotini ma’lumotlarga qo‘llash (status → tasdiqlangan) |
| `npm run check` | Hammasi birga (CI'dagi kabi) |

## Arxitektura (Clean Architecture)

```
src/
  domain/            ← toza TypeScript, React/Three'ga bog‘liq EMAS (ESLint majburlaydi)
    chemistry/       formula parser, tenglama balansi (massa + zaryad), molyar massa
    lab/             turlar, reaksiya dvigateli, ma’lumotlar va tarjimalar validatsiyasi, formula qidiruvi
  application/       foydalanuvchi amallari (quyish, qizdirish, o‘lchash) + holat (zustand) + ustoz tekshiruvi (review.ts)
  infrastructure/    JSON ma’lumotlarni yuklash va tekshirish, PWA (service worker, o‘rnatish)
  data/              *.json — moddalar, reaktivlar, reaksiyalar, laboratoriya ishlari, translations.json (ru/en)
  ui/
    i18n/            interfeys matnlari (uz/ru/en) va ma’lumotlar tarjimasi
    menu/            bosh menyu: lab turlari, formula sinash, lab ishlari katalogi, ma’lumotnoma, ustoz tekshiruvi, xavfsizlik
    board/           ustoz doskasi (to‘liq ekran, ruchka/marker/o‘chirg‘ich/formula)
    scene/           3D sahna (react-three-fiber): xona, stol, javon, idishlar, spirt lampasi
    hud/             laboratoriya interfeysi: reaktivlar tokchasi, topshiriq paneli, nazariya/test/hisobot, reaksiya kartasi, jurnal
```

## Yangi reaksiya qo‘shish (kod o‘zgartirmasdan)

1. Kerakli moddalarni `src/data/substances.json` ga qo‘shing (formula, faza, rang, molyar massa, manba).
2. Reaksiyani `src/data/reactions.json` ga qo‘shing: reaktivlar/mahsulotlar koeffitsientlari, ion tenglama,
   sharoit, kuzatuv, xavfsizlik eslatmasi, manbalar, `"status": "qoralama"`.
3. Rus va ingliz tarjimasini `src/data/translations.json` ga qo‘shing (nomi, kuzatuv, xavfsizlik va h.k.).
   O‘zbekcha matn — asosiy, u JSON yozuvning o‘zida (`*Uz` maydonlari).
4. `npm run validate:data` — balans, zaryad, stexiometriya, molyar massa va tarjimalar to‘liqligi avtomatik tekshiriladi.
5. O‘qituvchi tasdiqlagach: `"status": "tasdiqlangan"` va `"review": { "reviewer": "...", "date": "YYYY-MM-DD" }`.

Holatlar: `qoralama` → `tekshiruvda` → `tasdiqlangan`. `.env` da `VITE_SHOW_UNREVIEWED=false` bo‘lsa,
faqat tasdiqlangan reaksiyalar ishlaydi. Bazada yo‘q aralashma uchun ilova hech qachon natija o‘ylab topmaydi —
“reaksiya ma’lumotlar bazasida yo‘q” deb javob beradi.

## Xavfsizlik

- Production build’da Content-Security-Policy (`vite.config.ts`), tashqi skriptlar yo‘q, maxfiy kalitlar yo‘q.
- Service worker faqat o‘z domenidagi GET so‘rovlarni keshlaydi; tashqi so‘rovlarga aralashmaydi.
- Tekshiruv belgilari va JSON hisobot o‘qilganda tozalanadi (noma’lum maydonlar tashlanadi, matn uzunligi cheklangan); hisobotlar va jurnal matnlari HTML’ga ekranlab yoziladi.
- JSON ma’lumotlar yuklanishda validatsiya qilinadi; xatoli reaksiya ilovaga tushmaydi.
- CI: `npm audit`, lint, typecheck, testlar, build, e2e (`.github/workflows/ci.yml`).

## v0.5 da qo‘shilgan

- 20 ta reaksiya (yangi: H₂SO₄, Mg, Fe, CaCO₃, CuO, AgNO₃+HCl, Na₂CO₃+CaCl₂ va b.), 18 reaktiv, 6 laboratoriya ishi — 3 tilda.
- Laboratoriya ishlarida nazariya (`theoryUz`) va nazorat savollari (`quiz`) — JSON orqali, validatsiya bilan.
- O‘lchov asboblari: termometr va universal indikator qog‘oz (`labSession.measure`).
- Ustoz tekshiruvi paneli (`src/application/review.ts`, `src/ui/menu/ReviewPanel.tsx`) va `scripts/apply-review.ts`.
- PWA: `build/pwa-plugin.ts` build vaqtida service worker yaratadi (barcha fayllar oldindan keshlanadi), `public/manifest.webmanifest`, ikonkalar, “O‘rnatish” tugmasi.
- Doskani PNG qilib saqlash; tajriba hisobotini chop etish / .html yuklab olish.

## Keyingi bosqichlar

Android APK (Capacitor), sinf uchun o‘qituvchi kabineti (server kerak), byuretka va titrlash, GLTF modellar,
ko‘proq reaksiyalar (organik/analitik laboratoriyalar), ovozli yo‘riqnoma.
# ChemistryLab
