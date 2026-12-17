const SUPABASE_URL = "https://ehgwtskgjuytmizezufr.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVoZ3d0c2tnanV5dG1pemV6dWZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MzYyOTEsImV4cCI6MjExMjIxMjI5MX0.c8hVQ2AaMUBDMWkJvm6_3gGiRNw7-JAqb40y9bGqJkE";

let activeFilter = "all";
let latestRows = [];
let soilChart = null;
let tempChart = null;
let humChart = null;

const headersSupabase = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`
};

// Kontrol Halaman Awal (Cover)
const welcomeScreen = document.getElementById("welcome-screen");
const btnEnter = document.getElementById("btn-enter-dashboard");
const btnBackWelcome = document.getElementById("btn-back-welcome");

btnEnter.addEventListener("click", () => {
  welcomeScreen.classList.add("hidden");
  setTimeout(() => {
    if (soilChart) soilChart.resize();
    if (tempChart) tempChart.resize();
    if (humChart) humChart.resize();
  }, 360);
});

btnBackWelcome.addEventListener("click", () => {
  welcomeScreen.classList.remove("hidden");
});

function formatTimeOnly(isoStr) {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function formatDateTime(isoStr) {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function switchView(viewName) {
  document.querySelectorAll(".nav-btn[data-view]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });

  document.getElementById("view-monitoring").classList.toggle("active", viewName === "monitoring");
  document.getElementById("view-history").classList.toggle("active", viewName === "history");

  if (viewName === "monitoring") {
    if (soilChart) soilChart.resize();
    if (tempChart) tempChart.resize();
    if (humChart) humChart.resize();
  }
}

document.querySelectorAll(".nav-btn[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

function renderCharts(rows) {
  const ordered = [...rows].reverse();
  const labels = ordered.map((r) => formatTimeOnly(r.recorded_at).slice(0, 5));
  const soilData = ordered.map((r) => Number(r.soil_moisture));
  const tempData = ordered.map((r) => Number(r.air_temp));
  const humData = ordered.map((r) => Number(r.air_humidity));
  const thresholdLine = ordered.map(() => 40);

  if (soilChart) soilChart.destroy();
  if (tempChart) tempChart.destroy();
  if (humChart) humChart.destroy();

  const redGrid = { color: "rgba(185, 28, 28, 0.12)" };
  const tickStyle = { color: "#881337", font: { weight: "600", size: 11 } };

  soilChart = new Chart(document.getElementById("soilChart"), {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Kelembapan Tanah (%)",
          data: soilData,
          borderColor: "#15803d",
          backgroundColor: "rgba(21, 128, 61, 0.14)",
          fill: true,
          tension: 0.25,
          pointRadius: 3,
          pointBackgroundColor: "#15803d",
          borderWidth: 2.5
        },
        {
          label: "Batas Threshold (40%)",
          data: thresholdLine,
          borderColor: "#b91c1c",
          borderDash: [6, 5],
          pointRadius: 0,
          borderWidth: 2,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          position: "top",
          labels: { color: "#881337", font: { weight: "700", size: 11 } }
        }
      },
      scales: {
        y: { min: 0, max: 100, grid: redGrid, ticks: tickStyle },
        x: { grid: { display: false }, ticks: tickStyle }
      }
    }
  });

  tempChart = new Chart(document.getElementById("tempChart"), {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Suhu Udara (°C)",
          data: tempData,
          borderColor: "#c2410c",
          backgroundColor: "rgba(194, 65, 12, 0.14)",
          fill: true,
          tension: 0.25,
          pointRadius: 3,
          pointBackgroundColor: "#c2410c",
          borderWidth: 2.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { suggestedMin: 20, suggestedMax: 40, grid: redGrid, ticks: tickStyle },
        x: { grid: { display: false }, ticks: tickStyle }
      }
    }
  });

  humChart = new Chart(document.getElementById("humChart"), {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Kelembapan Udara (%)",
          data: humData,
          borderColor: "#0369a1",
          backgroundColor: "rgba(3, 105, 161, 0.14)",
          fill: true,
          tension: 0.25,
          pointRadius: 3,
          pointBackgroundColor: "#0369a1",
          borderWidth: 2.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { min: 0, max: 100, grid: redGrid, ticks: tickStyle },
        x: { grid: { display: false }, ticks: tickStyle }
      }
    }
  });
}

function renderTable() {
  const tbody = document.getElementById("log-tbody");
  let filtered = latestRows;

  if (activeFilter === "pump") {
    filtered = latestRows.filter((r) => r.pump_status === true);
  } else if (activeFilter === "littlefs") {
    filtered = latestRows.filter((r) => r.is_synced_batch === true);
  }

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Tidak ada data untuk filter ini.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered
    .map((row) => {
      const pumpBadge = row.pump_status
        ? '<span class="badge-pump-on">ON (Menyiram)</span>'
        : '<span class="badge-pump-off">OFF</span>';
      const sourceBadge = row.is_synced_batch
        ? '<span class="pill pill-amber">LittleFS Sync</span>'
        : '<span class="pill pill-green">Real-time</span>';

      return `
        <tr>
          <td><strong>#${row.seq_number}</strong></td>
          <td>${formatDateTime(row.recorded_at)}</td>
          <td><strong>${Number(row.soil_moisture).toFixed(1)} %</strong></td>
          <td>${Number(row.air_temp).toFixed(1)} °C</td>
          <td>${Number(row.air_humidity).toFixed(1)} %</td>
          <td>${pumpBadge}</td>
          <td>${sourceBadge}</td>
        </tr>
      `;
    })
    .join("");
}

async function fetchDashboard() {
  try {
    const [dataRes, countRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/sensor_logs?select=*&order=seq_number.desc&limit=50`, {
        headers: headersSupabase
      }),
      fetch(`${SUPABASE_URL}/rest/v1/sensor_logs?select=id&limit=1`, {
        headers: { ...headersSupabase, Prefer: "count=exact" }
      })
    ]);

    if (!dataRes.ok) throw new Error(`HTTP ${dataRes.status}`);

    const rows = await dataRes.json();
    latestRows = rows;

    const contentRange = countRes.headers.get("content-range") || "";
    const totalAll = contentRange.includes("/") ? contentRange.split("/")[1] : rows.length;

    const syncCount = rows.filter((r) => r.is_synced_batch === true).length;
    const realtimeCount = rows.length - syncCount;

    document.getElementById("val-total").textContent = totalAll;
    document.getElementById("nav-badge-total").textContent = totalAll;
    document.getElementById("desc-total").textContent = `${syncCount} pulihan LittleFS (50 log terbaru)`;
    document.getElementById("count-realtime").textContent = `Real-time: ${realtimeCount}`;
    document.getElementById("count-littlefs").textContent = `LittleFS Sync: ${syncCount}`;

    const badgeEsp = document.getElementById("badge-esp");
    const badgeSync = document.getElementById("badge-sync");
    badgeSync.textContent = `Sinkron: ${new Date().toLocaleTimeString("id-ID")}`;

    if (rows.length > 0) {
      const latest = rows[0];
      const soil = Number(latest.soil_moisture);
      const temp = Number(latest.air_temp);
      const hum = Number(latest.air_humidity);

      document.getElementById("val-soil").textContent = `${soil.toFixed(1)} %`;
      document.getElementById("chart-stat-soil").textContent = `${soil.toFixed(1)} %`;
      document.getElementById("desc-soil").textContent =
        soil < 40 ? "Kondisi Kering (< 40% · Pompa Aktif)" : "Kondisi Lembap / Cukup (>= 40%)";

      document.getElementById("val-temp").textContent = `${temp.toFixed(1)} °C`;
      document.getElementById("chart-stat-temp").textContent = `${temp.toFixed(1)} °C`;

      document.getElementById("val-hum").textContent = `${hum.toFixed(1)} %`;
      document.getElementById("chart-stat-hum").textContent = `${hum.toFixed(1)} %`;

      const pumpEl = document.getElementById("val-pump");
      pumpEl.textContent = latest.pump_status ? "ON" : "OFF";
      pumpEl.className = `kpi-value ${latest.pump_status ? "text-blue" : "text-dark"}`;
      document.getElementById("val-pump-time").textContent = `Update: ${formatTimeOnly(latest.recorded_at)}`;

      const diffMs = Date.now() - new Date(latest.recorded_at).getTime();
      if (!Number.isNaN(diffMs) && diffMs < 120000) {
        badgeEsp.textContent = "ESP32 Online";
        badgeEsp.className = "pill pill-green";
      } else {
        badgeEsp.textContent = "ESP32 Offline";
        badgeEsp.className = "pill pill-wait";
      }
    } else {
      badgeEsp.textContent = "Belum Ada Data";
      badgeEsp.className = "pill pill-wait";
    }

    renderCharts(rows);
    renderTable();
  } catch (err) {
    console.error("Gagal memuat dashboard:", err);
    const badgeEsp = document.getElementById("badge-esp");
    badgeEsp.textContent = "Gagal Koneksi Server";
    badgeEsp.className = "pill pill-wait";
  }
}

async function exportAllCSV() {
  const btn = document.getElementById("btn-export");
  btn.disabled = true;
  btn.textContent = "Mengunduh...";

  try {
    let allRows = [];
    let from = 0;
    const step = 1000;

    while (true) {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/sensor_logs?select=*&order=seq_number.asc`,
        {
          headers: {
            ...headersSupabase,
            Range: `${from}-${from + step - 1}`
          }
        }
      );
      if (!res.ok) break;
      const chunk = await res.json();
      allRows = allRows.concat(chunk);
      if (chunk.length < step) break;
      from += step;
    }

    const header = [
      "seq_number",
      "recorded_at",
      "soil_moisture",
      "air_temp",
      "air_humidity",
      "pump_status",
      "control_method",
      "source"
    ];

    const lines = [
      "sep=,",
      header.join(","),
      ...allRows.map((r) =>
        [
          r.seq_number,
          `"${r.recorded_at}"`,
          r.soil_moisture,
          r.air_temp,
          r.air_humidity,
          r.pump_status ? "ON" : "OFF",
          r.control_method || "threshold",
          r.is_synced_batch ? "LittleFS Sync" : "Real-time"
        ].join(",")
      )
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `greenhouse_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } finally {
    btn.disabled = false;
    btn.textContent = "Export CSV";
  }
}

document.querySelectorAll(".btn-filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".btn-filter").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    renderTable();
  });
});

document.getElementById("btn-export").addEventListener("click", exportAllCSV);

fetchDashboard();
setInterval(fetchDashboard, 5000);
