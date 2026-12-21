
const $ = (id) => document.getElementById(id);
const setText = (id, value) => {
  const element = $(id);
  if (element) element.textContent = String(value);
};
const setHTML = (id, value) => {
  const element = $(id);
  if (element) element.innerHTML = value;
};

const els = {
  x1: $("x1"),
  y1: $("y1"),
  x2: $("x2"),
  y2: $("y2"),
  calculate: $("calculateBtn"),
  example: $("exampleBtn"),
  reset: $("resetBtn"),
  message: $("message"),
  results: $("results"),
  tableBody: $("tableBody"),
  canvas: $("ddaCanvas"),
  play: $("playBtn"),
  pause: $("pauseBtn"),
  continue: $("continueBtn"),
  replay: $("replayBtn"),
  animationReset: $("animationResetBtn"),
  speed: $("speedSelect"),
  speedSlider: $("speedSlider"),
  progress: $("progressBar"),
  status: $("animationStatus"),
  stepIndicator: $("stepIndicator"),
  historyModal: $("historyModal"),
  historyCanvas: $("historyCanvas"),
  historyDetailBody: $("historyDetailBody")
};

const HISTORY_LIMIT = 10;
const MAX_DDA_STEPS = 10000;
const HISTORY_KEYS = {
  shallow: "dda_history_shallow_v1",
  steep: "dda_history_steep_v1"
};
const HISTORY_BODIES = {
  shallow: $("historyShallowBody"),
  steep: $("historySteepBody")
};

let calculation = null;
let animationTimer = null;
let animationIndex = 0;
let isPlaying = false;
let detailCalculation = null;

function formatNumber(value, maxDigits = 6) {
  if (Math.abs(value) < 1e-10) value = 0;

  return Number(value.toFixed(maxDigits))
    .toString()
    .replace(".", ",");
}

function formatFormulaNumber(value) {
  return formatNumber(value, 6);
}

function formatSlope(data) {
  if (data.steps === 0) return "Tidak terdefinisi";
  if (data.dx === 0) return data.dy < 0 ? "−Infinity" : "Infinity";
  return formatNumber(data.slope);
}

function roundPixel(value) {
  // Pembulatan ke bilangan terdekat;
  // nilai .5 dibulatkan ke arah positif.
  return Math.round(value);
}

// MEMBACA INPUT KOORDINAT

function readInputs() {
  const values = [
    els.x1.value,
    els.y1.value,
    els.x2.value,
    els.y2.value
  ];

  if (values.some(v => v.trim() === "")) {
    throw new Error(
      "Semua koordinat X1, Y1, X2, dan Y2 wajib diisi."
    );
  }

  const numbers = values.map(Number);

  if (!numbers.every(Number.isFinite)) {
    throw new Error(
      "Koordinat harus berupa bilangan yang valid."
    );
  }

  if (!numbers.every(Number.isSafeInteger)) {
    throw new Error(
      "Gunakan koordinat bilangan bulat agar jumlah iterasi pixel dapat dihitung secara tepat."
    );
  }

  return {
    x1: numbers[0],
    y1: numbers[1],
    x2: numbers[2],
    y2: numbers[3]
  };
}

// PERHITUNGAN ALGORITMA DDA

function calculateDDA(p) {
  const dx = p.x2 - p.x1;
  const dy = p.y2 - p.y1;
  const absDX = Math.abs(dx);
  const absDY = Math.abs(dy);
  const steps = Math.max(absDX, absDY);

  if (!Number.isSafeInteger(steps) || steps > MAX_DDA_STEPS) {
    throw new Error(
      `Jumlah langkah harus antara 0 dan ${MAX_DDA_STEPS} agar tabel dan visualisasi tetap responsif.`
    );
  }

  const slope = dx === 0 ? (dy === 0 ? null : (dy < 0 ? -Infinity : Infinity)) : dy / dx;
  const stepX = steps === 0 ? 0 : dx / steps;
  const stepY = steps === 0 ? 0 : dy / steps;
  const directionX = Math.sign(dx);

  const rows = [];

  for (let i = 0; i <= steps; i++) {
    const x = p.x1 + i * stepX;
    const y = p.y1 + i * stepY;

    rows.push({
      i,
      no: i + 1,
      x,
      y,
      xPixel: roundPixel(x),
      yPixel: roundPixel(y),
      formulaX: `${p.x1} + (${i} × ${formatFormulaNumber(stepX)})`,
      formulaY: `${p.y1} + (${i} × ${formatFormulaNumber(stepY)})`
    });
  }

  return {
    ...p,
    dx,
    dy,
    slope,
    steps,
    stepX,
    stepY,
    directionX,
    method: steps === 0 ? "point" :
      (dx === 0 ? "vertical" :
      (dy === 0 ? "horizontal" :
      (absDX === absDY ? "diagonal" :
      (absDX > absDY ? "shallow" : "steep")))),
    rows
  };
}

// MENAMPILKAN PESAN

function showMessage(text, type = "error") {
  if (!els.message) return;
  els.message.textContent = text;
  els.message.className = `message ${type}`;
}

function clearMessage() {
  if (!els.message) return;
  els.message.textContent = "";
  els.message.className = "message";
}

// MENAMPILKAN HASIL MATEMATIS

function renderMath(data) {
  const methodCondition = {
    point: "Titik awal dan akhir sama ✓",
    vertical: "Garis vertikal: ΔX = 0 ✓",
    horizontal: "Garis horizontal: ΔY = 0 ✓",
    diagonal: "|ΔX| = |ΔY| · Garis diagonal 45° ✓",
    shallow: `|ΔX| = ${Math.abs(data.dx)} > |ΔY| = ${Math.abs(data.dy)} ✓`,
    steep: `|ΔX| = ${Math.abs(data.dx)} < |ΔY| = ${Math.abs(data.dy)} ✓`
  }[data.method];
  const steps = [
    [
      "01 · Selisih X",
      `ΔX = X2 − X1 = ${data.x2} − ${data.x1} = ${data.dx}`
    ],
    [
      "02 · Selisih Y",
      `ΔY = Y2 − Y1 = ${data.y2} − ${data.y1} = ${data.dy}`
    ],
    [
      "03 · Slope",
      `m = ΔY / ΔX = ${data.dy} / ${data.dx} = ${formatSlope(data)}`
    ],
    [
      "04 · Kondisi",
      methodCondition
    ],
    [
      "05 · Increment X",
      `X bertambah ${formatNumber(data.stepX)} pada setiap iterasi`
    ],
    [
      "06 · Increment Y",
      `Y bertambah ${formatNumber(data.stepY)} pada setiap iterasi`
    ]
  ];

  $("mathSteps").innerHTML = steps.map(([label, formula]) =>
    `
      <div class="math-step">
        <span>${label}</span>
        <code>${formula}</code>
      </div>
    `
  ).join("");

  $("stepExplanation").textContent =
    `Steps = max(|ΔX|, |ΔY|) = ${data.steps}. Untuk setiap langkah, X = X + ${formatNumber(data.stepX)} dan Y = Y + ${formatNumber(data.stepY)}; pembulatan hanya diterapkan saat menentukan pixel.`;

  const explanations = {
    point: ["Satu titik", "Titik awal dan akhir sama. DDA menghasilkan satu baris tanpa melakukan pembagian atau iterasi."],
    vertical: ["Garis vertikal", "Pada garis vertikal, ΔX = 0 sehingga X increment bernilai 0 dan Y bergerak satu satuan pada setiap langkah."],
    horizontal: ["Garis horizontal", "Pada garis horizontal, ΔY = 0 sehingga Y increment bernilai 0 dan X bergerak satu satuan pada setiap langkah."],
    diagonal: ["Garis diagonal 45°", "Perubahan absolut X dan Y sama. Kedua koordinat bergerak satu satuan pada setiap langkah."],
    shallow: ["Mengapa ΔX mendominasi?", "Pada garis cenderung mendatar, |ΔX| lebih besar sehingga setiap iterasi maju pada sumbu X; perubahan Y mengikuti increment ΔY / Steps."],
    steep: ["Mengapa ΔY mendominasi?", "Pada garis cenderung tegak, |ΔY| lebih besar sehingga setiap iterasi maju pada sumbu Y; perubahan X mengikuti increment ΔX / Steps."]
  };
  $("explanationTitle").textContent = explanations[data.method][0];
  $("explanationText").textContent = explanations[data.method][1];
  $("formulaX").textContent = `X = X1 + (i × ${formatNumber(data.stepX)})`;
  $("formulaY").textContent = `Y = Y1 + (i × ${formatNumber(data.stepY)})`;
}

// MEMBUAT TABEL ITERASI

function renderTable(data) {

  els.tableBody.innerHTML = data.rows.map(r => `
    <tr data-index="${r.i}">
      <td>${r.no}</td>
      <td>${r.i}</td>
      <td>${r.i === 0 ? formatNumber(data.x1) : formatNumber(data.rows[r.i - 1].x)}</td>
      <td>${r.i === 0 ? formatNumber(data.y1) : formatNumber(data.rows[r.i - 1].y)}</td>
      <td>${formatNumber(r.x)}</td>
      <td>${formatNumber(r.y)}</td>
      <td>${r.xPixel}</td>
      <td>${r.yPixel}</td>
    </tr>
  `).join("");

  $("tableCount").textContent =
    `${data.rows.length} baris data`;
}

// MENAMPILKAN METRIK

function renderMetrics(data) {

  $("deltaX").textContent =
    formatNumber(data.dx);

  $("deltaY").textContent =
    formatNumber(data.dy);

  $("slope").textContent =
    formatSlope(data);

  $("iterationCount").textContent =
    data.rows.length;
  $("stepsValue").textContent = data.steps;
  $("xIncrement").textContent = formatNumber(data.stepX);
  $("yIncrement").textContent = formatNumber(data.stepY);
  $("slopeType").textContent =
    ({
      point: "Satu titik",
      vertical: "Vertikal",
      horizontal: "Horizontal",
      diagonal: "Diagonal 45°",
      shallow: "Mendatar",
      steep: "Tegak"
    })[data.method];
  $("conditionLabel").textContent =
    ({
      point: "X1=X2 dan Y1=Y2",
      vertical: "ΔX = 0",
      horizontal: "ΔY = 0",
      diagonal: "|ΔX| = |ΔY|",
      shallow: "|ΔX| > |ΔY|",
      steep: "|ΔX| < |ΔY|"
    })[data.method];

  updateAutomaticMethodCard(data);
}

function updateAutomaticMethodCard(data) {
  const labels = {
    point: ["SATU TITIK", "Satu titik · tidak ada iterasi", "Satu Titik", "Steps = 0 · X increment = 0 · Y increment = 0"],
    vertical: ["GARIS VERTIKAL", "ΔX Dominan? Tidak · Garis vertikal", "|ΔX| = 0 dan |ΔY| > 0", "Steps = |ΔY| · X increment = 0"],
    horizontal: ["GARIS HORIZONTAL", "ΔY Dominan? Tidak · Garis horizontal", "|ΔY| = 0 dan |ΔX| > 0", "Steps = |ΔX| · Y increment = 0"],
    diagonal: ["GARIS DIAGONAL", "Diagonal 45° · kedua sumbu sama", "|ΔX| = |ΔY|", "Steps = |ΔX| = |ΔY|"],
    shallow: ["ΔX DOMINAN", "Garis cenderung mendatar", "|ΔX| > |ΔY| · Sumbu X menjadi langkah utama", "Steps = |ΔX| · Y increment = ΔY / Steps"],
    steep: ["ΔY DOMINAN", "Garis cenderung tegak", "|ΔX| < |ΔY| · Sumbu Y menjadi langkah utama", "Steps = |ΔY| · X increment = ΔX / Steps"]
  };
  const [kicker, note, detail, formula] = labels[data.method];
  $("methodAutoKicker").textContent = kicker;
  $("methodSelectionNote").textContent = note;
  $("methodAutoDetail").textContent = detail;
  $("methodAutoFormula").textContent = formula;
  $("methodAutoCard").dataset.method = data.method;
}

// MEMPERSIAPKAN CANVAS

function getCanvasContext(canvas = els.canvas) {
  const rect = canvas.getBoundingClientRect();

  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.max(
    1,
    Math.round(rect.width * dpr)
  );

  canvas.height = Math.max(
    1,
    Math.round(rect.height * dpr)
  );

  const ctx = canvas.getContext("2d");

  ctx.setTransform(
    dpr,
    0,
    0,
    dpr,
    0,
    0
  );

  return {
    ctx,
    width: rect.width,
    height: rect.height
  };
}

// MENGGAMBAR GRAFIK KOORDINAT KARTESIUS

function drawGraph(
  data,
  revealCount = data.rows.length,
  activeIndex = -1,
  canvas = els.canvas,
  scaleElement = $("graphScale")
) {

  if (!data) return;

  const {
    ctx,
    width,
    height
  } = getCanvasContext(canvas);

  ctx.clearRect(0, 0, width, height);

  // Mengambil seluruh koordinat pixel
  const xs = data.rows.map(r => r.xPixel)
    .concat([data.x1, data.x2]);

  const ys = data.rows.map(r => r.yPixel)
    .concat([data.y1, data.y2]);

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);

  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  // Jarak tepi grafik
  const pad = {
    left: 48,
    right: 25,
    top: 25,
    bottom: 38
  };

  const availableW = Math.max(
    20,
    width - pad.left - pad.right
  );

  const availableH = Math.max(
    20,
    height - pad.top - pad.bottom
  );

  // Menentukan skala grafik
  const scale = Math.max(
    8,
    Math.min(
      availableW / (spanX + 2),
      availableH / (spanY + 2)
    )
  );

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const originX = width / 2 - centerX * scale;
  const originY = height / 2 + centerY * scale;

  // Konversi koordinat matematika ke koordinat Canvas
  const sx = x => originX + x * scale;
  const sy = y => originY - y * scale;

  const xStart = Math.floor(
    (pad.left - originX) / scale
  );

  const xEnd = Math.ceil(
    (width - pad.right - originX) / scale
  );

  const yStart = Math.floor(
    (originY - (height - pad.bottom)) / scale
  );

  const yEnd = Math.ceil(
    (originY - pad.top) / scale
  );

  // MENGGAMBAR GRID

  ctx.lineWidth = 1;
  ctx.strokeStyle = "#edf1f6";
  ctx.fillStyle = "#8391a5";
  ctx.font = "10px Inter, Arial";

  for (let x = xStart; x <= xEnd; x++) {

    const px = sx(x);

    ctx.beginPath();
    ctx.moveTo(px, pad.top);
    ctx.lineTo(px, height - pad.bottom);
    ctx.stroke();

    if (
      x % Math.max(1, Math.ceil(26 / scale)) === 0
    ) {
      ctx.fillText(
        String(x),
        px - 4,
        Math.min(
          height - 10,
          Math.max(12, sy(0) + 16)
        )
      );
    }
  }

  for (let y = yStart; y <= yEnd; y++) {

    const py = sy(y);

    ctx.beginPath();
    ctx.moveTo(pad.left, py);
    ctx.lineTo(width - pad.right, py);
    ctx.stroke();

    if (
      y % Math.max(1, Math.ceil(26 / scale)) === 0
    ) {
      ctx.fillText(
        String(y),
        Math.max(5, sx(0) - 19),
        py + 3
      );
    }
  }

  // MENGGAMBAR SUMBU KARTESIUS

  ctx.strokeStyle = "#9aa9bc";
  ctx.lineWidth = 1.6;

  if (
    sy(0) >= pad.top &&
    sy(0) <= height - pad.bottom
  ) {
    ctx.beginPath();
    ctx.moveTo(pad.left, sy(0));
    ctx.lineTo(width - pad.right, sy(0));
    ctx.stroke();
  }

  if (
    sx(0) >= pad.left &&
    sx(0) <= width - pad.right
  ) {
    ctx.beginPath();
    ctx.moveTo(sx(0), pad.top);
    ctx.lineTo(sx(0), height - pad.bottom);
    ctx.stroke();
  }

  ctx.fillStyle = "#65748b";
  ctx.font = "bold 11px Inter, Arial";

  ctx.fillText(
    "X",
    width - 17,
    Math.min(
      height - 8,
      Math.max(13, sy(0) - 9)
    )
  );

  ctx.fillText(
    "Y",
    Math.max(8, sx(0) + 8),
    15
  );

  // Menggambar segmen yang sudah dicapai oleh iterasi DDA.
  const visibleRows = data.rows.slice(0, revealCount);
  if (visibleRows.length > 1) {
    const first = visibleRows[0];
    const last = visibleRows[visibleRows.length - 1];
    const gradient = ctx.createLinearGradient(
      sx(first.xPixel), sy(first.yPixel),
      sx(last.xPixel), sy(last.yPixel)
    );
    gradient.addColorStop(0, "#2876ed");
    gradient.addColorStop(1, "#25c6df");
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx(first.xPixel), sy(first.yPixel));
    visibleRows.slice(1).forEach(row => {
      ctx.lineTo(sx(row.xPixel), sy(row.yPixel));
    });
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    if (activeIndex > 0) {
      ctx.shadowColor = "#36c9f5";
      ctx.shadowBlur = 14;
    }
    ctx.stroke();
    ctx.restore();
  }

  // MENGGAMBAR PIXEL HASIL DDA

  data.rows.slice(0, revealCount).forEach(
    (r, index) => {

      const px = sx(r.xPixel);
      const py = sy(r.yPixel);

      const active = index === activeIndex;

      ctx.save();

      if (active) {
        ctx.shadowColor = "#2789ff";
        ctx.shadowBlur = 18;
      }

      // Warna titik awal, akhir, dan pixel
      ctx.fillStyle =
        index === 0
          ? "#18b779"
          : (
              index === data.rows.length - 1
                ? "#e34d59"
                : "#2676e8"
            );

      const size = active ? 10 : 7;

      ctx.beginPath();
      ctx.arc(px, py, size / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Label koordinat setiap pixel
      ctx.fillStyle = "#50627d";
      ctx.font = "10px Inter, Arial";

      const label =
        `(${r.xPixel},${r.yPixel})`;

      ctx.fillText(
        label,
        px + 8,
        py - 9
      );
    }
  );

  if (scaleElement) {
    scaleElement.textContent =
      `Skala: ${formatNumber(scale, 2)} px / satuan`;
  }
}

// HIGHLIGHT BARIS TABEL

function highlightRow(index) {

  document.querySelectorAll(
    "#tableBody tr"
  ).forEach(row => {

    row.classList.toggle(
      "active-row",
      Number(row.dataset.index) === index
    );
    const status = row.querySelector(".process-status");
    if (status) {
      const rowIndex = Number(row.dataset.index);
      status.textContent = rowIndex < index ? "Selesai" :
        (rowIndex === index ? "Diproses" : "Menunggu");
    }

  });
}

// MEMPERBARUI ANIMASI

function updateAnimation(index) {

  animationIndex = index;

  drawGraph(
    calculation,
    Math.min(
      index + 1,
      calculation.rows.length
    ),
    index
  );

  highlightRow(index);

  els.progress.style.width =
    `${((index + 1) / calculation.rows.length) * 100}%`;

  const r = calculation.rows[index];

  els.status.textContent =
    `Iterasi ${index + 1} dari ${calculation.rows.length} · Pixel (${r.xPixel}, ${r.yPixel})`;
  els.stepIndicator.textContent =
    `Langkah ${index} dari ${calculation.steps} · Pixel (${r.xPixel}, ${r.yPixel})`;
}

// MENGHENTIKAN ANIMASI

function stopAnimation() {

  if (animationTimer) {
    clearInterval(animationTimer);
  }

  animationTimer = null;

  isPlaying = false;

  if (els.pause) els.pause.disabled = true;
  if (els.play) els.play.disabled = false;
  if (els.continue) els.continue.disabled = true;
}

// MEMULAI ANIMASI

function playAnimation() {

  if (!calculation) return;

  if (isPlaying) return;

  if (
    animationIndex >= calculation.rows.length - 1
  ) {
    animationIndex = -1;
  }

  isPlaying = true;

  els.play.disabled = true;
  els.pause.disabled = false;
  els.continue.disabled = true;

  const tick = () => {

    const next = animationIndex + 1;

    updateAnimation(next);

    if (
      next >= calculation.rows.length - 1
    ) {

      stopAnimation();
      highlightRow(calculation.rows.length);
      els.status.textContent =
        "Animasi selesai. Semua pixel telah dibentuk.";
      els.stepIndicator.textContent =
        `Selesai · ${calculation.steps} langkah, ${calculation.rows.length} pixel`;

      return;
    }
  };

  tick();

  if (isPlaying) {
    animationTimer = setInterval(
      tick,
      Number(els.speedSlider.value)
    );
  }
}

// PAUSE ANIMASI

function pauseAnimation() {

  if (!isPlaying) return;
  stopAnimation();
  els.play.disabled = true;
  els.continue.disabled = false;

  if (calculation) {

    els.status.textContent =
      `Animasi dijeda pada iterasi ${Math.max(0, animationIndex + 1)}.`;

  }
}

function continueAnimation() {
  if (!calculation || isPlaying) return;
  if (animationIndex >= calculation.rows.length - 1) {
    resetAnimation();
    return;
  }
  playAnimation();
}

function resetAnimation() {
  stopAnimation();
  if (!calculation) return;
  animationIndex = -1;
  drawGraph(calculation, 0, -1);
  highlightRow(-1);
  els.progress.style.width = "0%";
  els.status.textContent = "Animasi siap. Tekan “Jalankan Animasi DDA” untuk memulai.";
  els.stepIndicator.textContent = `Langkah 0 dari ${calculation.steps}`;
  els.play.disabled = false;
  els.continue.disabled = true;
}

// MENGULANG ANIMASI

function replayAnimation() {

  stopAnimation();

  if (!calculation) return;

  animationIndex = -1;

  drawGraph(
    calculation,
    0,
    -1
  );

  highlightRow(-1);

  els.progress.style.width = "0%";

  els.status.textContent =
    "Animasi diulang dari titik awal.";

  playAnimation();
}

function getHistoryCategory(data) {
  if (data.method === "shallow") return "shallow";
  if (data.method === "steep") return "steep";
  return null;
}

function readHistory(category) {
  const raw = localStorage.getItem(HISTORY_KEYS[category]);
  if (!raw) return [];

  let entries;
  try {
    entries = JSON.parse(raw);
  } catch (error) {
    throw new Error(`Data histori ${category} tidak dapat dibaca. Hapus histori kategori tersebut untuk memperbaikinya.`);
  }
  if (!Array.isArray(entries)) {
    throw new Error(`Format histori ${category} tidak valid.`);
  }

  entries.forEach(entry => {
    if (!entry ||
        typeof entry.id !== "string" ||
        typeof entry.createdAt !== "string" ||
        !Number.isFinite(Date.parse(entry.createdAt)) ||
        ![entry.x1, entry.y1, entry.x2, entry.y2].every(Number.isSafeInteger)) {
      throw new Error(`Ada data histori ${category} yang tidak valid.`);
    }

    const dx = entry.x2 - entry.x1;
    const dy = entry.y2 - entry.y1;
    const absDX = Math.abs(dx);
    const absDY = Math.abs(dy);
    let actualCategory;
    if (dx === 0 || dy === 0 || absDX === absDY) {
      actualCategory = "invalid";
    } else {
      actualCategory = absDX > absDY ? "shallow" : "steep";
    }
    if (actualCategory !== category) {
      throw new Error(`Kategori histori ${category} tidak cocok dengan koordinatnya.`);
    }
  });

  return entries
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, HISTORY_LIMIT);
}

function showHistoryNotice(text, type = "success") {
  const notice = $("historyNotice");
  if (!notice) return;
  notice.textContent = text;
  notice.className = `history-notice ${type}`;
}

function createHistoryCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = String(value);
  row.appendChild(cell);
  return cell;
}

function createHistoryAction(label, action, category, id) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `btn ${action === "detail" ? "btn-light" : "btn-ghost"} btn-small history-action`;
  button.textContent = label;
  button.dataset.historyAction = action;
  button.dataset.category = category;
  button.dataset.id = id;
  return button;
}

function renderHistoryCategory(category, entries) {
  const body = HISTORY_BODIES[category];
  if (!body) {
    throw new Error(`Tabel histori untuk kategori ${category} tidak ditemukan.`);
  }
  body.replaceChildren();

  if (!entries.length) {
    const row = document.createElement("tr");
    const cell = createHistoryCell(row, "Belum ada histori pada kategori ini.");
    cell.colSpan = 10;
    cell.className = "empty-history";
    body.appendChild(row);
    return;
  }

  entries.forEach((entry, index) => {
    const dx = entry.x2 - entry.x1;
    const dy = entry.y2 - entry.y1;
    const row = document.createElement("tr");
    createHistoryCell(row, index + 1);
    createHistoryCell(row, new Date(entry.createdAt).toLocaleString("id-ID"));
    createHistoryCell(row, `(${entry.x1}, ${entry.y1})`);
    createHistoryCell(row, `(${entry.x2}, ${entry.y2})`);
    createHistoryCell(row, dx);
    createHistoryCell(row, dy);
    createHistoryCell(row, Math.abs(dx));
    createHistoryCell(row, Math.abs(dy));
    createHistoryCell(row, Math.max(Math.abs(dx), Math.abs(dy)));

    const actionCell = document.createElement("td");
    actionCell.className = "history-actions";
    actionCell.append(
      createHistoryAction("Detail", "detail", category, entry.id),
      createHistoryAction("Delete", "delete", category, entry.id)
    );
    row.appendChild(actionCell);
    body.appendChild(row);
  });
}

function animateStatistic(element, target) {
  if (!element) return;
  const end = Number(target);
  const start = Number(element.textContent) || 0;
  const animationId = (Number(element.dataset.animationId) || 0) + 1;
  element.dataset.animationId = String(animationId);

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    element.textContent = String(end);
    return;
  }

  const startedAt = performance.now();
  const duration = 360;
  const update = now => {
    if (element.dataset.animationId !== String(animationId)) return;
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = String(Math.round(start + (end - start) * eased));
    if (progress < 1) requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}

function renderHistoryDashboard() {
  if (!document.querySelector("#history")) return true;
  try {
    const histories = {
      steep: readHistory("steep"),
      shallow: readHistory("shallow")
    };
    Object.keys(histories).forEach(category => {
      renderHistoryCategory(category, histories[category]);
    });

    const allEntries = Object.values(histories).flat();
    const newest = [...allEntries].sort((a, b) =>
      Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
    animateStatistic($("statTotal"), allEntries.length);
    animateStatistic($("statSteep"), histories.steep.length);
    animateStatistic($("statShallow"), histories.shallow.length);
    animateStatistic($("statPixels"), allEntries.reduce((total, entry) =>
      total + Math.max(Math.abs(entry.x2 - entry.x1), Math.abs(entry.y2 - entry.y1)) + 1, 0
    ));
    setText("statLatest", newest.length
      ? `(${newest[0].x1}, ${newest[0].y1}) → (${newest[0].x2}, ${newest[0].y2})`
      : "Belum ada");
    setText("statLatestTime", newest.length
      ? new Date(newest[0].createdAt).toLocaleString("id-ID")
      : "—");
    setText("historyStorageStatus", "LocalStorage aktif");
    return true;
  } catch (error) {
    console.error("Gagal membaca histori DDA:", error);
    setText("historyStorageStatus", "Histori gagal dimuat");
    showHistoryNotice(error.message, "error");
    return false;
  }
}

function saveHistory(data) {
  const category = getHistoryCategory(data);
  if (!category) {
    showHistoryNotice("Kasus ini ditampilkan, tetapi tidak ditambahkan ke histori kategori mendatar atau tegak.", "info");
    return;
  }
  try {
    const entries = readHistory(category);
    entries.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      createdAt: new Date().toISOString(),
      x1: data.x1,
      y1: data.y1,
      x2: data.x2,
      y2: data.y2
    });
    localStorage.setItem(
      HISTORY_KEYS[category],
      JSON.stringify(entries.slice(0, HISTORY_LIMIT))
    );
    if (renderHistoryDashboard()) {
      showHistoryNotice("Perhitungan berhasil disimpan ke histori browser.", "success");
    }
  } catch (error) {
    console.error("Gagal menyimpan histori DDA:", error);
    showHistoryNotice(`Perhitungan selesai, tetapi histori gagal disimpan: ${error.message}`, "error");
  }
}

function deleteHistoryEntry(category, id) {
  const entries = readHistory(category);
  const entry = entries.find(item => item.id === id);
  if (!entry || !window.confirm("Hapus histori perhitungan ini?")) return;

  localStorage.setItem(
    HISTORY_KEYS[category],
    JSON.stringify(entries.filter(item => item.id !== id))
  );
  if (renderHistoryDashboard()) {
    showHistoryNotice("Satu histori telah dihapus.", "success");
  }
}

function clearHistoryCategory(category) {
  const titles = {
    steep: "garis cenderung tegak",
    shallow: "garis cenderung mendatar"
  };
  if (!window.confirm(`Hapus semua histori untuk ${titles[category]}?`)) return;

  localStorage.removeItem(HISTORY_KEYS[category]);
  if (renderHistoryDashboard()) {
    showHistoryNotice(`Histori ${titles[category]} telah dihapus.`, "success");
  }
}

function appendDetailMetric(container, label, value) {
  const item = document.createElement("div");
  const term = document.createElement("span");
  const description = document.createElement("strong");
  term.textContent = label;
  description.textContent = String(value);
  item.append(term, description);
  container.appendChild(item);
}

function openHistoryDetails(category, id) {
  try {
    const entry = readHistory(category).find(item => item.id === id);
    if (!entry) {
      showHistoryNotice("Histori yang dipilih sudah tidak tersedia.", "error");
      return;
    }

    detailCalculation = calculateDDA(entry, "auto");
    const data = detailCalculation;
    const summary = $("historyDetailSummary");
    summary.replaceChildren();
    appendDetailMetric(summary, "Tanggal & waktu", new Date(entry.createdAt).toLocaleString("id-ID"));
    appendDetailMetric(summary, "Titik awal", `(${data.x1}, ${data.y1})`);
    appendDetailMetric(summary, "Titik akhir", `(${data.x2}, ${data.y2})`);
    appendDetailMetric(summary, "ΔX / ΔY", `${data.dx} / ${data.dy}`);
    appendDetailMetric(summary, "|ΔX| / |ΔY|", `${Math.abs(data.dx)} / ${Math.abs(data.dy)}`);
    appendDetailMetric(summary, "Jenis kemiringan", data.method === "diagonal" ? "Diagonal 45°" : (data.method === "steep" ? "Cenderung tegak" : "Cenderung mendatar"));
    appendDetailMetric(summary, "Steps", data.steps);
    appendDetailMetric(summary, "X increment", formatNumber(data.stepX));
    appendDetailMetric(summary, "Y increment", formatNumber(data.stepY));
    appendDetailMetric(summary, "Jumlah pixel", data.rows.length);

    const detailSteps = $("historyDetailSteps");
    detailSteps.replaceChildren();
    [
      ["Selisih koordinat", `ΔX = ${data.x2} − ${data.x1} = ${data.dx}; ΔY = ${data.y2} − ${data.y1} = ${data.dy}`],
      ["Jumlah langkah", `Steps = max(|${data.dx}|, |${data.dy}|) = ${data.steps}`],
      ["Increment", `X increment = ${formatNumber(data.stepX)}; Y increment = ${formatNumber(data.stepY)}`],
      ["Pembulatan pixel", "Pixel = (Math.round(X), Math.round(Y))"]
    ].forEach(([label, formula]) => {
      const step = document.createElement("div");
      step.className = "math-step";
      const title = document.createElement("span");
      const value = document.createElement("code");
      title.textContent = label;
      value.textContent = formula;
      step.append(title, value);
      detailSteps.appendChild(step);
    });

    els.historyDetailBody.replaceChildren();
    data.rows.forEach(rowData => {
      const row = document.createElement("tr");
      [
        rowData.no,
        formatNumber(rowData.x),
        formatNumber(rowData.y),
        formatNumber(data.stepX),
        formatNumber(data.stepY),
        rowData.xPixel,
        rowData.yPixel,
        `(${rowData.xPixel}, ${rowData.yPixel})`
      ].forEach(value => createHistoryCell(row, value));
      els.historyDetailBody.appendChild(row);
    });

    els.historyModal.classList.remove("hidden");
    els.historyModal.focus();
    requestAnimationFrame(() => drawGraph(
      data,
      data.rows.length,
      -1,
      els.historyCanvas,
      null
    ));
  } catch (error) {
    console.error("Gagal membuka detail histori DDA:", error);
    showHistoryNotice(`Detail histori tidak dapat dibuka: ${error.message}`, "error");
  }
}

function closeHistoryDetails() {
  els.historyModal.classList.add("hidden");
  detailCalculation = null;
}

function findNearestGraphPoint(data, canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  const xs = data.rows.map(row => row.xPixel).concat([data.x1, data.x2]);
  const ys = data.rows.map(row => row.yPixel).concat([data.y1, data.y2]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = { left: 48, right: 25, top: 25, bottom: 38 };
  const scale = Math.max(8, Math.min(
    Math.max(20, width - pad.left - pad.right) / (Math.max(1, maxX - minX) + 2),
    Math.max(20, height - pad.top - pad.bottom) / (Math.max(1, maxY - minY) + 2)
  ));
  const originX = width / 2 - ((minX + maxX) / 2) * scale;
  const originY = height / 2 + ((minY + maxY) / 2) * scale;
  const pointerX = clientX - rect.left;
  const pointerY = clientY - rect.top;

  return data.rows.reduce((nearest, row, index) => {
    const x = originX + row.xPixel * scale;
    const y = originY - row.yPixel * scale;
    const distance = Math.hypot(pointerX - x, pointerY - y);
    return distance < nearest.distance ? { row, index, distance, x, y } : nearest;
  }, { distance: Infinity });
}

function setupGraphTooltip(canvas, tooltip, getData) {
  canvas.addEventListener("pointermove", event => {
    const data = getData();
    if (!data) return;
    const point = findNearestGraphPoint(data, canvas, event.clientX, event.clientY);
    if (point.distance > 15) {
      tooltip.classList.add("hidden");
      return;
    }
    tooltip.textContent = `Iterasi ${point.index + 1} · Pixel (${point.row.xPixel}, ${point.row.yPixel}) · X=${formatNumber(point.row.x)}, Y=${formatNumber(point.row.y)}`;
    tooltip.style.left = `${Math.max(6, Math.min(point.x + 12, canvas.clientWidth - 250))}px`;
    tooltip.style.top = `${Math.max(6, Math.min(point.y - 36, canvas.clientHeight - 42))}px`;
    tooltip.classList.remove("hidden");
  });
  canvas.addEventListener("pointerleave", () => tooltip.classList.add("hidden"));
  canvas.addEventListener("click", event => {
    const data = getData();
    if (!data) return;
    const point = findNearestGraphPoint(data, canvas, event.clientX, event.clientY);
    if (point.distance <= 15) {
      tooltip.textContent = `Pixel terpilih (${point.row.xPixel}, ${point.row.yPixel})`;
      tooltip.classList.remove("hidden");
    }
  });
}

// PROSES PERHITUNGAN UTAMA

function processCalculation(options = {}) {

  stopAnimation();

  try {

    // Membaca input koordinat
    const input = readInputs();

    // Menghitung algoritma DDA
    calculation = calculateDDA(input);

    clearMessage();

    // Menampilkan hasil perhitungan
    renderMetrics(calculation);

    // Menampilkan rumus matematis
    renderMath(calculation);

    // Membuat tabel iterasi
    renderTable(calculation);

    if (options.saveHistory !== false) {
      saveHistory(calculation);
    }

    // Menampilkan bagian hasil
    els.results.classList.remove("hidden");

    animationIndex = -1;

    // Menampilkan grafik awal
    drawGraph(
      calculation,
      0,
      -1
    );

    highlightRow(-1);

    els.progress.style.width = "0%";

    els.status.textContent =
      "Tekan “Jalankan Animasi DDA” untuk melihat pembentukan garis.";
    els.stepIndicator.textContent =
      `Langkah 0 dari ${calculation.steps}`;

    els.play.disabled = false;
    els.pause.disabled = true;

    // Mengarahkan halaman ke hasil
    if (options.scroll !== false) {
      els.results.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }

  } catch (error) {

    calculation = null;

    els.results.classList.add("hidden");

    if (options.reportErrors !== false) {
      showMessage(error.message, "error");
    }

  }
}

// RESET SELURUH DATA

function resetAll() {

  stopAnimation();

  // Mengosongkan seluruh input
  [
    els.x1,
    els.y1,
    els.x2,
    els.y2
  ].filter(Boolean).forEach(input => {
    input.value = "";
  });

  calculation = null;
  animationIndex = -1;

  clearMessage();

  // Menyembunyikan hasil
  if (els.results) els.results.classList.add("hidden");

  // Menghapus tabel
  if (els.tableBody) els.tableBody.innerHTML = "";

  // Mengatur ulang progress
  if (els.progress) els.progress.style.width = "0%";

  if (els.status) {
    els.status.textContent =
      "Tekan “Jalankan Animasi DDA” untuk melihat pembentukan garis.";
  }
  if (els.stepIndicator) els.stepIndicator.textContent = "Langkah 0 dari 0";

  // Menghapus gambar Canvas
  if (els.canvas) {
    const ctx = els.canvas.getContext("2d");
    ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  }
}

// MENGGUNAKAN CONTOH DARI PDF

function useExample() {
  els.x1.value = 2;
  els.y1.value = 3;
  els.x2.value = 7;
  els.y2.value = 5;
  processCalculation();
}

// EVENT LISTENER TOMBOL

if (els.calculate) els.calculate.addEventListener("click", processCalculation);
if (els.example) els.example.addEventListener("click", useExample);
if (els.reset) els.reset.addEventListener("click", resetAll);
if (els.play) els.play.addEventListener("click", playAnimation);
if (els.pause) els.pause.addEventListener("click", pauseAnimation);
if (els.continue) els.continue.addEventListener("click", continueAnimation);
if (els.animationReset) els.animationReset.addEventListener("click", resetAnimation);
if (els.replay) els.replay.addEventListener("click", replayAnimation);

// MENGATUR KECEPATAN ANIMASI

function restartAnimationAtCurrentStep() {
  if (!isPlaying) return;
  stopAnimation();
  playAnimation();
}

if (els.speed) els.speed.addEventListener("change", () => {
  els.speedSlider.value = els.speed.value;
  restartAnimationAtCurrentStep();
});

if (els.speedSlider) els.speedSlider.addEventListener("input", () => {
  const delay = Number(els.speedSlider.value);
  els.speed.value = delay < 465 ? "280" : (delay < 875 ? "650" : "1100");
  restartAnimationAtCurrentStep();
});

[els.x1, els.y1, els.x2, els.y2].filter(Boolean).forEach(input => {
  input.addEventListener("input", () => {
    if ([els.x1, els.y1, els.x2, els.y2].every(field => field && field.value.trim() !== "")) {
      processCalculation({ scroll: false, saveHistory: false });
    }
  });
});

// MENYESUAIKAN GRAFIK SAAT UKURAN LAYAR BERUBAH

window.addEventListener(
  "resize",
  () => {

    if (calculation) {

      drawGraph(
        calculation,
        Math.max(0, animationIndex + 1),
        animationIndex
      );

    }

  }
);

// PROSES OTOMATIS SAAT WEBSITE DIBUKA
if (els.x1) {
  processCalculation({ scroll: false, saveHistory: false });
  if (els.canvas) setupGraphTooltip(els.canvas, $("graphTooltip"), () => calculation);
}

if (els.historyCanvas) {
  setupGraphTooltip(els.historyCanvas, $("historyGraphTooltip"), () => detailCalculation);
}

if ($("closeHistoryModal")) $("closeHistoryModal").addEventListener("click", closeHistoryDetails);
if (els.historyModal) els.historyModal.addEventListener("click", event => {
  if (event.target === els.historyModal) closeHistoryDetails();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && els.historyModal && !els.historyModal.classList.contains("hidden")) {
    closeHistoryDetails();
  }
});

const historySection = document.querySelector("#history");
if (historySection) {
  renderHistoryDashboard();
  historySection.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.historyAction === "detail") {
      openHistoryDetails(button.dataset.category, button.dataset.id);
    } else if (button.dataset.historyAction === "delete") {
      try {
        deleteHistoryEntry(button.dataset.category, button.dataset.id);
      } catch (error) {
        console.error("Gagal menghapus histori DDA:", error);
        showHistoryNotice(`Histori gagal dihapus: ${error.message}`, "error");
      }
    } else if (button.dataset.clearHistory) {
      try {
        clearHistoryCategory(button.dataset.clearHistory);
      } catch (error) {
        console.error("Gagal menghapus histori DDA:", error);
        showHistoryNotice(`Histori gagal dihapus: ${error.message}`, "error");
      }
    }
  });
}

$("showAllPointsBtn")?.addEventListener("click", () => {
  if (!calculation) return;
  animationIndex = calculation.rows.length - 1;
  drawGraph(calculation, calculation.rows.length, -1);
  highlightRow(calculation.rows.length);
  els.progress.style.width = "100%";
  els.status.textContent = `${calculation.rows.length} pixel DDA ditampilkan.`;
  els.stepIndicator.textContent = `Semua titik · ${calculation.steps} langkah`;
  stopAnimation();
});

setTimeout(() => {
  const pageLoader = $("pageLoader");
  if (pageLoader) pageLoader.classList.add("loaded");
}, 450);

