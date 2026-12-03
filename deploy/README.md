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
   - `HETZNER_APP_ENV` = runtime app `.env` (`ORS_API_KEY`), **without** the tunnel token.
   **Variables**: `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (public, baked into the image at build time).
4. Push to `main`.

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
