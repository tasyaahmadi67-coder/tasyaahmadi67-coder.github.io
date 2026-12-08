const C = window.CONFIG, $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const SEV = ["0 Tidak ada","1 Ringan","2 Sedang","3 Berat"];
let U = null, KODE = "", DATA = [], SHEETURL = "", CUACA = "", ROW = null;

// Semua permintaan ke Google Apps Script (text/plain agar tidak kena preflight CORS)
async function api(body) {
  const r = await fetch(C.APPS_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ kode: KODE, ...body }) });
  return r.json();
}

// ---------- Cuaca live (Open-Meteo, tanpa API key) ----------
const WMO = c => c === 0 ? ["☀","Cerah"] : c <= 3 ? ["⛅","Berawan"] : c <= 48 ? ["🌫","Berkabut"] : c <= 57 ? ["🌦","Gerimis"] : c <= 67 ? ["🌧","Hujan"] : c <= 82 ? ["🌧","Hujan deras"] : ["⛈","Petir"];
async function cuaca() {
  const el = $("#cuaca");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${C.LAT}&longitude=${C.LON}&timezone=${encodeURIComponent(C.ZONA)}&forecast_days=7`
    + "&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code"
    + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max";
  try {
    const d = await (await fetch(url)).json(), n = d.current, [ic, tx] = WMO(n.weather_code);
    CUACA = `${tx}, ${n.temperature_2m}°C, RH ${n.relative_humidity_2m}%, hujan ${n.precipitation} mm, angin ${n.wind_speed_10m} km/j`;
    localStorage.setItem("cuaca", JSON.stringify({ t: Date.now(), CUACA, d }));
    drawCuaca(el, d, ic, tx, n);
  } catch (e) {
    const c = JSON.parse(localStorage.getItem("cuaca") || "null");
    if (c) { CUACA = c.CUACA + " (data tersimpan)"; const n = c.d.current, [ic, tx] = WMO(n.weather_code); drawCuaca(el, c.d, ic, tx, n); }
    else el.textContent = "Data cuaca belum tersedia. Periksa internet.";
  }
}
function drawCuaca(el, d, ic, tx, n) {
  el.innerHTML = `<h2>${ic} Cuaca ${esc(C.LOKASI)}: ${tx}</h2><div>Suhu ${n.temperature_2m}°C · Lembap ${n.relative_humidity_2m}% · Hujan ${n.precipitation} mm · Angin ${n.wind_speed_10m} km/j</div><div class="w">`
    + d.daily.time.map((t, i) => { const [a, b] = WMO(d.daily.weather_code[i]); return `<div><b>${i ? new Date(t).toLocaleDateString("id-ID",{day:"numeric",month:"short"}) : "Hari ini"}</b><br>${a} ${b}<br>${d.daily.temperature_2m_min[i]}–${d.daily.temperature_2m_max[i]}°C<br>Hujan ${d.daily.precipitation_probability_max[i]}%</div>`; }).join("") + "</div>";
}

// ---------- Login ----------
async function login() {
  $("#lerr").textContent = ""; KODE = $("#kode").value.trim();
  if (!KODE) return;
  try {
    const r = await api({ action: "login" });
    if (!r.ok) { $("#lerr").textContent = "❗ " + r.error; return; }
    U = r.user; sessionStorage.setItem("kode", KODE); start();
  } catch (e) { $("#lerr").textContent = "❗ Tidak bisa terhubung. Cek APPS_SCRIPT_URL di config.js."; }
}
function start() {
  $("#login").hidden = true; $("#app").hidden = false; $("#out").hidden = false;
  $("#who").textContent = `${U.nama} · ${U.peran === "asdos" ? "Asisten Dosen" : "Mahasiswa " + (U.kelompok || "")}`;
  $("#formsec").hidden = U.peran === "asdos";
  $("#lt").textContent = U.peran === "asdos" ? "📋 Pantauan Semua Mahasiswa" : "📋 Data Saya";
  $("#tanggal").value = new Date().toLocaleDateString("en-CA", { timeZone: C.ZONA });
  $("#kegiatan").innerHTML = C.KEGIATAN.map(k => `<option>${esc(k)}</option>`).join("");
  document.querySelectorAll(".sev").forEach(s => s.innerHTML = SEV.map((x, i) => `<option value="${i}">${x}</option>`).join(""));
  cuaca(); muat();
}

// ---------- Data ----------
async function muat() {
  const r = await api({ action: "list" });
  if (!r.ok) { alert(r.error); return; }
  DATA = r.data.reverse(); SHEETURL = r.url;
  if (U.peran === "asdos") { $("#sheet").href = SHEETURL; $("#sheet").hidden = false; }
  gambar();
}
function gambar() {
  const q = $("#fq").value.toLowerCase(), st = $("#fs").value;
  const L = DATA.filter(x => (!st || x.status === st) && (!q || [x.nama, x.tanaman, x.kegiatan, x.kelompok].join(" ").toLowerCase().includes(q)));
  const cnt = s => DATA.filter(x => x.status === s).length;
  $("#sum").innerHTML = `<span>Total ${DATA.length}</span><span>⏳ Menunggu ${cnt("Menunggu")}</span><span>✔ Disetujui ${cnt("Disetujui")}</span><span>❗ Perlu revisi ${cnt("Perlu revisi")}</span>`;
  $("#tb").innerHTML = L.map(x => `<tr class="s-${String(x.status).replace("Perlu ","")}"><td>${esc(String(x.tanggal).slice(0,10))}</td><td>${esc(x.nama)}<br><small>${esc(x.kelompok)}</small></td>
    <td>${esc(x.tanaman)}${x.foto_url ? `<br><a href="${esc(x.foto_url)}" target="_blank" rel="noopener">📷 Foto</a>` : ""}</td><td>${esc(x.kegiatan)}<br><small>${esc(x.catatan)}</small></td>
    <td>${x.hama}/${x.gulma}/${x.penyakit}</td><td><small>${esc(x.cuaca)}</small></td>
    <td>${esc(x.status)}${x.komentar_asdos ? `<br><small>💬 ${esc(x.komentar_asdos)}</small>` : ""}</td>
    <td>${U.peran === "asdos" ? `<button data-id="${esc(x.id)}" class="rb">📝</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="8">Belum ada data.</td></tr>`;
  document.querySelectorAll(".rb").forEach(b => b.onclick = () => { ROW = DATA.find(x => x.id === b.dataset.id); $("#rvinfo").textContent = `${ROW.nama} · ${ROW.tanaman} · ${ROW.kegiatan}`; $("#rvk").value = ROW.komentar_asdos || ""; $("#rv").showModal(); });
}

// ---------- Simpan (mahasiswa) ----------
function kecil(file) { // perkecil foto sebelum diunggah
  return new Promise(res => { const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { const m = Math.min(1, 900 / i.width), c = document.createElement("canvas"); c.width = i.width * m; c.height = i.height * m; c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", .75).split(",")[1]); }; i.src = r.result; }; r.readAsDataURL(file); });
}
async function simpan() {
  if (!$("#tanaman").value.trim()) { $("#msg").textContent = "❗ Isi nama tanaman."; return; }
  $("#simpan").disabled = true; $("#msg").textContent = "Menyimpan…";
  const f = $("#foto").files[0];
  const rec = { tanggal: $("#tanggal").value, tanaman: $("#tanaman").value.trim(), kegiatan: $("#kegiatan").value, tinggi_cm: $("#tinggi").value, jumlah_daun: $("#daun").value, hama: $("#hama").value, gulma: $("#gulma").value, penyakit: $("#penyakit").value, catatan: $("#catatan").value, cuaca: CUACA, foto: f ? await kecil(f) : "" };
  try {
    const r = await api({ action: "add", rec });
    $("#msg").textContent = r.ok ? "✅ Tersimpan" : "❗ " + r.error;
    if (r.ok) { ["tanaman","tinggi","daun","catatan","foto"].forEach(i => $("#" + i).value = ""); muat(); if (navigator.vibrate) navigator.vibrate(120); }
  } catch (e) { $("#msg").textContent = "❗ Gagal terhubung."; }
  $("#simpan").disabled = false;
}

// ---------- Review (asisten dosen) ----------
$("#rv").addEventListener("close", async () => {
  if ($("#rv").returnValue !== "ok" || !ROW) return;
  const r = await api({ action: "review", id: ROW.id, status: $("#rvs").value, komentar: $("#rvk").value });
  if (!r.ok) alert(r.error); muat();
});
function csv() {
  const k = Object.keys(DATA[0] || {}); if (!k.length) return;
  const t = [k.join(",")].concat(DATA.map(x => k.map(h => '"' + String(x[h] ?? "").replace(/"/g, '""') + '"').join(","))).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t], { type: "text/csv" })); a.download = "pengamatan.csv"; a.click();
}
$("#btnLogin").onclick = login; $("#kode").onkeydown = e => e.key === "Enter" && login();
$("#simpan").onclick = simpan; $("#reload").onclick = muat; $("#csv").onclick = csv; $("#fq").oninput = gambar; $("#fs").onchange = gambar;
$("#out").onclick = () => { sessionStorage.clear(); location.reload(); };
if (sessionStorage.getItem("kode")) { $("#kode").value = sessionStorage.getItem("kode"); login(); }
