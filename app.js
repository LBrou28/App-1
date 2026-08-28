const STORAGE_KEY = 'golfScorecardRounds';

const views = [...document.querySelectorAll('.view')];
const homeView = document.getElementById('homeView');
const setupView = document.getElementById('setupView');
const scorecardView = document.getElementById('scorecardView');
const historyView = document.getElementById('historyView');
const courseNameInput = document.getElementById('courseName');
const roundDateInput = document.getElementById('roundDate');
const parSetupBody = document.getElementById('parSetupBody');
const scorecardBody = document.getElementById('scorecardBody');

let activeRound = null;
let editingRoundId = null;

function showView(view) {
  views.forEach(v => v.classList.remove('active'));
  view.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function todayString() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function createParInputs(pars = Array(18).fill(4)) {
  parSetupBody.innerHTML = '';
  pars.forEach((par, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${index + 1}</td>
      <td><input class="par-input" type="number" min="1" max="9" value="${par}" aria-label="Par for hole ${index + 1}"></td>
    `;
    parSetupBody.appendChild(row);
  });
}

function startNewRound() {
  editingRoundId = null;
  courseNameInput.value = '';
  roundDateInput.value = todayString();
  createParInputs();
  showView(setupView);
}

function beginScorecard() {
  const courseName = courseNameInput.value.trim();
  if (!courseName) {
    alert('Enter a course name.');
    courseNameInput.focus();
    return;
  }

  const pars = [...document.querySelectorAll('.par-input')].map(input => Number(input.value));
  if (pars.some(par => !Number.isInteger(par) || par < 1 || par > 9)) {
    alert('Enter a valid par for all 18 holes.');
    return;
  }

  const existing = editingRoundId ? getRounds().find(round => round.id === editingRoundId) : null;
  activeRound = {
    id: editingRoundId || String(Date.now()),
    courseName,
    date: roundDateInput.value || todayString(),
    pars,
    scores: existing ? existing.scores : Array(18).fill(null)
  };

  renderScorecard();
  showView(scorecardView);
}

function renderScorecard() {
  document.getElementById('scorecardCourseName').textContent = activeRound.courseName;
  document.getElementById('scorecardDate').textContent = formatDate(activeRound.date);
  scorecardBody.innerHTML = '';

  activeRound.pars.forEach((par, index) => {
    const score = activeRound.scores[index];
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${index + 1}</td>
      <td>${par}</td>
      <td><input class="score-input" data-index="${index}" type="number" min="1" max="20" value="${score ?? ''}" aria-label="Strokes for hole ${index + 1}"></td>
      <td id="relative-${index}">${score ? formatRelative(score - par) : '-'}</td>
    `;
    scorecardBody.appendChild(row);
  });

  document.querySelectorAll('.score-input').forEach(input => {
    input.addEventListener('input', event => {
      const index = Number(event.target.dataset.index);
      const value = Number(event.target.value);
      activeRound.scores[index] = event.target.value === '' ? null : value;
      document.getElementById(`relative-${index}`).textContent = value > 0 ? formatRelative(value - activeRound.pars[index]) : '-';
      updateTotals();
    });
  });

  updateTotals();
}

function updateTotals() {
  const totalPar = activeRound.pars.reduce((sum, par) => sum + par, 0);
  const enteredScores = activeRound.scores.filter(score => Number.isFinite(score));
  const totalStrokes = enteredScores.reduce((sum, score) => sum + score, 0);
  const playedPar = activeRound.pars.reduce((sum, par, index) => Number.isFinite(activeRound.scores[index]) ? sum + par : sum, 0);

  document.getElementById('totalPar').textContent = totalPar;
  document.getElementById('totalStrokes').textContent = totalStrokes || 0;
  document.getElementById('totalRelative').textContent = enteredScores.length ? formatRelative(totalStrokes - playedPar) : 'E';
}

function formatRelative(value) {
  if (value === 0) return 'E';
  return value > 0 ? `+${value}` : String(value);
}

function saveRound() {
  if (activeRound.scores.some(score => !Number.isInteger(score) || score < 1)) {
    alert('Enter your strokes for all 18 holes before saving.');
    return;
  }

  const rounds = getRounds();
  const index = rounds.findIndex(round => round.id === activeRound.id);
  if (index >= 0) rounds[index] = activeRound;
  else rounds.push(activeRound);

  localStorage.setItem(STORAGE_KEY, JSON.stringify(rounds));
  activeRound = null;
  editingRoundId = null;
  renderHistory();
  showView(historyView);
}

function getRounds() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function renderHistory() {
  const list = document.getElementById('historyList');
  const rounds = getRounds().sort((a, b) => b.date.localeCompare(a.date));
  list.innerHTML = '';

  if (!rounds.length) {
    list.innerHTML = '<div class="history-empty">No rounds saved yet.</div>';
    return;
  }

  rounds.forEach(round => {
    const totalPar = round.pars.reduce((sum, value) => sum + value, 0);
    const totalStrokes = round.scores.reduce((sum, value) => sum + value, 0);
    const item = document.createElement('div');
    item.className = 'history-item';
    item.innerHTML = `
      <div>
        <h3>${escapeHtml(round.courseName)}</h3>
        <p>${formatDate(round.date)} · ${totalStrokes} strokes · ${formatRelative(totalStrokes - totalPar)}</p>
      </div>
      <div class="history-actions">
        <button class="small-btn edit-btn" data-id="${round.id}">Edit</button>
        <button class="small-btn delete-btn" data-id="${round.id}">Delete</button>
      </div>
    `;
    list.appendChild(item);
  });

  document.querySelectorAll('.edit-btn').forEach(button => button.addEventListener('click', () => editRound(button.dataset.id)));
  document.querySelectorAll('.delete-btn').forEach(button => button.addEventListener('click', () => deleteRound(button.dataset.id)));
}

function editRound(id) {
  const round = getRounds().find(item => item.id === id);
  if (!round) return;
  editingRoundId = id;
  courseNameInput.value = round.courseName;
  roundDateInput.value = round.date;
  createParInputs(round.pars);
  showView(setupView);
}

function deleteRound(id) {
  if (!confirm('Delete this saved round?')) return;
  const rounds = getRounds().filter(round => round.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rounds));
  renderHistory();
}

function formatDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric'
  });
}

function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = value;
  return div.innerHTML;
}

document.getElementById('startRoundBtn').addEventListener('click', startNewRound);
document.getElementById('historyBtn').addEventListener('click', () => {
  renderHistory();
  showView(historyView);
});
document.getElementById('beginScorecardBtn').addEventListener('click', beginScorecard);
document.getElementById('saveRoundBtn').addEventListener('click', saveRound);
document.getElementById('cancelScorecardBtn').addEventListener('click', () => showView(homeView));
document.querySelectorAll('[data-home]').forEach(button => button.addEventListener('click', () => showView(homeView)));

roundDateInput.value = todayString();
createParInputs();
