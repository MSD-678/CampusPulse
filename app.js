import { addReport, upvoteReport, subscribeToReports } from "./firebase-config.js";

const buildingCoords = {
  "Academic Block": { x: 21, y: 28 },
  "Girls Hostel": { x: 57, y: 22 },
  "Central Library": { x: 74, y: 59 },
  "Campus Canteen": { x: 29, y: 74 },
  "Computer Labs": { x: 62, y: 86 }
};

// Block-specific form rules
const blockConfig = {
  "Girls Hostel": {
    hasCrowdOption: false,
    floors: ["Ground Floor", "1st Floor", "2nd Floor", "3rd Floor", "4th Floor"],
    areaPresets: ["Hostel Room", "Washroom", "Corridor / Water Cooler"],
    roomLabel: "Room No. / Area",
    roomPlaceholder: "e.g. 406",
    assets: ["AC-1", "AC-2", "Fan-1", "Fan-2", "Geyser", "Wi-Fi AP", "Water Supply", "Light"]
  },
  "Academic Block": {
    hasCrowdOption: false,
    floors: ["Ground Floor", "1st Floor", "2nd Floor", "3rd Floor", "4th Floor"],
    areaPresets: [],
    roomLabel: "Classroom Code",
    roomPlaceholder: "e.g. CS102, EC204",
    assets: ["Fan-1", "Fan-2", "Projector", "Wi-Fi AP", "AC", "Smart Board", "Bench / Desk"]
  },
  "Central Library": {
    hasCrowdOption: true,
    floors: ["Ground Floor", "1st Floor", "2nd Floor"],
    areaPresets: ["Reading Hall", "Digital Section", "Reference Section"],
    roomLabel: "Section",
    roomPlaceholder: "e.g. Reading Hall",
    assets: ["AC", "Wi-Fi AP", "Fan", "Power Socket", "Light"],
    crowdAssets: ["Crowd: Quiet & Seats Open", "Crowd: Moderate", "Crowd: Full / No Seats"]
  },
  "Campus Canteen": {
    hasCrowdOption: true,
    floors: ["Ground Floor"],
    areaPresets: ["Main Counter", "Seating Area", "Wash Basin"],
    roomLabel: "Area",
    roomPlaceholder: "e.g. Main Counter",
    assets: ["Fan", "Water Cooler", "Cleanliness", "Billing Counter"],
    crowdAssets: ["Crowd: Short Queue", "Crowd: Busy", "Crowd: Long Queue"]
  },
  "Computer Labs": {
    hasCrowdOption: false,
    floors: ["Ground Floor", "1st Floor", "2nd Floor"],
    areaPresets: ["CSE Lab 1", "CSE Lab 2", "AI & DS Lab", "Project Lab"],
    roomLabel: "Lab Name / System No.",
    roomPlaceholder: "e.g. Lab 2 - PC 14",
    assets: ["PC / Monitor", "AC", "Wi-Fi / LAN", "Projector", "Power / UPS"]
  }
};

let activeFilter = "All";
let uploadedPhotoData = "";
let issues = [];
let toastTimer = null;
const votedIds = new Set(JSON.parse(localStorage.getItem("cp_voted") || "[]"));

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
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

// Dynamically update modal inputs when Building or Report Type changes
function updateDynamicForm() {
  const bldg = document.getElementById("bldgInput").value;
  const cfg = blockConfig[bldg] || blockConfig["Academic Block"];
  const typeField = document.getElementById("typeField");
  const typeInput = document.getElementById("typeInput");
  const floorInput = document.getElementById("floorInput");
  const areaPreset = document.getElementById("areaPreset");
  const roomLabel = document.getElementById("roomLabel");
  const roomInput = document.getElementById("roomInput");
  const assetLabel = document.getElementById("assetLabel");
  const assetInput = document.getElementById("assetInput");
  const titleLabel = document.getElementById("titleLabel");
  const titleInput = document.getElementById("titleInput");
  const sevInput = document.getElementById("sevInput");

  // Show Crowd vs Issue selector for Library / Canteen
  if (cfg.hasCrowdOption) {
    typeField.style.display = "flex";
  } else {
    typeField.style.display = "none";
    typeInput.value = "Issue";
  }

  const isCrowd = cfg.hasCrowdOption && typeInput.value === "Crowd";

  // Populate Floor dropdown
  floorInput.innerHTML = cfg.floors.map((f) => `<option value="${f}">${f}</option>`).join("");

  // Area presets & Room input
  roomLabel.textContent = cfg.roomLabel;
  roomInput.placeholder = cfg.roomPlaceholder;
  if (cfg.areaPresets.length > 0) {
    areaPreset.style.display = "block";
    areaPreset.innerHTML = cfg.areaPresets.map((a) => `<option value="${a}">${a}</option>`).join("");
    syncAreaPreset();
  } else {
    areaPreset.style.display = "none";
    roomInput.style.display = "block";
    roomInput.value = "";
  }

  // Asset / Crowd dropdown
  const assetList = isCrowd ? cfg.crowdAssets : cfg.assets;
  assetLabel.textContent = isCrowd ? "Crowd Status" : "Asset / Equipment";
  assetInput.innerHTML = assetList.map((a) => `<option value="${a}">${a}</option>`).join("");

  // Title & Severity defaults
  if (isCrowd) {
    titleLabel.textContent = "Quick Note";
    titleInput.placeholder = "e.g. Plenty of seats near window";
    sevInput.value = "low";
  } else {
    titleLabel.textContent = "What's wrong?";
    titleInput.placeholder = "e.g. AC water leaking / Fan not rotating";
    sevInput.value = "high";
  }
}

function syncAreaPreset() {
  const bldg = document.getElementById("bldgInput").value;
  const preset = document.getElementById("areaPreset").value;
  const roomInput = document.getElementById("roomInput");

  if (bldg === "Girls Hostel" && preset === "Hostel Room") {
    roomInput.style.display = "block";
    roomInput.value = "";
    roomInput.placeholder = "Enter room no. (e.g. 406)";
  } else if (bldg === "Computer Labs") {
    roomInput.style.display = "block";
    roomInput.value = preset;
  } else {
    roomInput.style.display = "none";
    roomInput.value = preset;
  }
}

document.getElementById("bldgInput").addEventListener("change", updateDynamicForm);
document.getElementById("typeInput").addEventListener("change", updateDynamicForm);
document.getElementById("areaPreset").addEventListener("change", syncAreaPreset);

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
  if (activeFilter === "Crowd") return text.includes("crowd") || text.includes("quiet") || text.includes("queue");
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
    pin.title = `[${statusText}] ${item.bldg} • ${item.room} • ${item.asset}: ${item.title}`;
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
      <div class="issue-meta"><span>${item.bldg} · ${item.floor}</span><span>${item.room}</span></div>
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
  document.getElementById("bldgInput").value = name;
  updateDynamicForm();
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

function openModal() {
  updateDynamicForm();
  document.getElementById("reportModal").classList.add("open");
}
function closeModal() { document.getElementById("reportModal").classList.remove("open"); }

document.getElementById("reportForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const submitBtn = e.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = "Pinning...";

  try {
    const bldg = document.getElementById("bldgInput").value;
    const base = buildingCoords[bldg] || { x: 50, y: 50 };
    const rawRoom = document.getElementById("roomInput").value.trim().toUpperCase();

    await addReport({
      bldg,
      floor: document.getElementById("floorInput").value,
      room: rawRoom,
      asset: document.getElementById("assetInput").value,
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

// Initialize form on load
updateDynamicForm();

window.setFilter = setFilter;
window.upvote = upvote;
window.selectBuilding = selectBuilding;
window.detectLocation = detectLocation;
window.openModal = openModal;
window.closeModal = closeModal;