# Ishga tushirish qo‘llanmasi (VS Code, macOS)

## 1. Node.js o‘rnatish (bir marta)
1. https://nodejs.org saytidan **LTS** versiyasini (22.x) yuklab oling va o‘rnating.
2. Terminalda tekshiring:
   ```bash
   node -v   # v22.x yoki undan yuqori (kamida 20.19)
   npm -v
   ```

## 2. Loyihani VS Code’da ochish
1. VS Code → **File → Open Folder…** → `Complate projects/Chemistry_Lab` papkasini tanlang.
2. Yuqoridagi menyudan **Terminal → New Terminal** ni oching (pastda terminal paydo bo‘ladi).

## 3. Kutubxonalarni o‘rnatish (bir marta, 1–2 daqiqa)
```bash
npm install
```

## 4. Ishga tushirish
```bash
npm run dev
```
Terminalda `Local: http://localhost:5173/` chiqadi — ustiga **Cmd + bosing** yoki brauzerda shu manzilni oching.
To‘xtatish: terminalda **Ctrl + C**.

## 5. Bosh menyu
- **Til:** yuqori o‘ngdagi **UZ / RU / EN** (standart — o‘zbekcha, tanlov eslab qolinadi).
- **Doska:** yuqori o‘ng burchakdagi **Doska** tugmasi (menyuda ham, laboratoriyada ham) — to‘liq ekranli ustoz doskasi: ruchka, marker, o‘chirg‘ich, “H₂O Formula” (raqamlar avtomatik pastki indeks bo‘ladi, `->` → `→`), ortga/oldinga, tozalash, oq/yashil/katak fon. Yopish: **✕ Yopish** yoki **Esc**.
- **Formula sinash:** masalan `CuSO4 + NaOH` yozib **Tekshirish** → reaksiya tenglamasi, kuzatuv va xavfsizlik. **Laboratoriyada sinab ko‘rish** bosilsa, kolbaga birinchi modda quyilgan, ikkinchisi tanlangan holda laboratoriya ochiladi — kolbani bossangiz bas. Bazada yo‘q aralashma uchun natija o‘ylab topilmaydi.
- **Davriy jadval:** menyudagi **⚛ Davriy jadval** kartasi yoki yuqoridagi **⚛** tugmasi; laboratoriyada esa devordagi jadvalni bosing. Elementni bosing — to‘liq ma’lumot (izotoplar, xossalar, ishlatilishi). Yuqorida rejimlar: turkumlar, harorat bo‘yicha holat (slayder), elektromanfiylik, zichlik. Qidiruv: belgi, nom yoki tartib raqami. **Laboratoriyada sinash** — shu element bor reaktiv tanlangan holda laboratoriya ochiladi. Yopish: **Esc**.
- **Laboratoriya turlari, laboratoriya ishlari katalogi, reaksiyalar ma’lumotnomasi, xavfsizlik qoidalari** — menyuning pastki bo‘limlarida.
- **Ustoz tekshiruvi:** menyudagi “Ustoz tekshiruvi” bo‘limi → **Tekshirishni boshlash** (batafsil — 8-bo‘lim).
- **O‘rnatish (oflayn):** Chrome/Edge’da menyu tepasida **⤓ O‘rnatish** chiqsa — bosing, ilova doskaga/kompyuterga o‘rnatiladi va bir marta ochilgandan keyin internetsiz ishlaydi. (Faqat `npm run build` + `npm run preview` yoki https hostingda; `npm run dev` rejimida oflayn rejim o‘chiq.)
- Laboratoriyadan menyuga qaytish: chap yuqoridagi **‹ KimyoLab 3D**.

## 6. Laboratoriyada ishlash
- **Reaktiv tanlash:** pastdagi reaktivlar tokchasidan (rangli guruhlar) yoki javondagi shishani bosing.
- **Quyish / Tomizish:** pastki panelda usulni tanlang. Quyishda hajmni slayder (0,1–10 ml) yoki 0,5 / 1 / 2 / 5 tugmalari bilan belgilang; tomizishda har bosishda 1 tomchi (0,05 ml) qo‘shiladi. So‘ng idishni bosing.
- **Idishdan idishga quyish:** idishni tanlang → idish ustida chiqadigan qora amallar panelidagi “↪ Quyish” → nishon idishni bosing.
- **Ko‘chirish:** idishni ushlab sudrang — bo‘sh joylar yashil halqa bilan ko‘rinadi.
- **Qizdirish:** “🔥 Lampaga” tugmasi yoki idishni spirt lampasiga sudrang, so‘ng lampani yoqing.
- **Yangi idish:** pastki paneldagi “＋ Idish” tugmasi.
- **Topshiriq (o‘ng panel):** laboratoriya ishini tanlang — joriy bosqich ko‘k rangda, bosqichlar reaksiya kuzatilganda avtomatik belgilanadi. Oxirgi reaksiya tenglamasi ham shu yerda.
- **Nazariya, test va hisobot (o‘ng panel):** “📖 Nazariya” — qisqa nazariy ma’lumot; “📝 Nazorat savollari” — javobdan keyin darhol izoh, oxirida ball; “🧾 Hisobot” — bajarilgan bosqichlar, kuzatilgan reaksiyalar va test natijasi bilan tayyor hisobot (chop etish yoki .html yuklab olish).
- **O‘lchov asboblari:** idishni tanlang → qora amallar panelida **🌡 Termometr** (harorat) va **🧻 Indikator qog‘oz** (qog‘oz rangi va muhit: kislotali / neytral / ishqoriy). Ma’lumotnomada yo‘q aralashma uchun “aniqlab bo‘lmadi” deyiladi.
- **Doskani saqlash:** doskadagi **⬇ PNG** — yozilganlarni rasm qilib saqlaydi.
- **Jurnal:** yuqoridagi “Jurnal” — barcha amallar, kuzatuvlar va tenglamalar; .txt qilib yuklab olish mumkin.
- **Kamera:** “Ish stoli / Yaqindan / Javon / Xona” yoki sichqoncha bilan aylantirish, g‘ildirak bilan yaqinlashtirish.
- **Grafika:** sust doskalarda “Tejamkor” rejimini yoqing.
- **Reaksiya kartasi:** reaksiya bo‘lganda chap yuqorida chiqadi: cho‘kma rangi, gaz, harorat o‘zgarishi, sekin reaksiya davom etyaptimi, ion tenglama va xavfsizlik. **🔬 Mikro ko‘rinish** — ionlar qanday birikishini animatsiyada ko‘rsatadi.
- **🎥 Avto-fokus:** yoqilgan bo‘lsa, reaksiya bo‘lganda kamera o‘sha idishga yaqinlashadi (“Ish stoli” — qaytish).
- **Istalgan juftlik:** 33 reaktivning deyarli istalgan ikkitasini aralashtirib ko‘ring. Qoida aniq bo‘lmagan holatda (masalan, CaCl₂ + Na₂SO₄) ilova natijani taxmin qilmaydi — sababini aytadi.

### Sinab ko‘rish uchun tajribalar
| Tajriba | Qadamlar | Kutiladigan natija |
|---|---|---|
| Neytrallanish | Probirka: NaOH 2 ml → Fenolftalein → HCl 2 ml | Pushti rang yo‘qoladi, ~4 °C isiydi |
| Ko‘k cho‘kma | CuSO₄ 2 ml + NaOH 2 ml | Ko‘k Cu(OH)₂ cho‘kmasi |
| Qora cho‘kma | O‘sha probirkani lampa ustiga qo‘yib yoqing | ~80 °C da CuO (qora) |
| Oq cho‘kma | AgNO₃ 2 ml + NaCl 2 ml; yoki BaCl₂ + Na₂SO₄ | AgCl / BaSO₄ |
| Qo‘ng‘ir cho‘kma | Kolba: FeCl₃ 2 ml + NaOH 5 ml | Fe(OH)₃ |
| Gaz | Na₂CO₃ 2 ml + HCl 5 ml; yoki Zn + HCl 2 ml | CO₂ / H₂ pufakchalari |
| Faollik qatori | Mg + HCl 2 ml; Zn + HCl 2 ml | Mg tezroq — H₂ shiddatliroq |
| Mis qoplanishi | CuSO₄ 2 ml + Fe (yoki Zn) | Metall sirtida qizil mis, ko‘k rang xiralashadi |
| Sulfat kislota | H₂SO₄ 2 ml + BaCl₂ 2 ml | Oq BaSO₄ cho‘kmasi |
| Qizdirish kerak | CuO + H₂SO₄ 2 ml → lampaga qo‘yib yoqing | ≥ 60 °C da ko‘k CuSO₄ eritmasi |
| Marmar | CaCO₃ + HCl 4 ml | CO₂ pufakchalari |
| Oq cho‘kma | Na₂CO₃ 2 ml + CaCl₂ 2 ml | CaCO₃↓ |
| “Oltin yomg‘ir” | Pb(NO₃)₂ 2 ml + KI 1 ml | Yorqin sariq PbI₂ (ehtiyot: zaharli!) |
| Kumush daraxti | Cu + AgNO₃ 2 ml, ~30 s kuting | Mis sirtida kumush, eritma ko‘karadi |
| Amfoterlik | AlCl₃ 1 ml + NaOH 1,5 ml, so‘ng yana NaOH 1 ml | Oq Al(OH)₃ cho‘kmasi, keyin eriydi |
| Yod ajralishi | FeCl₃ 1 ml + KI 1 ml | Eritma qo‘ng‘ir rangga kiradi |
| Ammiak | NH₄Cl 2 ml + NaOH 2 ml → lampada qizdiring | ≥ 50 °C da NH₃ gazi |
| Alyuminiy + ishqor | Al + NaOH 3 ml | Vodorod pufakchalari, Al eriydi |
| Ohakli suv | Ca(OH)₂ 2 ml + Na₂CO₃ 1 ml | Oq CaCO₃ loyqasi |

## 7. Tekshiruvlar (ixtiyoriy)
```bash
npm test               # unit testlar
npm run validate:data  # reaksiyalar ma’lumotini tekshirish
npm run check          # lint + typecheck + test + build
```

## 8. Kimyo o‘qituvchisi bilan tekshiruv (status: tekshiruvda → tasdiqlangan)
1. Menyu → **Ustoz tekshiruvi** → **Tekshirishni boshlash**.
2. Yuqoriga o‘qituvchining F.I.Sh. va maktabini yozing.
3. Chapdan reaksiyani (yoki “Laboratoriya ishlari” varag‘idan ishni) tanlang. O‘rtada — tenglama, ionli tenglama, sharoit, kuzatuv, xavfsizlik va manba.
4. O‘ngda har bir bandni belgilang. Hammasi to‘g‘ri bo‘lsa **✓ Tasdiqlash**; xato bo‘lsa izoh yozib **✎ Qayta ishlashga**.
5. Belgilar shu kompyuterda saqlanadi (keyin davom ettirish mumkin). Oxirida **⬇ Hisobot (JSON)** — fayl yuklab olinadi.
   Varaqda **Qoidalardan ⚙** filtri — avtomatik yaratilgan reaksiyalar; qidiruvga formula yoki nom yozing.
6. Faylni ma’lumotlarga qo‘llash (dasturchi):
   ```bash
   npm run review:apply -- ~/Downloads/kimyolab-review-2026-12-16.json
   npm run validate:data && npm test
   ```
   Tasdiqlanganlar `"status": "tasdiqlangan"` va `review` (kim, qachon) oladi; “qayta ishlash” izohlari terminalda ko‘rsatiladi.

## Muammo bo‘lsa
- `npm: command not found` → Node.js o‘rnatilmagan yoki terminalni qayta oching.
- `Port 5173 is in use` → oldingi `npm run dev` ni Ctrl+C bilan to‘xtating.
- 3D ko‘rinmasa → Chrome yoki Edge’ning yangi versiyasidan foydalaning (WebGL kerak).
