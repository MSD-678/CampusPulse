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
let toastTimer = null;
const votedIds = new Set(JSON.parse(localStorage.getItem("cp_voted") || "[]"));

// Real-time listener from Firestore
subscribeToReports((liveReports) => {
  issues = liveReports;
  render();
});

// Floating toast notification helper
function showToast(msg) {
  let el = document.getElementById("cpToast");
  if (!el) {
    el = document.createElement("div");
    el.id = "cpToast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

// Scroll to & highlight feed card when its map pin is clicked
function focusCard(id) {
  const card = document.getElementById(`card-${id}`);
  if (!card) return;
  card.scrollIntoView({ behavior: "smooth", block: "center" });
  card.classList.add("highlight");
  setTimeout(() => card.classList.remove("highlight"), 1500);
}

// Shrink phone photos before saving to Firestore (stays well under 1 MB)
function compressImage(file, maxWidth = 720, quality = 0.7) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function setFilter(filter, btn) {
  activeFilter = filter;
  document.querySelectorAll(".filter-pill").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  render();
}

function matchesFilter(item) {
  if (activeFilter === "All") return true;
  if (activeFilter === "High") return item.sev === "high" && item.status !== "Fixed";
  const text = `${item.asset || ""} ${item.title || ""}`.toLowerCase();
  if (activeFilter === "Crowd") return text.includes("crowd") || text.includes("quiet");
  if (activeFilter === "Wi-Fi") return text.includes("wi-fi") || text.includes("wifi");
  return true;
}

function render() {
  const feed = document.getElementById("feedList");
  const map = document.getElementById("campusMap");
  const filtered = issues.filter(matchesFilter);

  document.getElementById("issueCount").textContent = `${filtered.length} Active Pin${filtered.length === 1 ? "" : "s"}`;
  map.querySelectorAll(".pin").forEach((p) => p.remove());
  feed.innerHTML = "";

  if (filtered.length === 0) {
    feed.innerHTML = `<div class="empty-state">No issues under <strong>${activeFilter}</strong> right now.</div>`;
    return;
  }

  filtered.forEach((item) => {
    const statusText = item.status || "Open";
    const pinColorClass = statusText === "Fixed" ? "low" : (item.sev || "med");

    const pin = document.createElement("div");
    pin.className = `pin ${pinColorClass}`;
    pin.style.left = `${item.x ?? 50}%`;
    pin.style.top = `${item.y ?? 50}%`;
    pin.title = `[${statusText}] ${item.bldg} • Room ${item.room} • ${item.asset}: ${item.title}`;
    pin.addEventListener("click", (e) => {
      e.stopPropagation();
      focusCard(item.id);
    });
    map.appendChild(pin);

    const isVoted = votedIds.has(String(item.id));
    const statusCls = "status-" + statusText.replace(/\s+/g, "");

    const card = document.createElement("div");
    card.id = `card-${item.id}`;
    card.className = `issue-card ${pinColorClass}`;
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
  if (votedIds.has(String(id))) {
    showToast("You already upvoted this issue");
    return;
  }
  votedIds.add(String(id));
  localStorage.setItem("cp_voted", JSON.stringify([...votedIds]));
  await upvoteReport(id);
  showToast("Upvoted (+1)!");
}

// Photo upload with auto-compression
const photoInput = document.getElementById("photoInput");
if (photoInput) {
  photoInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    const preview = document.getElementById("photoPreview");
    if (!file) {
      uploadedPhotoData = "";
      preview.style.display = "none";
      return;
    }
    uploadedPhotoData = await compressImage(file);
    preview.src = uploadedPhotoData;
    preview.style.display = "block";
    showToast("Photo compressed & ready");
  });
}

// Smart Auto-Tagger
const titleInput = document.getElementById("titleInput");
if (titleInput) {
  titleInput.addEventListener("input", () => {
    const text = titleInput.value.toLowerCase();
    const sevSelect = document.getElementById("sevInput");
    const assetInput = document.getElementById("assetInput");

    if (/(leak|spark|shock|fire|no power|broken ac|geyser|flood)/.test(text)) {
      sevSelect.value = "high";
    } else if (/(wi-fi|wifi|slow|fan|light|hot water|crowded|queue)/.test(text)) {
      sevSelect.value = "med";
    } else if (/(quiet|empty|seats|open|clean)/.test(text)) {
      sevSelect.value = "low";
    }

    if (!assetInput.value.trim()) {
      if (text.includes("ac")) assetInput.value = "AC-2";
      else if (text.includes("wi-fi") || text.includes("wifi")) assetInput.value = "Wi-Fi AP";
      else if (text.includes("fan")) assetInput.value = "Fan-1";
      else if (text.includes("geyser") || text.includes("hot water")) assetInput.value = "Geyser-1";
      else if (text.includes("crowd") || text.includes("quiet") || text.includes("seats")) assetInput.value = "Crowd";
    }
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
      showToast("Live GPS locked!");
    },
    () => {
      status.textContent = "GPS blocked — click a building manually";
      showToast("Location blocked — tap a building instead");
    }
  );
}

function openModal() { document.getElementById("reportModal").classList.add("open"); }
function closeModal() { document.getElementById("reportModal").classList.remove("open"); }

document.getElementById("reportForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const submitBtn = e.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = "Pinning...";

  try {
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
    showToast(`Pinned to ${bldg}!`);
  } catch (err) {
    console.error(err);
    showToast("Failed to save — try again");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Pin to Map";
  }
});

window.setFilter = setFilter;
window.upvote = upvote;
window.selectBuilding = selectBuilding;
window.detectLocation = detectLocation;
window.openModal = openModal;
window.closeModal = closeModal;