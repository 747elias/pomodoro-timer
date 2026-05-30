const phaseLabel = document.getElementById("phaseLabel");
const timeDisplay = document.getElementById("timeDisplay");
const sessionDots = document.getElementById("sessionDots");
const sessionCounter = document.getElementById("sessionCounter");
const timerRing = document.getElementById("timerRing");
const notificationStatus = document.getElementById("notificationStatus");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");

const workInput = document.getElementById("workInput");
const shortBreakInput = document.getElementById("shortBreakInput");
const longBreakInput = document.getElementById("longBreakInput");
const sessionsInput = document.getElementById("sessionsInput");

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskList = document.getElementById("taskList");

const defaultSettings = {
  work: 25,
  shortBreak: 5,
  longBreak: 15,
  sessionsBeforeLongBreak: 4,
};

const phaseLabels = {
  work: "Work",
  shortBreak: "Short Break",
  longBreak: "Long Break",
};

let settings = loadSettings();
let phase = "work";
let timerState = "idle";
let sessionCount = 0;
let remainingSeconds = settings.work * 60;
let timerId = null;
let notificationRequested = false;

applySettingsToInputs();
updateDisplay();
renderTasks();
setupNotificationRequest();

startBtn.addEventListener("click", () => {
  requestNotificationPermission();
  startTimer();
});

pauseBtn.addEventListener("click", pauseTimer);
resetBtn.addEventListener("click", resetTimer);

[workInput, shortBreakInput, longBreakInput, sessionsInput].forEach((input) => {
  input.addEventListener("change", handleSettingsChange);
});

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = taskInput.value.trim();
  if (!text) {
    return;
  }
  const tasks = loadTasks();
  tasks.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    text,
    completed: false,
  });
  saveTasks(tasks);
  taskInput.value = "";
  renderTasks();
});

function setupNotificationRequest() {
  const handler = () => {
    requestNotificationPermission();
    document.removeEventListener("pointerdown", handler);
    document.removeEventListener("keydown", handler);
  };
  document.addEventListener("pointerdown", handler);
  document.addEventListener("keydown", handler);
}

function requestNotificationPermission() {
  if (notificationRequested) {
    return;
  }
  notificationRequested = true;
  if (!("Notification" in window)) {
    showNotice("Notifications are not supported in this browser.");
    return;
  }
  if (Notification.permission === "default") {
    Notification.requestPermission().then(handleNotificationPermission);
    return;
  }
  handleNotificationPermission(Notification.permission);
}

function handleNotificationPermission(permission) {
  if (permission === "denied") {
    showNotice("Notifications are blocked. Timer alerts will appear here.");
  } else {
    hideNotice();
  }
}

function startTimer() {
  if (timerState === "running") {
    return;
  }
  timerState = "running";
  startBtn.textContent = timerState === "paused" ? "Resume" : "Start";
  startInterval();
  updateDisplay();
}

function pauseTimer() {
  if (timerState !== "running") {
    return;
  }
  clearInterval(timerId);
  timerId = null;
  timerState = "paused";
  updateDisplay();
}

function resetTimer() {
  clearInterval(timerId);
  timerId = null;
  timerState = "idle";
  phase = "work";
  sessionCount = 0;
  remainingSeconds = settings.work * 60;
  updateDisplay();
}

function startInterval() {
  clearInterval(timerId);
  timerId = setInterval(() => {
    remainingSeconds -= 1;
    if (remainingSeconds <= 0) {
      handlePhaseComplete();
      return;
    }
    updateDisplay();
  }, 1000);
}

function handlePhaseComplete() {
  clearInterval(timerId);
  timerId = null;

  if (phase === "work") {
    sessionCount += 1;
    if (sessionCount >= settings.sessionsBeforeLongBreak) {
      phase = "longBreak";
      announce("Long break time!", "You earned a longer rest. Stretch and reset.");
    } else {
      phase = "shortBreak";
      announce("Break time!", "Step away and breathe for a few minutes.");
    }
  } else if (phase === "shortBreak") {
    phase = "work";
    announce("Back to work!", "Time to focus on the next session.");
  } else {
    phase = "work";
    sessionCount = 0;
    announce("Fresh cycle!", "Long break complete. Ready to begin again.");
  }

  remainingSeconds = getPhaseDuration(phase);
  timerState = "running";
  startInterval();
  updateDisplay();
}

function announce(title, body) {
  if (!("Notification" in window)) {
    showNotice(`${title} ${body}`);
    return;
  }
  if (Notification.permission === "granted") {
    new Notification(title, { body });
    hideNotice();
    return;
  }
  showNotice(`${title} ${body}`);
}

function handleSettingsChange() {
  settings = {
    work: normalizeNumber(workInput.value, defaultSettings.work),
    shortBreak: normalizeNumber(shortBreakInput.value, defaultSettings.shortBreak),
    longBreak: normalizeNumber(longBreakInput.value, defaultSettings.longBreak),
    sessionsBeforeLongBreak: normalizeNumber(
      sessionsInput.value,
      defaultSettings.sessionsBeforeLongBreak
    ),
  };
  sessionCount = Math.min(sessionCount, settings.sessionsBeforeLongBreak);
  saveSettings(settings);
  if (timerState !== "running") {
    remainingSeconds = getPhaseDuration(phase);
  }
  updateDisplay();
}

function normalizeNumber(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function getPhaseDuration(currentPhase) {
  if (currentPhase === "work") {
    return settings.work * 60;
  }
  if (currentPhase === "shortBreak") {
    return settings.shortBreak * 60;
  }
  return settings.longBreak * 60;
}

function updateDisplay() {
  phaseLabel.textContent = phaseLabels[phase];
  timeDisplay.textContent = formatTime(remainingSeconds);
  updateSessionDots();
  updateButtons();
  updateRing();
}

function updateSessionDots() {
  sessionDots.innerHTML = "";
  const total = settings.sessionsBeforeLongBreak;
  const current =
    phase === "work" ? Math.min(sessionCount + 1, total) : sessionCount;
  sessionCounter.textContent = `${current} / ${total}`;

  for (let i = 0; i < total; i += 1) {
    const dot = document.createElement("div");
    dot.classList.add("dot");
    if (i < sessionCount) {
      dot.classList.add("done");
    } else if (phase === "work" && i === sessionCount) {
      dot.classList.add("active");
    }
    sessionDots.appendChild(dot);
  }
}

function updateButtons() {
  if (timerState === "running") {
    startBtn.disabled = true;
    pauseBtn.disabled = false;
    startBtn.textContent = "Start";
  } else if (timerState === "paused") {
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    startBtn.textContent = "Resume";
  } else {
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    startBtn.textContent = "Start";
  }
}

function updateRing() {
  const total = getPhaseDuration(phase);
  const progress =
    total > 0 ? Math.min(1, Math.max(0, (total - remainingSeconds) / total)) : 0;
  timerRing.style.setProperty("--progress", progress.toString());
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds
    .toString()
    .padStart(2, "0")}`;
}

function showNotice(message) {
  notificationStatus.textContent = message;
  notificationStatus.classList.remove("hidden");
}

function hideNotice() {
  notificationStatus.classList.add("hidden");
}

function loadSettings() {
  const stored = localStorage.getItem("pomodoro_settings");
  if (!stored) {
    return { ...defaultSettings };
  }
  try {
    const parsed = JSON.parse(stored);
    return {
      work: normalizeNumber(parsed.work, defaultSettings.work),
      shortBreak: normalizeNumber(parsed.shortBreak, defaultSettings.shortBreak),
      longBreak: normalizeNumber(parsed.longBreak, defaultSettings.longBreak),
      sessionsBeforeLongBreak: normalizeNumber(
        parsed.sessionsBeforeLongBreak,
        defaultSettings.sessionsBeforeLongBreak
      ),
    };
  } catch (error) {
    return { ...defaultSettings };
  }
}

function saveSettings(nextSettings) {
  localStorage.setItem("pomodoro_settings", JSON.stringify(nextSettings));
}

function applySettingsToInputs() {
  workInput.value = settings.work;
  shortBreakInput.value = settings.shortBreak;
  longBreakInput.value = settings.longBreak;
  sessionsInput.value = settings.sessionsBeforeLongBreak;
}

function loadTasks() {
  const stored = localStorage.getItem("pomodoro_tasks");
  if (!stored) {
    return [];
  }
  try {
    return JSON.parse(stored);
  } catch (error) {
    return [];
  }
}

function saveTasks(tasks) {
  localStorage.setItem("pomodoro_tasks", JSON.stringify(tasks));
}

function renderTasks() {
  const tasks = loadTasks();
  taskList.innerHTML = "";
  tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = "task-item";
    if (task.completed) {
      item.classList.add("completed");
    }

    const left = document.createElement("div");
    left.className = "task-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.addEventListener("change", () => {
      const updated = loadTasks().map((entry) =>
        entry.id === task.id
          ? { ...entry, completed: !entry.completed }
          : entry
      );
      saveTasks(updated);
      renderTasks();
    });

    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;

    left.appendChild(checkbox);
    left.appendChild(text);

    const removeBtn = document.createElement("button");
    removeBtn.className = "task-delete";
    removeBtn.type = "button";
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      const updated = loadTasks().filter((entry) => entry.id !== task.id);
      saveTasks(updated);
      renderTasks();
    });

    item.appendChild(left);
    item.appendChild(removeBtn);
    taskList.appendChild(item);
  });
}
