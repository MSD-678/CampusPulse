import { addReport, upvoteReport, subscribeToReports } from "./firebase-config.js";

const buildingCoords = {
  "CSE Block": { x: 36, y: 28 },
  "GH Mess":   { x: 82, y: 18 },
  "GH Court":  { x: 86, y: 24 },
  "Senior GH": { x: 93, y: 20 }
};

const zoneIcons = {
  "CSE Block": "💻",
  "GH Mess":   "🍽️",
  "GH Court":  "🏸",
  "Senior GH": "🏠"
};

const CAMPUS_BOUNDS = {
  north: 13.3607,
  south: 13.3568,
  west: 80.1388,
  east: 80.1432
};

const legacyZoneMap = {
  "Academic Block": "CSE Block",
  "Central Library": "CSE Block",
  "Girls Hostel": "Senior GH"
};

const cseRoomAssets = [
  ...Array.from({ length: 9 }, (_, i) => `Fan ${i + 1}`),
  ...Array.from({ length: 10 }, (_, i) => `Light ${i + 1}`),
  "AC", "Projector", "Wi-Fi AP", "PC / System", "Water / Sink"
];

const blockConfig = {
  "CSE Block": {
    hasCrowdOption: true,
    floors: ["Ground Floor", "1st Floor", "2nd Floor"],
    areasByFloor: {
      "Ground Floor": [
        "CSBS Dept (Top)",
        "Classroom (e.g. CS101)",
        "Library (Bottom)",
        "PE Room (Right)",
        "CSE Small Seminar Hall (Right)",
        "Girls Washroom (Top-Left)",
        "Boys Washroom (Top-Right)"
      ],
      "1st Floor": [
        "IT Dept (Top)",
        "Classroom (e.g. CS207)",
        "Lab Bays 1–6 (Bottom)",
        "Lab Bay 7 (Left)",
        "Lab Bay 8 (Right)",
        "Girls Washroom (Top-Left)",
        "Boys Washroom (Top-Right)"
      ],
      "2nd Floor": [
        "CSE Dept (Top)",
        "Classroom (e.g. CS304)",
        "Big CSE Seminar Hall (Top)",
        "Girls Washroom (Top-Left)",
        "Boys Washroom (Top-Right)"
      ]
    },
    assets: cseRoomAssets,
    crowdAssets: ["Library: Quiet & Seats Open", "Library: Moderate", "Library: Full / No Seats"]
  },
  "Senior GH": {
    hasCrowdOption: false,
    floors: ["Ground Floor", "1st Floor", "2nd Floor", "3rd Floor"],
    roomSeriesBase: {
      "Ground Floor": 100,
      "1st Floor": 200,
      "2nd Floor": 300,
      "3rd Floor": 400
    },
    areasByFloor: {
      default: [
        "Hostel Room",
        "Washroom — Top-Left Corner",
        "Washroom — Bottom-Right Corner",
        "Corridor / Water Cooler"
      ]
    },
    assets: ["AC-1", "AC-2", "Fan-1", "Fan-2", "Wi-Fi AP", "Water Cooler", "Light"],
    washroomAssets: ["Sink (1–6)", "Bathing Room (1–5)", "Toilet (1–7)", "Geyser / Hot Water", "Water Supply", "Light"]
  },
  "GH Mess": {
    hasCrowdOption: true,
    floors: ["Ground Floor"],
    areasByFloor: {
      default: ["Dining Hall", "Serving Counter", "Wash Area"]
    },
    assets: [
      ...Array.from({ length: 20 }, (_, i) => `Fan ${i + 1}`),
      "Water Cooler", "Cleanliness", "Light"
    ],
    crowdAssets: ["Mess: Short Queue", "Mess: Moderate Crowd", "Mess: Heavy Rush"]
  },
  "GH Court": {
    hasCrowdOption: true,
    floors: ["Ground Floor"],
    areasByFloor: {
      default: [
        "Badminton Court 1",
        "Badminton Court 2",
        "Seating Area (24 Seats)",
        "Park Exercise Machines",
        "Ganesha Temple (GH Gate)"
      ]
    },
    assets: ["Court Floodlight", "Net / Flooring", "Seating Bench", "Park Machine", "Cleanliness"],
    crowdAssets: ["Court: Empty / Open", "Court: Moderate", "Court: Full / Waiting"]
  }
};

let activeFilter = "All";
let uploadedPhotoData = "";
let issues = [];
let toastTimer = null;
let rereportSource = null;

const votedIds = new Set(JSON.parse(localStorage.getItem("cp_voted") || "[]"));
const dismissedFixedIds = new Set(JSON.parse(localStorage.getItem("cp_dismissed_fixed") || "[]"));
const flaggedIds = new Set(JSON.parse(localStorage.getItem("cp_flagged") || "[]"));
const commentsMap = JSON.parse(localStorage.getItem("cp_comments") || "{}");
const openCommentsSet = new Set();

subscribeToReports((liveReports) => {
  issues = liveReports;
  render();
});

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
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function showLockedZone(name) {
  showToast(`${name} is not active yet — tap CSE Block, Senior GH, GH Mess, or GH Court.`);
}

function dismissFixed(id) {
  dismissedFixedIds.add(String(id));
  localStorage.setItem("cp_dismissed_fixed", JSON.stringify([...dismissedFixedIds]));
  render();
  showToast("Removed from your feed");
}

function toggleComments(id) {
  const key = String(id);
  if (openCommentsSet.has(key)) {
    openCommentsSet.delete(key);
  } else {
    openCommentsSet.add(key);
  }
  const box = document.getElementById(`comments-${key}`);
  if (box) box.classList.toggle("open");
}

function submitComment(event, id) {
  event.preventDefault();
  const key = String(id);
  const input = document.getElementById(`comment-input-${key}`);
  const text = (input?.value || "").trim();
  if (!text) return;

  if (!commentsMap[key]) commentsMap[key] = [];
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  commentsMap[key].push({ text, time });
  localStorage.setItem("cp_comments", JSON.stringify(commentsMap));
  openCommentsSet.add(key);
  render();
  showToast("Comment posted");
}

function flagIssue(id) {
  const key = String(id);
  if (flaggedIds.has(key)) {
    showToast("Already flagged for review");
    return;
  }
  const reason = prompt("Why are you reporting this pin? (e.g., Spam, Duplicate, Fake photo)", "Spam");
  if (reason === null) return;
  flaggedIds.add(key);
  localStorage.setItem("cp_flagged", JSON.stringify([...flaggedIds]));
  render();
  showToast(`Flagged for review (${reason.trim() || "Spam"})`);
}

function reReportIssue(id) {
  const item = issues.find((i) => String(i.id) === String(id));
  if (!item) return;

  rereportSource = item;
  const bldgName = buildingCoords[item.bldg] ? item.bldg : (legacyZoneMap[item.bldg] || "CSE Block");

  document.getElementById("bldgInput").value = bldgName;
  updateDynamicForm();

  const floorInput = document.getElementById("floorInput");
  if ([...floorInput.options].some((o) => o.value === item.floor)) {
    floorInput.value = item.floor;
    updateAreasAndAssets();
  }

  const areaPreset = document.getElementById("areaPreset");
  const roomSelect = document.getElementById("roomSelect");
  const roomInput = document.getElementById("roomInput");
  const matchedArea = [...areaPreset.options].find((o) => o.value === item.room);

  if (matchedArea) {
    areaPreset.value = item.room;
    syncAreaPresetAndAssets();
  } else if (bldgName === "CSE Block" && item.room) {
    areaPreset.value = [...areaPreset.options].find((o) => o.value.startsWith("Classroom"))?.value || areaPreset.value;
    syncAreaPresetAndAssets();
    roomInput.value = item.room;
  } else if (bldgName === "Senior GH" && item.room) {
    areaPreset.value = "Hostel Room";
    syncAreaPresetAndAssets();
    const cleaned = item.room.replace(/^ROOM\s*/i, "");
    if ([...roomSelect.options].some((o) => o.value === cleaned)) {
      roomSelect.value = cleaned;
    }
  }

  const assetInput = document.getElementById("assetInput");
  if ([...assetInput.options].some((o) => o.value === item.asset)) {
    assetInput.value = item.asset;
  }

  document.getElementById("sevInput").value = "high";
  document.getElementById("titleInput").value = "";
  document.getElementById("titleInput").placeholder = "What is still wrong with the fix?";
  document.querySelector("#reportModal h3").textContent = "Re-report Issue on Fix";
  document.getElementById("reportModal").classList.add("open");
}

function updateDynamicForm() {
  const bldg = document.getElementById("bldgInput").value;
  const cfg = blockConfig[bldg] || blockConfig["CSE Block"];
  const typeField = document.getElementById("typeField");
  const typeInput = document.getElementById("typeInput");
  const floorInput = document.getElementById("floorInput");

  if (cfg.hasCrowdOption) {
    typeField.style.display = "flex";
  } else {
    typeField.style.display = "none";
    typeInput.value = "Issue";
  }

  floorInput.innerHTML = cfg.floors.map((f) => `<option value="${f}">${f}</option>`).join("");
  updateAreasAndAssets();
}

function updateAreasAndAssets() {
  const bldg = document.getElementById("bldgInput").value;
  const cfg = blockConfig[bldg] || blockConfig["CSE Block"];
  const typeInput = document.getElementById("typeInput");
  const floorInput = document.getElementById("floorInput");
  const areaPreset = document.getElementById("areaPreset");

  const isCrowd = cfg.hasCrowdOption && typeInput.value === "Crowd";
  const areas = cfg.areasByFloor[floorInput.value] || cfg.areasByFloor.default || [];
  areaPreset.innerHTML = areas.map((a) => `<option value="${a}">${a}</option>`).join("");

  if (bldg === "CSE Block" && isCrowd && floorInput.value === "Ground Floor") {
    areaPreset.value = "Library (Bottom)";
  }

  syncAreaPresetAndAssets();
}

function syncAreaPresetAndAssets() {
  const bldg = document.getElementById("bldgInput").value;
  const cfg = blockConfig[bldg] || blockConfig["CSE Block"];
  const typeInput = document.getElementById("typeInput");
  const floorInput = document.getElementById("floorInput");
  const areaPreset = document.getElementById("areaPreset");
  const roomLabel = document.getElementById("roomLabel");
  const roomSelect = document.getElementById("roomSelect");
  const roomInput = document.getElementById("roomInput");
  const assetLabel = document.getElementById("assetLabel");
  const assetInput = document.getElementById("assetInput");
  const titleLabel = document.getElementById("titleLabel");
  const titleInput = document.getElementById("titleInput");
  const sevInput = document.getElementById("sevInput");

  const isCrowd = cfg.hasCrowdOption && typeInput.value === "Crowd";
  const preset = areaPreset.value || "";

  if (bldg === "Senior GH" && preset === "Hostel Room") {
    const base = cfg.roomSeriesBase[floorInput.value] || 100;
    const rooms = Array.from({ length: 26 }, (_, i) => String(base + i + 1));
    roomLabel.textContent = `Room No. (${base + 1}–${base + 26})`;
    roomSelect.innerHTML = rooms.map((num) => `<option value="${num}">Room ${num}</option>`).join("");
    roomSelect.style.display = "block";
    roomSelect.required = true;
    roomInput.style.display = "none";
    roomInput.required = false;
  } else if (bldg === "CSE Block" && preset.startsWith("Classroom")) {
    roomLabel.textContent = "Classroom Code";
    roomSelect.style.display = "none";
    roomSelect.required = false;
    roomInput.style.display = "block";
    roomInput.required = true;
    roomInput.value = "";
    roomInput.placeholder = "e.g. CS207";
  } else {
    roomLabel.textContent = bldg === "CSE Block" ? "Area / Wing" : "Specific Area";
    roomSelect.style.display = "none";
    roomSelect.required = false;
    roomInput.style.display = "none";
    roomInput.required = false;
    roomInput.value = preset;
  }

  let assetList = cfg.assets;
  if (isCrowd && cfg.crowdAssets) {
    assetList = cfg.crowdAssets;
    assetLabel.textContent = "Crowd Status";
  } else if (bldg === "Senior GH" && preset.includes("Washroom") && cfg.washroomAssets) {
    assetList = cfg.washroomAssets;
    assetLabel.textContent = "Washroom Fixture";
  } else {
    assetLabel.textContent = "Asset / Fixture";
  }
  assetInput.innerHTML = assetList.map((a) => `<option value="${a}">${a}</option>`).join("");

  if (isCrowd) {
    titleLabel.textContent = "Quick Note";
    titleInput.placeholder = "e.g. Plenty of seats near window";
    sevInput.value = "low";
  } else {
    titleLabel.textContent = "What's wrong?";
    titleInput.placeholder = bldg === "CSE Block"
      ? "e.g. Fan 4 making loud noise / Light 7 off"
      : bldg === "GH Mess"
        ? "e.g. Fan 4 not working"
        : bldg === "Senior GH" && preset.includes("Washroom")
          ? "e.g. Sink 2 tap leaking"
          : "e.g. AC water leaking / Wi-Fi down";
    sevInput.value = "high";
  }
}

document.getElementById("bldgInput").addEventListener("change", updateDynamicForm);
document.getElementById("typeInput").addEventListener("change", () => {
  const bldg = document.getElementById("bldgInput").value;
  const typeInput = document.getElementById("typeInput");
  if (bldg === "CSE Block" && typeInput.value === "Crowd") {
    document.getElementById("floorInput").value = "Ground Floor";
  }
  updateAreasAndAssets();
});
document.getElementById("floorInput").addEventListener("change", updateAreasAndAssets);
document.getElementById("areaPreset").addEventListener("change", syncAreaPresetAndAssets);

function focusCard(id) {
  const card = document.getElementById(`card-${id}`);
  if (!card) return;
  card.scrollIntoView({ behavior: "smooth", block: "center" });
  card.classList.add("highlight");
  setTimeout(() => card.classList.remove("highlight"), 1500);
}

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
  if (activeFilter === "Crowd") return text.includes("crowd") || text.includes("quiet") || text.includes("queue") || text.includes("empty") || text.includes("seats");
  if (activeFilter === "Wi-Fi") return text.includes("wi-fi") || text.includes("wifi");
  return true;
}

function render() {
  const feed = document.getElementById("feedList");
  const mapEl = document.getElementById("mapStage");

  const visible = issues.filter(
    (item) => !(item.status === "Fixed" && dismissedFixedIds.has(String(item.id)))
  );
  const filtered = visible.filter(matchesFilter);

  document.getElementById("issueCount").textContent = `${filtered.length} Active Pin${filtered.length === 1 ? "" : "s"}`;
  mapEl.querySelectorAll(".pin").forEach((p) => p.remove());
  feed.innerHTML = "";

  if (filtered.length === 0) {
    feed.innerHTML = `<div class="empty-state">No issues under <strong>${activeFilter}</strong> right now.</div>`;
    return;
  }

  filtered.forEach((item, idx) => {
    const key = String(item.id);
    const statusText = item.status || "Open";
    const isFixed = statusText === "Fixed";
    const pinColorClass = isFixed ? "low" : (item.sev || "med");

    const mappedName = buildingCoords[item.bldg] ? item.bldg : legacyZoneMap[item.bldg];
    const anchor = buildingCoords[mappedName] || { x: 36, y: 28 };
    const useSaved = item.mapVersion === 3 && typeof item.x === "number" && typeof item.y === "number";
    const px = useSaved ? item.x : anchor.x + ((idx % 3) - 1) * 1.8;
    const py = useSaved ? item.y : anchor.y + (Math.floor(idx / 3) - 1) * 2.2 - 2.2;

    const pin = document.createElement("div");
    pin.className = `pin ${pinColorClass}`;
    pin.style.left = `${px}%`;
    pin.style.top = `${py}%`;
    pin.title = isFixed
      ? `[FIXED] ${item.bldg} • ${item.room} — Click to acknowledge or re-report`
      : `[${statusText}] ${item.bldg} • ${item.room} • ${item.asset}: ${item.title}`;
    pin.addEventListener("click", (e) => {
      e.stopPropagation();
      focusCard(item.id);
    });
    mapEl.appendChild(pin);

    const isVoted = votedIds.has(key);
    const isFlagged = flaggedIds.has(key);
    const statusCls = "status-" + statusText.replace(/\s+/g, "");
    const comments = commentsMap[key] || [];
    const commentsOpen = openCommentsSet.has(key);
    const icon = zoneIcons[mappedName] || "📍";

    const card = document.createElement("div");
    card.id = `card-${item.id}`;
    card.className = `issue-card ${pinColorClass}`;
    card.innerHTML = `
      <div class="card-header">
        <div class="avatar-row">
          <div class="zone-avatar">${icon}</div>
          <div>
            <div class="card-loc">${escapeHtml(item.bldg)} · ${escapeHtml(item.room)}</div>
            <div class="card-sub">${escapeHtml(item.floor)}</div>
          </div>
        </div>
        <span class="status-badge ${statusCls}">${statusText}</span>
      </div>

      <div class="issue-title">${escapeHtml(item.title)}</div>
      ${item.photo ? `<img class="thumb" src="${item.photo}" alt="Issue photo" />` : ""}

      <div class="badges">
        <span class="tag">${escapeHtml(item.asset)}</span>
      </div>

      ${isFixed ? `
        <div class="fixed-banner">
          <span>This issue has been fixed!</span>
          <div class="fixed-actions">
            <button type="button" class="btn-rereport" onclick="reReportIssue('${item.id}')">Re-report</button>
            <button type="button" class="btn-okay" onclick="dismissFixed('${item.id}')">Okay</button>
          </div>
        </div>` : ""}

      <div class="insta-actions">
        <div class="insta-left">
          ${isFixed ? "" : `
            <button type="button" class="action-btn ${isVoted ? "voted" : ""}" onclick="upvote('${item.id}')">
              ▲ ${isVoted ? "Upvoted" : "Upvote"} (${item.votes || 1})
            </button>`}
          <button type="button" class="action-btn" onclick="toggleComments('${item.id}')">
            💬 ${comments.length}
          </button>
        </div>
        <button type="button" class="action-btn flag-btn ${isFlagged ? "flagged" : ""}" onclick="flagIssue('${item.id}')">
          ${isFlagged ? "🚩 Flagged" : "⚑ Report Spam"}
        </button>
      </div>

      <div class="comments-box ${commentsOpen ? "open" : ""}" id="comments-${key}">
        ${comments.length === 0
          ? `<div style="font-size:0.76rem; color:var(--muted);">No comments yet — add an update.</div>`
          : comments.map((c) => `
              <div class="comment-item">
                <span>${escapeHtml(c.text)}</span>
                <span class="comment-time">${escapeHtml(c.time)}</span>
              </div>`).join("")}
        <form class="comment-form" onsubmit="submitComment(event, '${item.id}')">
          <input type="text" id="comment-input-${key}" placeholder="Add a comment..." required />
          <button type="submit">Post</button>
        </form>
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

function selectBuilding(name) {
  if (!blockConfig[name]) return;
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
      const { latitude, longitude } = pos.coords;
      const xPct = ((longitude - CAMPUS_BOUNDS.west) / (CAMPUS_BOUNDS.east - CAMPUS_BOUNDS.west)) * 100;
      const yPct = ((CAMPUS_BOUNDS.north - latitude) / (CAMPUS_BOUNDS.north - CAMPUS_BOUNDS.south)) * 100;

      if (xPct >= 0 && xPct <= 100 && yPct >= 0 && yPct <= 100) {
        dot.style.left = `${xPct}%`;
        dot.style.top = `${yPct}%`;
        dot.style.display = "block";

        let closest = "CSE Block", minDist = Infinity;
        Object.entries(buildingCoords).forEach(([name, c]) => {
          const d = Math.hypot(c.x - xPct, c.y - yPct);
          if (d < minDist) { minDist = d; closest = name; }
        });

        status.textContent = `Near ${closest} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
        showToast(`GPS locked near ${closest}!`);
      } else {
        dot.style.display = "none";
        status.textContent = "Outside campus map bounds";
        showToast("You're outside campus right now — tap an active zone to report.");
      }
    },
    () => {
      status.textContent = "GPS blocked — tap an active zone";
      showToast("Location blocked — tap an active zone instead");
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function openModal() {
  rereportSource = null;
  document.querySelector("#reportModal h3").textContent = "Report a Campus Issue";
  updateDynamicForm();
  document.getElementById("reportModal").classList.add("open");
}

function closeModal() {
  rereportSource = null;
  document.querySelector("#reportModal h3").textContent = "Report a Campus Issue";
  document.getElementById("reportModal").classList.remove("open");
}

document.getElementById("reportForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const submitBtn = e.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = "Pinning...";

  try {
    const bldg = document.getElementById("bldgInput").value;
    const base = buildingCoords[bldg] || { x: 36, y: 28 };
    const areaPreset = document.getElementById("areaPreset").value;
    let roomText = areaPreset;

    if (bldg === "Senior GH" && areaPreset === "Hostel Room") {
      roomText = `Room ${document.getElementById("roomSelect").value}`;
    } else if (bldg === "CSE Block" && areaPreset.startsWith("Classroom")) {
      roomText = document.getElementById("roomInput").value.trim().toUpperCase();
    }

    const rawTitle = document.getElementById("titleInput").value.trim();
    const finalTitle = rereportSource ? `[Re-reported] ${rawTitle}` : rawTitle;

    await addReport({
      bldg,
      floor: document.getElementById("floorInput").value,
      room: roomText,
      asset: document.getElementById("assetInput").value,
      title: finalTitle,
      sev: document.getElementById("sevInput").value,
      photo: uploadedPhotoData,
      reopenedFrom: rereportSource ? String(rereportSource.id) : null,
      mapVersion: 3,
      x: Math.min(96, Math.max(4, base.x + (Math.random() - 0.5) * 3.5)),
      y: Math.min(94, Math.max(6, base.y + (Math.random() - 0.5) * 3.5))
    });

    if (rereportSource) {
      dismissedFixedIds.add(String(rereportSource.id));
      localStorage.setItem("cp_dismissed_fixed", JSON.stringify([...dismissedFixedIds]));
    }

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

// --- Zoom & Pan Controller ---
const mapViewport = document.getElementById("campusMap");
const mapStage = document.getElementById("mapStage");
let scale = 1, panX = 0, panY = 0;
let isDragging = false, startX = 0, startY = 0;

function applyTransform() {
  const maxX = mapViewport.clientWidth * (scale - 1);
  const maxY = mapViewport.clientHeight * (scale - 1);
  panX = Math.min(0, Math.max(-maxX, panX));
  panY = Math.min(0, Math.max(-maxY, panY));
  mapStage.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
}

function zoomMap(delta) {
  const next = Math.min(3.5, Math.max(1, scale + delta));
  if (next === scale) return;
  const cx = mapViewport.clientWidth / 2;
  const cy = mapViewport.clientHeight / 2;
  panX = cx - (cx - panX) * (next / scale);
  panY = cy - (cy - panY) * (next / scale);
  scale = next;
  applyTransform();
}

function resetMapView() {
  scale = 1; panX = 0; panY = 0;
  applyTransform();
}

mapViewport.addEventListener("wheel", (e) => {
  e.preventDefault();
  zoomMap(e.deltaY < 0 ? 0.25 : -0.25);
}, { passive: false });

mapViewport.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button, .pin")) return;
  isDragging = true;
  startX = e.clientX - panX;
  startY = e.clientY - panY;
  mapViewport.setPointerCapture(e.pointerId);
});

mapViewport.addEventListener("pointermove", (e) => {
  if (!isDragging || scale === 1) return;
  panX = e.clientX - startX;
  panY = e.clientY - startY;
  applyTransform();
});

mapViewport.addEventListener("pointerup", () => { isDragging = false; });
mapViewport.addEventListener("pointercancel", () => { isDragging = false; });

updateDynamicForm();

window.setFilter = setFilter;
window.upvote = upvote;
window.toggleComments = toggleComments;
window.submitComment = submitComment;
window.flagIssue = flagIssue;
window.dismissFixed = dismissFixed;
window.reReportIssue = reReportIssue;
window.selectBuilding = selectBuilding;
window.showLockedZone = showLockedZone;
window.detectLocation = detectLocation;
window.openModal = openModal;
window.closeModal = closeModal;
window.zoomMap = zoomMap;
window.resetMapView = resetMapView;