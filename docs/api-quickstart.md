# 🚀 API Quickstart

Base URL: `https://<host>` (spesifikasi mesin: `/api/openapi.json`).

Semua respons JSON kecuali disebut lain. Error memakai RFC 9457
(`application/problem+json`):

```json
{
  "type": "https://httpstatuses.io/429",
  "title": "Too Many Requests",
  "status": 429,
  "detail": "Too many requests. Please slow down.",
  "error": "Too many requests. Please slow down.",
  "requestId": "…"
}
```

Rate limit: header `X-RateLimit-Limit` / `X-RateLimit-Remaining` /
`X-RateLimit-Reset` di setiap respons; saat circuit upstream terbuka limit
otomatis mengetat (data stale tetap disajikan).

## 1. Cari anime

```bash
curl "https://<host>/api/search?q=naruto"
curl "https://<host>/api/suggest?q=nar"   # autocomplete, butuh ≥2 karakter
```

`suggest` menjawab daftar kosong saat indeks lokal belum siap — perlakukan
sebagai "tidak ada saran", bukan error.

## 2. Detail, episode, link download

```bash
curl "https://<host>/api/anime/one-piece"
curl "https://<host>/api/anime/one-piece/episodes"
curl "https://<host>/api/anime/one-piece/download"
```

## 3. Jelajah katalog

```bash
curl "https://<host>/api/genres"
curl "https://<host>/api/genres/action"
curl "https://<host>/api/seasons"
curl "https://<host>/api/seasons/fall-2025"
curl "https://<host>/api/random"
curl "https://<host>/api/trending"
```

## 4. Bulk

`GET /api/anime/bulk?slugs=one-piece,naruto` adalah bentuk yang disarankan
(cacheable + conditional GET). `POST /api/anime/bulk` masih hidup sampai
16 Apr 2027 dan membalas header `Deprecation`/`Sunset`.

## 5. Laporan data

Kirim laporan tanpa URL bebas. `kind`: `dead_link`, `missing_episode`, atau
`metadata`; `note` opsional (maks. 300 karakter, tanpa tautan). Endpoint
memakai rate limit + honeypot dan menyimpan ke antrean Redis; tanpa Redis
jawabannya `503` (bukan sukses palsu).

```bash
curl -X POST "https://<host>/api/report" \
  -H "content-type: application/json" \
  -d '{"slug":"one-piece","kind":"dead_link","note":"server 720p tidak bisa dibuka"}'
```

## 6. Endpoint ops (tanpa auth)

| Endpoint | Isi |
| --- | --- |
| `/api/live` | Liveness ringan (container kesehatan). |
| `/api/ready` | Kesiapan + dependensi (Redis/upstream) ringkas. |
| `/api/health` | Health upstream + circuit + metrik scraper. |
| `/api/badge.svg` | Badge kesehatan untuk README. |

Endpoint admin (`/api/admin/revalidate`, `/api/admin/reports`) butuh
`Authorization: Bearer <ADMIN_TOKEN|METRICS_TOKEN>`; tanpa token terkonfigurasi
mereka membalas 404.

## Etika pemakaian

Cache respons di sisi Anda (`Cache-Control` sudah informatif), jangan polling
di bawah interval rate limit, dan sertakan `User-Agent` yang jelas untuk bot.
