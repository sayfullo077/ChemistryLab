# Virtual kimyo laboratoriyasi — 3D prototip (v0.6)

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
| `npm run generate:reactions` | Eruvchanlik jadvali va faollik qatori asosida reaksiyalarni qayta yaratish (`src/data/generated/`) |
| `npm run review:apply -- fayl.json` | Ustoz tekshiruvi hisobotini ma’lumotlarga qo‘llash (status → tasdiqlangan) |
| `npm run check` | Hammasi birga (CI'dagi kabi) |

## Arxitektura (Clean Architecture)

```
src/
  domain/            ← toza TypeScript, React/Three'ga bog‘liq EMAS (ESLint majburlaydi)
    chemistry/       formula parser, tenglama balansi (massa + zaryad), molyar massa
    lab/             turlar, reaksiya dvigateli (bir zumda + sekin/kinetik), validatsiya, formula qidiruvi
    rules/           ionlar, eruvchanlik jadvali, faollik qatori, avtomatik tenglashtirish, reaksiyalar generatori
    periodic/        118 element turlari, agregat holat (haroratga bog‘liq), validatsiya
  application/       foydalanuvchi amallari (quyish, qizdirish, o‘lchash) + holat (zustand) + ustoz tekshiruvi (review.ts)
  infrastructure/    JSON ma’lumotlarni yuklash va tekshirish, PWA (service worker, o‘rnatish)
  data/              *.json — moddalar, reaktivlar, reaksiyalar, laboratoriya ishlari, translations.json (ru/en),
                     elements.json (davriy jadval), generated/ (qoidalardan yaratilgan — qo‘lda tahrirlanmaydi)
  ui/
    i18n/            interfeys matnlari (uz/ru/en) va ma’lumotlar tarjimasi
    menu/            bosh menyu: lab turlari, formula sinash, lab ishlari katalogi, ma’lumotnoma, ustoz tekshiruvi, xavfsizlik
    periodic/        davriy jadval (lazy): 4 rejim, element kartasi, Bor modeli, izotoplar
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

## Qoidalardan yaratilgan reaksiyalar (v0.6)

`npm run generate:reactions` maktab eruvchanlik jadvali, metallarning faollik qatori va kislota–asos qoidalari
asosida reaktivlar javonidagi barcha juftliklarni ko‘rib chiqadi (mahsulotlar bilan ham, bir necha bosqich):

- cho‘kma hosil bo‘lishi, neytrallanish, CO₂/NH₃/H₂ ajralishi, o‘rin olish (faollik qatori), asosli oksid / erimaydigan
  asos / karbonat + kislota, amfoterlik, birgalikdagi gidroliz, Fe³⁺/Cu²⁺ + I⁻;
- har bir tenglama avtomatik tenglashtiriladi, qisqartirilgan ion tenglama, kuzatuv, sharoit, xavfsizlik va manbalar
  3 tilda yoziladi; hammasi `"status": "tekshiruvda"` — ustoz tasdig‘idan o‘tadi (`generated.rule` belgisi bilan);
- ishonchli qoida bo‘lmagan juftliklar (kam eriydigan mahsulot, HNO₃ + metall, Al oksid pardasi, murakkab
  oksidlanish-qaytarilish) `cautions.json` ga tushadi — ilova natija o‘rniga sababni aytadi;
- qo‘lda yozilgan (`reactions.json`) reaksiya bo‘lsa, generator uni takrorlamaydi; ustoz tasdig‘i qayta yaratishda saqlanadi.

Yangi reaktiv qo‘shish: moddani `substances.json` ga, reaktivni `reagents.json` ga, tarjimani `translations.json` ga
qo‘shing va `npm run generate:reactions` ni ishga tushiring.

## v0.6 da qo‘shilgan

- Mendeleyev davriy jadvali: menyuda, laboratoriya devorida (bosilsa to‘liq ochiladi) va yuqori paneldagi ⚛ tugmasi.
  118 element: 3 tilda nomi, turkumi, elektron konfiguratsiyasi, Bor modeli, izotoplar, xossalari, ishlatilishi,
  laboratoriyamizdagi moddalari va “Laboratoriyada sinash”. Rejimlar: turkum, haroratga qarab agregat holat,
  elektromanfiylik, zichlik. Ma’lumot manbalari: IUPAC, NIST, PubChem, Periodic-Table-JSON (CC BY-SA).
- 33 reaktiv (yangi: HNO₃, KOH, Ca(OH)₂, NH₄Cl, KBr, KI, Na₃PO₄, MgSO₄, ZnSO₄, FeSO₄, AlCl₃, Pb(NO₃)₂, Cu, Al, MgO),
  3 qavatli javon; 246 reaksiya (226 tasi qoidalardan, tekshiruvda).
- Sekin reaksiyalar (metall + kislota, o‘rin olish, karbonat + kislota): vaqt bo‘yicha boradi, qizdirilsa tezlashadi.
- Realistik effektlar: cho‘kma buluti va asta cho‘kishi, gaz tezligiga bog‘liq pufakchalar (metall sirtidan), CO₂ ko‘pigi,
  bug‘, metall qoplamasi, rangning silliq o‘zgarishi, kamerani reaksiyaga avto-fokuslash.
- Reaksiya kartasi (3D ustida): cho‘kma/gaz/harorat, ion tenglama, xavfsizlik; “🔬 Mikro ko‘rinish” — ionlar animatsiyasi.
- Ustoz paneli: qidiruv va “Asosiy / Qoidalardan” filtri.

## v0.5 da qo‘shilgan

- 20 ta reaksiya (yangi: H₂SO₄, Mg, Fe, CaCO₃, CuO, AgNO₃+HCl, Na₂CO₃+CaCl₂ va b.), 18 reaktiv, 6 laboratoriya ishi — 3 tilda.
- Laboratoriya ishlarida nazariya (`theoryUz`) va nazorat savollari (`quiz`) — JSON orqali, validatsiya bilan.
- O‘lchov asboblari: termometr va universal indikator qog‘oz (`labSession.measure`).
- Ustoz tekshiruvi paneli (`src/application/review.ts`, `src/ui/menu/ReviewPanel.tsx`) va `scripts/apply-review.ts`.
- PWA: `build/pwa-plugin.ts` build vaqtida service worker yaratadi (barcha fayllar oldindan keshlanadi), `public/manifest.webmanifest`, ikonkalar, “O‘rnatish” tugmasi.
- Doskani PNG qilib saqlash; tajriba hisobotini chop etish / .html yuklab olish.

## Keyingi bosqichlar

Android APK (Capacitor), sinf uchun o‘qituvchi kabineti (server kerak), byuretka va titrlash, GLTF modellar,
yaratilgan reaksiyalar ma’lumotini alohida (lazy) yuklash,
ko‘proq reaksiyalar (organik/analitik laboratoriyalar), ovozli yo‘riqnoma.
