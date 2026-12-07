# Reisefloh deploy (Hetzner + Cloudflare Tunnel)

Push to `main` → GH Actions: test → build image + push to GHCR (`ghcr.io/<owner>/<repo>:<sha>`) → SSH → pull image → `up -d` → health check.
The server never builds or clones; it only receives `docker-compose.yml` (scp) and pulls the image.
Ingress: Cloudflare Tunnel only (`cloudflared` container → `http://app:3000`). No published host ports.

## One-time setup

1. **Host**
   ```bash
   sudo install -d -o <deploy-user> -g <deploy-user> /opt/reisefloh
   echo 'CLOUDFLARE_TUNNEL_TOKEN=<token>' > /opt/reisefloh/.env && chmod 600 /opt/reisefloh/.env
   ```
2. **Cloudflare Zero Trust → Networks → Tunnels**: new tunnel (Docker), copy token.
   Public hostname `reisefloh.maydoz.com` (temporary; later `reisefloh.nrw` once its zone is active in Cloudflare) → URL `http://app:3000`. Remove any old A/AAAA/CNAME record for the hostname first.
3. **GitHub → Settings → Environments**: create `production`. **Secrets**:
   - `HETZNER_HOST`, `HETZNER_USER`, `HETZNER_SSH_KEY`
   - `HETZNER_APP_ENV` = runtime app `.env` (`ORS_API_KEY`), **without** the tunnel token or admin password.
   - `ADMIN_PASSWORD` = separate production admin password secret (see below).
   **Variables**: `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (public, baked into the image at build time).
4. Push to `main`.

## User requests and uploads

For local development copy `.env.example` to `.env.local`; the default upload directory is `./uploads/templates` and is ignored by Git. For production add the following lines to `HETZNER_APP_ENV` (alongside the existing settings):

```dotenv
UPLOAD_DIR=/opt/reisefloh/uploads/templates
UPLOAD_MAX_SIZE=5242880
UPLOAD_RETENTION_DAYS=30
```

The app derives its public origin from the request, so no public URL variable is needed. The Compose `storage-init` service prepares the persistent `/opt/reisefloh/uploads` bind mount with owner `1000:1000` and mode `700` before the app starts. The app itself remains non-root. Keep this directory private and include it in server backups as appropriate. Existing `requests` and `templates` subdirectories must also be writable by UID 1000. Do not set `UPLOAD_DIR` outside this bind mount unless that location is separately mounted and writable. The limits can be reduced, but cannot exceed 5 MiB or 30 days.

Each submitted request is saved as `/opt/reisefloh/uploads/requests/<id>.json` on the host. There is no automatic notification or GitHub issue creation. If a file was attached, the request record contains its private download URL. Users may optionally prepare a GitHub issue themselves; GitHub issues and any links published in them are public. No GitHub token is required.

### Private admin

Set the GitHub `production` environment secret `ADMIN_PASSWORD` separately from `HETZNER_APP_ENV` (or set it in `.env.local` locally). Use a unique random password of at least 10 characters; 32 or more random characters are recommended, for example using `openssl rand -hex 32`. The app supports up to 1024 characters. Production secrets must be single-line: CR, LF and NUL are not supported. Quotes, spaces, backslashes, dollar signs, `#` and `=` are supported. Locally, follow Next.js `.env` escaping rules, including escaping dollar signs.

For migration, set the separate secret before redeploying and remove any old `ADMIN_PASSWORD` entry from `HETZNER_APP_ENV`. Deployment removes legacy single-line entries and writes exactly one value from the separate secret, even when it is absent or empty. In that case the newly deployed app has admin disabled, rather than falling back to an old password. A CR/LF prevents deployment before the server configuration is replaced; the existing deployment remains running. The app also disables admin if its configured password is shorter than 10 characters. Never commit the secret, put it in a URL, or share it in logs. Redeploy after changing it. Open `https://<your-host>/admin` directly; it is deliberately not linked from the app (`/api/admin` is the JSON backend and redirects browsers to `/admin`). Sign in to list requests (new/open/all, search, auto-refresh every 60 s), open details, mark them read or done and download available attachments, then sign out. Read/done state is stored next to the requests in `admin-state/`. Invalid request files are skipped. Attachment downloads still expire as configured above; admin links do not expose the private attachment token.

Admin sessions are HttpOnly, SameSite=Strict, Secure in production and expire after eight hours; restarting the app or changing the password invalidates them. Five failed logins lock **all** admin login attempts for 15 minutes. This conservative process-wide limit does not trust forwarded IP headers, but allows denial of service and resets on restart; it assumes the documented single app instance, not multiple replicas. Restrict access further with Cloudflare Access/rate limiting if possible. Ensure HTTPS and configure Cloudflare to bypass caching for `/api/admin` and its subpaths; do not override the `no-store` headers. The old v3 service worker uses network-only for `/api/` paths, including this admin, even before it updates. The previous `/admin` server endpoint has been removed.

An older v3 worker may already have cached sensitive pages or attachments under the former `/admin` paths. Moving the endpoint cannot erase those copies while the old worker is active: it can still serve them offline after logout. On each browser that used the old admin, close all app tabs and reopen the app to activate the updated worker, or clear this site's service-worker cache/storage in browser settings; verify the old `rka-v3` cache is gone. Also delete any files previously downloaded to the device as appropriate. Avoid logging query strings or private download URLs at Cloudflare, proxies, and on the server.

Attachment access expires after the configured retention period. Expiration blocks downloads but does **not** automatically delete files or request records. The operator must periodically delete expired upload directories and handled request records according to the applicable retention policy; protect backups and logs containing private links as well.

The endpoint is public and does not provide an application-level rate limit or storage quota. Configure rate limiting at Cloudflare for `POST /api/requests`, monitor disk usage, and arrange regular cleanup to limit abuse and avoid filling the server disk.

If saving fails, check `docker compose logs app --tail 100` for `[api/requests] Save failed`. The log reports the failing phase and, when available, a filesystem error code without request contents or private links. Check `docker compose logs storage-init` for initialization errors, and verify directory ownership, disk space, `UPLOAD_DIR`, and ownership as applicable.

## Verify

```bash
cd /opt/reisefloh
docker compose ps            # no 0.0.0.0: bindings
docker compose logs cloudflared --tail 50
docker compose logs app --tail 100
curl -fsS https://reisefloh.maydoz.com/
```

## Rollback

Re-run the deploy workflow of an older good commit (or revert and push). Images stay in GHCR tagged by commit SHA. Never `docker compose down -v`.
