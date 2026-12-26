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

function renderTable() {
  const active = reports.filter((r) => r.status !== "Fixed");
  const fixed = reports.filter((r) => r.status === "Fixed");

  document.getElementById("kpiActive").textContent = active.length;
  document.getElementById("kpiBatches").textContent = new Set(
    active.map((r) => `${r.bldg} - ${r.floor}`)
  ).size;
  document.getElementById("kpiFixed").textContent = fixed.length;

  let list =
    currentFilter === "All"
      ? [...reports]
      : reports.filter((r) => (r.status || "Open") === currentFilter);

  if (searchQuery) {
    list = list.filter((r) =>
      `${r.bldg || ""} ${r.floor || ""} ${r.room || ""} ${r.asset || ""} ${r.title || ""}`
        .toLowerCase()
        .includes(searchQuery)
    );
  }

  list.sort((a, b) =>
    sortByBatch
      ? `${a.bldg} ${a.floor}`.localeCompare(`${b.bldg} ${b.floor}`) ||
        getUrgency(b) - getUrgency(a)
      : getUrgency(b) - getUrgency(a)
  );

  const tbody = document.getElementById("tableBody");
  if (list.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="6">No matching campus issues found.</td></tr>`;
    return;
  }

  tbody.innerHTML = list
    .map((r) => {
      const statusText = r.status || "Open";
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
          <td><strong>Room ${r.room}</strong> · ${r.asset}</td>
          <td><span class="batch-pill">${r.bldg} · ${r.floor}</span></td>
          <td><span class="score-pill">${getUrgency(r)}</span></td>
          <td>
            <select class="status-select ${statusText.replace(/\s+/g, "")}" onchange="updateStatus('${r.id}', this.value)">
              <option value="Open" ${statusText === "Open" ? "selected" : ""}>Open</option>
              <option value="In Progress" ${statusText === "In Progress" ? "selected" : ""}>In Progress</option>
              <option value="Fixed" ${statusText === "Fixed" ? "selected" : ""}>Fixed</option>
            </select>
          </td>
        </tr>`;
    })
    .join("");
}

window.setFilter = setFilter;
window.setSearch = setSearch;
window.toggleSort = toggleSort;
window.updateStatus = updateStatus;
window.openPhoto = openPhoto;
window.closePhoto = closePhoto;