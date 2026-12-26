// admin.js
import { subscribeToReports, updateReportStatus } from "./firebase-config.js";

const sevWeight = { high: 3, med: 2, low: 1 };
let currentFilter = "All";
let sortByBatch = true;
let reports = [];

// Real-time listener from Firestore
subscribeToReports((liveReports) => {
  reports = liveReports;
  renderTable();
});

function getUrgency(r) {
  return (r.votes || 1) * (sevWeight[r.sev] || 1);
}

function setFilter(status, btn) {
  currentFilter = status;
  document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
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

  list.sort((a, b) =>
    sortByBatch
      ? `${a.bldg} ${a.floor}`.localeCompare(`${b.bldg} ${b.floor}`) ||
        getUrgency(b) - getUrgency(a)
      : getUrgency(b) - getUrgency(a)
  );

  document.getElementById("tableBody").innerHTML = list
    .map((r) => {
      const statusText = r.status || "Open";
      return `
        <tr>
          <td>
            <div class="issue-title"><span class="sev-dot sev-${r.sev || "med"}"></span>${r.title}</div>
            <div class="issue-sub">+${r.votes || 1} student upvotes</div>
          </td>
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

// Expose functions for HTML onclick/onchange handlers
window.setFilter = setFilter;
window.toggleSort = toggleSort;
window.updateStatus = updateStatus;