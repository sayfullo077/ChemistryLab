# Production'ga chiqarish (Contabo server, kimyo.it-services.uz)

Ilova statik sayt: Docker ichida **nginx** (root emas, faqat o‘qish rejimida) xizmat qiladi,
HTTPS esa **Caddy** (avtomatik Let’s Encrypt) yoki serverdagi mavjud **nginx + certbot** orqali.
Build paytida kimyoviy ma’lumotlar tekshiruvi va unit testlar o‘tmasa — image yig‘ilmaydi.

## 0. DNS
`kimyo.it-services.uz` uchun **A** yozuvi server IP manziliga yo‘naltirilgan bo‘lishi kerak
(Eskiz panelida bor: `155.133.26.113`). Tekshirish: `dig +short kimyo.it-services.uz`.

## 1. Kodni GitHub’ga yuklash (Mac, bir marta)
```bash
cd "/Users/macbookpro/Complate projects/Chemistry_Lab"
git init -b main
git add .
git commit -m "KimyoLab 3D v0.5"
git remote add origin git@github.com:<github-login>/kimyolab.git   # GitHub'da avval bo'sh repo yarating
git push -u origin main
```
`.gitignore` `node_modules`, `dist`, `.env` va test natijalarini yuklamaydi.

## 2. Serverni tayyorlash (bir marta)
```bash
ssh root@155.133.26.113
curl -fsSL https://get.docker.com | sh          # Docker + compose plagini
ufw allow 80,443/tcp 2>/dev/null || true         # firewall yoqilgan bo'lsa
git clone https://github.com/<github-login>/kimyolab.git /opt/kimyolab
cd /opt/kimyolab
cp .env.example .env && nano .env                # DOMAIN va ACME_EMAIL ni tekshiring
```
Repo yopiq (private) bo‘lsa, serverda deploy key yoki `gh auth login` kerak bo‘ladi.

## 3. Ishga tushirish — bitta komanda
```bash
./deploy.sh
```
Skript: `git pull` → Docker image yig‘ish (tekshiruv + test + build) → ishga tushirish → sog‘liq tekshiruvi.

HTTPS rejimi `.env` dagi `PROXY=auto` bo‘yicha o‘zi tanlanadi:
- **80/443 portlar bo‘sh** → Caddy ishga tushadi va sertifikatni o‘zi oladi/yangilaydi. Boshqa hech narsa kerak emas.
- **80/443 band** (serverda boshqa saytlar uchun nginx bor — `edu.`, `barber.`, `portfolio.` va boshqalar shu IP’da bo‘lgani uchun ehtimoli katta) → ilova `127.0.0.1:8086` da ishlaydi. Domenni ulash uchun **bir marta**:
  ```bash
  apt install -y certbot python3-certbot-nginx   # agar o'rnatilmagan bo'lsa
  ./deploy.sh --setup-nginx
  ```
  Bu nginx’ga `kimyo.it-services.uz` saytini qo‘shadi, `nginx -t` bilan tekshiradi va certbot orqali HTTPS ni yoqadi.
  Serverdagi proksi nginx emas (masalan Traefik yoki boshqa Caddy) bo‘lsa — unda `kimyo.it-services.uz → http://127.0.0.1:8086` yo‘nalishini qo‘shing.

## 4. Yangilash
Mac’da `git push` → serverda:
```bash
cd /opt/kimyolab && ./deploy.sh
```
Brauzerlar yangi versiyani keyingi ochilishda oladi (service worker yangilanadi).

## Foydali buyruqlar
| Buyruq | Vazifasi |
|---|---|
| `./deploy.sh --status` | Konteynerlar holati |
| `./deploy.sh --logs` | Loglar |
| `./deploy.sh --no-pull` | `git pull` qilmasdan qayta yig‘ish |
| `./deploy.sh --down` | To‘xtatish |

## O‘quvchilar versiyasi
Ustoz barcha reaksiyalarni tasdiqlagach `.env` da `VITE_SHOW_UNREVIEWED=false` qiling va `./deploy.sh` —
shunda faqat “tasdiqlangan” reaksiyalar ko‘rinadi. Hozir hammasi “tekshiruvda”, shuning uchun `true` qoldirilgan.

## Xavfsizlik
- Konteyner: `nginx-unprivileged` (root emas), `read_only`, `cap_drop: ALL`, `no-new-privileges`, 128 MB xotira chegarasi, loglar aylanadi.
- Ilova porti faqat `127.0.0.1` da — tashqaridan to‘g‘ridan-to‘g‘ri kirib bo‘lmaydi.
- Sarlavhalar: CSP (`frame-ancestors 'none'`), HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy.
- Serverda maxfiy kalit kerak emas; `.env` Git’ga tushmaydi.
