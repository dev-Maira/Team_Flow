"use strict";

const $ = id => document.getElementById(id);
let token = sessionStorage.getItem("teamflow.token");
let user = null;
let workspace = null;
let members = [];
let mode = "login";
let tab = "tasks";

function notice(message, error = false) {
  $("message").textContent = message;
  $("message").className = error ? "error" : "";
  $("message").hidden = !message;
}

function describe(detail) {
  if (Array.isArray(detail)) return detail.map(item => item.msg || "Invalid value").join("; ");
  return typeof detail === "string" ? detail : "Request failed";
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", "Bearer " + token);
  let body = options.body;
  if (body && !(body instanceof URLSearchParams)) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }
  let response;
  const apiBaseUrl = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { ...options, headers, body });
  } catch {
    throw new Error("Cannot reach TeamFlow. Check that the API is running.");
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith("/auth/login")) signOut();
    throw new Error(describe(data?.detail) + " (" + response.status + ")");
  }
  return data;
}

function action(fn) {
  return async event => {
    event?.preventDefault();
    notice("");
    try { await fn(event); } catch (error) { notice(error.message, true); }
  };
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, fn, className = "secondary") {
  const node = element("button", label, className);
  node.type = "button";
  node.addEventListener("click", action(fn));
  return node;
}

function empty(container, text) {
  container.replaceChildren(element("p", text, "muted"));
}

function row(title, subtitle) {
  const node = element("div", null, "row");
  node.append(element("strong", title));
  if (subtitle) node.append(element("p", subtitle));
  return node;
}

function actions(node, ...items) {
  const group = element("div", null, "actions");
  group.append(...items);
  node.append(group);
}

function setMode(next) {
  mode = next;
  $("name-label").hidden = mode !== "register";
  $("name").required = mode === "register";
  $("password").autocomplete = mode === "register" ? "new-password" : "current-password";
  $("auth-submit").textContent = mode === "register" ? "Create account" : "Sign in";
  $("login-tab").classList.toggle("active", mode === "login");
  $("register-tab").classList.toggle("active", mode === "register");
  notice("");
}

function signOut() {
  token = null;
  user = null;
  workspace = null;
  members = [];
  sessionStorage.removeItem("teamflow.token");
  $("account").replaceChildren();
  $("auth").hidden = false;
  $("dashboard").hidden = true;
  $("workspace-panel").hidden = true;
  $("auth-form").reset();
  setMode("login");
}

function savedWorkspaces() {
  try { return JSON.parse(localStorage.getItem("teamflow.workspaces." + user.id) || "[]"); }
  catch { return []; }
}

function remember(item) {
  const list = savedWorkspaces().filter(entry => entry.id !== item.id);
  list.push(item);
  localStorage.setItem("teamflow.workspaces." + user.id, JSON.stringify(list));
}

function renderWorkspaces() {
  const list = $("workspace-list");
  list.replaceChildren();
  const saved = savedWorkspaces();
  if (!saved.length) empty(list, "Create a workspace or open one by ID.");
  for (const item of saved) {
    const node = button(item.name + " · #" + item.id, () => openWorkspace(item.id), "workspace-button");
    node.classList.toggle("active", workspace?.id === item.id);
    list.append(node);
  }
}

async function enter() {
  user = await api("/auth/me");
  $("auth").hidden = true;
  $("dashboard").hidden = false;
  $("account").replaceChildren(element("span", user.name), button("Sign out", signOut));
  renderWorkspaces();
  await loadNotifications();
}

async function openWorkspace(id) {
  // The members endpoint also verifies that this account belongs to the workspace.
  const result = await api("/workspace/" + id + "/members");
  const tasks = await api("/task/" + id + "/tasks");
  const name = tasks[0]?.workspace_name || savedWorkspaces().find(item => item.id === id)?.name || "Workspace " + id;
  workspace = { id, name };
  members = result;
  remember(workspace);
  $("workspace-title").textContent = name;
  $("workspace-meta").textContent = "Workspace #" + id;
  $("workspace-panel").hidden = false;
  renderWorkspaces();
  renderMembers();
  renderTasks(tasks);
  selectTab("tasks");
}

function base() {
  if (!workspace) throw new Error("Open a workspace first.");
  return workspace.id;
}

function selectTab(next) {
  tab = next;
  for (const name of ["tasks", "members", "webhooks"]) {
    $(name + "-panel").hidden = name !== tab;
    document.querySelector('[data-tab="' + name + '"]').classList.toggle("active", name === tab);
  }
}

function renderMembers() {
  const list = $("member-list");
  list.replaceChildren();
  const select = $("assignee");
  select.replaceChildren(new Option("Unassigned", ""));
  for (const member of members) {
    select.add(new Option(member.name, String(member.id)));
    const item = row(member.name, member.email + " · " + member.role);
    if (member.user_id !== user.id) {
      actions(item, button("Remove", async () => {
        if (!confirm("Remove this member from the workspace?")) return;
        await api("/workspace/" + base() + "/members/" + member.user_id, { method: "DELETE" });
        await loadMembers();
        notice("Member removed.");
      }));
    }
    list.append(item);
  }
  if (!members.length) empty(list, "No members.");
}

async function loadMembers() {
  members = await api("/workspace/" + base() + "/members");
  renderMembers();
}

function renderTasks(tasks) {
  const list = $("task-list");
  list.replaceChildren();
  if (!tasks.length) return empty(list, "No tasks yet.");
  for (const task of tasks) {
    const item = row(task.title, (task.assignee_name || "Unassigned") + " · " + task.status);
    const status = element("select");
    status.setAttribute("aria-label", "Status for " + task.title);
    for (const value of ["todo", "in_progress", "completed"]) {
      status.add(new Option(value.replace("_", " "), value, false, value === task.status));
    }
    status.addEventListener("change", action(async () => {
      await api("/task/" + base() + "/tasks/" + task.id + "/status", {
        method: "PATCH", body: { status: status.value }
      });
      await loadTasks();
      notice("Task status updated.");
    }));
    actions(item, status, button("Edit", async () => {
      const title = prompt("Task title", task.title);
      if (title === null || !title.trim()) return;
      await api("/task/" + base() + "/tasks/" + task.id, {
        method: "PUT", body: { title: title.trim(), assigned_to_id: task.assigned_to_id }
      });
      await loadTasks();
      notice("Task updated.");
    }), button("Delete", async () => {
      if (!confirm("Delete this task?")) return;
      await api("/task/" + base() + "/tasks/" + task.id, { method: "DELETE" });
      await loadTasks();
      notice("Task deleted.");
    }));
    list.append(item);
  }
}

async function loadTasks() {
  renderTasks(await api("/task/" + base() + "/tasks"));
}

async function loadNotifications() {
  const items = await api("/notification/");
  const list = $("notification-list");
  list.replaceChildren();
  if (!items.length) return empty(list, "No notifications.");
  for (const note of items) {
    const item = row(note.message, (note.is_read ? "Read" : "Unread") + " · " + new Date(note.created_at).toLocaleString());
    if (!note.is_read) actions(item, button("Mark read", async () => {
      await api("/notification/notification/" + note.id + "/read", { method: "PATCH" });
      await loadNotifications();
    }));
    list.append(item);
  }
}

async function loadWebhooks() {
  const list = $("webhook-list");
  const items = await api("/webhook/" + base() + "/webhooks");
  list.replaceChildren();
  if (!items.length) return empty(list, "No webhooks.");
  for (const hook of items) {
    const item = row(hook.url, hook.events.join(", ") + " · " + (hook.is_active ? "Active" : "Inactive"));
    actions(item, button(hook.is_active ? "Deactivate" : "Activate", async () => {
      await api("/webhook/" + base() + "/webhooks/" + hook.id, {
        method: "PUT", body: { is_active: !hook.is_active }
      });
      await loadWebhooks();
    }), button("Delete", async () => {
      if (!confirm("Delete this webhook?")) return;
      await api("/webhook/" + base() + "/webhooks/" + hook.id, { method: "DELETE" });
      await loadWebhooks();
    }));
    list.append(item);
  }
}

$("login-tab").onclick = () => setMode("login");
$("register-tab").onclick = () => setMode("register");
$("auth-form").onsubmit = action(async () => {
  const email = $("email").value.trim();
  const password = $("password").value;
  if (mode === "register") {
    await api("/auth/register", { method: "POST", body: { name: $("name").value.trim(), email, password } });
  }
  const result = await api("/auth/login", {
    method: "POST", body: new URLSearchParams({ username: email, password })
  });
  token = result.access_token;
  sessionStorage.setItem("teamflow.token", token);
  $("auth-form").reset();
  await enter();
});

$("create-workspace").onsubmit = action(async event => {
  const form = event.currentTarget;
  const name = new FormData(form).get("name").trim();
  const item = await api("/workspace/", { method: "POST", body: { name } });
  remember({ id: item.id, name: item.name });
  form.reset();
  await openWorkspace(item.id);
  notice("Workspace created.");
});
$("open-workspace").onsubmit = action(async event => {
  const id = Number(new FormData(event.currentTarget).get("id"));
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Enter a valid workspace ID.");
  await openWorkspace(id);
});
$("create-task").onsubmit = action(async event => {
  const form = event.currentTarget;
  const data = new FormData(form);
  await api("/task/" + base() + "/tasks", {
    method: "POST", body: { title: data.get("title").trim(), assigned_to_id: data.get("assignee") ? Number(data.get("assignee")) : null }
  });
  form.reset();
  await loadTasks();
  notice("Task created.");
});
$("add-member").onsubmit = action(async event => {
  const form = event.currentTarget;
  await api("/workspace/" + base() + "/members", {
    method: "POST", body: { email: new FormData(form).get("email").trim() }
  });
  form.reset();
  await loadMembers();
  notice("Member added.");
});
$("create-webhook").onsubmit = action(async event => {
  const form = event.currentTarget;
  const data = new FormData(form);
  const events = data.getAll("event");
  if (!events.length) throw new Error("Choose at least one event.");
  await api("/webhook/" + base() + "/webhooks", {
    method: "POST", body: { url: data.get("url"), events }
  });
  form.reset();
  await loadWebhooks();
  notice("Webhook added.");
});
document.querySelectorAll("[data-tab]").forEach(node => {
  node.onclick = action(async () => {
    selectTab(node.dataset.tab);
    if (tab === "tasks") await loadTasks();
    if (tab === "members") await loadMembers();
    if (tab === "webhooks") {
      empty($("webhook-list"), "Loading…");
      try { await loadWebhooks(); }
      catch (error) { empty($("webhook-list"), "Webhooks are available to workspace admins."); throw error; }
    }
  });
});
$("refresh-notifications").onclick = action(loadNotifications);
setMode("login");
if (token) enter().catch(error => { signOut(); notice(error.message, true); });
