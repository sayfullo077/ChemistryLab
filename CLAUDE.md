# Loyiha qoidalari (AI yordamchilar va dasturchilar uchun)

- Til: interfeys va izohlar o‘zbek tilida (lotin yozuvi).
- `src/domain/**` faqat toza TypeScript: React, three, zustand import qilinmaydi (ESLint tekshiradi).
- Reaksiyalar faqat `src/data/*.json` orqali qo‘shiladi; har birida tenglama, sharoit, kuzatuv, xavfsizlik, manba, status.
- Har o‘zgarishdan keyin: `npm run check`.
- Bazada yo‘q aralashma uchun natija o‘ylab topilmaydi.
- `src/data/generated/*` qo‘lda tahrirlanmaydi: `npm run generate:reactions` (qoidalar — `src/domain/rules/`). Unit test generatsiya yangilanganini tekshiradi.
