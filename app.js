const STORAGE_KEY = "project-cockpit-v1";

const phases = [
  { id: "define", label: "定義", hint: "目標、範圍、成功條件" },
  { id: "plan", label: "規劃", hint: "方法、資源、依賴與風險" },
  { id: "execute", label: "執行", hint: "目前進展、問題與下一步" },
  { id: "close", label: "收尾", hint: "驗收、結果與後續處理" },
];

const demoProjects = [
  makeProject("產品回饋整理", "Research", "execute", 4, {
    define: "目標是找出本季重複出現的使用問題。",
    plan: "先整理訪談與客服紀錄，再依問題類型分組。",
    execute: "已完成第一輪整理。下一步是確認三個高頻問題的影響範圍。",
  }),
  makeProject("每月營運報表", "Operations", "plan", 7, {
    define: "把分散的報表來源收斂成固定的月度檢查流程。",
    plan: "資料欄位已列出。卡點是兩個來源的日期格式不一致。",
  }, true),
  makeProject("活動報名頁", "Build", "define", 14, {
    define: "先確認活動資訊、報名欄位與上線成功條件。",
  }),
];

const demoTodos = [
  makeTodo("整理今天收到的兩則回饋", 0),
  makeTodo("確認本週三個專案的下一步", 1),
];

let state = loadState();
let activeView = "projects";
let activeFilter = "all";
let selectedId = state.projects.find((project) => !project.resolvedAt)?.id ?? null;
let searchTerm = "";
let toastTimer;

const elements = {
  pageTitle: document.querySelector("#page-title"),
  workspace: document.querySelector("#workspace"),
  filterList: document.querySelector("#filter-list"),
  dialog: document.querySelector("#project-dialog"),
  form: document.querySelector("#project-form"),
  importInput: document.querySelector("#import-data"),
  toast: document.querySelector("#toast"),
};

function makeProject(name, type, activePhase, dueInDays, notes = {}, blocked = false) {
  const phaseData = Object.fromEntries(
    phases.map((phase) => [
      phase.id,
      {
        note: notes[phase.id] ?? "",
        updatedAt: notes[phase.id] ? Date.now() : null,
      },
    ]),
  );

  return {
    id: crypto.randomUUID(),
    name,
    type,
    activePhase,
    phases: phaseData,
    blocked,
    dueDate: offsetDate(dueInDays),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    resolvedAt: null,
  };
}

function makeTodo(text, dueInDays = null) {
  return {
    id: crypto.randomUUID(),
    text,
    dueDate: dueInDays === null ? "" : offsetDate(dueInDays),
    createdAt: Date.now(),
    completedAt: null,
  };
}

function offsetDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) {
      return {
        projects: saved.map(migrateProject),
        todos: structuredClone(demoTodos),
      };
    }
    if (saved?.projects && saved?.todos) {
      return {
        projects: saved.projects.map(migrateProject),
        todos: saved.todos,
      };
    }
  } catch {
    // Fall through to a clean demo workspace.
  }
  return {
    projects: structuredClone(demoProjects),
    todos: structuredClone(demoTodos),
  };
}

function migrateProject(project) {
  const phaseData = Object.fromEntries(
    phases.map((phase) => {
      if (project.phases?.[phase.id]) return [phase.id, project.phases[phase.id]];
      const legacyNote =
        phase.id === phaseFromLegacyStatus(project.status)
          ? [project.nextAction, project.blocker, project.decision].filter(Boolean).join("\n")
          : "";
      return [
        phase.id,
        {
          note: legacyNote,
          updatedAt: legacyNote ? (project.updatedAt ?? Date.now()) : null,
        },
      ];
    }),
  );

  return {
    ...project,
    activePhase: project.activePhase ?? phaseFromLegacyStatus(project.status),
    phases: phaseData,
    blocked: project.blocked ?? project.status === "Blocked",
    resolvedAt: project.resolvedAt ?? (project.status === "Done" ? Date.now() : null),
  };
}

function phaseFromLegacyStatus(status) {
  if (status === "Planning") return "plan";
  if (status === "Done") return "close";
  return "execute";
}

function saveState(message = "") {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (message) showToast(message);
}

function render() {
  renderNavigation();
  renderMetrics();
  renderSidebar();

  if (activeView === "projects") renderProjects();
  if (activeView === "todos") renderTodos();
  if (activeView === "resolved") renderResolved();
}

function renderNavigation() {
  const titles = {
    projects: "大專案",
    todos: "日常待辦",
    resolved: "已解決",
  };
  elements.pageTitle.textContent = titles[activeView];
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === activeView);
  });
  document.querySelector("#open-create").hidden = activeView !== "projects";
}

function renderMetrics() {
  const activeProjects = state.projects.filter((project) => !project.resolvedAt);
  const openTodos = state.todos.filter((todo) => !todo.completedAt);
  const resolvedCount =
    state.projects.filter((project) => project.resolvedAt).length +
    state.todos.filter((todo) => todo.completedAt).length;

  document.querySelector("#metric-active").textContent = activeProjects.length;
  document.querySelector("#metric-attention").textContent =
    activeProjects.filter((project) => project.blocked).length;
  document.querySelector("#metric-due").textContent = openTodos.length;
  document.querySelector("#metric-progress").textContent = resolvedCount;

  const labels = document.querySelectorAll(".metric-card span");
  labels[0].textContent = "進行中專案";
  labels[1].textContent = "目前卡住";
  labels[2].textContent = "未完成待辦";
  labels[3].textContent = "已解決";
}

function renderSidebar() {
  const activeProjects = state.projects.filter((project) => !project.resolvedAt);
  const filters =
    activeView === "projects"
      ? [
          { id: "all", label: "全部專案", count: activeProjects.length },
          {
            id: "blocked",
            label: "目前卡住",
            count: activeProjects.filter((project) => project.blocked).length,
          },
          ...phases.map((phase) => ({
            id: phase.id,
            label: phase.label,
            count: activeProjects.filter((project) => project.activePhase === phase.id).length,
          })),
        ]
      : [];

  elements.filterList.innerHTML = filters
    .map(
      (filter) => `
        <button
          class="filter-button ${activeFilter === filter.id ? "active" : ""}"
          data-filter="${filter.id}"
          type="button"
        >
          <i class="filter-dot" aria-hidden="true"></i>
          ${filter.label}
          <span>${filter.count}</span>
        </button>
      `,
    )
    .join("");

  elements.filterList.querySelectorAll(".filter-button").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      renderProjects();
      renderSidebar();
    });
  });
}

function renderProjects() {
  const projects = state.projects
    .filter((project) => !project.resolvedAt)
    .filter((project) => {
      if (activeFilter === "blocked" && !project.blocked) return false;
      if (phases.some((phase) => phase.id === activeFilter) && project.activePhase !== activeFilter) {
        return false;
      }
      return project.name.toLowerCase().includes(searchTerm.toLowerCase());
    });

  const selected = state.projects.find(
    (project) => project.id === selectedId && !project.resolvedAt,
  );

  elements.workspace.className = "workspace";
  elements.workspace.innerHTML = `
    <div class="project-panel">
      <div class="section-heading">
        <div>
          <h2>進行中的專案</h2>
          <p>${projects.length} 個專案</p>
        </div>
        <label class="search-box">
          <span aria-hidden="true">⌕</span>
          <input id="search-input" type="search" value="${escapeHtml(searchTerm)}" placeholder="搜尋專案" />
        </label>
      </div>
      <div class="project-list">
        ${projects.length ? projects.map(projectRow).join("") : emptyState("沒有符合條件的專案")}
      </div>
    </div>
    <aside class="detail-panel phase-detail" aria-label="專案詳細資料">
      ${selected ? projectDetail(selected) : emptyState("選擇一個專案查看四階段紀錄")}
    </aside>
  `;

  document.querySelector("#search-input").addEventListener("input", (event) => {
    searchTerm = event.target.value.trim();
    renderProjects();
  });

  elements.workspace.querySelectorAll("[data-project-id]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedId = button.dataset.projectId;
      renderProjects();
    });
  });

  bindProjectDetail();
}

function projectRow(project) {
  const phase = getPhase(project.activePhase);
  const note = project.phases[project.activePhase]?.note || "尚未填寫本階段狀況";
  return `
    <button
      class="project-row ${project.id === selectedId ? "selected" : ""}"
      data-project-id="${project.id}"
      type="button"
    >
      <span class="project-name">
        <span class="project-avatar">${escapeHtml(project.type.slice(0, 1))}</span>
        <span>
          <strong>${escapeHtml(project.name)}</strong>
          <small>${project.blocked ? "目前卡住" : `目前：${phase.label}`}</small>
        </span>
      </span>
      <span class="status-pill" data-status="${project.blocked ? "Blocked" : "In Progress"}">
        ${project.blocked ? "卡住" : phase.label}
      </span>
      <span class="next-action">
        <strong>${escapeHtml(note)}</strong>
        <small>上次紀錄</small>
      </span>
      <span class="progress-cell">
        <strong>${phaseNumber(project.activePhase)}/4</strong>
        <span class="progress-track">
          <span style="width: ${phaseNumber(project.activePhase) * 25}%"></span>
        </span>
      </span>
    </button>
  `;
}

function projectDetail(project) {
  return `
    <div class="detail-header">
      <span class="detail-type">${escapeHtml(project.type)}</span>
      <h2>${escapeHtml(project.name)}</h2>
      <p class="detail-subtitle">上次更新：${formatRelativeDate(project.updatedAt)}</p>
    </div>

    <div class="stage-track" aria-label="專案四階段">
      ${phases
        .map(
          (phase, index) => `
            <button
              class="stage-step ${project.activePhase === phase.id ? "active" : ""}"
              data-set-phase="${phase.id}"
              type="button"
              title="設為目前階段"
            >
              <span>${index + 1}</span>
              ${phase.label}
            </button>
          `,
        )
        .join("")}
    </div>

    <label class="blocked-toggle">
      <input id="blocked-toggle" type="checkbox" ${project.blocked ? "checked" : ""} />
      這個專案目前卡住
    </label>

    <div class="phase-notes">
      ${phases
        .map(
          (phase, index) => `
            <section class="phase-card ${project.activePhase === phase.id ? "active" : ""}">
              <div class="phase-card-heading">
                <div>
                  <span>階段 ${index + 1}</span>
                  <h3>${phase.label}</h3>
                </div>
                <small>${phase.hint}</small>
              </div>
              <textarea
                data-phase-note="${phase.id}"
                rows="4"
                placeholder="輸入目前狀況、遇到的問題，以及下一步…"
              >${escapeHtml(project.phases[phase.id]?.note ?? "")}</textarea>
              <div class="phase-card-footer">
                <small>${formatSavedTime(project.phases[phase.id]?.updatedAt)}</small>
                <button class="text-button" data-save-phase="${phase.id}" type="button">儲存紀錄</button>
              </div>
            </section>
          `,
        )
        .join("")}
    </div>

    <button id="resolve-project" class="button button-primary resolve-button" type="button">
      將專案移到已解決
    </button>
  `;
}

function bindProjectDetail() {
  const selected = state.projects.find((project) => project.id === selectedId);
  if (!selected) return;

  elements.workspace.querySelectorAll("[data-set-phase]").forEach((button) => {
    button.addEventListener("click", () => {
      updateProject(selectedId, { activePhase: button.dataset.setPhase }, "目前階段已更新");
    });
  });

  document.querySelector("#blocked-toggle").addEventListener("change", (event) => {
    updateProject(selectedId, { blocked: event.target.checked }, "阻塞狀態已更新");
  });

  elements.workspace.querySelectorAll("[data-save-phase]").forEach((button) => {
    button.addEventListener("click", () => {
      const phaseId = button.dataset.savePhase;
      const textarea = document.querySelector(`[data-phase-note="${phaseId}"]`);
      const nextPhases = {
        ...selected.phases,
        [phaseId]: { note: textarea.value.trim(), updatedAt: Date.now() },
      };
      updateProject(selectedId, { phases: nextPhases }, "階段紀錄已儲存");
    });
  });

  document.querySelector("#resolve-project").addEventListener("click", () => {
    updateProject(selectedId, { resolvedAt: Date.now(), blocked: false }, "專案已移到已解決");
    selectedId = state.projects.find((project) => !project.resolvedAt)?.id ?? null;
    render();
  });
}

function renderTodos() {
  const todos = state.todos.filter((todo) => !todo.completedAt);
  elements.workspace.className = "workspace single";
  elements.workspace.innerHTML = `
    <div class="todo-panel">
      <div class="section-heading">
        <div>
          <h2>今天要處理什麼？</h2>
          <p>${todos.length} 個未完成項目</p>
        </div>
      </div>

      <form id="todo-form" class="todo-form">
        <input name="text" maxlength="100" required placeholder="輸入一件具體待辦事項" />
        <input name="dueDate" type="date" aria-label="待辦日期" />
        <button class="button button-primary" type="submit">加入待辦</button>
      </form>

      <div class="todo-list">
        ${
          todos.length
            ? todos.map(todoRow).join("")
            : emptyState("目前沒有待辦事項，可以放心收工")
        }
      </div>
    </div>
  `;

  document.querySelector("#todo-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const todo = makeTodo(formData.get("text").trim());
    todo.dueDate = formData.get("dueDate");
    state.todos.unshift(todo);
    saveState("待辦已加入");
    render();
  });

  bindTodoCompletion();
}

function todoRow(todo) {
  return `
    <label class="todo-row">
      <input type="checkbox" data-complete-todo="${todo.id}" />
      <span>
        <strong>${escapeHtml(todo.text)}</strong>
        <small>${todo.dueDate ? `日期：${formatDate(todo.dueDate)}` : "未設定日期"}</small>
      </span>
    </label>
  `;
}

function bindTodoCompletion() {
  elements.workspace.querySelectorAll("[data-complete-todo]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      state.todos = state.todos.map((todo) =>
        todo.id === checkbox.dataset.completeTodo ? { ...todo, completedAt: Date.now() } : todo,
      );
      saveState("待辦已移到已解決");
      render();
    });
  });
}

function renderResolved() {
  const projects = state.projects.filter((project) => project.resolvedAt);
  const todos = state.todos.filter((todo) => todo.completedAt);

  elements.workspace.className = "workspace single";
  elements.workspace.innerHTML = `
    <div class="resolved-panel">
      <section class="resolved-section">
        <div class="section-heading">
          <div>
            <h2>已完成專案</h2>
            <p>${projects.length} 個</p>
          </div>
        </div>
        <div class="resolved-list">
          ${
            projects.length
              ? projects
                  .map(
                    (project) => `
                      <div class="resolved-row">
                        <span>
                          <strong>${escapeHtml(project.name)}</strong>
                          <small>${formatResolvedDate(project.resolvedAt)}</small>
                        </span>
                        <button class="button button-secondary" data-restore-project="${project.id}" type="button">恢復</button>
                      </div>
                    `,
                  )
                  .join("")
              : emptyState("尚無已完成專案")
          }
        </div>
      </section>

      <section class="resolved-section">
        <div class="section-heading">
          <div>
            <h2>已完成待辦</h2>
            <p>${todos.length} 個</p>
          </div>
        </div>
        <div class="resolved-list">
          ${
            todos.length
              ? todos
                  .map(
                    (todo) => `
                      <div class="resolved-row">
                        <span>
                          <strong>${escapeHtml(todo.text)}</strong>
                          <small>${formatResolvedDate(todo.completedAt)}</small>
                        </span>
                        <button class="button button-secondary" data-restore-todo="${todo.id}" type="button">恢復</button>
                      </div>
                    `,
                  )
                  .join("")
              : emptyState("尚無已完成待辦")
          }
        </div>
      </section>
    </div>
  `;

  elements.workspace.querySelectorAll("[data-restore-project]").forEach((button) => {
    button.addEventListener("click", () => {
      updateProject(button.dataset.restoreProject, { resolvedAt: null }, "專案已恢復");
      render();
    });
  });

  elements.workspace.querySelectorAll("[data-restore-todo]").forEach((button) => {
    button.addEventListener("click", () => {
      state.todos = state.todos.map((todo) =>
        todo.id === button.dataset.restoreTodo ? { ...todo, completedAt: null } : todo,
      );
      saveState("待辦已恢復");
      render();
    });
  });
}

function updateProject(id, changes, message) {
  state.projects = state.projects.map((project) =>
    project.id === id ? { ...project, ...changes, updatedAt: Date.now() } : project,
  );
  saveState(message);
  render();
}

function createProject(formData) {
  const project = makeProject(
    formData.get("name").trim(),
    formData.get("type"),
    formData.get("phase"),
    0,
  );
  project.dueDate = formData.get("dueDate");
  state.projects.unshift(project);
  selectedId = project.id;
  activeFilter = "all";
  saveState("專案已建立");
  elements.form.reset();
  elements.dialog.close();
  render();
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `project-cockpit-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  showToast("資料已匯出");
}

async function importData(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.projects) || !Array.isArray(data.todos)) throw new Error();
    state = {
      projects: data.projects.map(migrateProject),
      todos: data.todos,
    };
    selectedId = state.projects.find((project) => !project.resolvedAt)?.id ?? null;
    saveState("資料已匯入");
    render();
  } catch {
    showToast("匯入失敗：檔案格式不正確");
  } finally {
    elements.importInput.value = "";
  }
}

function getPhase(id) {
  return phases.find((phase) => phase.id === id) ?? phases[0];
}

function phaseNumber(id) {
  return phases.findIndex((phase) => phase.id === id) + 1;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("zh-TW", { month: "short", day: "numeric" }).format(
    new Date(`${value}T00:00:00`),
  );
}

function formatRelativeDate(timestamp) {
  if (!timestamp) return "尚未更新";
  const days = Math.floor((Date.now() - timestamp) / 86400000);
  if (days <= 0) return "今天";
  if (days === 1) return "昨天";
  return `${days} 天前`;
}

function formatSavedTime(timestamp) {
  return timestamp ? `儲存於${formatRelativeDate(timestamp)}` : "尚未留下紀錄";
}

function formatResolvedDate(timestamp) {
  return `完成於 ${new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp))}`;
}

function emptyState(message) {
  return `<div class="empty-state"><h3>${message}</h3></div>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 1800);
}

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    activeView = button.dataset.view;
    activeFilter = "all";
    searchTerm = "";
    render();
  });
});

document.querySelector("#open-create").addEventListener("click", () => {
  elements.dialog.showModal();
  elements.form.elements.name.focus();
});
document.querySelector("#close-dialog").addEventListener("click", () => elements.dialog.close());
document.querySelector("#cancel-create").addEventListener("click", () => elements.dialog.close());
elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  createProject(new FormData(elements.form));
});

document.querySelector("#export-data").addEventListener("click", exportData);
document.querySelector("#import-trigger").addEventListener("click", () => elements.importInput.click());
elements.importInput.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (file) importData(file);
});

document.querySelector("#reset-data").addEventListener("click", () => {
  if (!confirm("確定重設為示範資料？目前的本機資料會被取代。")) return;
  state = {
    projects: structuredClone(demoProjects),
    todos: structuredClone(demoTodos),
  };
  selectedId = state.projects[0]?.id ?? null;
  activeView = "projects";
  activeFilter = "all";
  saveState("示範資料已重設");
  render();
});

render();
