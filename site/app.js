const form = document.querySelector("#form");
const input = document.querySelector("#playerId");
const submit = document.querySelector("#submit");
const message = document.querySelector("#message");
const result = document.querySelector("#result");
const card = document.querySelector("#card");
const download = document.querySelector("#download");

function setMessage(text, kind = "") {
  message.textContent = text;
  message.className = `message ${kind}`;
}

// Accept common image URL shapes. The exact JERE response shape must be confirmed
// against a real response; this does not fabricate a card if the API returns JSON only.
function findImageUrl(value) {
  if (!value || typeof value !== "object") return null;
  const preferred = ["poster", "posterUrl", "poster_url", "card", "cardUrl", "image", "imageUrl", "image_url", "url", "result"];
  for (const key of preferred) {
    const v = value[key];
    if (typeof v === "string" && /^(https?:\/\/|data:image\/)/i.test(v)) return v;
    if (v && typeof v === "object") {
      const nested = findImageUrl(v);
      if (nested) return nested;
    }
  }
  for (const v of Object.values(value)) {
    if (v && typeof v === "object") {
      const nested = findImageUrl(v);
      if (nested) return nested;
    }
  }
  return null;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = input.value.trim();
  if (!/^\d{5,20}$/.test(id)) {
    setMessage("ID harus berupa angka (5–20 digit).", "error");
    return;
  }
  submit.disabled = true;
  submit.querySelector("span").textContent = "Loading…";
  result.hidden = true;
  setMessage("Menghubungi JERE-API…");
  try {
    const response = await fetch("/api/card", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({id})
    });
    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); } catch { data = raw; }

    if (!response.ok) {
      const detail = typeof data === "string" ? data : (data.message || data.error || JSON.stringify(data));
      throw new Error(`Proxy/API (${response.status}): ${detail.slice(0, 260)}`);
    }

    if (typeof data === "string" && /^https?:\/\/.+\.(png|jpe?g|webp)(\?.*)?$/i.test(data)) {
      card.src = data;
    } else {
      const imageUrl = findImageUrl(data);
      if (!imageUrl) {
        console.warn("JERE response:", data);
        throw new Error("API merespons, tetapi URL gambar tidak ditemukan. Periksa struktur respons JERE-API di Console atau kirim contoh JSON tanpa API Key.");
      }
      card.src = imageUrl;
    }
    card.onload = () => {
      result.hidden = false;
      setMessage("Card berhasil dibuat.", "success");
    };
    card.onerror = () => {
      result.hidden = true;
      setMessage("Respons API berisi gambar, tetapi gambar gagal dimuat. Bisa jadi URL membutuhkan autentikasi atau tidak mengizinkan hotlink.", "error");
    };
    if (card.complete && card.naturalWidth) {
      result.hidden = false;
      setMessage("Card berhasil dibuat.", "success");
    }
  } catch (error) {
    setMessage(error.message || "Terjadi kesalahan saat menghubungi API.", "error");
  } finally {
    submit.disabled = false;
    submit.querySelector("span").textContent = "Generate";
  }
});

download.addEventListener("click", async () => {
  if (!card.src) return;
  try {
    const response = await fetch(card.src);
    if (!response.ok) throw new Error("Gambar tidak dapat diunduh langsung.");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mlbb-card-${input.value.trim()}.png`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    window.open(card.src, "_blank", "noopener");
  }
});
