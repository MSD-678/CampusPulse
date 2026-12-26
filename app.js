// app.js
import { addReport, upvoteReport, subscribeToReports } from "./firebase-config.js";

const buildingCoords = {
  "Academic Block": { x: 21, y: 28 },
  "Girls Hostel": { x: 57, y: 22 },
  "Central Library": { x: 74, y: 59 },
  "Campus Canteen": { x: 29, y: 74 },
  "Computer Labs": { x: 62, y: 86 }
};

let activeFilter = "All";
let uploadedPhotoData = "";
let issues = [];
const votedIds = new Set(JSON.parse(localStorage.getItem("cp_voted") || "[]"));

// Real-time listener from Firestore
subscribeToReports((liveReports) => {
  issues = liveReports;
  render();
});

function setFilter(filter, btn) {
  activeFilter = filter;
  document.querySelectorAll(".filter-pill").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  render();
}

function matchesFilter(item) {
  if (activeFilter === "All") return true;
  if (activeFilter === "High") return item.sev === "high";
  const text = `${item.asset || ""} ${item.title || ""}`.toLowerCase();
  if (activeFilter === "Crowd") return text.includes("crowd") || text.includes("quiet");
  if (activeFilter === "Wi-Fi") return text.includes("wi-fi") || text.includes("wifi");
  return true;
}

function render() {
  const feed = document.getElementById("feedList");
  const map = document.getElementById("campusMap");
  const filtered = issues.filter(matchesFilter);

  document.getElementById("issueCount").textContent = `${filtered.length} Active Pins`;
  map.querySelectorAll(".pin").forEach((p) => p.remove());
  feed.innerHTML = "";

  filtered.forEach((item) => {
    const pin = document.createElement("div");
    pin.className = `pin ${item.sev || "med"}`;
    pin.style.left = `${item.x ?? 50}%`;
    pin.style.top = `${item.y ?? 50}%`;
    pin.title = `${item.bldg} • Room ${item.room} • ${item.asset}: ${item.title}`;
    map.appendChild(pin);

    const isVoted = votedIds.has(String(item.id));
    const statusText = item.status || "Open";
    const statusCls = "status-" + statusText.replace(/\s+/g, "");

    const card = document.createElement("div");
    card.className = `issue-card ${item.sev || "med"}`;
    card.innerHTML = `
      <div class="issue-meta"><span>${item.bldg} · ${item.floor}</span><span>Room ${item.room}</span></div>
      <div class="issue-title">${item.title}</div>
      ${item.photo ? `<img class="thumb" src="${item.photo}" alt="Issue photo" />` : ""}
      <div class="issue-footer">
        <div class="badges">
          <span class="tag">${item.asset}</span>
          <span class="status-badge ${statusCls}">${statusText}</span>
        </div>
        <button class="upvote-btn ${isVoted ? "voted" : ""}" onclick="upvote('${item.id}')">
          ${isVoted ? "✓" : "+1"} (${item.votes || 1})
        </button>
      </div>`;
    feed.appendChild(card);
  });
}

async function upvote(id) {
  if (votedIds.has(String(id))) return;
  votedIds.add(String(id));
  localStorage.setItem("cp_voted", JSON.stringify([...votedIds]));
  await upvoteReport(id);
}

const photoInput = document.getElementById("photoInput");
if (photoInput) {
  photoInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    const preview = document.getElementById("photoPreview");
    if (!file) {
      uploadedPhotoData = "";
      preview.style.display = "none";
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      uploadedPhotoData = ev.target.result;
      preview.src = uploadedPhotoData;
      preview.style.display = "block";
    };
    reader.readAsDataURL(file);
  });
}

function selectBuilding(name) {
  document.getElementById("bldgInput").value = name;
  openModal();
}

function detectLocation() {
  const status = document.getElementById("gpsStatus");
  const dot = document.getElementById("userDot");
  if (!navigator.geolocation) {
    status.textContent = "GPS not supported";
    return;
  }
  status.textContent = "Locating...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      status.textContent = `GPS locked (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`;
      dot.style.left = "48%";
      dot.style.top = "48%";
      dot.style.display = "block";
    },
    () => {
      status.textContent = "GPS blocked — click a building manually";
    }
  );
}

function openModal() { document.getElementById("reportModal").classList.add("open"); }
function closeModal() { document.getElementById("reportModal").classList.remove("open"); }

document.getElementById("reportForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const bldg = document.getElementById("bldgInput").value;
  const base = buildingCoords[bldg] || { x: 50, y: 50 };

  await addReport({
    bldg,
    floor: document.getElementById("floorInput").value.trim(),
    room: document.getElementById("roomInput").value.trim(),
    asset: document.getElementById("assetInput").value.trim(),
    title: document.getElementById("titleInput").value.trim(),
    sev: document.getElementById("sevInput").value,
    photo: uploadedPhotoData,
    x: Math.min(92, Math.max(8, base.x + (Math.random() - 0.5) * 10)),
    y: Math.min(90, Math.max(10, base.y + (Math.random() - 0.5) * 8))
  });

  uploadedPhotoData = "";
  const preview = document.getElementById("photoPreview");
  if (preview) preview.style.display = "none";
  e.target.reset();
  closeModal();
});

// Expose functions for HTML onclick buttons
window.setFilter = setFilter;
window.upvote = upvote;
window.selectBuilding = selectBuilding;
window.detectLocation = detectLocation;
window.openModal = openModal;
window.closeModal = closeModal;