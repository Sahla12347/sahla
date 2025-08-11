/* script.js - Planner page logic (index.html)
   Depends on utils.js (UUID and downloadImage)
*/

(function () {
  // STORAGE KEY
  const STORAGE_KEY = 'gypsum_projects_v1';

  // DOM
  const projectSelect = document.getElementById('project-select');
  const newProjectBtn = document.getElementById('new-project');
  const deleteProjectBtn = document.getElementById('delete-project');
  const projectTitleEl = document.getElementById('project-title');
  const addAreaBtn = document.getElementById('add-area');
  const areasContainer = document.getElementById('areas-container');
  const viewButtons = document.querySelectorAll('.view-btn');
  const viewOutput = document.getElementById('view-output');
  const downloadBtn = document.getElementById('download-page');

  // Debounce helper
  function debounce(fn, wait = 400) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  // Load & save
  function loadProjects() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      return JSON.parse(raw);
    } catch (e) {
      console.error('Failed to parse projects', e);
      return [];
    }
  }

  function saveProjects(projects) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  }

  const debouncedSave = debounce((projects) => saveProjects(projects), 350);

  // Default project generator
  function makeDefaultProject() {
    return {
      id: UUID(),
      name: 'Default Project',
      areas: [
        {
          id: UUID(),
          name: 'Living Room Ceiling',
          tasks: [
            { id: UUID(), team: 'Gypsum', startDate: formatDateToISO(new Date()), endDate: formatDateToISO(new Date(Date.now() + 5 * 24 * 3600 * 1000)) },
            { id: UUID(), team: 'Wiring', startDate: formatDateToISO(new Date(Date.now() + 2 * 24 * 3600 * 1000)), endDate: formatDateToISO(new Date(Date.now() + 4 * 24 * 3600 * 1000)) }
          ]
        }
      ]
    };
  }

  // Ensure at least one project exists
  function ensureProjects() {
    const projects = loadProjects();
    if (!projects || projects.length === 0) {
      const d = makeDefaultProject();
      saveProjects([d]);
      return [d];
    }
    return projects;
  }

  // Current selected ID
  let projects = ensureProjects();
  let currentProjectId = projects[0].id;

  // UI Rendering
  function renderProjectSelect() {
    projectSelect.innerHTML = '';
    projects.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      if (p.id === currentProjectId) opt.selected = true;
      projectSelect.appendChild(opt);
    });
  }

  function findCurrentProject() {
    return projects.find((p) => p.id === currentProjectId);
  }

  function renderAreas() {
    const project = findCurrentProject();
    projectTitleEl.textContent = `Project: ${project.name}`;
    areasContainer.innerHTML = '';
    project.areas.forEach((area) => {
      const areaEl = document.createElement('div');
      areaEl.className = 'area';
      areaEl.dataset.areaId = area.id;

      const header = document.createElement('div');
      header.className = 'area-header';

      const left = document.createElement('div');
      left.className = 'area-title';

      const areaInput = document.createElement('input');
      areaInput.value = area.name || '';
      areaInput.placeholder = 'Area name...';
      areaInput.addEventListener('input', (e) => {
        area.name = e.target.value;
        persist();
        renderReportView(); // update report
      });

      left.appendChild(areaInput);
      header.appendChild(left);

      const rightBtns = document.createElement('div');
      rightBtns.className = 'btn-group';

      const addTaskBtn = document.createElement('button');
      addTaskBtn.className = 'btn';
      addTaskBtn.textContent = 'Add New Task';
      addTaskBtn.addEventListener('click', () => {
        const t = { id: UUID(), team: 'Gypsum', startDate: '', endDate: '' };
        area.tasks.push(t);
        persist();
        renderAreas();
        renderViewIfCalendarsOrReport();
      });

      const delAreaBtn = document.createElement('button');
      delAreaBtn.className = 'btn danger';
      delAreaBtn.textContent = 'Delete Area';
      delAreaBtn.addEventListener('click', () => {
        if (!confirm(`Delete area "${area.name}"? This will remove its tasks.`)) return;
        const idx = project.areas.findIndex((a) => a.id === area.id);
        if (idx >= 0) project.areas.splice(idx, 1);
        persist();
        renderAreas();
        renderViewIfCalendarsOrReport();
      });

      rightBtns.appendChild(addTaskBtn);
      rightBtns.appendChild(delAreaBtn);
      header.appendChild(rightBtns);

      areaEl.appendChild(header);

      // Tasks list
      const tasksWrap = document.createElement('div');
      tasksWrap.className = 'tasks';

      area.tasks.forEach((task) => {
        const row = document.createElement('div');
        row.className = 'task-row';
        row.dataset.taskId = task.id;

        const teamSelect = document.createElement('select');
        ['Gypsum', 'AC', 'Wiring', 'Plumbing'].forEach((opt) => {
          const o = document.createElement('option');
          o.value = opt;
          o.textContent = opt;
          if (task.team === opt) o.selected = true;
          teamSelect.appendChild(o);
        });
        teamSelect.addEventListener('change', (e) => {
          task.team = e.target.value;
          persist();
          renderViewIfCalendarsOrReport();
        });

        const start = document.createElement('input');
        start.type = 'date';
        start.value = task.startDate || '';
        start.addEventListener('change', (e) => {
          task.startDate = e.target.value;
          persist();
          renderViewIfCalendarsOrReport();
        });

        const end = document.createElement('input');
        end.type = 'date';
        end.value = task.endDate || '';
        end.addEventListener('change', (e) => {
          task.endDate = e.target.value;
          persist();
          renderViewIfCalendarsOrReport();
        });

        const deleteTask = document.createElement('button');
        deleteTask.className = 'task-delete';
        deleteTask.textContent = 'Delete Task';
        deleteTask.addEventListener('click', () => {
          const tIndex = area.tasks.findIndex((t) => t.id === task.id);
          if (tIndex >= 0) area.tasks.splice(tIndex, 1);
          persist();
          renderAreas();
          renderViewIfCalendarsOrReport();
        });

        row.appendChild(teamSelect);
        row.appendChild(start);
        row.appendChild(end);
        row.appendChild(deleteTask);
        tasksWrap.appendChild(row);
      });

      areaEl.appendChild(tasksWrap);
      areasContainer.appendChild(areaEl);
    });
  }

  function renderViewIfCalendarsOrReport() {
    const active = document.querySelector('.view-btn.active');
    if (!active) return;
    const view = active.dataset.view;
    if (view === 'report') renderReportView();
    else if (view === 'calendars') renderCalendarsView();
    else if (view === 'legend') renderLegendView();
  }

  // Report View: simple list grouped by area & tasks
  function renderReportView() {
    const project = findCurrentProject();
    const wrap = document.createElement('div');
    wrap.className = 'report';

    project.areas.forEach((area) => {
      const areadiv = document.createElement('div');
      areadiv.className = 'report-area';
      areadiv.style.borderLeftColor = '#ddd';

      const h = document.createElement('h3');
      h.textContent = area.name || 'Unnamed Area';
      areadiv.appendChild(h);

      if (!area.tasks || area.tasks.length === 0) {
        const em = document.createElement('p');
        em.className = 'muted';
        em.textContent = 'No tasks.';
        areadiv.appendChild(em);
      } else {
        const tbl = document.createElement('div');
        tbl.className = 'small';
        area.tasks.forEach((t) => {
          const row = document.createElement('div');
          row.style.display = 'flex';
          row.style.justifyContent = 'space-between';
          row.style.padding = '6px 8px';
          row.style.borderBottom = '1px dashed #f0f2f5';
          row.innerHTML = `<strong>${t.team}</strong> <span>${t.startDate || '—'} → ${t.endDate || '—'}</span>`;
          // team color indicator
          const sw = document.createElement('span');
          sw.className = `legend-swatch`;
          if (t.team === 'Gypsum') sw.style.background = 'var(--team-gypsum)';
          if (t.team === 'AC') sw.style.background = 'var(--team-ac)';
          if (t.team === 'Wiring') sw.style.background = 'var(--team-wiring)';
          if (t.team === 'Plumbing') sw.style.background = 'var(--team-plumb)';
          row.prepend(sw);
          tbl.appendChild(row);
        });
        areadiv.appendChild(tbl);
      }

      wrap.appendChild(areadiv);
    });

    viewOutput.innerHTML = '';
    viewOutput.appendChild(wrap);
  }

  // Calendars View: basic month view with highlighted days
  function renderCalendarsView() {
    const project = findCurrentProject();
    const container = document.createElement('div');
    container.className = 'calendars-grid';

    // aggregate tasks by team
    const tasksByTeam = {};
    project.areas.forEach((area) => {
      area.tasks.forEach((t) => {
        if (!tasksByTeam[t.team]) tasksByTeam[t.team] = [];
        tasksByTeam[t.team].push(Object.assign({}, t, { areaName: area.name || 'Area' }));
      });
    });

    // Build calendar for each team
    Object.keys(tasksByTeam).forEach((team) => {
      const cal = buildSingleCalendarForTeam(team, tasksByTeam[team]);
      container.appendChild(cal);
    });

    if (Object.keys(tasksByTeam).length === 0) {
      container.innerHTML = '<p class="muted">No tasks to show in calendars.</p>';
    }

    viewOutput.innerHTML = '';
    viewOutput.appendChild(container);
  }

  // Legend view
  function renderLegendView() {
    const wrap = document.createElement('div');
    wrap.className = 'legend';

    const teams = ['Gypsum', 'AC', 'Wiring', 'Plumbing'];
    teams.forEach((t) => {
      const item = document.createElement('div');
      item.className = `legend-item team-${t.toLowerCase()}`;
      item.innerHTML = `<div class="team-legend"><span class="legend-swatch" style="margin-right:8px; ${t==='Gypsum'? 'background:var(--team-gypsum)':''} ${t==='AC'? 'background:var(--team-ac)':''} ${t==='Wiring'? 'background:var(--team-wiring)':''} ${t==='Plumbing'? 'background:var(--team-plumb)':''}"></span><strong>${t}</strong></div>`;
      item.innerHTML += `<div class="small muted" style="margin-top:8px">Color shows team area on calendars & report.</div>`;
      wrap.appendChild(item);
    });

    viewOutput.innerHTML = '';
    viewOutput.appendChild(wrap);
  }

  // Build calendar DOM for a single team, current month
  function buildSingleCalendarForTeam(team, tasks) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // 0-indexed
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const startWeekday = first.getDay(); // 0 (Sun) - 6 (Sat)
    const totalDays = last.getDate();

    const calWrap = document.createElement('div');
    calWrap.className = 'calendar';
    calWrap.dataset.team = team;

    const title = document.createElement('h3');
    title.textContent = `${team} — ${first.toLocaleString(undefined, { month: 'long' })} ${year}`;
    calWrap.appendChild(title);

    const weekdays = document.createElement('div');
    weekdays.className = 'weekdays';
    ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach((d) => {
      const w = document.createElement('div'); w.textContent = d; weekdays.appendChild(w);
    });
    calWrap.appendChild(weekdays);

    const daysGrid = document.createElement('div');
    daysGrid.className = 'days';

    // Fill leading empty slots
    for (let i = 0; i < startWeekday; i++) {
      const empty = document.createElement('div');
      empty.className = 'day';
      daysGrid.appendChild(empty);
    }

    // For each day, determine if any tasks for this team fall on it
    for (let d = 1; d <= totalDays; d++) {
      const dayEl = document.createElement('div');
      dayEl.className = 'day';
      dayEl.dataset.date = formatDateToISO(new Date(year, month, d));

      const num = document.createElement('div');
      num.className = 'date-num';
      num.textContent = d;
      dayEl.appendChild(num);

      // See if any tasks intersect this date
      const dayStr = formatDateToISO(new Date(year, month, d));
      const tasksThisDay = tasks.filter((t) => {
        if (!t.startDate && !t.endDate) return false;
        const s = t.startDate ? new Date(t.startDate) : null;
        const e = t.endDate ? new Date(t.endDate) : null;
        const cur = new Date(dayStr);
        if (s && e) return cur >= new Date(formatDateToISO(s)) && cur <= new Date(formatDateToISO(e));
        if (s && !e) return cur >= new Date(formatDateToISO(s));
        if (!s && e) return cur <= new Date(formatDateToISO(e));
        return false;
      });

      if (tasksThisDay.length) {
        dayEl.classList.add('highlight');
        // dot indicator(s)
        tasksThisDay.slice(0,3).forEach((tk) => {
          const dot = document.createElement('div');
          dot.className = 'dot';
          // color by team (since single team, consistent)
          if (team === 'Gypsum') dot.style.background = 'var(--team-gypsum)';
          if (team === 'AC') dot.style.background = 'var(--team-ac)';
          if (team === 'Wiring') dot.style.background = 'var(--team-wiring)';
          if (team === 'Plumbing') dot.style.background = 'var(--team-plumb)';
          dayEl.appendChild(dot);
        });

        // click to show details
        dayEl.addEventListener('click', (e) => {
          showTaskPopup(team, dayStr, tasksThisDay);
        });
      }

      daysGrid.appendChild(dayEl);
    }

    calWrap.appendChild(daysGrid);
    return calWrap;
  }

  // Popup for tasks
  function showTaskPopup(team, dateISO, tasks) {
    const existing = document.getElementById('task-popup');
    if (existing) existing.remove();

    const popup = document.createElement('div');
    popup.className = 'popup';
    popup.id = 'task-popup';

    const close = document.createElement('button');
    close.className = 'close';
    close.textContent = '×';
    close.addEventListener('click', () => popup.remove());
    popup.appendChild(close);

    const h = document.createElement('h4');
    h.textContent = `${team} tasks on ${dateISO}`;
    popup.appendChild(h);

    const list = document.createElement('div');
    tasks.forEach((t) => {
      const el = document.createElement('div');
      el.className = 'small';
      el.style.padding = '6px';
      el.style.borderBottom = '1px solid #f1f3f6';
      el.innerHTML = `<strong>${t.areaName || 'Area'}</strong> — ${t.team} — ${t.startDate || '—'} → ${t.endDate || '—'}`;
      list.appendChild(el);
    });

    popup.appendChild(list);
    document.body.appendChild(popup);
  }

  // Persistence helpers
  function persist() {
    // find project and replace
    const idx = projects.findIndex((p) => p.id === currentProjectId);
    if (idx >= 0) projects[idx] = findCurrentProject();
    debouncedSave(projects);
    // also save immediately minimal
    try { saveProjects(projects); } catch(e){ console.error(e); }
  }

  // Event wiring
  function wireEvents() {
    projectSelect.addEventListener('change', (e) => {
      currentProjectId = e.target.value;
      renderAreas();
      renderProjectSelect();
      renderViewIfCalendarsOrReport();
    });

    newProjectBtn.addEventListener('click', () => {
      const name = prompt('New project name:', `Project ${projects.length + 1}`);
      if (!name) return;
      const p = { id: UUID(), name, areas: [] };
      projects.push(p);
      currentProjectId = p.id;
      saveProjects(projects);
      renderProjectSelect();
      renderAreas();
      renderViewIfCalendarsOrReport();
    });

    deleteProjectBtn.addEventListener('click', () => {
      const proj = findCurrentProject();
      if (!proj) return;
      if (!confirm(`Delete project "${proj.name}" ? This cannot be undone.`)) return;
      projects = projects.filter((p) => p.id !== proj.id);
      if (projects.length === 0) {
        const d = makeDefaultProject();
        projects = [d];
      }
      currentProjectId = projects[0].id;
      saveProjects(projects);
      renderProjectSelect();
      renderAreas();
      renderViewIfCalendarsOrReport();
    });

    addAreaBtn.addEventListener('click', () => {
      const proj = findCurrentProject();
      const name = prompt('Area name:', `Area ${proj.areas.length + 1}`);
      if (!name) return;
      const area = { id: UUID(), name, tasks: [] };
      proj.areas.push(area);
      persist();
      renderAreas();
      renderViewIfCalendarsOrReport();
    });

    viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        viewButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const view = btn.dataset.view;
        if (view === 'report') renderReportView();
        else if (view === 'calendars') renderCalendarsView();
        else if (view === 'legend') renderLegendView();
      });
    });

    downloadBtn.addEventListener('click', () => {
      downloadImage(document.body, `gypsum-planner-${Date.now()}.png`);
    });
  }

  // Init render
  function init() {
    projects = ensureProjects();
    // ensure currentProjectId valid
    if (!projects.find((p) => p.id === currentProjectId)) currentProjectId = projects[0].id;
    renderProjectSelect();
    renderAreas();
    // default view: report
    const defaultBtn = document.querySelector('.view-btn[data-view="report"]');
    if (defaultBtn) defaultBtn.click();
    wireEvents();
  }

  // bootstrap
  init();

  // Expose some helpers for debugging (optional)
  window._gypsum_planner = {
    getProjects: () => projects,
    saveNow: () => saveProjects(projects)
  };

})();
