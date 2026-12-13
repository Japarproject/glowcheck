
const $ = (id) => document.getElementById(id);

const camera = $("camera");
const preview = $("preview");
const placeholder = $("placeholder");

let stream = null;
let photoBlob = null;
let selected = "skin";
let mirror = false;
let previewUrl = null;
let analyzing = false;

const info = {
    skin: {
        title: "Masalah kulit wajah",
        description: "Analisis kondisi kulit dan saran perawatan dasar."
    },
    foundation: {
        title: "Rekomendasi foundation",
        description: "Analisis undertone dan pilihan shade foundation."
    },
    lip: {
        title: "Warna lip tint",
        description: "Rekomendasi warna lip tint natural dan bold."
    }
};

// =================================
// MENGATUR TAMPILAN ELEMEN
// =================================

function showElement(element, visible, display = "block") {
    element.hidden = !visible;
    element.style.display = visible ? display : "none";
}

function stopStream() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }

    camera.srcObject = null;
}

// =================================
// MEMBUKA KAMERA
// =================================

async function startCamera() {
    try {
        stopStream();

        photoBlob = null;

        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            previewUrl = null;
        }

        preview.removeAttribute("src");

        showElement(preview, false);
        showElement(placeholder, false);
        showElement(camera, false);

        $("analyze").disabled = true;
        $("capture").disabled = true;

        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                facingMode: "user"
            }
        });

        camera.srcObject = stream;
        camera.muted = true;
        camera.autoplay = true;
        camera.playsInline = true;

        await new Promise(resolve => {
            if (camera.readyState >= 2) {
                resolve();
            } else {
                camera.onloadedmetadata = resolve;
            }
        });

        await camera.play();

        camera.classList.toggle("mirrored", mirror);

        showElement(camera, true);

        $("capture").disabled = false;
        $("mirror").disabled = false;
        $("startCamera").disabled = true;

        $("cameraHint").textContent =
            "Kamera aktif. Atur posisi wajah lalu ambil foto.";

    } catch (error) {
        stopStream();

        showElement(camera, false);
        showElement(preview, false);
        showElement(placeholder, true, "flex");

        $("capture").disabled = true;
        $("mirror").disabled = true;
        $("startCamera").disabled = false;

        $("cameraHint").textContent =
            "Kamera tidak dapat dibuka. Izinkan akses kamera atau unggah foto.";

        console.error("Kesalahan kamera:", error);
    }
}

function stopCamera() {
    stopStream();

    showElement(camera, false);

    $("capture").disabled = true;
    $("mirror").disabled = true;
    $("startCamera").disabled = false;
}

$("startCamera").addEventListener("click", startCamera);

// =================================
// MIRROR KAMERA
// =================================

$("mirror").addEventListener("click", () => {
    mirror = !mirror;

    camera.classList.toggle("mirrored", mirror);

    $("cameraHint").textContent = mirror
        ? "Mirror aktif. Foto hasil jepretan tetap menggunakan orientasi normal."
        : "Mirror nonaktif.";
});

// =================================
// AMBIL FOTO
// =================================

$("capture").addEventListener("click", () => {
    if (!camera.videoWidth || !camera.videoHeight) {
        alert("Kamera belum siap. Coba lagi.");
        return;
    }

    const frame = camera.parentElement;

    const frameWidth = frame.clientWidth;
    const frameHeight = frame.clientHeight;

    const frameAspect = frameWidth / frameHeight;

    const sourceWidth = camera.videoWidth;
    const sourceHeight = camera.videoHeight;

    let cropWidth = sourceWidth;
    let cropHeight = sourceHeight;
    let sourceX = 0;
    let sourceY = 0;

    // Memotong gambar sesuai ukuran preview
    // agar hasil foto memenuhi area kamera.

    if (sourceWidth / sourceHeight > frameAspect) {
        cropWidth = sourceHeight * frameAspect;
        sourceX = (sourceWidth - cropWidth) / 2;
    } else {
        cropHeight = sourceWidth / frameAspect;
        sourceY = (sourceHeight - cropHeight) / 2;
    }

    const canvas = document.createElement("canvas");

    canvas.width = Math.round(cropWidth);
    canvas.height = Math.round(cropHeight);

    const ctx = canvas.getContext("2d");

    // Jangan gunakan transform scaleX(-1).
    // Hasil foto tidak ikut mirror tampilan kamera.

    // Balik hasil foto secara horizontal agar tidak mirror.
        ctx.save();

        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);

        ctx.drawImage(
            camera,
            sourceX,
            sourceY,
            cropWidth,
            cropHeight,
            0,
            0,
            canvas.width,
            canvas.height
        );

        ctx.restore();

    canvas.toBlob(blob => {
        if (!blob) {
            $("cameraHint").textContent =
                "Gagal mengambil foto. Silakan coba lagi.";
            return;
        }

        setPhoto(blob);
    }, "image/jpeg", 0.95);
});

// =================================
// MENAMPILKAN HASIL FOTO
// =================================

function setPhoto(blob) {
    photoBlob = blob;

    // Matikan kamera tanpa mengganggu preview.
    stopStream();

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
    }

    previewUrl = URL.createObjectURL(blob);

    preview.classList.remove("mirrored");
    preview.style.transform = "none";

    preview.onload = () => {
        $("cameraHint").textContent =
            "Foto berhasil diambil. Pilih jenis analisis.";
    };

    preview.onerror = () => {
        $("cameraHint").textContent =
            "Foto gagal ditampilkan. Silakan ambil ulang.";
    };

    preview.src = previewUrl;

    showElement(camera, false);
    showElement(placeholder, false);
    showElement(preview, true);

    $("capture").disabled = true;
    $("mirror").disabled = true;
    $("startCamera").disabled = false;
    $("analyze").disabled = false;
}

// =================================
// UPLOAD FOTO
// =================================

$("upload").addEventListener("change", event => {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Pilih file gambar yang valid.");
        event.target.value = "";
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert("Ukuran foto maksimal 10 MB.");
        event.target.value = "";
        return;
    }

    setPhoto(file);
});

// =================================
// ULANGI FOTO
// =================================

$("reset").addEventListener("click", () => {
    stopCamera();

    photoBlob = null;

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }

    preview.removeAttribute("src");

    showElement(camera, false);
    showElement(preview, false);
    showElement(placeholder, true, "flex");

    $("upload").value = "";
    $("analyze").disabled = true;

    $("cameraHint").textContent =
        "Izinkan akses kamera jika browser memintanya.";
});

// =================================
// PILIH JENIS ANALISIS
// =================================

document.querySelectorAll(".mode").forEach(button => {
    button.addEventListener("click", () => {
        selected = button.dataset.type;

        document.querySelectorAll(".mode").forEach(item => {
            item.classList.toggle("active", item === button);
        });

        $("selectedInfo").textContent =
            info[selected].description;
    });
});

// =================================
// CONTOH VISUAL
// =================================

function showVisual(type) {
    const visual = $("exampleVisual");

    visual.innerHTML = "";

    if (type === "skin") {
        visual.innerHTML = `
            <div class="skin-visual">
                <div class="skin-chip">
                    <span>♡</span>Tekstur
                </div>
                <div class="skin-chip">
                    <span>✧</span>Kemerahan
                </div>
                <div class="skin-chip">
                    <span>◌</span>Minyak
                </div>
            </div>
        `;

        return;
    }

    const colors = type === "foundation"
        ? [
            ["Porcelain", "#f5dfce"],
            ["Light beige", "#e9c5a8"],
            ["Warm beige", "#d9a77f"],
            ["Natural beige", "#c99069"],
            ["Honey", "#ad704c"],
            ["Deep tan", "#805039"]
        ]
        : [
            ["Peach nude", "#d98c79"],
            ["Rosewood", "#a85f69"],
            ["Dusty pink", "#c77e91"],
            ["Coral", "#e47766"],
            ["Brick rose", "#a94e4d"],
            ["Berry", "#803c59"]
        ];

    visual.innerHTML = `
        <div class="swatches">
            ${colors.map(([name, color]) => `
                <div class="swatch">
                    <div class="swatch-color"
                         style="background:${color}"></div>
                    <div class="swatch-label">${name}</div>
                </div>
            `).join("")}
        </div>
    `;
}

// =================================
// FORMAT HASIL AI
// =================================

function escapeHTML(text) {
    return text.replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function renderMarkdown(text) {
    let safe = escapeHTML(text);

    safe = safe.replace(/^### (.*)$/gm, "<h3>$1</h3>");
    safe = safe.replace(/^## (.*)$/gm, "<h2>$1</h2>");
    safe = safe.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/^\* (.*)$/gm, "• $1");
    safe = safe.replace(/^- (.*)$/gm, "• $1");

    return safe;
}

// =================================
// ANALISIS GEMINI AI
// =================================

$("analyze").addEventListener("click", async () => {
    if (!photoBlob || analyzing) return;

    analyzing = true;

    const button = $("analyze");
    const loading = $("loading");
    const resultSection = $("resultSection");

    button.disabled = true;
    showElement(loading, true, "flex");

    $("resultText").innerHTML = "";

    $("resultType").textContent = info[selected].title;

    $("exampleTitle").textContent =
        selected === "skin"
            ? "Panduan visual kulit"
            : selected === "foundation"
                ? "Contoh warna foundation"
                : "Contoh warna lip tint";

    $("exampleDesc").textContent =
        selected === "skin"
            ? "Ilustrasi karakteristik kulit yang dapat diperhatikan."
            : "Palet warna contoh untuk membantu membayangkan rekomendasi.";

    showVisual(selected);

    resultSection.hidden = false;
    resultSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    try {
        const formData = new FormData();

        formData.append("type", selected);
        formData.append("photo", photoBlob, "glowcheck.jpg");

        const response = await fetch("/api/analyze", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Analisis gagal.");
        }

        $("resultText").innerHTML =
            renderMarkdown(data.result || "Tidak ada hasil analisis.");

    } catch (error) {
        $("resultText").textContent =
            "Maaf, " + error.message;

        console.error("Kesalahan analisis:", error);

    } finally {
        showElement(loading, false);

        analyzing = false;
        button.disabled = !photoBlob;
    }
});

// =================================
// TAMPILAN AWAL
// =================================

stopStream();

showElement(camera, false);
showElement(preview, false);
showElement(placeholder, true, "flex");
showElement($("loading"), false);

$("capture").disabled = true;
$("mirror").disabled = true;
$("analyze").disabled = true;
$("startCamera").disabled = false;
