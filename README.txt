GLOWCHECK — 3 JENIS ANALISIS

1. Ekstrak ZIP ke folder GlowCheck.
2. Buka folder tersebut di VS Code.
3. Buat file .env (copy isi .env.example), lalu isi API Key Gemini milikmu.
   Jangan kirim atau membagikan API Key kepada orang lain.
4. Buka terminal VS Code:
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   py app.py
5. Buka browser: http://127.0.0.1:5000

PILIHAN ANALISIS
- Masalah kulit wajah
- Rekomendasi foundation
- Warna lip tint

Foto dikirim ke Gemini untuk diproses setelah tombol Analisis ditekan.
Gunakan foto wajah sendiri, pencahayaan alami, tanpa filter, dan wajah terlihat jelas.
Hasil hanya informasi kecantikan umum, bukan diagnosis medis atau jaminan kecocokan shade.
Jika PowerShell menolak aktivasi, jalankan:
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
lalu aktifkan environment kembali.
