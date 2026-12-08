# Profit Tracker — API Spec (Transaksi & Ulasan)

- **Base URL (local):** `http://localhost:43123`
- **Format:** JSON (`Content-Type: application/json`)
- **CORS:** semua endpoint mengizinkan `*` (GET, POST, PUT, PATCH, DELETE, OPTIONS). `OPTIONS` mengembalikan `204`.
- **Versi OpenAPI:** lihat [openapi.yaml](./openapi.yaml) (bisa di-import ke Postman / Swagger).
- **Postman:** [profit-tracker-transactions.postman_collection.json](./profit-tracker-transactions.postman_collection.json)

## Daftar Endpoint

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/transactions` | List transaksi |
| POST | `/api/transactions` | Buat transaksi |
| GET | `/api/transactions/:id` | Detail transaksi |
| PATCH / PUT | `/api/transactions/:id` | Update transaksi (partial) |
| PATCH / POST | `/api/transactions/:id/status` | Update status transaksi |
| DELETE | `/api/transactions/:id` | Hapus transaksi |
| GET | `/api/reviews` | List ulasan |
| POST | `/api/reviews` | Insert ulasan (single / bulk) |
| GET | `/api/reviews/:id` | Detail ulasan |
| DELETE | `/api/reviews/:id` | Hapus ulasan |

---

## 1. Autentikasi & Target Akun

### 1.1 API Key (wajib untuk web eksternal)
Kirim salah satu:
- `x-api-key: <TRANSACTIONS_API_KEY>`
- `Authorization: Bearer <TRANSACTIONS_API_KEY>`

Nilai key ada di `.env` (`TRANSACTIONS_API_KEY`). Tanpa key (dan tanpa session login web) → `401`.

### 1.2 Target akun (`accountEmail`)
Sebelum operasi apa pun, API memverifikasi akun target di database, lalu **semua data dibaca/ditulis hanya untuk akun itu**. Urutan prioritas:

| Prioritas | Sumber |
|---|---|
| 1 | Header `x-user-id`, query `userId`, body `userId`, env `TRANSACTIONS_API_USER_ID` |
| 2 | Header `x-user-email`, query `accountEmail` / `userEmail`, body `accountEmail` / `userEmail`, env `TRANSACTIONS_API_USER_EMAIL` (saat ini `andresihom@gmail.com`) |
| 3 | Fallback: user pertama di tabel `User` |

> Body hanya dibaca pada request non-GET. Untuk `GET` dan `DELETE` gunakan **query param** (`?accountEmail=...`) atau header `x-user-email`.

### 1.3 Session cookie
Jika tidak ada API key tetapi browser sedang login (NextAuth), request memakai akun yang login.

---

## 2. Format Respons Umum

**Sukses**
```json
{ "ok": true, "data": { } }
```

**Gagal**
```json
{ "ok": false, "error": "Pesan error", "issues": [ /* opsional, detail validasi Zod */ ] }
```

| Status | Arti |
|---|---|
| 200 | Berhasil (GET / PATCH / PUT / DELETE) |
| 201 | Berhasil dibuat (POST) |
| 400 | Body JSON tidak valid / validasi gagal |
| 401 | API key tidak valid / tidak ada |
| 404 | Akun target, transaksi, atau ulasan tidak ditemukan |

---

## 3. Transaksi

### 3.1 Objek `Transaction`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | |
| `date` | string (ISO) | Tanggal transaksi (UTC 00:00) |
| `orderTime` | string \| null | `HH:mm` (WIB) |
| `orderCode` | string \| null | mis. `KK-2612-J2BM` |
| `status` | `"BELUM_SELESAI"` \| `"SELESAI"` | |
| `brand` | string \| null | |
| `outlet` | string \| null | |
| `customerName` | string \| null | |
| `whatsapp` | string \| null | |
| `description` | string | Nama item / transaksi |
| `itemCount` | integer \| null | Jumlah item/cup |
| `salesAmount` | number | Penjualan (Rp) |
| `capitalAmount` | number | Modal (Rp) |
| `profitAmount` | number | **Otomatis** = sales − capital |
| `note` | string \| null | |
| `completedAt` | string (ISO) \| null | Terisi saat `SELESAI` |
| `createdAt` / `updatedAt` | string (ISO) | |

### 3.2 `GET /api/transactions`

Query:

| Param | Tipe | Default | Keterangan |
|---|---|---|---|
| `page` | int | 1 | |
| `pageSize` | int | 20 | maks 100 |
| `status` | `BELUM_SELESAI` \| `SELESAI` | semua | |
| `q` | string | – | Cari di nama pelanggan, WA, kode, outlet, brand, deskripsi (case-insensitive) |
| `startDate` | `YYYY-MM-DD` | – | Tanggal transaksi mulai (inklusif) |
| `endDate` | `YYYY-MM-DD` | – | Tanggal transaksi akhir (inklusif) |
| `period` | `current_month` | – | Shortcut: bulan berjalan (tanggal 1 s/d akhir bulan, zona WIB). `startDate`/`endDate` yang dikirim akan menimpa nilainya |
| `accountEmail` | string | env | Lihat 1.2 |

Filter tanggal memakai field `date` transaksi. Format salah → `400`; `startDate` > `endDate` → `400`. Filter tanggal juga memengaruhi `total` dan `counts`.

Contoh bulan berjalan: `GET /api/transactions?period=current_month` — saat tanggal 1 bulan baru, hasil otomatis hanya transaksi bulan baru itu. Contoh rentang manual: `?startDate=2026-12-01&endDate=2026-12-31`.

Respons `200`:
```json
{
  "ok": true,
  "data": {
    "items": [ { "...Transaction" } ],
    "page": 1,
    "pageSize": 20,
    "total": 1,
    "pageCount": 1,
    "counts": { "all": 1, "pending": 1, "done": 0 }
  }
}
```
Diurutkan `date` desc lalu `createdAt` desc. `counts` mengikuti filter `q` tetapi tidak mengikuti filter `status`.

### 3.3 `POST /api/transactions`

Body:

| Field | Wajib | Default | Aturan |
|---|---|---|---|
| `description` | ✅ | – | 1–200 karakter |
| `salesAmount` | ✅ | – | angka ≥ 0 |
| `capitalAmount` | – | `0` | angka ≥ 0 |
| `date` | – | hari ini (WIB) | `YYYY-MM-DD` |
| `orderTime` | – | jam sekarang (WIB) | `HH:mm` |
| `orderCode` | – | – | maks 60 |
| `status` | – | `BELUM_SELESAI` | `BELUM_SELESAI` / `SELESAI` |
| `brand` | – | – | maks 100 |
| `outlet` | – | – | maks 120 |
| `customerName` | – | – | maks 100 |
| `whatsapp` | – | – | maks 30 |
| `itemCount` | – | – | integer 1–100000 |
| `note` | – | – | maks 1000 |
| `accountEmail` | – | env | Lihat 1.2 |

Contoh:
```json
{
  "accountEmail": "andresihom@gmail.com",
  "date": "2026-12-07",
  "orderTime": "14:06",
  "orderCode": "KK-2612-J2BM",
  "status": "BELUM_SELESAI",
  "brand": "Kopi Kenangan",
  "outlet": "Ruko Harapan Indah",
  "customerName": "Titan",
  "whatsapp": "082120292352",
  "description": "Kopi Kenangan Mantan x3 (Regular)",
  "itemCount": 3,
  "salesAmount": 39000,
  "capitalAmount": 20000,
  "note": "Pesanan dari web lain"
}
```
Respons `201`: `{ "ok": true, "data": { "...Transaction" } }`
Jika `status` = `SELESAI`, `completedAt` langsung diisi.

### 3.4 `GET /api/transactions/:id`
`:id` = UUID **atau** `orderCode`. Respons `200` `{ ok, data }`, atau `404`.

### 3.5 `PATCH | PUT /api/transactions/:id`
`:id` = UUID atau `orderCode`. Kirim **hanya field yang ingin diubah** (field lain tetap). `profitAmount` dihitung ulang; `completedAt` mengikuti status (diisi jika `SELESAI` dan belum ada, di-reset `null` jika `BELUM_SELESAI`).

```json
{ "accountEmail": "andresihom@gmail.com", "itemCount": 4, "salesAmount": 52000, "capitalAmount": 26000 }
```
Respons `200` `{ ok, data }`, `400` jika validasi gagal, `404` jika tidak ditemukan.

### 3.6 `PATCH | POST /api/transactions/:id/status`
`:id` = UUID atau `orderCode`.

| Body | Efek |
|---|---|
| `{ "status": "SELESAI" }` | Set selesai; `completedAt` = sekarang (jika belum ada) |
| `{ "status": "BELUM_SELESAI" }` | Set belum selesai; `completedAt` = `null` |
| `{}` / kosong | **Toggle** status saat ini |

Respons `200` `{ ok, data }`; `400` `Status harus 'BELUM_SELESAI' atau 'SELESAI'.` jika nilai salah.

### 3.7 `DELETE /api/transactions/:id`
`:id` = UUID atau `orderCode`. Respons `200`: `{ "ok": true, "id": "<uuid>" }`, atau `404`.

---

## 4. Ulasan (Review)

### 4.1 Objek `Review`

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | |
| `customerName` | string | |
| `maskedPhone` | string | mis. `0821••••352` |
| `brand` | string | mis. `kopken` |
| `orderCode` | string \| null | |
| `rating` | integer | 1–5 |
| `tags` | string[] | |
| `comment` | string | |
| `createdAt` / `updatedAt` | string (ISO) | |

### 4.2 `GET /api/reviews`

| Param | Tipe | Default | Keterangan |
|---|---|---|---|
| `page` | int | 1 | |
| `pageSize` | int | 20 | maks 100 |
| `brand` | string | semua | Cocok persis, tidak peka huruf besar/kecil |
| `rating` | 1–5 | semua | |
| `q` | string | – | Cari di nama, telepon, kode pesanan, brand, komentar |
| `accountEmail` | string | env | Lihat 1.2 |

Respons `200`:
```json
{
  "ok": true,
  "data": {
    "items": [ { "...Review" } ],
    "page": 1,
    "pageSize": 20,
    "total": 18,
    "pageCount": 1,
    "averageRating": 5,
    "brands": [ { "brand": "kopken", "count": 13 } ]
  }
}
```
`averageRating` dan `brands` dihitung dari **seluruh** ulasan akun (tidak terpengaruh filter). Urutan: `createdAt` desc.

### 4.3 `POST /api/reviews` — insert single

| Field | Wajib | Aturan |
|---|---|---|
| `customerName` | ✅ | 1–100 |
| `maskedPhone` | ✅ | 1–30 |
| `brand` | ✅ | 1–80 |
| `rating` | ✅ | integer 1–5 |
| `comment` | ✅ | 1–2000 |
| `tags` | – | array string (maks 20, tiap tag maks 50), default `[]` |
| `orderCode` | – | maks 60 |
| `id` | – | UUID. Jika dikirim → **upsert** (buat atau perbarui ulasan dengan id tersebut) |
| `createdAt` | – | ISO 8601 (mis. `2026-12-07T09:47:17.904Z`); dipakai saat data dibuat (untuk import histori) |
| `accountEmail` | – | Lihat 1.2 |

```json
{
  "accountEmail": "andresihom@gmail.com",
  "customerName": "Titan",
  "maskedPhone": "0821••••352",
  "brand": "kopken",
  "orderCode": "KK-2612-J2BM",
  "rating": 5,
  "tags": ["Harga Hemat", "Respon Cepat"],
  "comment": "manteppp banget"
}
```
Respons `201`: `{ "ok": true, "data": { "...Review" } }`

### 4.4 `POST /api/reviews` — bulk insert
Kirim `reviews` (1–200 item, tiap item sama dengan single di atas). Dijalankan dalam satu transaksi database (semua berhasil atau semua gagal). Format array `reviews` dari data lama Anda bisa langsung dipakai.

```json
{
  "accountEmail": "andresihom@gmail.com",
  "reviews": [
    {
      "id": "573c51a2-4395-46d0-ad43-7f6396c375ec",
      "customerName": "neca",
      "maskedPhone": "0851••••708",
      "brand": "kopken",
      "rating": 5,
      "tags": ["Menu Lengkap", "Tampilan Rapi"],
      "comment": "beeesssttt bgttt",
      "createdAt": "2026-12-07T09:47:17.904Z"
    }
  ]
}
```
Respons `201`: `{ "ok": true, "count": 1, "data": [ { "...Review" } ] }`

### 4.5 `GET /api/reviews/:id`
`:id` = UUID. Respons `200` `{ ok, data }`, atau `404`.

### 4.6 `DELETE /api/reviews/:id`
Respons `200`: `{ "ok": true, "id": "<uuid>" }`, atau `404`.

---

## 5. Contoh cURL

```bash
BASE=http://localhost:43123
KEY=<TRANSACTIONS_API_KEY>

# Buat transaksi
curl -X POST $BASE/api/transactions \
  -H "x-api-key: $KEY" -H "Content-Type: application/json" \
  -d '{"accountEmail":"andresihom@gmail.com","description":"Kopi x3","salesAmount":39000,"capitalAmount":20000,"orderCode":"KK-2612-J2BM"}'

# Tandai selesai (pakai orderCode)
curl -X PATCH "$BASE/api/transactions/KK-2612-J2BM/status" \
  -H "x-api-key: $KEY" -H "Content-Type: application/json" \
  -d '{"accountEmail":"andresihom@gmail.com","status":"SELESAI"}'

# List ulasan brand kopken
curl "$BASE/api/reviews?accountEmail=andresihom@gmail.com&brand=kopken" -H "x-api-key: $KEY"

# Hapus transaksi
curl -X DELETE "$BASE/api/transactions/KK-2612-J2BM?accountEmail=andresihom@gmail.com" -H "x-api-key: $KEY"
```
