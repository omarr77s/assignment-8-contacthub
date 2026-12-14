/* ============================================================
   ContactHub - main.js
   Add / Update / Delete / Search / Favorites / Emergency
   Validation + SweetAlert2 + LocalStorage
============================================================ */

const STORAGE_KEY = "contactHub_contacts";

/* ---------- DOM Elements ---------- */
const rowData = document.getElementById("rowData");
const favoritesList = document.getElementById("favoritesList");
const emergencyList = document.getElementById("emergencyList");
const searchInput = document.getElementById("searchInput");

const totalContacts = document.getElementById("totalContacts");
const favoritesCount = document.getElementById("favoritesCount");
const emergencyCount = document.getElementById("emergencyCount");
const contactsCount = document.getElementById("contactsCount");

const modalEl = document.getElementById("addContactModal");
const modalTitle = document.getElementById("addContactModalLabel");
/* ---------- Self-contained modal (no Bootstrap JS needed) ---------- */
const modalDialog = modalEl.querySelector(".modal-dialog");
const addBtnEl = document.getElementById("addContactBtn");

// remove Bootstrap data-api attributes so nothing is handled twice
addBtnEl.removeAttribute("data-bs-toggle");
addBtnEl.removeAttribute("data-bs-target");
modalEl.querySelectorAll("[data-bs-dismiss]").forEach((el) => {
  el.removeAttribute("data-bs-dismiss");
  el.dataset.closeModal = "true";
});

const contactModal = {
  show() {
    modalEl.classList.add("show");
    modalEl.style.cssText =
      "display:block;opacity:1;position:fixed;top:0;left:0;width:100%;height:100%;" +
      "overflow-y:auto;z-index:1055;background:rgba(0,0,0,.5);";
    modalDialog.style.cssText = "max-width:500px;margin:1.75rem auto;transform:none;";
    document.body.style.overflow = "hidden";
    modalEl.removeAttribute("aria-hidden");
  },
  hide() {
    modalEl.classList.remove("show");
    modalEl.style.cssText = "display:none;";
    document.body.style.overflow = "";
    modalEl.setAttribute("aria-hidden", "true");
    resetForm();
  },
};
modalEl.style.display = "none";

const saveBtn = document.getElementById("saveContactBtn");
const updateBtn = document.getElementById("updateContactBtn");

const photoInput = document.getElementById("photoInput");
const photoPreview = document.querySelector(".contact-photo-preview");

const fullNameInput = document.getElementById("fullName");
const phoneInput = document.getElementById("phoneNumber");
const emailInput = document.getElementById("emailAddress");
const addressInput = document.getElementById("address");
const groupInput = document.getElementById("group");
const notesInput = document.getElementById("notes");
const isFavoriteInput = document.getElementById("isFavorite");
const isEmergencyInput = document.getElementById("isEmergency");

/* ---------- SweetAlert fallback (native dialogs if the CDN is blocked) ---------- */
if (typeof Swal === "undefined") {
  window.Swal = {
    fire(o) {
      if (o.showCancelButton) {
        return Promise.resolve({ isConfirmed: confirm(`${o.title}\n${o.text || ""}`) });
      }
      if (!o.toast && !o.timer) alert(`${o.title}\n${o.text || ""}`);
      return Promise.resolve({ isConfirmed: true });
    },
  };
}

/* ---------- State ---------- */
let contacts = loadContacts();
let editingId = null; // id of the contact being edited
let currentPhoto = ""; // base64 of the selected photo

const AVATAR_COLORS = [
  "#3b82f6",
  "#6366f1",
  "#ef4444",
  "#10b981",
  "#f97316",
  "#ec4899",
  "#8b5cf6",
  "#0ea5e9",
];

/* ============================================================
   LocalStorage
============================================================ */
function loadContacts() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

function saveContacts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  } catch (e) {
    Swal.fire({
      icon: "error",
      title: "Storage Error",
      text: "Could not save data (storage may be full). Try a smaller photo.",
    });
  }
}

/* ============================================================
   Helpers
============================================================ */
function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getInitials(name) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] || "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function getColor(name) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function toast(icon, title) {
  Swal.fire({
    icon,
    title,
    timer: 1800,
    showConfirmButton: false,
    toast: true,
    position: "top-end",
  });
}

/* ============================================================
   Validation
============================================================ */
const nameRegex = /^[\p{L}\s.'-]{2,50}$/u;
const phoneRegex = /^(\+20|0020|0)?1[0125]\d{8}$/; // Egyptian mobile numbers
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateForm() {
  const name = fullNameInput.value.trim();
  const phone = phoneInput.value.trim().replace(/[\s-]/g, "");
  const email = emailInput.value.trim();

  if (!name) return showError("Full name is required");
  if (!nameRegex.test(name))
    return showError("Name must be 2-50 characters (letters only)");

  if (!phone) return showError("Phone number is required");
  if (!phoneRegex.test(phone))
    return showError("Enter a valid Egyptian phone number, e.g. 01012345678");

  const duplicate = contacts.some((c) => c.phone === phone && c.id !== editingId);
  if (duplicate) return showError("This phone number already exists");

  if (email && !emailRegex.test(email))
    return showError("Enter a valid email address, e.g. name@example.com");

  return true;
}

function showError(message) {
  Swal.fire({ icon: "error", title: "Invalid Data", text: message });
  return false;
}

/* ============================================================
   Rendering
============================================================ */
function avatarHTML(c, cls = "contact-avatar") {
  const color = getColor(c.name);
  const flags = `${c.favorite ? " favorite" : ""}${c.emergency ? " emergency" : ""}`;
  const content = c.photo
    ? `<img src="${c.photo}" alt="${escapeHTML(c.name)}" style="border-radius:12px" />`
    : escapeHTML(getInitials(c.name));
  return `<div class="${cls}${flags}" style="background:${color}">${content}</div>`;
}

function contactCardHTML(c) {
  const group = c.group || "other";
  const emailAction = c.email
    ? `<a class="contact-action email" title="Email" href="mailto:${escapeHTML(c.email)}"><i class="fas fa-envelope"></i></a>`
    : `<button class="contact-action email" title="Email" data-action="no-email" data-id="${c.id}"><i class="fas fa-envelope"></i></button>`;

  return `
  <div class="col-md-6">
    <div class="contact-card">
      <div class="contact-header">
        ${avatarHTML(c)}
        <div class="contact-info"><h4>${escapeHTML(c.name)}</h4></div>
      </div>

      <div class="contact-details">
        <div class="contact-detail phone">
          <i class="fas fa-phone"></i><span>${escapeHTML(c.phone)}</span>
        </div>
        ${
          c.email
            ? `<div class="contact-detail email"><i class="fas fa-envelope"></i><span>${escapeHTML(c.email)}</span></div>`
            : ""
        }
        ${
          c.address
            ? `<div class="contact-detail address"><i class="fas fa-map-marker-alt"></i><span>${escapeHTML(c.address)}</span></div>`
            : ""
        }
      </div>

      <div class="contact-tags">
        <span class="tag ${escapeHTML(group)}">${capitalize(escapeHTML(group))}</span>
        ${
          c.emergency
            ? `<span class="tag emergency"><i class="fas fa-heartbeat"></i> Emergency</span>`
            : ""
        }
      </div>

      <div class="contact-actions">
        <a class="contact-action call" title="Call" href="tel:${escapeHTML(c.phone)}">
          <i class="fas fa-phone"></i>
        </a>
        ${emailAction}
        <button class="contact-action favorite ${c.favorite ? "active" : ""}" title="Favorite" data-action="favorite" data-id="${c.id}">
          <i class="${c.favorite ? "fas" : "far"} fa-star"></i>
        </button>
        <button class="contact-action emergency ${c.emergency ? "active" : ""}" title="Emergency" data-action="emergency" data-id="${c.id}">
          <i class="${c.emergency ? "fas" : "far"} fa-heart"></i>
        </button>
        <button class="contact-action" title="Edit" data-action="edit" data-id="${c.id}">
          <i class="fas fa-edit"></i>
        </button>
        <button class="contact-action delete" title="Delete" data-action="delete" data-id="${c.id}">
          <i class="fas fa-trash"></i>
        </button>
      </div>
    </div>
  </div>`;
}

function sidebarCardHTML(c, btnClass) {
  const color = getColor(c.name);
  const content = c.photo
    ? `<img src="${c.photo}" alt="${escapeHTML(c.name)}" />`
    : escapeHTML(getInitials(c.name));
  return `
  <div class="sidebar-contact-card">
    <div class="sidebar-contact-avatar" style="background:${color}">${content}</div>
    <div class="sidebar-contact-info">
      <h5>${escapeHTML(c.name)}</h5>
      <p>${escapeHTML(c.phone)}</p>
    </div>
    <a class="sidebar-call-btn ${btnClass}" href="tel:${escapeHTML(c.phone)}" title="Call">
      <i class="fas fa-phone"></i>
    </a>
  </div>`;
}

function getFilteredContacts() {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) return contacts;
  return contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q)
  );
}

function renderContacts() {
  const list = getFilteredContacts();

  rowData.innerHTML = list.length
    ? list.map(contactCardHTML).join("")
    : `<p class="alert alert-danger text-center">No contacts found</p>`;
}

function renderSidebar() {
  const favs = contacts.filter((c) => c.favorite);
  const emergencies = contacts.filter((c) => c.emergency);

  favoritesList.innerHTML = favs.length
    ? favs.map((c) => sidebarCardHTML(c, "favorites-call")).join("")
    : `<p class="empty-state">No favorites yet</p>`;

  emergencyList.innerHTML = emergencies.length
    ? emergencies.map((c) => sidebarCardHTML(c, "emergency-call")).join("")
    : `<p class="empty-state">No emergency contacts</p>`;
}

function renderStats() {
  totalContacts.textContent = contacts.length;
  contactsCount.textContent = contacts.length;
  favoritesCount.textContent = contacts.filter((c) => c.favorite).length;
  emergencyCount.textContent = contacts.filter((c) => c.emergency).length;
}

function renderAll() {
  renderContacts();
  renderSidebar();
  renderStats();
}

/* ============================================================
   Form helpers
============================================================ */
function setPhotoPreview(photo) {
  photoPreview.innerHTML = photo
    ? `<img src="${photo}" alt="Preview" />`
    : `<i class="fas fa-user"></i>`;
}

function resetForm() {
  document.getElementById("contactForm").reset();
  editingId = null;
  currentPhoto = "";
  setPhotoPreview("");
  modalTitle.textContent = "Add New Contact";
  saveBtn.style.display = "";
  updateBtn.style.display = "none";
}

function readFormData() {
  return {
    name: fullNameInput.value.trim(),
    phone: phoneInput.value.trim().replace(/[\s-]/g, ""),
    email: emailInput.value.trim(),
    address: addressInput.value.trim(),
    group: groupInput.value || "other",
    notes: notesInput.value.trim(),
    favorite: isFavoriteInput.checked,
    emergency: isEmergencyInput.checked,
    photo: currentPhoto,
  };
}

/* Resize the image so LocalStorage doesn't fill up */
function resizeImage(file, maxSize = 200) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ============================================================
   CRUD
============================================================ */
function addContact() {
  if (!validateForm()) return;

  contacts.push({ id: Date.now().toString(), ...readFormData() });
  saveContacts();
  renderAll();
  contactModal.hide();

  Swal.fire({
    icon: "success",
    title: "Added!",
    text: "Contact has been added successfully",
    timer: 1800,
    showConfirmButton: false,
  });
}

function startEdit(id) {
  const c = contacts.find((x) => x.id === id);
  if (!c) return;

  editingId = id;
  currentPhoto = c.photo || "";

  fullNameInput.value = c.name;
  phoneInput.value = c.phone;
  emailInput.value = c.email || "";
  addressInput.value = c.address || "";
  groupInput.value = c.group || "";
  notesInput.value = c.notes || "";
  isFavoriteInput.checked = !!c.favorite;
  isEmergencyInput.checked = !!c.emergency;
  setPhotoPreview(currentPhoto);

  modalTitle.textContent = "Edit Contact";
  saveBtn.style.display = "none";
  updateBtn.style.display = "";

  contactModal.show();
}

function updateContact() {
  if (!validateForm()) return;

  const index = contacts.findIndex((c) => c.id === editingId);
  if (index === -1) return;

  contacts[index] = { id: editingId, ...readFormData() };
  saveContacts();
  renderAll();
  contactModal.hide();

  Swal.fire({
    icon: "success",
    title: "Updated!",
    text: "Contact has been updated successfully",
    timer: 1800,
    showConfirmButton: false,
  });
}

function deleteContact(id) {
  const c = contacts.find((x) => x.id === id);
  if (!c) return;

  Swal.fire({
    icon: "warning",
    title: "Are you sure?",
    text: `Do you really want to delete "${c.name}"?`,
    showCancelButton: true,
    confirmButtonColor: "#ef4444",
    cancelButtonColor: "#718096",
    confirmButtonText: "Yes, delete it!",
  }).then((result) => {
    if (!result.isConfirmed) return;

    contacts = contacts.filter((x) => x.id !== id);
    saveContacts();
    renderAll();

    Swal.fire({
      icon: "success",
      title: "Deleted!",
      text: "Contact has been deleted.",
      timer: 1500,
      showConfirmButton: false,
    });
  });
}

function toggleFlag(id, flag) {
  const c = contacts.find((x) => x.id === id);
  if (!c) return;

  c[flag] = !c[flag];
  saveContacts();
  renderAll();

  const label = flag === "favorite" ? "favorites" : "emergency list";
  toast("success", c[flag] ? `Added to ${label}` : `Removed from ${label}`);
}

/* ============================================================
   Events
============================================================ */
saveBtn.addEventListener("click", addContact);
updateBtn.addEventListener("click", updateContact);

// Open modal (always in "add" mode)
addBtnEl.addEventListener("click", () => {
  resetForm();
  contactModal.show();
});

// Close modal: X button, Cancel button, click on backdrop, Esc key
modalEl.addEventListener("click", (e) => {
  if (e.target === modalEl || e.target.closest("[data-close-modal]")) {
    contactModal.hide();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modalEl.classList.contains("show")) contactModal.hide();
});

// Search by name, phone or email
searchInput.addEventListener("input", renderContacts);

// Photo upload
photoInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showError("Please choose an image file");
    photoInput.value = "";
    return;
  }

  try {
    currentPhoto = await resizeImage(file);
    setPhotoPreview(currentPhoto);
  } catch (err) {
    showError("Could not read this image");
  }
});

// Event delegation for the buttons inside contact cards
rowData.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const { action, id } = btn.dataset;

  switch (action) {
    case "favorite":
      toggleFlag(id, "favorite");
      break;
    case "emergency":
      toggleFlag(id, "emergency");
      break;
    case "edit":
      startEdit(id);
      break;
    case "delete":
      deleteContact(id);
      break;
    case "no-email":
      Swal.fire({
        icon: "info",
        title: "No email",
        text: "This contact doesn't have an email address. Edit the contact to add one.",
      });
      break;
  }
});

/* ---------- Init ---------- */
renderAll();
