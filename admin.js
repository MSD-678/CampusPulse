import { subscribeToReports, updateReportStatus } from "./firebase-config.js";

const sevWeight = { high: 3, med: 2, low: 1 };
let currentFilter = "All";
let searchQuery = "";
let sortByBatch = true;
let reports = [];
let toastTimer = null;

subscribeToReports((liveReports) => {
  reports = liveReports;
  renderTable();
});

function showToast(msg) {
  let el = document.getElementById("adminToast");
  if (!el) {
    el = document.createElement("div");
    el.id = "adminToast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

// Normalize floor strings so "1st floor" and "1st Floor" always batch together
function normalizeFloor(floor) {
  return (floor || "Unknown")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getUrgency(r) {
  return (r.votes || 1) * (sevWeight[r.sev] || 1);
}

function setFilter(status, btn) {
  currentFilter = status;
  document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  renderTable();
}

function setSearch(val) {
  searchQuery = val.trim().toLowerCase();
  renderTable();
}

function toggleSort() {
  sortByBatch = !sortByBatch;
  document.getElementById("sortBtn").textContent = sortByBatch
    ? "Sort: Floor Batching"
    : "Sort: Highest Urgency";
  renderTable();
}

async function updateStatus(id, newStatus) {
  await updateReportStatus(id, newStatus);
  showToast(`Status updated to ${newStatus}`);
}

function openPhoto(src) {
  const box = document.getElementById("photoLightbox");
  const img = document.getElementById("lightboxImg");
  if (!box || !img) return;
  img.src = src;
  box.classList.add("open");
}

function closePhoto() {
  const box = document.getElementById("photoLightbox");
  if (box) box.classList.remove("open");
}

function buildRow(r) {
  const statusText = r.status || "Open";
  const floorClean = normalizeFloor(r.floor);
  const photoCell = r.photo
    ? `<img class="admin-thumb" src="${r.photo}" alt="Issue photo" onclick="openPhoto('${r.photo}')" title="Click to zoom" />`
    : `<span class="no-photo">—</span>`;

  return `
    <tr>
      <td>
        <div class="issue-title"><span class="sev-dot sev-${r.sev || "med"}"></span>${r.title}</div>
        <div class="issue-sub">+${r.votes || 1} student upvotes</div>
      </td>
      <td>${photoCell}</td>
      <td><strong>${r.room}</strong> · ${r.asset}</td>
      <td><span class="batch-pill">${r.bldg} · ${floorClean}</span></td>
      <td><span class="score-pill">${getUrgency(r)}</span></td>
      <td>
        <select class="status-select ${statusText.replace(/\s+/g, "")}" onchange="updateStatus('${r.id}', this.value)">
          <option value="Open" ${statusText === "Open" ? "selected" : ""}>Open</option>
          <option value="In Progress" ${statusText === "In Progress" ? "selected" : ""}>In Progress</option>
          <option value="Fixed" ${statusText === "Fixed" ? "selected" : ""}>Fixed</option>
        </select>
      </td>
    </tr>`;
}

function renderTable() {
  const active = reports.filter((r) => (r.status || "Open") !== "Fixed");
  const fixed = reports.filter((r) => r.status === "Fixed");

  // Count only floors with 2+ active issues as a true "Floor Batch"
  const floorCounts = {};
  active.forEach((r) => {
    const key = `${r.bldg} - ${normalizeFloor(r.floor)}`;
    floorCounts[key] = (floorCounts[key] || 0) + 1;
  });
  const realBatches = Object.values(floorCounts).filter((count) => count >= 2).length;

  document.getElementById("kpiActive").textContent = active.length;
  document.getElementById("kpiBatches").textContent = realBatches;
  document.getElementById("kpiFixed").textContent = fixed.length;

  const archiveCount = document.getElementById("fixedArchiveCount");
  if (archiveCount) archiveCount.textContent = fixed.length;

  // Filter & sort Active Queue
  let activeList =
    currentFilter === "All"
      ? [...active]
      : active.filter((r) => (r.status || "Open") === currentFilter);

  if (searchQuery) {
    activeList = activeList.filter((r) =>
      `${r.bldg || ""} ${r.floor || ""} ${r.room || ""} ${r.asset || ""} ${r.title || ""}`
        .toLowerCase()
        .includes(searchQuery)
    );
  }

  activeList.sort((a, b) =>
    sortByBatch
      ? `${a.bldg} ${normalizeFloor(a.floor)}`.localeCompare(`${b.bldg} ${normalizeFloor(b.floor)}`) ||
        getUrgency(b) - getUrgency(a)
      : getUrgency(b) - getUrgency(a)
  );

  const tbody = document.getElementById("tableBody");
  tbody.innerHTML =
    activeList.length === 0
      ? `<tr class="empty-row"><td colspan="6">No active issues right now.</td></tr>`
      : activeList.map(buildRow).join("");

  // Render Fixed Archive Table
  const fixedBody = document.getElementById("fixedTableBody");
  if (fixedBody) {
    fixedBody.innerHTML =
      fixed.length === 0
        ? `<tr class="empty-row"><td colspan="6">No fixed issues yet.</td></tr>`
        : fixed.map(buildRow).join("");
  }
}

window.setFilter = setFilter;
window.setSearch = setSearch;
window.toggleSort = toggleSort;
window.updateStatus = updateStatus;
window.openPhoto = openPhoto;
window.closePhoto = closePhoto;