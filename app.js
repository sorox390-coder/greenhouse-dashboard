const SUPABASE_URL = "https://ehgwtskgjuytmizezufr.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVoZ3d0c2tnanV5dG1pemV6dWZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MzYyOTEsImV4cCI6MjExMjIxMjI5MX0.c8hVQ2AaMUBDMWkJvm6_3gGiRNw7-JAqb40y9bGqJkE";

let sensorChart = null;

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
  document.getElementById("val-sync-count").textContent = `${latest.seq_number}`;
  document.getElementById("val-sync-detail").textContent =
    `No. urut terakhir (${batchCount} pulihan LittleFS di 30 log ini)`;
  document.getElementById("sync-badge").textContent =
    `Sinkron: ${new Date(latest.created_at).toLocaleTimeString("id-ID")}`;

  const ordered = [...rows].reverse();
  const labels = ordered.map((r) => new Date(r.recorded_at).toLocaleTimeString("id-ID"));
  const soilData = ordered.map((r) => r.soil_moisture);
  const tempData = ordered.map((r) => r.air_temp);
  const humData = ordered.map((r) => r.air_humidity);

  if (!sensorChart) {
    const ctx = document.getElementById("sensorChart").getContext("2d");
    sensorChart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          { label: "Kelembapan Tanah (%)", data: soilData, borderColor: "#16a34a", tension: 0.3 },
          { label: "Suhu Udara (°C)", data: tempData, borderColor: "#ea580c", tension: 0.3 },
          { label: "Kelembapan Udara (%)", data: humData, borderColor: "#0284c7", tension: 0.3 },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false },
    });
  } else {
    sensorChart.data.labels = labels;
    sensorChart.data.datasets[0].data = soilData;
    sensorChart.data.datasets[1].data = tempData;
    sensorChart.data.datasets[2].data = humData;
    sensorChart.update();
  }

  const tbody = document.getElementById("history-body");
  tbody.innerHTML = rows
    .slice(0, 15)
    .map(
      (r) => `
      <tr>
        <td>#${r.seq_number}</td>
        <td>${new Date(r.recorded_at).toLocaleString("id-ID")}</td>
        <td>${r.soil_moisture.toFixed(1)} %</td>
        <td>${r.air_temp.toFixed(1)} °C / ${r.air_humidity.toFixed(1)} %</td>
        <td class="${r.pump_status ? "tag-on" : "tag-off"}">${r.pump_status ? "ON" : "OFF"}</td>
        <td>${r.is_synced_batch ? "LittleFS Sync" : "Real-time"}</td>
      </tr>
    `
    )
    .join("");
}

fetchSensorData();
setInterval(fetchSensorData, 10000);
