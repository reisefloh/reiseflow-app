#!/bin/sh
set -eu

if [ ! -f "$DEPLOY_PATH/.env" ] || ! grep -q '^CLOUDFLARE_TUNNEL_TOKEN=.' "$DEPLOY_PATH/.env"; then
  echo "Missing CLOUDFLARE_TUNNEL_TOKEN in $DEPLOY_PATH/.env" >&2; exit 1
fi
case "${ADMIN_PASSWORD_BASE64:-}" in
  x*) encoded_value="${ADMIN_PASSWORD_BASE64#x}" ;;
  *) echo "Missing encoded ADMIN_PASSWORD input" >&2; exit 1 ;;
esac
admin_value="$(printf '%s' "$encoded_value" | base64 -d && printf '.')"
admin_value="${admin_value%.}"
cr="$(printf '\r')"
case "$admin_value" in
  *"$cr"*|*'
'*) echo "ADMIN_PASSWORD must not contain CR or LF" >&2; exit 1 ;;
esac

tunnel_token_line="$(grep -m1 '^CLOUDFLARE_TUNNEL_TOKEN=.' "$DEPLOY_PATH/.env")"
umask 077
env_new="$DEPLOY_PATH/.env.new"
rm -f "$env_new"
trap 'rm -f "$env_new"' EXIT HUP INT TERM
printf '%s\n' "$APP_ENV" | sed \
  -e '/^[[:space:]]*\(export[[:space:]]\+\)\?CLOUDFLARE_TUNNEL_TOKEN[[:space:]]*=/d' \
  -e '/^[[:space:]]*\(export[[:space:]]\+\)\?APP_IMAGE[[:space:]]*=/d' \
  -e '/^[[:space:]]*\(export[[:space:]]\+\)\?ADMIN_PASSWORD[[:space:]]*\([=:]\|$\)/d' \
  -e '/^[[:space:]]*\(export[[:space:]]\+\)\?GOOGLE_CLIENT_ID[[:space:]]*=/d' \
  -e '/^[[:space:]]*\(export[[:space:]]\+\)\?IMPRESSUM_/d' > "$env_new"
printf '%s\n' "$tunnel_token_line" >> "$env_new"
printf 'APP_IMAGE=%s\n' "$APP_IMAGE" >> "$env_new"
# Compose expands dollars in double-quoted values and interprets backslash escapes.
escaped_value="$(printf '%s' "$admin_value" | sed 's/\\/\\\\/g; s/"/\\"/g; s/\$/$$/g')"
printf 'ADMIN_PASSWORD="%s"\n' "$escaped_value" >> "$env_new"
[ -z "$GOOGLE_CLIENT_ID" ] || printf 'GOOGLE_CLIENT_ID=%s\n' "$GOOGLE_CLIENT_ID" >> "$env_new"
[ -z "$IMPRESSUM_NAME" ] || printf 'IMPRESSUM_NAME=%s\n' "$IMPRESSUM_NAME" >> "$env_new"
[ -z "$IMPRESSUM_ADDRESS" ] || printf 'IMPRESSUM_ADDRESS=%s\n' "$IMPRESSUM_ADDRESS" >> "$env_new"
[ -z "$IMPRESSUM_EMAIL" ] || printf 'IMPRESSUM_EMAIL=%s\n' "$IMPRESSUM_EMAIL" >> "$env_new"
mv -f "$env_new" "$DEPLOY_PATH/.env"
