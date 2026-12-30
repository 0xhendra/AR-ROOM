# RuangAR iOS — Panduan Build `.ipa` lewat GitHub Actions

Folder `ios/` ini siap dikompilasi menjadi file **`.ipa`** otomatis melalui workflow **`.github/workflows/build-ios.yml`** (runner `macos-15` + Xcode 16.2 + XcodeGen) tanpa perlu memiliki Mac.

## Cara Build `.ipa` Unsigned (Gratis — untuk AltStore / SideStore / Sideloadly)
1. Push repository ini ke **GitHub**.
2. Buka tab **Actions** → pilih **Build RuangAR iOS (.ipa)** → klik **Run workflow** → pilih **`unsigned`**.
3. Setelah selesai (± 5–8 menit), unduh artifact **`RuangAR-unsigned-ipa`**.
4. Ekstrak untuk mendapatkan `RuangAR-unsigned.ipa`, lalu pasang ke iPhone Anda menggunakan **Sideloadly** (Windows/Mac) atau **AltStore / SideStore** dengan Apple ID gratis (berlaku 7 hari, bisa di-refresh).

## Cara Build `.ipa` Signed (TestFlight / Ad Hoc — Apple Developer Program)
Tambahkan 4 *Repository Secrets* di **Settings → Secrets and variables → Actions**:
- `IOS_P12_BASE64`: Sertifikat distribusi `.p12` yang sudah di-encode base64.
- `IOS_P12_PASSWORD`: Password sertifikat `.p12`.
- `IOS_PROVISION_PROFILE_BASE64`: File `.mobileprovision` yang sudah di-encode base64.
- `APPLE_TEAM_ID`: Team ID akun Apple Developer Anda (10 karakter).

Lalu jalankan workflow dengan mode **`signed`**, dan unduh artifact **`RuangAR-signed-ipa`**.
