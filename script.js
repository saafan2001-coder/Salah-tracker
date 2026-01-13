const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const states = ['pending', 'in-time', 'qadha', 'missed'];

window.onload = () => {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('date-picker').value = today;
    initDay();
    updateGlobalStats();
};

async function initDay() {
    const date = document.getElementById('date-picker').value;
    await getPrayerTimes(date);
    loadSavedStatus(date);
}

async function getPrayerTimes(dateStr) {
    const [year, month, day] = dateStr.split('-');
    navigator.geolocation.getCurrentPosition(async (pos) => {
        const res = await fetch(`https://api.aladhan.com/v1/timings/${day}-${month}-${year}?latitude=${pos.coords.latitude}&longitude=${pos.coords.longitude}&method=2`);
        const data = await res.json();
        prayers.forEach(p => {
            const apiName = p.charAt(0).toUpperCase() + p.slice(1);
            document.getElementById(`${p}-time`).innerText = data.data.timings[apiName];
        });
    });
}

function toggleStatus(prayer) {
    const btn = document.getElementById(`btn-${prayer}`);
    let currentState = btn.getAttribute('data-state') || 'pending';
    let nextState = states[(states.indexOf(currentState) + 1) % states.length];
    applyState(prayer, nextState);
    saveData();
    updateGlobalStats();
}

function applyState(prayer, state) {
    const btn = document.getElementById(`btn-${prayer}`);
    btn.setAttribute('data-state', state);
    btn.className = 'status-btn ' + (state !== 'pending' ? state : '');
    btn.innerText = state.charAt(0).toUpperCase() + state.slice(1).replace('-', ' ');
    updateProgress();
}

function saveData() {
    const date = document.getElementById('date-picker').value;
    const status = {};
    prayers.forEach(p => {
        status[p] = document.getElementById(`btn-${p}`).getAttribute('data-state');
    });
    localStorage.setItem(`salah_${date}`, JSON.stringify(status));
}

function loadSavedStatus(date) {
    const saved = JSON.parse(localStorage.getItem(`salah_${date}`));
    prayers.forEach(p => applyState(p, saved ? (saved[p] || 'pending') : 'pending'));
}

function updateGlobalStats() {
    calculateLifetimeStats();
    calculateStreak();
}

function calculateLifetimeStats() {
    let totalPrayed = 0;
    let daysCounted = 0;
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith('salah_')) {
            const data = JSON.parse(localStorage.getItem(key));
            daysCounted++;
            Object.values(data).forEach(s => { if (s === 'in-time' || s === 'qadha') totalPrayed++; });
        }
    }
    const percent = daysCounted > 0 ? Math.round((totalPrayed / (daysCounted * 5)) * 100) : 0;
    document.getElementById('total-prayed').innerText = totalPrayed;
    document.getElementById('lifetime-percent').innerText = percent + "%";
}

function calculateStreak() {
    let streak = 0;
    let checkDate = new Date(); // Start from today
    
    while (true) {
        const dateStr = checkDate.toISOString().split('T')[0];
        const saved = JSON.parse(localStorage.getItem(`salah_${dateStr}`));
        
        if (saved) {
            const completedAll = Object.values(saved).every(s => s === 'in-time' || s === 'qadha');
            if (completedAll) {
                streak++;
                checkDate.setDate(checkDate.getDate() - 1); // Go back one day
            } else {
                break; // Streak broken
            }
        } else {
            // If it's today and no data yet, don't break the streak, just check yesterday
            const todayStr = new Date().toISOString().split('T')[0];
            if (dateStr === todayStr) {
                checkDate.setDate(checkDate.getDate() - 1);
            } else {
                break; 
            }
        }
    }
    document.getElementById('streak-count').innerText = streak;
}

function changeDate() { initDay(); }
function resetDay() { if(confirm("Reset day?")) { prayers.forEach(p => applyState(p, 'pending')); saveData(); updateGlobalStats(); } }
function updateProgress() {
    const done = prayers.filter(p => {
        const s = document.getElementById(`btn-${p}`).getAttribute('data-state');
        return s === 'in-time' || s === 'qadha';
    }).length;
    document.getElementById('progress-fill').style.width = (done / 5) * 100 + "%";
    document.getElementById('progress-text').innerText = `${done}/5 Today`;
}
