# HR DRAGON BALL — ระบบสุ่มของรางวัลด้วยลูกบอลนำโชค

เว็บแอปสำหรับกิจกรรมสุ่มรางวัล: **แอดมินเพิ่มของรางวัลและจำนวน**, **กำหนดจำนวนลูกบอลที่ลอยบนหน้าจอ**, **ผู้เล่นเข้าสู่ระบบด้วย Gmail**, **กดลูกบอลที่ลอยอยู่**, ลูกบอลจะ **หมุนและพลิก** เผยผลรางวัล ของรางวัลถูกตัดออกจากสต็อกทันที และรายชื่อผู้โชคดีจะถูกแสดงแบบเรียลไทม์

- 1 บัญชี Google = 1 สิทธิ์ (บันทึกถาวรในฐานข้อมูล)
- ของรางวัลมีจำนวนจำกัด ความน่าจะเป็นอิงตามจำนวนชิ้นคงเหลือ
- **ถ้าไม่ได้รางวัล ลูกบอลจะแตก** เป็นสองซีกพร้อมเศษกระเด็น
- แอดมินกำหนดจำนวนลูกบอลบนหน้าจอได้ (1–100 ลูก)
- มีโหมดทดลอง (mock login) ไว้ซ้อมก่อนเปิดกิจกรรมจริง
- ฐานข้อมูล SQLite ไฟล์เดียว ไม่ต้องติดตั้งเซิร์ฟเวอร์ฐานข้อมูล
- ธีมลูกบอลมังกรสีส้ม + ดาวสีแดง พร้อมอนิเมชันลอย พลิก และ confetti

---

## เทคโนโลยี

| ส่วน | รายละเอียด |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 |
| ภาษา | TypeScript |
| ฐานข้อมูล | SQLite ผ่าน `node:sqlite` (built-in ของ Node.js ไม่ต้องคอมไพล์ native module) |
| Auth | Google OAuth 2.0 (Authorization Code + PKCE) เซ็นเซสชันด้วย HMAC cookie |
| สไตล์ | CSS ล้วน (ไม่มี Tailwind) |

> ต้องใช้ **Node.js 22.5 ขึ้นไป** (แนะนำ 24 หรือ 26) เพราะใช้ `node:sqlite`

---

## เริ่มใช้งานในเครื่อง

```bash
npm install
npm run dev
```

เปิด http://localhost:3000

- หน้าแอดมิน: http://localhost:3000/admin
- แอดมินเข้าสู่ระบบด้วยบัญชี Google `pongka@kku.ac.th` (กำหนดได้ที่ `ADMIN_EMAILS`) หรือใช้รหัสผ่านสำรอง `admin1234`
- ถ้ายังไม่ตั้งค่า Google OAuth ระบบจะเปิด **โหมดทดลอง** ให้อัตโนมัติ เพื่อให้กดเล่นได้ทันที

### ขั้นตอนเปิดกิจกรรม

1. เข้า `/admin` → เพิ่มชื่อของรางวัลและจำนวน
2. ตั้ง **จำนวนลูกบอลบนหน้าจอ** ที่ต้องการ (ค่าเริ่มต้น 24 ลูก)
3. ตรวจสอบสวิตช์ **เปิดรับการสุ่ม**
4. ส่งลิงก์หน้าแรกให้ผู้เล่น เข้าสู่ระบบด้วย Gmail แล้วกดลูกบอล
5. ติดตามผู้โชคดีในแผงแอดมิน หรือรายชื่อด้านข้างหน้าผู้เล่น

---

## ตั้งค่า Google OAuth (ใช้ Gmail จริง)

1. ไปที่ [Google Cloud Console](https://console.cloud.google.com/) → สร้างโปรเจกต์
2. **APIs & Services → OAuth consent screen** ตั้งค่าให้เรียบร้อย (ถ้าเป็นโหมด Testing อย่าลืมเพิ่มอีเมลผู้ทดสอบใน Test users)
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized JavaScript origins**
     - `http://localhost:3000` (ทดสอบ)
     - `https://your-domain.com` (ใช้งานจริง)
   - **Authorized redirect URIs**
     - `http://localhost:3000/api/auth/google/callback`
     - `https://your-domain.com/api/auth/google/callback`
4. คัดลอก Client ID / Client Secret ใส่ไฟล์ `.env.local`

```bash
copy .env.example .env.local
```

แก้ค่าใน `.env.local`:

```env
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxxxx
APP_URL=http://localhost:3000
AUTH_SECRET=สุ่มสตริงยาว ๆ อย่างน้อย 32 ตัวอักษร
ADMIN_PASSWORD=รหัสผ่านแอดมินที่ต้องการ
```

5. รีสตาร์ต `npm run dev`

> เมื่อตั้งค่า Google ครบแล้ว ปุ่มโหมดทดลองจะถูกปิดอัตโนมัติ (เว้นแต่ตั้ง `ALLOW_DEV_LOGIN=1`)

### ตัวแปรสภาพแวดล้อม

| ตัวแปร | จำเป็น | คำอธิบาย |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | ใช้ Gmail จริง | Client ID จาก Google Cloud |
| `GOOGLE_CLIENT_SECRET` | ใช้ Gmail จริง | Client Secret จาก Google Cloud |
| `APP_URL` | แนะนำ | URL หลักของแอป ใช้สร้าง redirect URI ต้องตรงกับที่ตั้งใน Google Console |
| `AUTH_SECRET` | **ควรตั้ง** | กุญแจเซ็น cookie เซสชัน เปลี่ยนก่อนใช้งานจริง |
| `ADMIN_PASSWORD` | แนะนำ | รหัสผ่านแผงแอดมินสำรอง (ค่าเริ่มต้น `admin1234`) |
| `ADMIN_EMAILS` | แนะนำ | บัญชี Google ที่มีสิทธิ์แอดมิน คั่นด้วย comma (ค่าเริ่มต้น `pongka@kku.ac.th`) |
| `ALLOW_DEV_LOGIN` | ไม่ | `1` = เปิดโหมดทดลองเสมอ, `0` = ปิด |
| `LUCKY_DB_PATH` | ไม่ | กำหนดที่เก็บไฟล์ฐานข้อมูลเอง (ค่าเริ่มต้น `./data/lucky.db`) |

---

## กติกาและความยุติธรรมของการสุ่ม

- ผู้เล่น 1 บัญชี Google (`sub`) สุ่มได้ 1 ครั้ง ตลอดกิจกรรม — บังคับด้วย `UNIQUE` ที่ตาราง `draws`
- ตอนกดลูกบอล ระบบจะ:
  1. เปิด transaction แบบ `BEGIN IMMEDIATE` เพื่อกันการกดพร้อมกันแล้วตัดสต็อกซ้ำ
  2. ตรวจว่าผู้เล่นยังไม่เคยสุ่ม (ถ้าเคย จะคืนผลเดิม ไม่กินสิทธิ์ซ้ำ)
  3. สร้าง "ตั๋ว" ตามจำนวนชิ้นคงเหลือของแต่ละรางวัล แล้วสุ่มด้วย `crypto.randomInt`
  4. ลดจำนวนคงเหลือ 1 ชิ้น และบันทึกผลในรายการเดียว
- ถ้าของรางวัลหมดสต็อกแล้ว ผู้เล่นที่ยังไม่สุ่มจะได้รับผล "ไม่ได้รับรางวัล" และลูกบอลจะแตก
- แอดมินสามารถ **คืนสิทธิ์** ผู้เล่นได้ (ลบผลสุ่ม + คืนของเข้าสต็อก)

> หมายเหตุ: ถ้าต้องการให้ทุกคนมีโอกาสเท่ากันต่อ "ประเภท" รางวัล โดยไม่ถ่วงตามจำนวนชิ้น สามารถปรับฟังก์ชัน `performDraw` ใน `src/lib/game.ts` ได้

---

## แผงแอดมิน

- เพิ่ม / แก้ไข / ลบ ของรางวัลและจำนวน
- ปรับจำนวนคงเหลือทีละชิ้น (+1 / −1)
- **กำหนดจำนวนลูกบอลที่ลอยบนหน้าจอผู้เล่น** (1–100 ลูก) มีผลทันทีกับผู้เล่นทุกคน
- เปิด–ปิดรับการสุ่ม (ผู้เล่นจะกดลูกบอลไม่ได้ขณะปิด)
- ดูรายชื่อผู้ใช้สิทธิ์ทั้งหมด พร้อมอีเมลและรางวัลที่ได้รับ
- ค้นหาผู้เล่น และ **คืนสิทธิ์** รายคน
- รีเซ็ตผลและคืนสต็อก หรือล้างกิจกรรมทั้งหมด
- สถิติ: ของรางวัลคงเหลือ, ผู้ใช้สิทธิ์, ผู้ได้รับรางวัล, ประเภทของรางวัล

ข้อมูลทั้งหมดเก็บที่ `./data/lucky.db` (โฟลเดอร์นี้ถูก ignore ใน git)

### เริ่มกิจกรรมรอบใหม่

ใช้ปุ่ม **รีเซ็ตผลและคืนสต็อก** (ล้างผลสุ่มทั้งหมด ให้ทุกคนมีสิทธิ์ใหม่) หรือ **ล้างกิจกรรมทั้งหมด** (ลบทั้งผลและของรางวัล)

ถ้าต้องการล้างทุกอย่างรวมถึงบัญชีผู้เล่น ให้หยุดเซิร์ฟเวอร์แล้วลบไฟล์ `data/lucky.db`

---

## Deploy

แอปนี้ต้องมี **ดิสก์ถาวร** สำหรับไฟล์ SQLite จึงไม่เหมาะกับ Vercel/serverless ที่ filesystem ชั่วคราว

แนะนำ:

```bash
npm ci
npm run build
npm start   # default port 3000
```

### ใช้ Docker บน VPS (แนะนำ)

มี `Dockerfile` + `docker-compose.yml` + `Caddyfile` ให้แล้ว — แค่รันได้ 2 คำสั่ง:

```bash
docker compose up -d --build
```

- แก้ค่าใน `docker-compose.yml` (APP_URL, AUTH_SECRET, ADMIN_PASSWORD, ADMIN_EMAILS)
- volume `lucky-data` จะเก็บไฟล์ SQLite (`/app/data/lucky.db`) ที่หายไปทุก container restart
- มี Caddy ให้รันอัตโนมัติ: ตั้ง `APP_DOMAIN` (เช่น `game.example.com`) และ `ACME_EMAIL` ใน env ของ compose/Caddyfile

คำสั่ง deploy บน VPS:

```bash
git clone https://github.com/DinoEater-TH/HR-Luckky.git
cd HR-Luckky
cp .env.example .env          # แล้วใส่ค่าจริง (APP_DOMAIN, AUTH_SECRET, ...)
docker compose up -d --build
```

- ตั้ง DNS `A` record ของ domain ไปยัง IP ของ VPS
- ตั้ง `APP_URL=https://your-domain.com` และเพิ่ม redirect URI ใน Google Console
- ตั้ง `AUTH_SECRET` และ `ADMIN_PASSWORD` ที่แข็งแรง
- reverse proxy + HTTPS ผ่าน Caddy (`https://your-domain.com` → app อัตโนมัติ)
- สำรองข้อมูลด้วยการ copy `data/lucky.db` (ควรหยุดเขียนระหว่าง backup หรือใช้ `sqlite3 .backup`)

### ใช้ GitHub Actions ยกระดับไปยัง VPS (แบบอัตโนมัติ)

มี workflow ใน `.github/workflows/deploy.yml` ให้แล้ว — เมื่อ push commit ขึ้น branch `main` (หรือกด **Run workflow** ใน GitHub Actions) ระบบจะ:

1. Build Docker image บน GitHub runner
2. SSH เชื่อมต่อไปยังเครื่อง VPS (`secrets.VPS_HOST`, `secrets.VPS_USER`, `secrets.VPS_SSH_KEY`)
3. บน VPS: `git pull origin main` → `docker compose up -d --build` → cleanup image เก่า

ตั้งค่า secrets ใน GitHub repo (`Settings → Secrets and variables → Actions`):

- `VPS_HOST` — IP address ของ VPS
- `VPS_USER` — username สำหรับ SSH (เช่น `ubuntu`)
- `VPS_SSH_KEY` — private SSH key (private key เต็ม) สำหรับ SSH

หลัง deploy เสร็จ ระบบจะรันอัตโนมัติบน VPS เหมือนกับรันบนเครื่องตัวเอง (ใช้ Docker + Caddy + HTTPS)

---

## โครงสร้างโปรเจกต์

```
src/
├─ app/
│  ├─ page.tsx                 # หน้าผู้เล่น (ล็อกอิน / ลูกบอล / ผลสุ่ม / ผู้โชคดี)
│  ├─ admin/page.tsx           # แผงควบคุมแอดมิน
│  ├─ globals.css              # ธีมและอนิเมชันทั้งหมด
│  └─ api/
│     ├─ me/                   # สถานะผู้เล่น + ของรางวัลคงเหลือ + จำนวนลูกบอล
│     ├─ draw/                 # สุ่มรางวัล (1 ครั้ง/คน)
│     ├─ winners/              # รายชื่อผู้โชคดี (อีเมลถูก mask)
│     ├─ auth/google/...       # Google OAuth start/callback
│     ├─ auth/dev/             # โหมดทดลอง
│     ├─ auth/logout/
│     └─ admin/...             # login, state, prizes, settings, draws, reset
├─ components/icons.tsx
└─ lib/
   ├─ db.ts                    # SQLite schema + connection
   ├─ game.ts                  # ตรรกะสุ่ม/สต็อก/สถิติ/จำนวนลูกบอล
   ├─ session.ts               # HMAC cookie session
   ├─ http.ts                  # error handling / auth guard / CSRF
   ├─ env.ts
   └─ types.ts
```

---

## ความปลอดภัยที่ใส่ไว้

- เซสชันผู้เล่นและแอดมินแยกกัน คนละ cookie แบบ `HttpOnly`, `SameSite=Lax`, เซ็นด้วย HMAC-SHA256
- แอดมินเข้าได้เฉพาะบัญชี Google ที่อยู่ใน `ADMIN_EMAILS` หรือใช้รหัสผ่านสำรอง
- Google OAuth ใช้ `state` + PKCE (S256)
- ตรวจ `Origin` สำหรับคำขอที่เปลี่ยนข้อมูล (POST/PATCH/DELETE)
- จำกัดจำนวนครั้งการเดารหัสผ่านแอดมิน (10 ครั้ง / 10 นาที ต่อ IP)
- ไม่ส่งอีเมลเต็มของผู้เล่นคนอื่นออกไปฝั่ง client (mask เป็น `som***@gmail.com`)
- Security headers: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`

ก่อนใช้งานจริงอย่าลืม:

- เปลี่ยน `AUTH_SECRET` และ `ADMIN_PASSWORD`
- ปิดโหมดทดลอง (`ALLOW_DEV_LOGIN=0`) หรือตั้งค่า Google OAuth ให้ครบ
- เปิด HTTPS และตั้ง `APP_URL` ให้ตรง
