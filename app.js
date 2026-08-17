const STORAGE_KEY = "lna-kiosk-queue";
const EXPAND_MS = 500;

const SERVICES = {
  manicure: "Manicure",
  "manicure-gel": "Manicure w/ Gel",
  pedicure: "Pedicure",
  "deluxe-pedicure": "Deluxe Pedicure",
  "acrylic-full-set": "Acrylic Full Set",
  "acrylic-fill": "Acrylic Fill",
};

const signin = document.getElementById("signin");
const trigger = document.getElementById("signinTrigger");
const closeBtn = document.getElementById("signinClose");
const form = document.getElementById("signinForm");
const actionEl = document.getElementById("action");
const queue = document.querySelector(".queue");
const queueList = document.getElementById("queueList");
const queueEmpty = document.getElementById("queueEmpty");
const queueCountNum = document.getElementById("queueCountNum");
const firstNameInput = document.getElementById("firstName");
const lastNameInput = document.getElementById("lastName");
const serviceInput = document.getElementById("service");
const scheduleBtn = document.getElementById("scheduleBtn");
const editBtn = document.getElementById("editBtn");

let appointments = loadAppointments();
let newestId = null;
let editing = false;
let collapsedBox = null;
let expandTimer = 0;

function loadAppointments() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) {
      return saved.filter((item) => !String(item.id).startsWith("seed-"));
    }
  } catch {
    /* ignore */
  }
  return [];
}

function saveAppointments() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
}

function prettyName(value) {
  return value.trim().replace(/\s+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function nextPlace() {
  return appointments.reduce((max, item) => Math.max(max, item.place || 0), 0) + 1;
}

function formIsValid() {
  return (
    firstNameInput.value.trim().length > 0 &&
    lastNameInput.value.trim().length > 0 &&
    Boolean(serviceInput.value)
  );
}

function readBox() {
  const parent = actionEl.getBoundingClientRect();
  const box = signin.getBoundingClientRect();
  return {
    top: box.top - parent.top,
    left: box.left - parent.left,
    width: box.width,
    height: box.height,
    parentWidth: parent.width,
    parentHeight: parent.height,
  };
}

function applyBox(box, withTransition) {
  signin.style.transition = withTransition
    ? "top 0.5s ease, left 0.5s ease, width 0.5s ease, height 0.5s ease, border-radius 0.5s ease, padding 0.5s ease, transform 0.5s ease"
    : "none";
  signin.style.top = `${box.top}px`;
  signin.style.left = `${box.left}px`;
  signin.style.width = `${box.width}px`;
  signin.style.height = `${box.height}px`;
  signin.style.right = "auto";
  signin.style.bottom = "auto";
  signin.style.transform = "none";
  signin.classList.add("is-animating");
}

function clearBoxStyles() {
  signin.classList.remove("is-animating");
  signin.style.transition = "";
  signin.style.top = "";
  signin.style.left = "";
  signin.style.width = "";
  signin.style.height = "";
  signin.style.right = "";
  signin.style.bottom = "";
  signin.style.transform = "";
}

function cacheCollapsed() {
  if (signin.dataset.open === "true") return collapsedBox;
  collapsedBox = readBox();
  return collapsedBox;
}

function setOpen(open) {
  const isOpen = signin.dataset.open === "true";
  if (open === isOpen) return;
  window.clearTimeout(expandTimer);

  if (open) {
    const start = cacheCollapsed() || readBox();
    const parent = actionEl.getBoundingClientRect();
    applyBox(start, false);
    signin.style.overflow = "hidden";
    signin.dataset.open = "true";
    trigger.setAttribute("aria-expanded", "true");
    void signin.offsetWidth;
    applyBox({ top: 0, left: 0, width: parent.width, height: parent.height }, true);
    expandTimer = window.setTimeout(() => firstNameInput.focus(), EXPAND_MS);
    return;
  }

  const start = readBox();
  const end = collapsedBox
    ? {
        width: collapsedBox.width,
        height: collapsedBox.height,
        top: (start.parentHeight - collapsedBox.height) / 2,
        left: (start.parentWidth - collapsedBox.width) / 2,
      }
    : {
        top: start.parentHeight / 2 - 28,
        left: start.parentWidth / 2 - 110,
        width: 220,
        height: 56,
      };
  applyBox(start, false);
  signin.dataset.open = "false";
  trigger.setAttribute("aria-expanded", "false");
  void signin.offsetWidth;
  applyBox(end, true);
  expandTimer = window.setTimeout(() => {
    clearBoxStyles();
    cacheCollapsed();
  }, EXPAND_MS);
}

function setEditing(on) {
  editing = on;
  editBtn.setAttribute("aria-pressed", String(on));
  queue.classList.toggle("is-editing", on);
  render();
}

function showSuccessThenReset() {
  signin.dataset.success = "true";
  window.setTimeout(() => {
    form.reset();
    scheduleBtn.disabled = true;
    signin.dataset.success = "false";
    setOpen(false);
  }, 1100);
}

function removeAppointment(id) {
  const card = queueList.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const finish = () => {
    appointments = appointments.filter((item) => item.id !== id);
    saveAppointments();
    setEditing(false);
  };

  if (!card) {
    finish();
    return;
  }

  card.classList.add("is-removing");
  window.setTimeout(finish, 320);
}

function render() {
  queueCountNum.textContent = String(appointments.length);
  queueEmpty.hidden = appointments.length > 0;
  queueList.replaceChildren();

  appointments.forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.id = item.id;
    card.setAttribute("role", "listitem");
    card.style.animationDelay = `${Math.min(index, 8) * 40}ms`;
    if (item.id === newestId) card.classList.add("is-new");

    const name = document.createElement("h2");
    name.className = "card__name";
    name.textContent = `#${item.place} · ${prettyName(item.firstName)}`;

    const meta = document.createElement("p");
    meta.className = "card__meta";
    meta.textContent = SERVICES[item.service] || item.service;

    card.append(name, meta);

    if (editing) {
      card.addEventListener("click", () => removeAppointment(item.id));
    }

    queueList.append(card);
  });

  if (newestId) {
    const latest = queueList.lastElementChild;
    if (latest) latest.scrollIntoView({ behavior: "smooth", block: "nearest" });
    newestId = null;
  }
}

trigger.addEventListener("click", () => setOpen(true));
closeBtn.addEventListener("click", () => {
  form.reset();
  scheduleBtn.disabled = true;
  setOpen(false);
});

editBtn.addEventListener("click", () => setEditing(!editing));

form.addEventListener("input", () => {
  scheduleBtn.disabled = !formIsValid();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!formIsValid()) return;

  const appointment = {
    id: crypto.randomUUID ? crypto.randomUUID() : `apt-${Date.now()}`,
    firstName: prettyName(firstNameInput.value),
    lastName: prettyName(lastNameInput.value),
    service: serviceInput.value,
    place: nextPlace(),
  };

  appointments.push(appointment);
  newestId = appointment.id;
  saveAppointments();
  render();
  showSuccessThenReset();
});

window.addEventListener("resize", () => {
  if (signin.dataset.open === "true") {
    const parent = actionEl.getBoundingClientRect();
    applyBox({ top: 0, left: 0, width: parent.width, height: parent.height }, false);
    return;
  }
  cacheCollapsed();
});

scheduleBtn.disabled = true;
render();

const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
ready.then(() => cacheCollapsed());

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
