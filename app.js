/* =========================================================
   Dashboard ASEAN 2000–2024 (data: World Bank WDI)
   File ini membaca DATA, COUNTRIES, DATA_META dari data.js
   ========================================================= */

// ---------- State (filter yang sedang dipilih) ----------
const state = {
  focus: "IDN",   // negara sorotan
  year: 2024      // tahun terpilih
};

const YEARS = [...new Set(DATA.map(d => d.year))].sort((a, b) => a - b);
const FIRST_YEAR = YEARS[0];
const LAST_YEAR = YEARS[YEARS.length - 1];

// ---------- Fungsi bantu ----------
const nf0 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtUSD = v => "US$" + nf0.format(v);
const fmtPop = v => v >= 1e6 ? nf1.format(v / 1e6) + " juta" : nf0.format(v);
const countryName = iso => COUNTRIES.find(c => c.iso3 === iso).name;

function row(iso, year) {
  return DATA.find(d => d.iso3 === iso && d.year === year);
}
function rowsOfYear(year) {
  return DATA.filter(d => d.year === year);
}
function seriesOf(iso, key) {
  return YEARS.map(y => row(iso, y)[key]);
}
// Rata-rata ASEAN tertimbang populasi
function weightedAvg(year, key) {
  const rows = rowsOfYear(year);
  const totalPop = rows.reduce((s, d) => s + d.population, 0);
  return rows.reduce((s, d) => s + d[key] * d.population, 0) / totalPop;
}

// Ambil warna dari variabel CSS (supaya chart ikut mode terang/gelap)
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
function theme() {
  return {
    accent: cssVar("--accent"),
    series2: cssVar("--series-2"),
    muted: cssVar("--muted-mark"),
    text: cssVar("--text-primary"),
    text2: cssVar("--text-secondary"),
    grid: cssVar("--grid"),
    axis: cssVar("--axis"),
    surface: cssVar("--surface")
  };
}

// ---------- Pengaturan umum Chart.js ----------
function applyChartDefaults() {
  const t = theme();
  Chart.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  Chart.defaults.font.size = 12;
  Chart.defaults.color = t.text2;
  Chart.defaults.borderColor = t.grid;
  Chart.defaults.plugins.tooltip.backgroundColor = t.text;
  Chart.defaults.plugins.tooltip.titleColor = t.surface;
  Chart.defaults.plugins.tooltip.bodyColor = t.surface;
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  Chart.defaults.plugins.tooltip.boxPadding = 4;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.boxHeight = 8;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.animation.duration = 900;
}

// Plugin kecil: tulis label di ujung kanan garis negara sorotan (direct label)
const endLabelPlugin = {
  id: "endLabel",
  afterDatasetsDraw(chart) {
    const opts = chart.options.plugins.endLabel;
    if (!opts || !opts.enabled) return;
    const { ctx } = chart;
    chart.data.datasets.forEach((ds, i) => {
      if (!ds.endLabel || !chart.isDatasetVisible(i)) return;
      const meta = chart.getDatasetMeta(i);
      const last = meta.data[meta.data.length - 1];
      if (!last) return;
      ctx.save();
      ctx.font = "600 12px " + Chart.defaults.font.family;
      ctx.fillStyle = theme().text;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(ds.endLabel, last.x + 8, last.y);
      ctx.restore();
    });
  }
};

// Plugin kecil: kode negara di samping setiap gelembung
const bubbleLabelPlugin = {
  id: "bubbleLabel",
  afterDatasetsDraw(chart) {
    if (chart.config.type !== "bubble") return;
    const { ctx } = chart;
    const t = theme();
    chart.data.datasets.forEach((ds, i) => {
      if (!chart.isDatasetVisible(i)) return;
      chart.getDatasetMeta(i).data.forEach((pt, j) => {
        const raw = ds.data[j];
        const r = pt.options ? pt.options.radius : 6;
        ctx.save();
        ctx.font = (raw.focus ? "700 " : "500 ") + "11px " + Chart.defaults.font.family;
        ctx.fillStyle = raw.focus ? t.text : t.text2;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(raw.iso, pt.x + r + 4, pt.y);
        ctx.restore();
      });
    });
  }
};

Chart.register(endLabelPlugin, bubbleLabelPlugin);

// Tick sumbu log yang rapi (hanya angka bulat, tanpa garis bantu kecil)
function logTicks(axis) {
  const narrow = axis.isHorizontal() && axis.width < 420;   // layar HP: tick lebih jarang
  const values = narrow ? [500, 2000, 10000, 50000] : [200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
  axis.ticks = values
    .filter(v => v >= axis.min && v <= axis.max)
    .map(v => ({ value: v }));
}

// Tempat menyimpan objek chart
const charts = {};

// =========================================================
// CHART 1: Line chart PDB per kapita (skala log)
// =========================================================
function buildGdpChart() {
  const t = theme();
  // Negara lain digambar dulu (abu-abu), negara sorotan terakhir agar di atas
  const others = COUNTRIES.filter(c => c.iso3 !== state.focus);
  const datasets = others.map(c => ({
    label: c.name,
    data: seriesOf(c.iso3, "gdpPerCapita"),
    borderColor: t.muted,
    backgroundColor: t.muted,
    borderWidth: 1.5,
    pointRadius: 0,
    pointHoverRadius: 4,
    tension: 0.25
  }));
  datasets.push({
    label: countryName(state.focus),
    endLabel: countryName(state.focus),
    data: seriesOf(state.focus, "gdpPerCapita"),
    borderColor: t.accent,
    backgroundColor: t.accent,
    borderWidth: 3,
    pointRadius: 0,
    pointHoverRadius: 6,
    tension: 0.25
  });

  charts.gdp = new Chart(document.getElementById("gdpChart"), {
    type: "line",
    data: { labels: YEARS, datasets },
    options: {
      layout: { padding: { right: window.innerWidth < 520 ? 80 : 110 } },
      interaction: { mode: "index", intersect: false },
      scales: {
        x: { grid: { display: false }, border: { color: t.axis }, ticks: { maxTicksLimit: 13, maxRotation: 0 } },
        y: {
          type: "logarithmic",
          min: 150,
          max: 120000,
          border: { display: false },
          title: { display: true, text: "US$ per orang (log)" },
          afterBuildTicks: logTicks,
          ticks: { callback: v => "$" + nf0.format(v) }
        }
      },
      plugins: {
        legend: { display: false },
        endLabel: { enabled: true },
        tooltip: {
          itemSort: (a, b) => b.parsed.y - a.parsed.y,
          callbacks: {
            label: c => ` ${c.dataset.label}: ${fmtUSD(c.parsed.y)}`
          }
        }
      }
    }
  });
}

// =========================================================
// CHART 2: Bubble chart PDB (log) vs harapan hidup, ukuran = populasi
// =========================================================
function bubblePoints() {
  const maxPop = Math.max(...DATA.map(d => d.population));
  return rowsOfYear(state.year).map(d => ({
    x: d.gdpPerCapita,
    y: d.lifeExpectancy,
    r: 5 + 20 * Math.sqrt(d.population / maxPop),   // luas gelembung ~ populasi
    iso: d.iso3,
    name: d.country,
    pop: d.population,
    focus: d.iso3 === state.focus
  }));
}

function buildBubbleChart() {
  const t = theme();
  charts.bubble = new Chart(document.getElementById("bubbleChart"), {
    type: "bubble",
    data: {
      datasets: [{
        label: "Negara ASEAN",
        data: bubblePoints(),
        backgroundColor: ctx => ctx.raw && ctx.raw.focus ? t.accent + "cc" : t.muted + "b3",
        borderColor: t.surface,
        borderWidth: 2,
        hoverBorderColor: t.text,
        hoverBorderWidth: 2
      }]
    },
    options: {
      layout: { padding: { right: 30, top: 10 } },
      scales: {
        x: {
          type: "logarithmic",
          min: 150,
          max: 150000,
          border: { color: t.axis },
          title: { display: true, text: "PDB per kapita, US$ (log)" },
          afterBuildTicks: logTicks,
          ticks: { callback: v => "$" + nf0.format(v), maxRotation: 0, autoSkip: false }
        },
        y: {
          min: 55,
          max: 86,
          border: { display: false },
          title: { display: true, text: "Harapan hidup (tahun)" }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: items => items[0].raw.name + " (" + state.year + ")",
            label: c => [
              ` PDB per kapita: ${fmtUSD(c.raw.x)}`,
              ` Harapan hidup: ${nf1.format(c.raw.y)} tahun`,
              ` Populasi: ${fmtPop(c.raw.pop)}`
            ]
          }
        }
      }
    }
  });
}

// =========================================================
// CHART 3: Line chart harapan hidup negara sorotan vs rata-rata ASEAN
// =========================================================
function buildLifeChart() {
  const t = theme();
  charts.life = new Chart(document.getElementById("lifeChart"), {
    type: "line",
    data: {
      labels: YEARS,
      datasets: [
        {
          label: countryName(state.focus),
          data: seriesOf(state.focus, "lifeExpectancy"),
          borderColor: t.accent,
          backgroundColor: t.accent,
          borderWidth: 2.5,
          pointRadius: 0,
          pointHoverRadius: 5,
          tension: 0.25
        },
        {
          label: "Rata-rata ASEAN",
          data: YEARS.map(y => weightedAvg(y, "lifeExpectancy")),
          borderColor: t.series2,
          backgroundColor: t.series2,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 5,
          tension: 0.25
        }
      ]
    },
    options: {
      interaction: { mode: "index", intersect: false },
      scales: {
        x: { grid: { display: false }, border: { color: t.axis }, ticks: { maxTicksLimit: 7, maxRotation: 0 } },
        y: { border: { display: false }, title: { display: true, text: "Harapan hidup (tahun)" }, suggestedMin: 58, suggestedMax: 85 }
      },
      plugins: {
        legend: { position: "top", align: "start" },
        tooltip: {
          callbacks: { label: c => ` ${c.dataset.label}: ${nf1.format(c.parsed.y)} tahun` }
        }
      }
    }
  });
}

// =========================================================
// CHART 4: Bar chart horizontal CO2 per kapita, 2000 vs tahun terpilih
// =========================================================
function co2Data() {
  const now = rowsOfYear(state.year).slice().sort((a, b) => b.co2PerCapita - a.co2PerCapita);
  return {
    labels: now.map(d => d.country),
    isos: now.map(d => d.iso3),
    base: now.map(d => row(d.iso3, FIRST_YEAR).co2PerCapita),
    current: now.map(d => d.co2PerCapita)
  };
}

function buildCo2Chart() {
  const t = theme();
  const d = co2Data();
  charts.co2 = new Chart(document.getElementById("co2Chart"), {
    type: "bar",
    data: {
      labels: d.labels,
      datasets: [
        {
          label: String(FIRST_YEAR),
          data: d.base,
          backgroundColor: t.muted,
          borderRadius: 4,
          borderSkipped: "start",
          barPercentage: 0.9,
          categoryPercentage: 0.75
        },
        {
          label: String(state.year),
          data: d.current,
          backgroundColor: t.accent,
          borderRadius: 4,
          borderSkipped: "start",
          barPercentage: 0.9,
          categoryPercentage: 0.75
        }
      ]
    },
    options: {
      indexAxis: "y",
      interaction: { mode: "index", intersect: false },
      scales: {
        x: {
          border: { display: false },
          title: { display: true, text: "ton CO₂e per orang" },
          beginAtZero: true
        },
        y: {
          grid: { display: false },
          border: { color: t.axis },
          ticks: {
            color: c => charts.co2 && charts.co2.$isos[c.index] === state.focus ? t.text : t.text2,
            font: c => ({ weight: charts.co2 && charts.co2.$isos[c.index] === state.focus ? "700" : "400" })
          }
        }
      },
      plugins: {
        legend: { position: "top", align: "start" },
        tooltip: {
          callbacks: {
            label: c => ` ${c.dataset.label}: ${nf2.format(c.parsed.x)} ton/orang`,
            afterBody: items => {
              const i = items[0].dataIndex;
              const ds = items[0].chart.data.datasets;
              const ratio = ds[1].data[i] / ds[0].data[i];
              return `Perubahan: ${nf1.format(ratio)}× dibanding ${FIRST_YEAR}`;
            }
          }
        }
      }
    }
  });
  charts.co2.$isos = d.isos;
  charts.co2.update("none");
}

// =========================================================
// KPI dengan animasi count-up
// =========================================================
const kpiCurrent = {};  // nilai yang sedang tampil (untuk animasi dari nilai lama)

function countUp(el, to, format, key) {
  const from = kpiCurrent[key] ?? 0;
  kpiCurrent[key] = to;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduce ? 0 : 900;
  const start = performance.now();
  cancelAnimationFrame(el._raf);
  function step(now) {
    const p = duration === 0 ? 1 : Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = format(from + (to - from) * eased);
    if (p < 1) el._raf = requestAnimationFrame(step);
  }
  el._raf = requestAnimationFrame(step);
}

function changeNote(now, then, unit, digits) {
  const diff = now - then;
  if (state.year === FIRST_YEAR) return "Tahun awal data";
  const f = digits === 0 ? nf0 : nf1;
  const sign = diff > 0 ? "+" : diff < 0 ? "−" : "±";
  return `${sign}${f.format(Math.abs(diff))}${unit} dibanding ${FIRST_YEAR}`;
}

function updateKpis() {
  const y = state.year;
  const rows = rowsOfYear(y);
  const totalPop = rows.reduce((s, d) => s + d.population, 0);
  const totalPop0 = rowsOfYear(FIRST_YEAR).reduce((s, d) => s + d.population, 0);
  const r = row(state.focus, y);
  const r0 = row(state.focus, FIRST_YEAR);

  document.querySelectorAll(".kpi-country").forEach(el => (el.textContent = r.country));

  countUp(document.getElementById("kpiPop"), totalPop, v => nf1.format(v / 1e6) + " juta", "pop");
  document.getElementById("kpiPopNote").textContent =
    `10 negara, ${y} (${changeNote(totalPop / 1e6, totalPop0 / 1e6, " juta", 1)})`;

  countUp(document.getElementById("kpiGdp"), r.gdpPerCapita, fmtUSD, "gdp");
  document.getElementById("kpiGdpNote").textContent = state.year === FIRST_YEAR
    ? "Tahun awal data"
    : `${nf1.format(r.gdpPerCapita / r0.gdpPerCapita)}× dibanding ${FIRST_YEAR}`;

  countUp(document.getElementById("kpiLife"), r.lifeExpectancy, v => nf1.format(v) + " th", "life");
  document.getElementById("kpiLifeNote").textContent = changeNote(r.lifeExpectancy, r0.lifeExpectancy, " tahun", 1);

  countUp(document.getElementById("kpiCo2"), r.co2PerCapita, v => nf2.format(v) + " t", "co2");
  document.getElementById("kpiCo2Note").textContent = state.year === FIRST_YEAR
    ? "Tahun awal data"
    : `${nf1.format(r.co2PerCapita / r0.co2PerCapita)}× dibanding ${FIRST_YEAR}`;
}

// =========================================================
// Tabel data (alternatif untuk tooltip, bisa dibaca semua orang)
// =========================================================
function updateTable() {
  const rows = rowsOfYear(state.year).slice().sort((a, b) => b.gdpPerCapita - a.gdpPerCapita);
  document.getElementById("dataTable").innerHTML = rows.map(d => `
    <tr class="${d.iso3 === state.focus ? "is-focus" : ""}">
      <td>${d.country}</td>
      <td>${nf0.format(d.gdpPerCapita)}</td>
      <td>${nf0.format(d.population)}</td>
      <td>${nf1.format(d.lifeExpectancy)}</td>
      <td>${nf2.format(d.co2PerCapita)}</td>
    </tr>`).join("");
}

// =========================================================
// Update saat filter berubah
// =========================================================
function updateFocus() {
  // Chart 1: warnai ulang, negara sorotan dipindah ke urutan terakhir (di atas)
  charts.gdp.destroy();
  buildGdpChart();
  // Chart 2
  charts.bubble.data.datasets[0].data = bubblePoints();
  charts.bubble.update();
  // Chart 3
  const life = charts.life.data.datasets[0];
  life.label = countryName(state.focus);
  life.data = seriesOf(state.focus, "lifeExpectancy");
  charts.life.update();
  // Chart 4 (hanya tebal label sumbu)
  charts.co2.update();
  updateKpis();
  updateTable();
}

function updateYear(animate = true) {
  document.getElementById("yearLabel").textContent = state.year;
  document.querySelectorAll(".yearText").forEach(el => (el.textContent = state.year));
  // Chart 2
  charts.bubble.data.datasets[0].data = bubblePoints();
  charts.bubble.update(animate ? undefined : "none");
  // Chart 4
  const d = co2Data();
  charts.co2.$isos = d.isos;
  charts.co2.data.labels = d.labels;
  charts.co2.data.datasets[0].data = d.base;
  charts.co2.data.datasets[1].data = d.current;
  charts.co2.data.datasets[1].label = String(state.year);
  charts.co2.update(animate ? undefined : "none");
  updateKpis();
  updateTable();
}

// ---------- Tombol putar: animasi tahun 2000 -> 2024 ----------
let playTimer = null;
function stopPlay() {
  clearInterval(playTimer);
  playTimer = null;
  const btn = document.getElementById("playBtn");
  btn.textContent = "▶ Putar";
  btn.setAttribute("aria-pressed", "false");
}
function startPlay() {
  const btn = document.getElementById("playBtn");
  const range = document.getElementById("yearRange");
  if (state.year === LAST_YEAR) state.year = FIRST_YEAR - 1;
  btn.textContent = "❚❚ Jeda";
  btn.setAttribute("aria-pressed", "true");
  playTimer = setInterval(() => {
    state.year += 1;
    range.value = state.year;
    updateYear();
    if (state.year >= LAST_YEAR) stopPlay();
  }, 700);
}

// ---------- Rebuild semua chart (dipakai saat mode gelap/terang berganti) ----------
function buildAll() {
  Object.values(charts).forEach(c => c.destroy());
  applyChartDefaults();
  buildGdpChart();
  buildBubbleChart();
  buildLifeChart();
  buildCo2Chart();
}

// =========================================================
// Mulai
// =========================================================
function init() {
  const select = document.getElementById("countrySelect");
  select.innerHTML = COUNTRIES.map(c => `<option value="${c.iso3}">${c.name}</option>`).join("");
  select.value = state.focus;
  select.addEventListener("change", e => {
    state.focus = e.target.value;
    updateFocus();
  });

  const range = document.getElementById("yearRange");
  range.min = FIRST_YEAR;
  range.max = LAST_YEAR;
  range.value = state.year;
  range.addEventListener("input", e => {
    stopPlay();
    state.year = Number(e.target.value);
    updateYear(false);
  });

  document.getElementById("playBtn").addEventListener("click", () => {
    playTimer ? stopPlay() : startPlay();
  });

  buildAll();
  updateYear(false);

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    buildAll();
  });
}

init();
