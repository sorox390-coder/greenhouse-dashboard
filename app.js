const SUPABASE_URL = "https://ehgwtskgjuytmizezufr.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVoZ3d0c2tnanV5dG1pemV6dWZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MzYyOTEsImV4cCI6MjExMjIxMjI5MX0.c8hVQ2AaMUBDMWkJvm6_3gGiRNw7-JAqb40y9bGqJkE";

let soilChart = null;
let tempChart = null;
let humChart = null;
let latestRows = [];
let activeFilter = "all";

async function fetchSensorData() {
  const endpoint = `${SUPABASE_URL}/rest/v1/sensor_logs?select=*&order=seq_number.desc&limit=30`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (!res.ok) throw new Error("Gagal mengambil data");
    const rows = await res.json();

    if (rows.length === 0) return;

    latestRows = rows;
    updateDashboard(rows);
  } catch (err) {
    console.error(err);
    document.getElementById("conn-badge").textContent = "Gagal Koneksi Server";
    document.getElementById("conn-badge").className = "badge offline";
  }
}

function updateDashboard(rows) {
  const latest = rows[0];

  document.getElementById("val-soil").textContent = `${latest.soil_moisture.toFixed(1)} %`;
  const soilStatusEl = document.getElementById("val-soil-status");
  if (latest.soil_moisture < 50) {
    soilStatusEl.textContent = "Kondisi: Kering (Pompa Aktif)";
  } else if (latest.soil_moisture <= 75) {
    soilStatusEl.textContent = "Kondisi: Optimal (Lembap)";
  } else {
    soilStatusEl.textContent = "Kondisi: Basah / Jenuh";
  }

  document.getElementById("val-temp").textContent = `${latest.air_temp.toFixed(1)} °C`;
  document.getElementById("val-hum").textContent = `${latest.air_humidity.toFixed(1)} %`;

  const pumpEl = document.getElementById("val-pump");
  pumpEl.textContent = latest.pump_status ? "ON (Menyiram)" : "OFF";
  pumpEl.className = `value ${latest.pump_status ? "pump-on" : "pump-off"}`;
  document.getElementById("val-pump-time").textContent =
    `Update: ${new Date(latest.recorded_at).toLocaleTimeString("id-ID")}`;

  const diffSeconds = (Date.now() - new Date(latest.created_at).getTime()) / 1000;
  const connBadge = document.getElementById("conn-badge");
  if (diffSeconds < 90) {
    connBadge.textContent = "ESP32 Online";
    connBadge.className = "badge online";
  } else {
    connBadge.textContent = `ESP32 Offline (${Math.floor(diffSeconds / 60)}m lalu)`;
    connBadge.className = "badge offline";
  }

  const batchCount = rows.filter((r) => r.is_synced_batch).length;
  const realtimeCount = rows.length - batchCount;
  document.getElementById("val-sync-count").textContent = `${latest.seq_number}`;
  document.getElementById("val-sync-detail").textContent =
    `${batchCount} pulihan LittleFS (30 log terbaru)`;
  document.getElementById("sync-badge").textContent =
    `Sinkron: ${new Date(latest.created_at).toLocaleTimeString("id-ID")}`;

  document.getElementById("sum-realtime").textContent = `Real-time: ${realtimeCount}`;
  document.getElementById("sum-littlefs").textContent = `LittleFS Sync: ${batchCount}`;

  const ordered = [...rows].reverse();
  const labels = ordered.map((r) =>
    new Date(r.recorded_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
  );
  const soilData = ordered.map((r) => r.soil_moisture);
  const tempData = ordered.map((r) => r.air_temp);
  const humData = ordered.map((r) => r.air_humidity);
  const thresholdLine = ordered.map(() => 50);

  // 1. Grafik Kelembapan Tanah + Threshold 50%
  if (!soilChart) {
    soilChart = new Chart(document.getElementById("soilChart").getContext("2d"), {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Kelembapan Tanah (%)",
            data: soilData,
            borderColor: "#16a34a",
            backgroundColor: "rgba(22, 163, 74, 0.10)",
            fill: true,
            borderWidth: 2.5,
            pointRadius: 3,
            tension: 0.25,
          },
          {
            label: "Batas Threshold (50%)",
            data: thresholdLine,
            borderColor: "#ef4444",
            borderDash: [6, 6],
            borderWidth: 1.8,
            pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        scales: {
          y: { min: 0, max: 100, ticks: { stepSize: 20 }, grid: { color: "rgba(148,163,184,0.16)" } },
          x: { ticks: { maxTicksLimit: 8 }, grid: { display: false } },
        },
      },
    });
  } else {
    soilChart.data.labels = labels;
    soilChart.data.datasets[0].data = soilData;
    soilChart.data.datasets[1].data = thresholdLine;
    soilChart.update();
  }

  // 2. Grafik Suhu Udara (Skala terfokus agar fluktuasi terlihat jelas)
  if (!tempChart) {
    tempChart = new Chart(document.getElementById("tempChart").getContext("2d"), {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Suhu Udara (°C)",
            data: tempData,
            borderColor: "#ea580c",
            backgroundColor: "rgba(234, 88, 12, 0.10)",
            fill: true,
            borderWidth: 2.5,
            pointRadius: 2.5,
            tension: 0.25,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { suggestedMin: 20, suggestedMax: 40, grid: { color: "rgba(148,163,184,0.16)" } },
          x: { ticks: { maxTicksLimit: 6 }, grid: { display: false } },
        },
      },
    });
  } else {
    tempChart.data.labels = labels;
    tempChart.data.datasets[0].data = tempData;
    tempChart.update();
  }

  // 3. Grafik Kelembapan Udara
  if (!humChart) {
    humChart = new Chart(document.getElementById("humChart").getContext("2d"), {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Kelembapan Udara (%)",
            data: humData,
            borderColor: "#0284c7",
            backgroundColor: "rgba(2, 132, 199, 0.10)",
            fill: true,
            borderWidth: 2.5,
            pointRadius: 2.5,
            tension: 0.25,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { min: 0, max: 100, ticks: { stepSize: 20 }, grid: { color: "rgba(148,163,184,0.16)" } },
          x: { ticks: { maxTicksLimit: 6 }, grid: { display: false } },
        },
      },
    });
  } else {
    humChart.data.labels = labels;
    humChart.data.datasets[0].data = humData;
    humChart.update();
  }

  renderTable();
}

function setFilter(filterType, btn) {
  activeFilter = filterType;
  document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  renderTable();
}

function renderTable() {
  let filtered = latestRows;
  if (activeFilter === "pump_on") {
    filtered = latestRows.filter((r) => r.pump_status);
  } else if (activeFilter === "littlefs") {
    filtered = latestRows.filter((r) => r.is_synced_batch);
  }

  const tbody = document.getElementById("history-body");
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7">Tidak ada data untuk filter ini.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .slice(0, 20)
    .map(
      (r) => `
      <tr>
        <td><strong>#${r.seq_number}</strong></td>
        <td>${new Date(r.recorded_at).toLocaleString("id-ID")}</td>
        <td><strong>${r.soil_moisture.toFixed(1)} %</strong></td>
        <td>${r.air_temp.toFixed(1)} °C</td>
        <td>${r.air_humidity.toFixed(1)} %</td>
        <td><span class="pill ${r.pump_status ? "pill-blue" : "pill-gray"}">${r.pump_status ? "ON (Menyiram)" : "OFF"}</span></td>
        <td><span class="pill ${r.is_synced_batch ? "pill-amber" : "pill-green"}">${r.is_synced_batch ? "LittleFS Sync" : "Real-time"}</span></td>
      </tr>
    `
    )
    .join("");
}

async function exportCSV() {
  let allRows = [];
  let offset = 0;
  const pageSize = 1000;

  try {
    while (true) {
      const endpoint = `${SUPABASE_URL}/rest/v1/sensor_logs?select=*&order=seq_number.asc&limit=${pageSize}&offset=${offset}`;
      const res = await fetch(endpoint, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      });
      const batch = await res.json();
      allRows = allRows.concat(batch);
      if (batch.length < pageSize) break;
      offset += pageSize;
    }

    if (!allRows.length) return alert("Belum ada data untuk diunduh.");

    const header = "sep=,\nseq_number,recorded_at,soil_moisture,air_temp,air_humidity,pump_status,control_method,sumber_kirim\n";
    const body = allRows
      .map((r) =>
        [
          r.seq_number,
          r.recorded_at,
          r.soil_moisture,
          r.air_temp,
          r.air_humidity,
          r.pump_status ? "ON" : "OFF",
          r.control_method,
          r.is_synced_batch ? "LittleFS_Sync" : "Real-time",
        ].join(",")
      )
      .join("\n");

    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `greenhouse-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    alert("Gagal mengunduh CSV.");
  }
}

fetchSensorData();
setInterval(fetchSensorData, 10000);
