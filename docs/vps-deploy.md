# Deploy langsung ke VPS (tanpa Cloudflare)

**Kenapa:** kusonime.com memblokir IP datacenter Netlify/AWS dengan Cloudflare
managed challenge (403, `cf-mitigated: challenge`). Solusinya bukan relay
Cloudflare, melainkan **menjalankan app di IP yang lolos challenge** — VPS
(terutama provider/region Indonesia), PC rumah always-on, dll. Kode scraper
sudah direct-scrape; tidak perlu diubah.

## Prasyarat

1. VPS Ubuntu/Debian, akses root/SSH, minimal 1–2 GB RAM.
2. **Uji egress dulu** dari VPS:
   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" https://kusonime.com/page/2/
   ```
   Harus **200**. Kalau 403, IP VPS ini kena challenge — ganti provider/region.
3. Install Docker + compose plugin:
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
4. (Opsional) domain yang di-arahkan ke IP VPS.

## Setup sekali jalan

```bash
cd /opt
git clone https://github.com/kochan4php/kokunime.git
cd kokunime
NEXT_PUBLIC_SITE_URL=https://domainkamu.com bash scripts/setup-vps.sh
```

Script `scripts/setup-vps.sh` akan:
1. **Preflight**: cek `kusonime.com` 200 dari VPS; berhenti kalau tidak.
2. `git pull` / clone.
3. Buat `.env` dari `.env.example`, isi `NEXT_PUBLIC_SITE_URL`, `REDIS_URL=redis://redis:6379`.
4. `docker compose -f docker-compose.vps.yml up -d --build`.
5. Tunggu health, tampilkan `/api/health`.

Override lokasi repo: `APP_DIR=/srv/kokunime bash scripts/setup-vps.sh`.

## File yang dipakai

- `docker-compose.vps.yml` — build image lokal di VPS + Redis (`kokunime-redis`), tanpa GHCR.
  Beda dari `docker-compose.prod.yml` yang menarik image GHCR dari GitHub Actions.
- `Dockerfile` — image produksi standalone (sudah ada).
- `.env` di root repo — secret lokal; **tidak** dikopi ke dalam image (`.dockerignore`).

## Env minimal `.env`

```env
NEXT_PUBLIC_SITE_URL=https://domainkamu.com
REDIS_URL=redis://redis:6379
# opsional: METRICS_TOKEN=... ADMIN_TOKEN=... ERROR_WEBHOOK_URL=...
```

`NEXT_PUBLIC_SITE_URL` **build-time**: kalau berubah, rebuild image (`up -d --build`).

## Update / restart / logs

```bash
cd /opt/kokunime
git pull && docker compose -f docker-compose.vps.yml up -d --build   # update
docker compose -f docker-compose.vps.yml restart kokunime            # restart
docker compose -f docker-compose.vps.yml logs -f kokunime            # logs
docker compose -f docker-compose.vps.yml down                        # stop (data redis tetap di volume)
```

## Verifikasi

```bash
curl -sS http://localhost:3000/api/health    # harus 200 + upstream OK
curl -sS http://localhost:3000/api/ready
curl -sS http://localhost:3000/api/live
```

`/api/health` adalah diagnostik jujur: `upstream_responded_403` /
`cf-mitigated: challenge` = IP VPS ini kena challenge kusonime.

## Deploy alternatif (sudah ada di repo)

GitHub Actions `.github/workflows/deploy.yml` + `docker-compose.prod.yml` +
`scripts/deploy.sh`: build image → push GHCR → SSH deploy → smoke test →
rollback. Butuh repo variables `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_DIR`,
`PRODUCTION_URL`, secret `DEPLOY_SSH_KEY`. Pakai ini kalau mau image dari CI;
tetap syaratnya IP host VPS harus lolos challenge kusonime.

## TLS

Compose mengekspos `3000`. Untuk HTTPS pasang reverse proxy (Caddy/nginx/Traefik)
di depan — tidak wajib untuk uji scraping. **Bukan** Cloudflare.
