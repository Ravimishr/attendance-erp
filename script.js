
// Simple Attendance ERP with calendar, charts and local login
const STUDENTS_KEY = 'erp_students';
const ATT_KEY = 'erp_att_';
const USERS_KEY = 'erp_users';
let currentUser = null;

// DOM
const dateInput = document.getElementById('date');
const listEl = document.getElementById('students');
const newName = document.getElementById('newName');
const addBtn = document.getElementById('addBtn');
const summaryText = document.getElementById('summaryText');
const summaryBody = document.getElementById('summaryBody');
const exportCsv = document.getElementById('exportCsv');
const exportRange = document.getElementById('exportRange');
const importFile = document.getElementById('importFile');
const importCsvBtn = document.getElementById('importCsvBtn');
const downloadZip = document.getElementById('downloadZip');
const toggleTheme = document.getElementById('toggleTheme');
const signoutBtn = document.getElementById('signout');

const calTitle = document.getElementById('calTitle');
const calGrid = document.getElementById('calGrid');
const prevMonth = document.getElementById('prevMonth');
const nextMonth = document.getElementById('nextMonth');

const weeklyCtx = document.getElementById('weeklyChart').getContext('2d');
const monthlyCtx = document.getElementById('monthlyChart').getContext('2d');

const authLayer = document.getElementById('authLayer');
const signinBtn = document.getElementById('signin');
const signupBtn = document.getElementById('signup');
const usernameIn = document.getElementById('username');
const passwordIn = document.getElementById('password');
const authMsg = document.getElementById('authMsg');

function todayISO(){ const d = new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10); }
dateInput.value = todayISO();

// --- storage helpers
function loadStudents(){ return JSON.parse(localStorage.getItem(STUDENTS_KEY) || '[]'); }
function saveStudents(s){ localStorage.setItem(STUDENTS_KEY, JSON.stringify(s)); }
function loadAtt(d){ return JSON.parse(localStorage.getItem(ATT_KEY + d) || '{}'); }
function saveAtt(d,o){ localStorage.setItem(ATT_KEY + d, JSON.stringify(o)); }
function loadUsers(){ return JSON.parse(localStorage.getItem(USERS_KEY) || '{}'); }
function saveUsers(u){ localStorage.setItem(USERS_KEY, JSON.stringify(u)); }

// --- auth (very simple, not for production)
function hash(s){ return btoa(unescape(encodeURIComponent(s))); }
function showAuth(){ authLayer.classList.remove('hidden'); }
function hideAuth(){ authLayer.classList.add('hidden'); }
function requireAuth(){
  const stored = localStorage.getItem('erp_current');
  if(stored){ currentUser = stored; hideAuth(); } else { showAuth(); }
}
signinBtn.onclick = () => {
  const u = usernameIn.value.trim(); const p = passwordIn.value;
  if(!u||!p){ authMsg.textContent='Enter both'; return; }
  const users = loadUsers();
  if(users[u] && users[u] === hash(p)){ localStorage.setItem('erp_current', u); currentUser = u; hideAuth(); init(); }
  else authMsg.textContent = 'Invalid';
};
signupBtn.onclick = () => {
  const u = usernameIn.value.trim(); const p = passwordIn.value;
  if(!u||!p){ authMsg.textContent='Enter both'; return; }
  const users = loadUsers(); if(users[u]){ authMsg.textContent='User exists'; return; }
  users[u] = hash(p); saveUsers(users); localStorage.setItem('erp_current', u); currentUser = u; hideAuth(); init();
};
signoutBtn.onclick = ()=>{ localStorage.removeItem('erp_current'); currentUser = null; requireAuth(); }

// --- UI render
function renderStudents(){
  const students = loadStudents();
  const att = loadAtt(dateInput.value);
  listEl.innerHTML = '';
  students.forEach(name=>{
    const li = document.createElement('li'); li.className='student-row';
    const span = document.createElement('span'); span.textContent = name; span.className='name';
    const btns = document.createElement('div'); btns.className='attendance-buttons';
    const present = document.createElement('button'); present.textContent='Present'; present.className='att-button att-present';
    const absent = document.createElement('button'); absent.textContent='Absent'; absent.className='att-button att-absent';
    present.onclick = ()=>{ att[name]='present'; saveAtt(dateInput.value, att); renderStudents(); renderSummary(); renderCalendarMark(dateInput.value); };
    absent.onclick = ()=>{ att[name]='absent'; saveAtt(dateInput.value, att); renderStudents(); renderSummary(); renderCalendarMark(dateInput.value); };
    btns.appendChild(present); btns.appendChild(absent);
    li.appendChild(span); li.appendChild(btns); listEl.appendChild(li);
  });
}

function renderSummary(){
  const students = loadStudents(); const att = loadAtt(dateInput.value);
  summaryBody.innerHTML=''; let presentCount=0;
  students.forEach(s=>{
    const tr = document.createElement('tr');
    const td1 = document.createElement('td'); td1.textContent=s;
    const td2 = document.createElement('td'); td2.textContent = att[s] || 'not marked';
    if(att[s]==='present') presentCount++;
    tr.appendChild(td1); tr.appendChild(td2); summaryBody.appendChild(tr);
  });
  summaryText.textContent = `${presentCount} present out of ${students.length} on ${dateInput.value}`;
  updateCharts();
}

// --- CSV import
importCsvBtn.onclick = ()=> importFile.click();
importFile.onchange = e=>{
  const f = e.target.files[0]; if(!f) return;
  const r = new FileReader();
  r.onload = ()=> {
    const lines = r.result.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
    let students = loadStudents();
    lines.forEach(l=>{ if(!students.includes(l)) students.push(l); });
    saveStudents(students); renderStudents(); renderSummary();
  };
  r.readAsText(f);
};

// --- add student
addBtn.onclick = ()=>{
  const name = newName.value.trim(); if(!name) return;
  let students = loadStudents(); if(!students.includes(name)) students.push(name); saveStudents(students);
  newName.value=''; renderStudents(); renderSummary();
};

// --- exports
exportCsv.onclick = ()=>{
  const date = dateInput.value; const students = loadStudents(); const att = loadAtt(date);
  let csv = 'Student,Date,Status\n'; students.forEach(s=> csv += `${s},${date},${att[s]||'not marked'}\n`);
  downloadBlob(csv, `attendance-${date}.csv`);
};

exportRange.onclick = ()=>{
  const start = prompt('Start date (YYYY-MM-DD)'); const end = prompt('End date (YYYY-MM-DD)');
  if(!start||!end) return;
  const students = loadStudents(); let csv = 'Student,Date,Status\n';
  let cur = new Date(start); const last = new Date(end);
  while(cur <= last){ const d = cur.toISOString().slice(0,10); const att = loadAtt(d);
    students.forEach(s=> csv += `${s},${d},${att[s]||'not marked'}\n`);
    cur.setDate(cur.getDate()+1);
  }
  downloadBlob(csv, 'attendance-range.csv');
};

function downloadBlob(text, filename){
  const blob = new Blob([text], {type:'text/csv'}); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

// --- calendar
let calDate = new Date(); calDate.setDate(1);
function renderCalendar(){
  calGrid.innerHTML=''; const year = calDate.getFullYear(), month = calDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay(); // 0..6
  const daysInMonth = new Date(year, month+1, 0).getDate();
  calTitle.textContent = calDate.toLocaleString(undefined, {month:'long', year:'numeric'});
  // previous month tail
  const prevDays = firstDay; const prevMonthLast = new Date(year,month,0).getDate();
  for(let i=prevMonthLast - prevDays + 1; i<=prevMonthLast; i++){
    const el = dayEl(i, true, new Date(year,month-1,i)); calGrid.appendChild(el);
  }
  for(let d=1; d<=daysInMonth; d++){
    const el = dayEl(d, false, new Date(year,month,d)); calGrid.appendChild(el);
  }
  // next month fill
  while(calGrid.children.length % 7 !== 0){
    const d = calGrid.children.length%7 + 1;
    const el = dayEl(d, true, new Date(year,month+1,d)); calGrid.appendChild(el);
  }
  markAllCalendarDays();
}
function dayEl(d, other, dateObj){
  const el = document.createElement('div'); el.className = 'cal-day' + (other? ' other':'');
  el.textContent = dateObj.getDate();
  const iso = dateObj.toISOString().slice(0,10);
  el.dataset.date = iso;
  el.onclick = ()=> { dateInput.value = iso; renderStudents(); renderSummary(); markAllCalendarDays(); };
  return el;
}
function markAllCalendarDays(){
  const days = document.querySelectorAll('.cal-day');
  days.forEach(el=>{
    el.classList.remove('marked','present','absent');
    const att = loadAtt(el.dataset.date);
    if(Object.keys(att).length){
      // if any present => mark present else absent
      const vals = Object.values(att);
      if(vals.includes('present')) el.classList.add('marked','present');
      else if(vals.includes('absent')) el.classList.add('marked','absent');
    }
    if(el.dataset.date === dateInput.value) el.classList.add('today');
  });
}
function renderCalendarMark(dateStr){
  // refresh only
  markAllCalendarDays();
}

prevMonth.onclick = ()=>{ calDate.setMonth(calDate.getMonth()-1); renderCalendar(); };
nextMonth.onclick = ()=>{ calDate.setMonth(calDate.getMonth()+1); renderCalendar(); };

// --- charts (Chart.js)
let weeklyChart, monthlyChart;
function updateCharts(){
  const students = loadStudents();
  // weekly: last 7 days
  const labelsW = []; const dataW = [];
  for(let i=6;i>=0;i--){ const d = new Date(); d.setDate(d.getDate()-i); const iso = d.toISOString().slice(0,10); labelsW.push(iso.slice(5)); const att = loadAtt(iso);
    let cnt = Object.values(att).filter(x=>x==='present').length; dataW.push(cnt);
  }
  if(weeklyChart) weeklyChart.data.labels = labelsW, weeklyChart.data.datasets[0].data = dataW, weeklyChart.update();
  else weeklyChart = new Chart(weeklyCtx, {type:'bar', data:{labels:labelsW, datasets:[{label:'Present', data:dataW}]}, options:{responsive:true}});

  // monthly: this month days
  const y = new Date().getFullYear(), m = new Date().getMonth();
  const days = new Date(y,m+1,0).getDate();
  const labelsM = []; const dataM = [];
  for(let d=1; d<=days; d++){ const iso = new Date(y,m,d).toISOString().slice(0,10); labelsM.push(String(d)); const att = loadAtt(iso); dataM.push(Object.values(att).filter(x=>x==='present').length); }
  if(monthlyChart) monthlyChart.data.labels = labelsM, monthlyChart.data.datasets[0].data = dataM, monthlyChart.update();
  else monthlyChart = new Chart(monthlyCtx, {type:'line', data:{labels:labelsM, datasets:[{label:'Present', data:dataM, fill:true}]}, options:{responsive:true}});
}

// --- zip download (creates a minimal repo pack on the fly)
downloadZip.onclick = async ()=>{
  // fetch files from the server-relative paths and zip
  const files = ['index.html','styles.css','script.js'];
  const zip = new JSZip(); // but JSZip is not available - use server approach: build CSV zip by creating blob
  // fallback: produce a single zip-style by saving files separately - instead, create a JSON package file
  const pkg = { 'index.html': await (await fetch('index.html')).text(), 'styles.css': await (await fetch('styles.css')).text(), 'script.js': await (await fetch('script.js')).text() };
  const blob = new Blob([JSON.stringify(pkg, null, 2)], {type:'application/json'});
  downloadBlob(await blob.text(), 'attendance-files.json'); // as fallback download JSON package
  alert('Downloaded package as JSON. For a proper ZIP, download repository from GitHub or request a zip creation from the server.');
};

// --- theme
toggleTheme.onclick = ()=>{
  const body = document.body; if(body.classList.contains('dark')){ body.classList.remove('dark'); body.classList.add('light'); toggleTheme.textContent='Dark'; localStorage.setItem('erp_theme','light'); }
  else { body.classList.remove('light'); body.classList.add('dark'); toggleTheme.textContent='Light'; localStorage.setItem('erp_theme','dark'); }
};
(function(){ const t = localStorage.getItem('erp_theme')||'light'; document.body.classList.remove('light','dark'); document.body.classList.add(t); toggleTheme.textContent = t==='light'?'Dark':'Light'; })();

// --- init & events
dateInput.addEventListener('change', ()=>{ renderStudents(); renderSummary(); renderCalendarMark(dateInput.value); });
requireAuth();
function init(){
  renderStudents(); renderSummary(); renderCalendar(); updateCharts();
}
window.addEventListener('load', ()=>{ if(localStorage.getItem('erp_current')) init(); });
