# UI/UX Motion + Unslop Plan (Pringmoni)

> Rencana perapihan UI lanjutan agar tampilan lebih rapi, konsisten, dan tidak "AI slop",
> plus strategi animasi terkontrol dengan **GSAP** dan **Anime.js**.
> Dokumen ini adalah **plan saja** (belum implementasi UI/animasi).

## 0. Status Persiapan

- [x] Skill `ui-ux-pro-max` terpasang **project-level**: `.opencode/skill/ui-ux-pro-max/` (sumber: `nextlevelbuilder/ui-ux-pro-max-skill`).
- [x] Dependensi animasi terpasang: `gsap@^3.15.1`, `animejs@^5.0.1` (`package.json` + lockfile ter-update).
- [x] Palet/identitas visual: **pakai token yang sudah ada** (`.opencode/DESIGN.md`, `src/app/globals.css`); tidak ada rebrand palet.

## 1. Konteks & Guardrails

- Brand/acuan visual tetap mengikuti `.opencode/DESIGN.md` (hijau Pringmoni `primary`, Plus Jakarta Sans, shadcn/ui, token semantic). 
- `ui-ux-pro-max` dipakai sebagai **audit lens** (hierarki, spacing, a11y, konsistensi, motion), **bukan** untuk rebrand warna/font yang bertabrakan dengan DESIGN.md.
  - Contoh: hasil design-system generator menyarankan palet merah/gold "restaurant" generik — ini **diabaikan** karena konflik dengan identitas Pringmoni yang sudah ditetapkan.
- Jangan merusak perilaku bisnis/realtime/payment flow; perubahan fokus pada presentasi + micro-interaction.
- Animasi wajib menghormati `prefers-reduced-motion` dan tidak mengganggu readability/performance.
- Tetap pakai komponen shadcn existing (`src/components/ui/*`); jangan bikin komponen paralel.

## 2. Temuan Audit (basis rencana)

### 2.1 AI-slop / inkonsistensi visual
- **Dialog/overlay dekoratif berlebihan (dashboard reservasi)**: `src/app/dashboard/reservasi/page.tsx` memakai `bg-gradient-to-br`, `shadow-2xl`, header gradient warna-warni per dialog/toast; terasa templated dan tidak selaras dengan halaman dashboard lain yang clean (`Card` + ring/border).
- **Blur/shadow dekoratif berulang di halaman publik**: sticky header `bg-background/95 backdrop-blur` + floating bar `shadow-lg/backdrop-blur` di `src/app/(customer)/[tokenMeja]/*`, `src/app/reservasi/[kodeAkses]/*` (pola umum AI slop; perlu diputuskan mana yang fungsional, mana dekoratif).
- **Login generik**: `src/app/(auth)/login/page.tsx` hanya card polos di `bg-slate-50` tanpa konteks brand (nama resto/value prop/layout), copy minim; fungsional tapi terasa default template.
- **Inkonsistensi elevasi/radius**: campur `shadow-2xl`, `shadow-lg`, `ring-1 ring-foreground/10`; perlu satu bahasa elevasi (prioritas ring/border halus ala dashboard, shadow hanya untuk floating nyata).
- **Hardcode warna sisa / pass mekanis**: Fase 3 sudah tokenisasi besar, tapi `dashboard/reservasi/page.tsx` dan sebagian kasir masih perlu review manual (kelas duplikat/kontras/semantic state) agar tidak sekadar ganti string warna.
- **Empty/loading state**: beberapa state masih polos; skeleton/loading inline masih ada di page client-fetch (kasir/reservasi) berdampingan dengan `loading.tsx`.

### 2.2 Motion saat ini
- Hanya `animate-spin` (Loader2) dan util `animate-in fade-in/slide-in-*` (tw-animate) di beberapa tempat; tidak ada choreography, tidak ada page/section reveal yang konsisten, tidak ada transisi list/filter/tab yang halus.
- Belum ada fondasi motion yang terpusat (token durasi/easing, helper reduce-motion, wrapper).

### 2.3 Aksesibilitas / UX kecil (perlu dirapikan saat sentuh file)
- Pastikan kontras teks di atas surface tinted (gradient/header) tetap aman; idealnya hindari tinted surface.
- Touch target & focus-visible sudah banyak dibantu shadcn, tapi perlu cek CTA icon-only/floating bar.
- Status tidak boleh hanya warna (sudah banyak pakai label Badge; pertahankan).

## 3. Strategi Motion (GSAP + Anime.js)

Tujuan: motion **bermakna, halus, singkat** (150–400ms untuk micro), bukan dekorasi.

### 3.1 Pembagian peran
- **GSAP (`gsap` + `@gsap/react` opsional)**
  - Orkestrasi timeline (stagger reveal section/card/list), page-mount sequence, transisi layout kompleks.
  - Scroll-trigger ringan bila dibutuhkan (landing/marketing sections saja) — default tidak dipakai di dashboard padat.
  - Counter/number tween untuk KPI (dipakai hemat).
- **Anime.js (`animejs`)**
  - Micro-interaction kecil & terisolasi: button press feedback, icon toggle, badge/pop kecil, success check, filter chip feedback.
  - Animasi SVG/attribute sederhana bila perlu.
- **CSS/Tailwind (tetap dipakai)**
  - Hover/focus/transition warna-opacity sederhana (`transition-*` 150–200ms) tetap CSS; jangan pakai JS untuk hal yang CSS sudah cukup.

Aturan: satu interaksi = satu engine; jangan campur GSAP+Anime.js pada elemen yang sama.

### 3.2 Fondasi teknis (fase implementasi)
- Tambah `src/lib/motion.ts` (token): `DURATION` (fast 150, base 220, enter 320, exit 200), `EASE` (out/emphasis), helper `prefersReducedMotion()`.
- Tambah `src/components/motion/`:
  - `reveal.tsx` (client) — wrapper fade+translateY masuk viewport/mount (GSAP) dengan fallback CSS/no-op saat reduced-motion.
  - `stagger-group.tsx` — stagger children untuk grid/list/card.
  - `count-up.tsx` — angka KPI (GSAP) untuk dashboard.
  - `motion-presence.tsx` (opsional) — helper mount/unmount sederhana; atau pakai CSS + state.
- Semua wrapper: `"use client"`, no-op saat `prefers-reduced-motion: reduce`, cleanup timeline on unmount.

### 3.3 Performance & a11y
- Hanya animate `opacity` dan `transform` (hindari width/height/top/left).
- Durasi pendek, easing keluar-masuk natural; tanpa bounce berlebihan.
- `prefers-reduced-motion`: matikan translate/stagger/parallax, sisakan opacity instan atau tanpa animasi.
- Jangan lazy-load library motion di atas-the-fold critical path; import terarah per komponen client.

## 4. Rencana Eksekusi (bertahap)

### Fase A — Fondasi (dependensi + token motion) ✅
1. [x] Install `gsap` + `animejs` (selesai; `package.json`/lockfile ter-update).
2. [x] `src/lib/motion.ts` (token durasi/easing/stagger + `prefersReducedMotion()`).
3. [x] Wrapper: `src/components/motion/reveal.tsx`, `stagger-group.tsx`, `count-up.tsx` (GSAP, cleanup context, no-op saat reduced-motion).
4. [x] Contoh pemakaian: `src/components/dashboard/StatGrid.tsx` (stagger) + `src/components/dashboard/StatCard.tsx` (count-up KPI).
5. [x] Verifikasi: `npx tsc --noEmit` lulus; `npm run lint -- --quiet` 0 error (warning pre-existing file lain).

### Fase B — Unslop pass (konsistensi visual, tanpa ubah flow) ✅
Target prioritas (AI-slop paling terlihat):
1. [x] `src/app/dashboard/reservasi/page.tsx` — gradient/shadow-2xl dekoratif dialog/toast/header dibersihkan; hardcode merah/biru utama dinetralkan ke token; kontras status DP dirapikan (`bg-primary/50/10` rusak → `border-primary/20 bg-primary/10`, sisa emerald → primary/foreground).
2. [x] `src/app/dashboard/kasir/page.tsx` + `pesanan-baru/*` — tombol destructive/token dinetralkan; card kasir pakai ring/border halus; `pesanan-baru/[id]` dinetralkan (border/amber); kembalian & status bayar (sukses/lunas) → token `primary`.
3. [x] `src/app/(auth)/login/page.tsx` — layout branded Pringmoni (token), hierarchy form jelas, `Reveal` halus; flow login/takeover tetap.
4. [x] Halaman customer/reservasi publik (`(customer)/[tokenMeja]/*`, `reservasi/[kodeAkses]/*`) — backdrop-blur/shadow dekoratif berlebihan dikurangi; palet emerald publik dinetralkan ke token `primary`/`card`; glow `shadow-emerald-600/*` dihapus. Smoke visual mobile masuk Fase D.
5. [x] `loading.tsx` vs skeleton inline — diputuskan: `loading.tsx` untuk route-level load; skeleton inline tetap untuk page client-fetch/refetch (kasir/reservasi) asal memakai pola skeleton yang sama (bukan spinner polos ganda). Jangan render full-page skeleton inline bersamaan dengan konten stabil tanpa alasan.

### Fase C — Motion pass (bertahap, terukur) ✅
1. [x] **Dashboard shell/content**: stagger kartu statistik + count-up KPI (GSAP) di `StatGrid/StatCard`; chart dibungkus `Reveal`.
2. [x] **List/grid**: stagger mount untuk grid kartu reservasi, grid "Belum Bayar" kasir, dan grid pesanan (GSAP, reduced-motion no-op). Menu = table terpaginasi & pesanan/[id] = detail → sengaja **tidak** di-stagger (distracting/tidak relevan).
3. [x] **Dialog/sheet/toast**: notice reservasi, ikon sukses kasir, dan toast customer pakai `PopIn` (Anime.js); dialog lain tetap bawaan shadcn/tw-animate.
4. [x] **Micro-interaction**: `PopIn` (Anime.js) kini punya `fade` opsional; dipakai untuk angka qty customer (pop tiap berubah) + feedback tekan (`active:scale`, `focus-visible:ring`) di tombol qty/varian/tambah.
5. [x] **KPI/count**: count-up angka di kartu statistik dashboard.

### Fase D — QA & hardening (parsial — smoke visual manual)
- [x] `npm run lint -- --quiet` 0 error (warning pre-existing repo).
- [x] `npx tsc --noEmit` lulus.
- [x] `npm run graph:update` dijalankan setelah perubahan kode.
- [x] QA statis: `prefers-reduced-motion` di-handle wrapper; `focus-visible:ring` ditambah pada kontrol qty/varian; warna di file tersentuh sudah token (tak ada emerald/bg-white/text-white sisa di halaman publik reservasi).
- [ ] Smoke visual 375/768/1024/1440 + dark mode/kontras/focus (butuh dev server dijalankan user).

### Fase C — Motion pass (bertahap, terukur)
1. **Dashboard shell/content**: reveal halus header + cards KPI (GSAP stagger) di `DashboardPage`/halaman dashboard utama.
2. **List/grid**: stagger ringan saat mount/filter untuk kartu menu/pesanan/reservasi (GSAP atau CSS stagger; pilih satu).
3. **Dialog/sheet/toast**: selaraskan enter/exit (pakai animasi bawaan shadcn/tw-animate yang sudah ada dulu; tambah GSAP hanya jika perlu kontrol sequence).
4. **Micro-interaction**: feedback klik/toggle/qty/add-to-cart (Anime.js/CSS) — cepat, tanpa delay aksi.
5. **KPI/count**: count-up angka di kartu statistik dashboard (GSAP), hanya saat visible.

### Fase D — QA & hardening
- Cek `prefers-reduced-motion` (manual + code path).
- Cek 375/768/1024/1440, dark mode (jika aktif), overflow/mobile nav.
- Cek kontras/focus-visible pada elemen yang diubah.
- `npm run lint -- --quiet` + `npx tsc --noEmit` (dan `next build` hanya bila dev server mati & diminta).
- Update `.opencode/PROGRESS.md` + `npm run graph:update` setelah perubahan kode.

## 5. Peta File (perkiraan)

- Fondasi motion: `package.json` (deps), `src/lib/motion.ts`, `src/components/motion/*`
- Dashboard: `src/app/dashboard/page.tsx`, `src/app/dashboard/reservasi/page.tsx`, `src/app/dashboard/kasir/page.tsx`, `src/app/dashboard/kasir/pesanan-baru/page.tsx`, `src/app/dashboard/menu/page.tsx`
- Auth/public: `src/app/(auth)/login/page.tsx`, `src/app/(customer)/[tokenMeja]/page.tsx` (+ checkout/pembayaran/pesanan), `src/app/reservasi/[kodeAkses]/page.tsx`
- Shared UI: `src/components/ui/dashboard-page.tsx`, `src/components/ui/dialog.tsx` (hanya jika perlu selaras animasi; hindari ubah primitive tanpa alasan)

## 6. Kriteria Selesai

- Tidak ada gradient/shadow dekoratif "template" yang tidak konsisten; elevasi konsisten.
- Motion terasa halus & fungsional, tidak mengganggu; reduced-motion aman.
- Warna/spacing/typography konsisten dengan token Pringmoni.
- Lint/typecheck lulus; tidak ada regresi flow kasir/reservasi/order.

## 7. Referensi

- Skill: `.opencode/skill/ui-ux-pro-max/SKILL.md`
- Design system project: `.opencode/DESIGN.md`
- Plan sebelumnya (Fase 0-7): `.opencode/plan/UIUX_UNSLOP_PLAN.md`
- Audit lens command (contoh): `python ".opencode/skill/ui-ux-pro-max/scripts/search.py" "<query>" --design-system -p "Pringmoni"`
