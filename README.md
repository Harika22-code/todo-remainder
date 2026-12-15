# To Do — Daily Task Reminder

A simple daily task reminder app with a Microsoft To Do–style look. Built with plain **HTML, CSS, and JavaScript** — no framework, no backend. Tasks are saved in your browser (`localStorage`) and the layout is **responsive** on desktop, tablet, and mobile.

## Task list

![Task list](screenshots/task-list.png)

Tasks show their due time and badges like 🔄 *Every day* or ★ *Important*. Overdue items turn red. The left nav filters tasks: **My Day**, **Planned**, **Important**, and **Completed**.

## Add / edit a task

![Edit task](screenshots/edit-modal.png)

## Features

### CRUD (create, read, update, delete)
- **Create** — type in the *Add a task* bar at the bottom and click **Add**.
- **Read** — tasks appear as cards, grouped by the view you pick in the sidebar.
- **Update** — click the ✎ pencil to edit a task, the ☆ star to mark it important, or the circle to mark it done.
- **Delete** — click the 🗑 trash icon.

### Reminders & scheduling
- Give any task a **date and time**; you get a browser notification (or an in-app message) when it's due.
- Set it to **repeat** so the reminder comes back automatically:
  - Every hour
  - Every day
  - Every week
  - A specific weekday (every Sunday, Monday, … Saturday)
- Repeating tasks reschedule themselves to the next time after each reminder.

## Run it

No build step. Open the folder and serve it with any static server, e.g.:

```bash
npx serve .
```

Then open the shown URL (e.g. `http://localhost:3000`). Opening `index.html` directly also works, but using a local server is recommended so browser notifications are allowed.

## Files
- `index.html` — page structure
- `styles.css` — styling and responsive layout
- `app.js` — task logic, scheduling, and storage
