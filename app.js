"use strict";
const statusMessage = document.getElementById("status-message");
const form = document.getElementById("task-form");
const titleInput = document.getElementById("task-title");
const descriptionInput = document.getElementById("task-description");
const submit = document.getElementById("task-submit");
const list = document.getElementById("task-list");
let config, editing = null;
function status(message, type = "info") { statusMessage.textContent = message; statusMessage.className = type; statusMessage.style.display = "block"; }
function headers() {
  const h = { apikey: config.supabasePublishableKey, "Content-Type": "application/json", Prefer: "return=representation" };
  if (config.supabasePublishableKey.startsWith("eyJ")) h.Authorization = `Bearer ${config.supabasePublishableKey}`;
  return h;
}
async function request(path = "", method = "GET", body) {
  if (!config || !config.supabaseUrl || !config.supabasePublishableKey || config.tableName !== "tasks") throw new Error("Configure the Supabase project URL and public key in config.json.");
  const options = { method, headers: headers() };
  if (body !== undefined) options.body = JSON.stringify(body);
  const response = await fetch(`${config.supabaseUrl.replace(/\/$/, "")}/rest/v1/tasks${path}`, options);
  const content = await response.text();
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${content}`);
  return content ? JSON.parse(content) : null;
}
function reset() { editing = null; form.reset(); submit.textContent = "Add Task"; }
async function load() {
  try { const tasks = await request("?select=*&order=id.desc"); render(tasks); status(tasks.length ? "Tasks loaded." : "No tasks yet.", "info"); }
  catch (error) { status(`Could not load tasks: ${error.message}`, "error"); }
}
function render(tasks) {
  list.replaceChildren();
  tasks.forEach(task => {
    const item = document.createElement("div"); item.className = `task-item ${task.completed ? "completed" : ""}`; item.dataset.id = task.id;
    const heading = document.createElement("div"); heading.className = "task-header-row";
    const name = document.createElement("span"); name.className = "task-title"; name.textContent = task.title;
    const state = document.createElement("span"); state.className = `task-status ${task.completed ? "completed" : "incomplete"}`; state.textContent = task.completed ? "Completed" : "Incomplete";
    heading.append(name, state);
    const description = document.createElement("p"); description.className = "task-description"; description.textContent = task.description || "";
    const actions = document.createElement("div"); actions.className = "task-actions";
    function button(label, fn) { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.addEventListener("click", fn); return b; }
    actions.append(button(task.completed ? "Mark Incomplete" : "Mark Completed", () => change(task.id, "PATCH", { completed: !task.completed })), button("Edit", () => { editing = task.id; titleInput.value = task.title; descriptionInput.value = task.description || ""; submit.textContent = "Save Changes"; titleInput.focus(); }), button("Delete", () => { if (confirm("Delete this task?")) change(task.id, "DELETE"); }));
    item.append(heading, description, actions); list.append(item);
  });
}
async function change(id, method, data) {
  try { await request(`?id=eq.${encodeURIComponent(id)}`, method, data); reset(); await load(); }
  catch (error) { status(`Could not save task: ${error.message}`, "error"); }
}
form.addEventListener("submit", async event => {
  event.preventDefault(); const title = titleInput.value.trim();
  if (!title) { status("Enter a task title.", "error"); return; }
  if (editing !== null) { await change(editing, "PATCH", { title, description: descriptionInput.value.trim() }); return; }
  try { await request("", "POST", { title, description: descriptionInput.value.trim(), completed: false }); reset(); await load(); }
  catch (error) { status(`Could not create task: ${error.message}`, "error"); }
});
window.addEventListener("DOMContentLoaded", async () => {
  try { const response = await fetch("config.json"); if (!response.ok) throw new Error(`HTTP ${response.status}`); config = await response.json(); await load(); }
  catch (error) { status(`Could not load configuration: ${error.message}`, "error"); }
});
