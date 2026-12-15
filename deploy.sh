#!/usr/bin/env bash
# KimyoLab 3D — bitta komanda bilan production deploy.
#   ./deploy.sh                — git pull + build + ishga tushirish (HTTPS rejimi .env dagi PROXY bo'yicha)
#   ./deploy.sh --no-pull      — git pull qilmasdan
#   ./deploy.sh --setup-nginx  — serverdagi nginx'ga sayt qo'shish + certbot bilan HTTPS (bir marta, root/sudo)
#   ./deploy.sh --logs | --status | --down
set -euo pipefail
cd "$(dirname "$0")"

c_ok() { printf '\033[32m✓ %s\033[0m\n' "$*"; }
c_info() { printf '\033[36m→ %s\033[0m\n' "$*"; }
c_err() { printf '\033[31m✗ %s\033[0m\n' "$*" >&2; }

ORIG_ARGS=("$@")
PULL=1; SETUP_NGINX=0; ACTION=deploy
for a in "$@"; do
  case "$a" in
    --no-pull) PULL=0 ;;
    --setup-nginx) SETUP_NGINX=1 ;;
    --logs) ACTION=logs ;;
    --status) ACTION=status ;;
    --down) ACTION=down ;;
    -h|--help) sed -n '2,7p' "$0"; exit 0 ;;
    *) c_err "Noma'lum parametr: $a"; exit 1 ;;
  esac
done

command -v docker >/dev/null || { c_err "Docker o'rnatilmagan: curl -fsSL https://get.docker.com | sh"; exit 1; }
docker compose version >/dev/null 2>&1 || { c_err "docker compose plagini topilmadi (Docker 20.10+ kerak)"; exit 1; }

if [ ! -f .env ]; then
  cp .env.example .env
  c_info ".env yaratildi (.env.example dan). DOMAIN va ACME_EMAIL ni tekshiring: nano .env"
fi
# .env ni xavfsiz o'qish (faqat KALIT=qiymat qatorlari)
get_env() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- | tr -d '"'"'" | tr -d '\r'; }
DOMAIN="$(get_env DOMAIN)"; PROXY="$(get_env PROXY)"; APP_PORT="$(get_env APP_PORT)"; ACME_EMAIL="$(get_env ACME_EMAIL)"
PROXY="${PROXY:-auto}"; APP_PORT="${APP_PORT:-8081}"
[ -n "$DOMAIN" ] || { c_err ".env da DOMAIN ko'rsatilmagan"; exit 1; }

caddy_running() { [ -n "$(docker compose --profile caddy ps -q caddy 2>/dev/null)" ]; }
port_busy() { (ss -ltnH "( sport = :$1 )" 2>/dev/null || netstat -ltn 2>/dev/null | grep -E "[:.]$1 ") | grep -q .; }

if [ "$PROXY" = auto ]; then
  if caddy_running || ! { port_busy 80 || port_busy 443; }; then PROXY=caddy; else PROXY=nginx; fi
fi
PROFILE_ARGS=()
[ "$PROXY" = caddy ] && PROFILE_ARGS=(--profile caddy)

case "$ACTION" in
  logs) exec docker compose "${PROFILE_ARGS[@]}" logs -f --tail=100 ;;
  status) docker compose "${PROFILE_ARGS[@]}" ps; exit 0 ;;
  down) docker compose --profile caddy down; c_ok "To'xtatildi"; exit 0 ;;
esac

if [ "$PULL" = 1 ] && [ -d .git ]; then
  c_info "Yangi kod olinmoqda (git pull)…"
  git pull --ff-only
  # deploy.sh o'zi yangilangan bo'lishi mumkin — yangi nusxasini ishga tushiramiz
  exec "$0" --no-pull "${ORIG_ARGS[@]}"
fi

c_info "Image yig'ilmoqda (ma'lumotlar tekshiruvi + unit testlar + build)…"
docker compose build --pull app

c_info "Ishga tushirilmoqda (HTTPS rejimi: $PROXY)…"
docker compose "${PROFILE_ARGS[@]}" up -d --remove-orphans

c_info "Sog'liq tekshiruvi…"
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${APP_PORT}/healthz" >/dev/null 2>&1; then c_ok "Ilova ishlayapti (127.0.0.1:${APP_PORT})"; break; fi
  [ "$i" = 30 ] && { c_err "Ilova javob bermadi. Loglar: ./deploy.sh --logs"; exit 1; }
  sleep 1
done

if [ "$PROXY" = nginx ] && [ "$SETUP_NGINX" = 1 ]; then
  command -v nginx >/dev/null || { c_err "nginx topilmadi. PROXY=caddy qiling yoki nginx o'rnating."; exit 1; }
  SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"
  if [ -d /etc/nginx/sites-available ]; then CONF="/etc/nginx/sites-available/${DOMAIN}.conf"; else CONF="/etc/nginx/conf.d/${DOMAIN}.conf"; fi
  c_info "nginx sozlamasi: $CONF"
  sed -e "s/\${DOMAIN}/${DOMAIN}/g" -e "s/\${APP_PORT}/${APP_PORT}/g" deploy/nginx-host.conf.template | $SUDO tee "$CONF" >/dev/null
  if [ -d /etc/nginx/sites-enabled ]; then $SUDO ln -sf "$CONF" "/etc/nginx/sites-enabled/${DOMAIN}.conf"; fi
  $SUDO nginx -t && $SUDO systemctl reload nginx
  if command -v certbot >/dev/null; then
    EMAIL_ARGS=(--register-unsafely-without-email); [ -n "$ACME_EMAIL" ] && EMAIL_ARGS=(-m "$ACME_EMAIL")
    $SUDO certbot --nginx -d "$DOMAIN" --redirect --agree-tos --non-interactive "${EMAIL_ARGS[@]}"
  else
    c_err "certbot topilmadi: sudo apt install -y certbot python3-certbot-nginx  — so'ng ./deploy.sh --setup-nginx"
    exit 1
  fi
fi

if [ "$PROXY" = nginx ] && [ "$SETUP_NGINX" = 0 ]; then
  c_info "80/443 portlar band (serverda boshqa nginx bor). Domen ulanmagan bo'lsa bir marta: ./deploy.sh --setup-nginx"
fi
c_ok "Tayyor: https://${DOMAIN}"
