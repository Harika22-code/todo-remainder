/* ============================================================
   Daily Task Reminder — vanilla JS, localStorage persistence
   ============================================================ */

const STORAGE_KEY = "todo-reminder.tasks.v1";

/** @type {{id:string,title:string,due:string|null,important:boolean,done:boolean,created:number,notified:boolean}[]} */
let tasks = load();
let currentView = "all";
let editingId = null;

/* ---------- DOM refs ---------- */
const listEl = document.getElementById("task-list");
const titleEl = document.getElementById("view-title");
const dateEl = document.getElementById("view-date");
const form = document.getElementById("add-form");
const input = document.getElementById("task-input");
const dueInput = document.getElementById("task-due");
const repeatInput = document.getElementById("task-repeat");
const importantBtn = document.getElementById("task-important");

const overlay = document.getElementById("edit-overlay");
const editTitle = document.getElementById("edit-title");
const editDue = document.getElementById("edit-due");
const editRepeat = document.getElementById("edit-repeat");
const editImportant = document.getElementById("edit-important");

/* ---------- Persistence ---------- */
function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

/* ---------- Helpers ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function formatDue(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d)) return null;
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();

  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sameDay) return `Today, ${time}`;
  if (isTomorrow) return `Tomorrow, ${time}`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" }) + `, ${time}`;
}

const isOverdue = (t) =>
  t.due && !t.done && new Date(t.due).getTime() < Date.now();

/* ---------- Recurrence ---------- */
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Human-readable label for a repeat rule, e.g. "Every Monday"
function repeatLabel(repeat) {
  if (!repeat || repeat === "none") return null;
  if (repeat === "hourly") return "Every hour";
  if (repeat === "daily") return "Every day";
  if (repeat === "weekly") return "Every week";
  if (repeat.startsWith("weekday:")) {
    const d = Number(repeat.split(":")[1]);
    return `Every ${WEEKDAY_NAMES[d] ?? ""}`.trim();
  }
  return null;
}

// Given a due Date and a repeat rule, return the next due Date strictly after `after`.
function nextOccurrence(fromISO, repeat, after = Date.now()) {
  let d = new Date(fromISO);
  if (isNaN(d)) return null;

  const advance = () => {
    if (repeat === "hourly") d.setHours(d.getHours() + 1);
    else if (repeat === "daily") d.setDate(d.getDate() + 1);
    else if (repeat === "weekly" || repeat.startsWith("weekday:")) d.setDate(d.getDate() + 7);
    else return false;
    return true;
  };

  // For a specific weekday, first snap to that weekday (keeping the time of day).
  if (repeat.startsWith("weekday:")) {
    const target = Number(repeat.split(":")[1]);
    let guard = 0;
    while (d.getDay() !== target && guard++ < 7) d.setDate(d.getDate() + 1);
  }

  // Roll forward until the time is in the future.
  let guard = 0;
  while (d.getTime() <= after && guard++ < 10000) {
    if (!advance()) return null;
  }
  return d;
}

// Convert a Date to the value format used by <input type="datetime-local">
function toLocalInputValue(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------- Views / filtering ---------- */
const VIEWS = {
  all: { title: "My Day", filter: (t) => !t.done },
  planned: { title: "Planned", filter: (t) => t.due && !t.done },
  important: { title: "Important", filter: (t) => t.important && !t.done },
  completed: { title: "Completed", filter: (t) => t.done },
};

function visibleTasks() {
  const f = VIEWS[currentView].filter;
  return tasks
    .filter(f)
    .sort((a, b) => {
      // overdue/scheduled first, then important, then newest
      if (!!a.due !== !!b.due) return a.due ? -1 : 1;
      if (a.due && b.due) return new Date(a.due) - new Date(b.due);
      if (a.important !== b.important) return a.important ? -1 : 1;
      return b.created - a.created;
    });
}

/* ---------- Render ---------- */
function render() {
  // nav counts + active state
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === currentView);
  });
  for (const key of Object.keys(VIEWS)) {
    const n = tasks.filter(VIEWS[key].filter).length;
    const badge = document.querySelector(`[data-count="${key}"]`);
    if (badge) {
      badge.textContent = n;
      badge.dataset.empty = n === 0 ? "true" : "false";
    }
  }

  titleEl.textContent = VIEWS[currentView].title;
  dateEl.textContent = new Date().toLocaleDateString([], {
    weekday: "long", month: "long", day: "numeric",
  });

  const items = visibleTasks();
  listEl.innerHTML = "";

  if (items.length === 0) {
    listEl.innerHTML = `<div class="empty"><span class="big">&#9728;</span>No tasks here yet.<br/>Add one below to get started.</div>`;
    return;
  }

  for (const t of items) {
    listEl.appendChild(taskNode(t));
  }
}

function taskNode(t) {
  const el = document.createElement("div");
  el.className = "task" + (t.done ? " done" : "");
  el.dataset.id = t.id;

  const dueText = formatDue(t.due);
  const overdueClass = isOverdue(t) ? "overdue" : "";
  const repText = repeatLabel(t.repeat);

  el.innerHTML = `
    <input type="checkbox" class="task-check" ${t.done ? "checked" : ""} title="Complete" />
    <div class="task-body">
      <div class="task-title"></div>
      <div class="task-meta">
        ${dueText ? `<span class="${overdueClass}">&#128197; ${dueText}${isOverdue(t) ? " · overdue" : ""}</span>` : ""}
        ${repText ? `<span>&#128260; ${repText}</span>` : ""}
        ${t.important ? `<span>&#9733; Important</span>` : ""}
      </div>
    </div>
    <div class="task-actions">
      <button class="icon-btn star ${t.important ? "on" : ""}" title="Important">${t.important ? "\u2605" : "\u2606"}</button>
      <button class="icon-btn edit" title="Edit">&#9998;</button>
      <button class="icon-btn del" title="Delete">&#128465;</button>
    </div>
  `;
  // set title via textContent to avoid HTML injection
  el.querySelector(".task-title").textContent = t.title;

  el.querySelector(".task-check").addEventListener("change", () => toggleDone(t.id));
  el.querySelector(".star").addEventListener("click", () => toggleImportant(t.id));
  el.querySelector(".edit").addEventListener("click", () => openEdit(t.id));
  el.querySelector(".del").addEventListener("click", () => removeTask(t.id));

  return el;
}

/* ---------- CRUD ---------- */
function addTask(title, due, important, repeat) {
  const rep = repeat && repeat !== "none" ? repeat : null;
  // For a recurring task whose chosen time is already in the past,
  // roll the due date forward to its next valid occurrence.
  if (rep && due && new Date(due).getTime() <= Date.now()) {
    const next = nextOccurrence(due, rep, Date.now());
    if (next) due = toLocalInputValue(next);
  }
  tasks.push({
    id: uid(),
    title: title.trim(),
    due: due || null,
    repeat: rep,
    important: !!important,
    done: false,
    created: Date.now(),
    notified: false,
  });
  save();
  render();
  toast("Task added");
}

function toggleDone(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  t.done = !t.done;
  save();
  render();
}

function toggleImportant(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  t.important = !t.important;
  save();
  render();
}

function removeTask(id) {
  tasks = tasks.filter((x) => x.id !== id);
  save();
  render();
  toast("Task deleted");
}

/* ---------- Edit modal ---------- */
function openEdit(id) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  editingId = id;
  editTitle.value = t.title;
  editDue.value = t.due || "";
  editRepeat.value = t.repeat || "none";
  editImportant.checked = t.important;
  overlay.hidden = false;
  editTitle.focus();
}

function closeEdit() {
  overlay.hidden = true;
  editingId = null;
}

function saveEdit() {
  const t = tasks.find((x) => x.id === editingId);
  if (!t) return closeEdit();
  const newTitle = editTitle.value.trim();
  if (!newTitle) {
    editTitle.focus();
    return;
  }
  const dueChanged = (t.due || "") !== (editDue.value || "");
  const newRepeat = editRepeat.value !== "none" ? editRepeat.value : null;
  const repeatChanged = (t.repeat || null) !== newRepeat;
  t.title = newTitle;
  t.due = editDue.value || null;
  t.repeat = newRepeat;
  t.important = editImportant.checked;
  if (dueChanged || repeatChanged) t.notified = false; // allow re-notify for new schedule
  save();
  render();
  closeEdit();
  toast("Task updated");
}

/* ---------- Reminders ---------- */
function initNotifications() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
}

function checkReminders() {
  const now = Date.now();
  let changed = false;
  for (const t of tasks) {
    if (t.done || t.notified || !t.due) continue;
    if (new Date(t.due).getTime() <= now) {
      notify(t);
      changed = true;
      if (t.repeat) {
        // Reschedule to the next occurrence instead of marking notified.
        const next = nextOccurrence(t.due, t.repeat, now);
        if (next) {
          t.due = toLocalInputValue(next);
          t.notified = false;
        } else {
          t.notified = true;
        }
      } else {
        t.notified = true;
      }
    }
  }
  if (changed) {
    save();
    render();
  }
}

function notify(t) {
  const body = `Reminder: ${t.title}`;
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("Task due", { body });
  } else {
    toast(body);
  }
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

/* ---------- Events ---------- */
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = input.value.trim();
  if (!title) return;
  const important = importantBtn.getAttribute("aria-pressed") === "true";
  addTask(title, dueInput.value, important, repeatInput.value);
  form.reset();
  repeatInput.value = "none";
  importantBtn.setAttribute("aria-pressed", "false");
  importantBtn.textContent = "\u2606";
  input.focus();
});

importantBtn.addEventListener("click", () => {
  const on = importantBtn.getAttribute("aria-pressed") === "true";
  importantBtn.setAttribute("aria-pressed", String(!on));
  importantBtn.textContent = on ? "\u2606" : "\u2605";
});

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentView = btn.dataset.view;
    render();
  });
});

document.getElementById("edit-cancel").addEventListener("click", closeEdit);
document.getElementById("edit-save").addEventListener("click", saveEdit);
overlay.addEventListener("click", (e) => {
  if (e.target === overlay) closeEdit();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !overlay.hidden) closeEdit();
  if (e.key === "Enter" && !overlay.hidden) saveEdit();
});

/* ---------- Boot ---------- */
initNotifications();
render();
checkReminders();
setInterval(checkReminders, 30000); // check every 30s
