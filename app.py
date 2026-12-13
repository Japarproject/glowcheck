import os, io, re
from flask import Flask, request, jsonify, send_from_directory
from dotenv import load_dotenv
from PIL import Image, ImageOps, UnidentifiedImageError
from google import genai
from google.genai import types

load_dotenv()
app = Flask(__name__, static_folder="static")
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

PROMPTS = {
    "skin": """Kamu adalah asisten edukasi kecantikan. Analisis HANYA hal yang tampak pada foto wajah. Jangan mendiagnosis penyakit.
Balas dalam Bahasa Indonesia dengan Markdown yang rapi dan bagian:
## Gambaran kulit
## Hal yang terlihat
## Saran perawatan sederhana
## Kapan perlu konsultasi
Jelaskan keterbatasan pencahayaan/foto. Jangan mengklaim pasti, jangan menyarankan obat resep. Saran umum: pembersih lembut, pelembap, sunscreen SPF 30+; perkenalkan produk satu per satu. Jika tidak terlihat jelas, katakan tidak dapat dipastikan.""",
    "foundation": """Kamu adalah konsultan makeup edukatif. Beri perkiraan dari foto, bukan kepastian karena kamera/pencahayaan bisa mengubah warna.
Balas Bahasa Indonesia dengan bagian:
## Perkiraan warna kulit
## Perkiraan undertone (warm/cool/neutral/olive) beserta alasan dan tingkat keyakinan
## Rekomendasi shade foundation
Berikan 3 opsi deskriptif (misalnya light warm beige), cara mencocokkan di garis rahang, dan tips oksidasi. Jangan mengarang kode shade atau merek tertentu. Tegaskan uji langsung di rahang dan cek di cahaya alami.""",
    "lip": """Kamu adalah konsultan warna lip product. Beri perkiraan dari foto, bukan kepastian. Balas Bahasa Indonesia dengan bagian:
## Gambaran warna bibir dan warna kulit
## 3 warna lip tint paling direkomendasikan
## Pilihan natural dan bold
## Warna yang mungkin kurang cocok
## Tips aplikasi
Sebutkan nama warna spesifik (misalnya rosewood, peach nude, brick rose, berry). Jangan mengarang merek/produk. Pertimbangkan bahwa warna bibir asli, kamera, dan pencahayaan memengaruhi hasil."""
}

@app.get("/")
def home():
    return send_from_directory(".", "index.html")

@app.get("/health")
def health():
    return jsonify({"ok": True, "model": MODEL, "api_key_configured": bool(API_KEY)})

@app.post("/api/analyze")
def analyze():
    if not API_KEY:
        return jsonify({"error": "API Key belum diisi. Buka file .env lalu isi GEMINI_API_KEY."}), 400
    kind = request.form.get("type", "")
    photo = request.files.get("photo")
    if kind not in PROMPTS:
        return jsonify({"error": "Jenis analisis tidak valid."}), 400
    if not photo:
        return jsonify({"error": "Pilih atau ambil foto wajah terlebih dahulu."}), 400
    try:
        raw = photo.read()
        img = Image.open(io.BytesIO(raw))
        img = ImageOps.exif_transpose(img).convert("RGB")
        img.thumbnail((1200, 1200))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=88)
        image_part = types.Part.from_bytes(data=buf.getvalue(), mime_type="image/jpeg")
        client = genai.Client(api_key=API_KEY)
        response = client.models.generate_content(
            model=MODEL,
            contents=[PROMPTS[kind], image_part],
            config=types.GenerateContentConfig(temperature=0.35, max_output_tokens=1400)
        )
        result = (response.text or "").strip()
        if not result:
            raise RuntimeError("AI tidak mengembalikan hasil. Coba foto lain.")
        return jsonify({"result": result, "type": kind})
    except UnidentifiedImageError:
        return jsonify({"error": "File foto tidak terbaca. Gunakan JPG, PNG, atau WEBP."}), 400
    except Exception as e:
        msg = str(e)
        low = msg.lower()
        if "api_key_invalid" in low or "invalid api key" in low or "401" in low:
            friendly = "API Key Gemini tidak valid. Periksa kembali isi GEMINI_API_KEY di file .env."
        elif "429" in low or "quota" in low or "resource_exhausted" in low:
            friendly = "Kuota Gemini sedang habis atau mencapai batas. Tunggu lalu coba lagi."
        elif "404" in low or "not found" in low:
            friendly = f"Model {MODEL} tidak tersedia untuk API Key ini. Periksa nama model di file .env."
        elif "403" in low or "permission" in low:
            friendly = "Akses API ditolak. Periksa pengaturan Gemini API dan API Key."
        else:
            friendly = "Analisis gagal. Periksa internet, API Key, dan terminal VS Code untuk detail error."
        print("Gemini error:", repr(e))
        return jsonify({"error": friendly}), 500

@app.errorhandler(413)
def too_large(_):
    return jsonify({"error": "Ukuran foto maksimal 10 MB."}), 413

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
