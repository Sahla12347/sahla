/* dashboard.js - renders team calendars from localStorage projects
   Depends on utils.js
*/

(function () {
  const STORAGE_KEY = 'gypsum_projects_v1';
  const container = document.getElementById('calendars-container');
  const downloadBtn = document.getElementById('download-dashboard');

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

  function collectTeamTasks(projects) {
    const map = {};
    projects.forEach((p) => {
      p.areas && p.areas.forEach((area) => {
        area.tasks && area.tasks.forEach((t) => {
          const team = t.team || 'Unknown';
          if (!map[team]) map[team] = [];
          map[team].push(Object.assign({}, t, { areaName: area.name || 'Area', projectName: p.name || 'Project' }));
        });
      });
    });
    return map;
  }

  function buildCalendarForTeam(team, tasks) {
    // reuse small calendar builder similar to planner
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const startWeekday = first.getDay();
    const totalDays = last.getDate();

    const cal = document.createElement('div');
    cal.className = 'calendar';
    const title = document.createElement('h3');
    title.textContent = `${team} — ${first.toLocaleString(undefined,{month:'long'})} ${year}`;
    cal.appendChild(title);

    const weekdays = document.createElement('div');
    weekdays.className = 'weekdays';
    ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d => weekdays.appendChild(Object.assign(document.createElement('div'), { textContent: d })));
    cal.appendChild(weekdays);

    const daysGrid = document.createElement('div');
    daysGrid.className = 'days';

    for (let i = 0; i < startWeekday; i++) {
      const empty = document.createElement('div'); empty.className='day'; daysGrid.appendChild(empty);
    }

    for (let d = 1; d <= totalDays; d++) {
      const dayEl = document.createElement('div'); dayEl.className='day';
      dayEl.dataset.date = formatDateToISO(new Date(year,month,d));
      const num = document.createElement('div'); num.className='date-num'; num.textContent = d;
      dayEl.appendChild(num);

      const dateISO = formatDateToISO(new Date(year,month,d));
      const tasksHere = tasks.filter((t) => {
        if (!t.startDate && !t.endDate) return false;
        const s = t.startDate ? new Date(t.startDate) : null;
        const e = t.endDate ? new Date(t.endDate) : null;
        const cur = new Date(dateISO);
        if (s && e) return cur >= new Date(formatDateToISO(s)) && cur <= new Date(formatDateToISO(e));
        if (s && !e) return cur >= new Date(formatDateToISO(s));
        if (!s && e) return cur <= new Date(formatDateToISO(e));
        return false;
      });

      if (tasksHere.length) {
        dayEl.classList.add('highlight');
        tasksHere.slice(0,3).forEach(() => {
          const dot = document.createElement('div');
          dot.className = 'dot';
          if (team === 'Gypsum') dot.style.background = 'var(--team-gypsum)';
          if (team === 'AC') dot.style.background = 'var(--team-ac)';
          if (team === 'Wiring') dot.style.background = 'var(--team-wiring)';
          if (team === 'Plumbing') dot.style.background = 'var(--team-plumb)';
          dayEl.appendChild(dot);
        });
        dayEl.addEventListener('click', () => showTasksPopup(team, dateISO, tasksHere));
      }

      daysGrid.appendChild(dayEl);
    }

    cal.appendChild(daysGrid);
    return cal;
  }

  function showTasksPopup(team, dateISO, tasks) {
    const existing = document.getElementById('dashboard-popup');
    if (existing) existing.remove();

    const popup = document.createElement('div');
    popup.className = 'popup';
    popup.id = 'dashboard-popup';

    const close = document.createElement('button');
    close.className = 'close';
    close.textContent = '×';
    close.addEventListener('click', () => popup.remove());
    popup.appendChild(close);

    const title = document.createElement('h4');
    title.textContent = `${team} tasks on ${dateISO}`;
    popup.appendChild(title);

    const list = document.createElement('div');
    tasks.forEach((t) => {
      const el = document.createElement('div');
      el.className = 'small';
      el.style.padding = '6px';
      el.style.borderBottom = '1px solid #f1f3f6';
      el.innerHTML = `<strong>${t.projectName || 'Project'} / ${t.areaName || 'Area'}</strong> — ${t.team} — ${t.startDate || '—'} → ${t.endDate || '—'}`;
      list.appendChild(el);
    });

    popup.appendChild(list);
    document.body.appendChild(popup);
  }

  function renderAll() {
    container.innerHTML = '';
    const projects = loadProjects();
    const teamsMap = collectTeamTasks(projects);
    const teamNames = Object.keys(teamsMap);
    if (teamNames.length === 0) {
      const c = document.createElement('div'); c.className='card muted'; c.textContent='No tasks found across projects.';
      container.appendChild(c);
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'calendars-grid';
    teamNames.forEach((team) => {
      const cal = buildCalendarForTeam(team, teamsMap[team]);
      grid.appendChild(cal);
    });
    container.appendChild(grid);
  }

  downloadBtn && downloadBtn.addEventListener('click', () => {
    downloadImage(document.body, `gypsum-dashboard-${Date.now()}.png`);
  });

  // init
  renderAll();

  // watch for storage changes made in other tabs
  window.addEventListener('storage', () => {
    renderAll();
  });
})();
