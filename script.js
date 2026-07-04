const defaultTasks = [
  { title: "Finish math set", difficulty: "Medium" },
  { title: "Clean desk", difficulty: "Easy" },
  { title: "Read 10 pages", difficulty: "Easy" },
  { title: "Start essay draft", difficulty: "Boss" },
  { title: "Pack gym bag", difficulty: "Medium" },
  { title: "Review flashcards", difficulty: "Easy" }
];

const catchMessages = [
  "Nice catch. Finish it before the countdown hits zero.",
  "The claw chose wisely. Now cash it in with actual effort.",
  "Grab confirmed. The timer is officially being dramatic.",
  "Task secured. Beat the clock and keep the streak hot."
];

const missMessages = [
  "Missed it. The machine is being moody.",
  "So close. Nudge the claw and try another drop.",
  "Empty grab. Classic arcade behavior.",
  "The claw whiffed. It happens. Slide and retry."
];

const completeMessages = [
  "The machine respects the hustle.",
  "Arcade cabinet approves.",
  "That task is gone gone.",
  "Clean grab, cleaner finish."
];

const storeItems = [
  {
    id: "time-chip",
    name: "Time Chip",
    cost: 45,
    type: "upgrade",
    description: "Adds 10 seconds to every grabbed task timer."
  },
  {
    id: "lucky-magnet",
    name: "Lucky Magnet",
    cost: 60,
    type: "upgrade",
    description: "Makes the claw catch from a slightly wider range."
  },
  {
    id: "bonus-booster",
    name: "Bonus Booster",
    cost: 75,
    type: "upgrade",
    description: "Adds 5 extra points whenever you complete a task."
  },
  {
    id: "point-doubler",
    name: "Point Doubler",
    cost: 140,
    type: "upgrade",
    description: "Doubles the base points from every completed task."
  },
  {
    id: "streak-saver",
    name: "Streak Saver",
    cost: 110,
    type: "upgrade",
    description: "Forgives missed days so your daily streak can keep climbing."
  },
  {
    id: "neon-claw",
    name: "Neon Claw",
    cost: 30,
    type: "cosmetic",
    description: "Gives the claw a brighter arcade glow."
  },
  {
    id: "golden-claw",
    name: "Golden Claw",
    cost: 120,
    type: "cosmetic",
    description: "Turns the claw gold with a premium arcade shine."
  },
  {
    id: "rainbow-cards",
    name: "Rainbow Cards",
    cost: 65,
    type: "cosmetic",
    description: "Adds animated color to mystery task cards."
  }
];

const state = {
  tasks: shuffle([...defaultTasks]),
  clawX: 50,
  busy: false,
  grabbed: null,
  score: 0,
  streak: 0,
  bestStreak: 0,
  lastCompletionDate: null,
  purchases: [],
  time: 30,
  timerId: null
};

function loadSavedState() {
  const saved = localStorage.getItem("taskGrabberState");
  if (!saved) return;

  try {
    const parsed = JSON.parse(saved);
    state.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [...defaultTasks];
    state.score = Number(parsed.score) || 0;
    state.lastCompletionDate = typeof parsed.lastCompletionDate === "string" ? parsed.lastCompletionDate : null;
    state.streak = state.lastCompletionDate ? Number(parsed.streak) || 0 : 0;
    state.bestStreak = state.lastCompletionDate ? Number(parsed.bestStreak) || state.streak || 0 : 0;
    state.purchases = Array.isArray(parsed.purchases) ? parsed.purchases : [];
  } catch {
    state.tasks = [...defaultTasks];
  }
}

function saveState() {
  localStorage.setItem(
    "taskGrabberState",
    JSON.stringify({
      tasks: state.tasks,
      score: state.score,
      streak: state.streak,
      bestStreak: state.bestStreak,
      lastCompletionDate: state.lastCompletionDate,
      purchases: state.purchases
    })
  );
}

const els = {
  prizeFloor: document.querySelector("#prizeFloor"),
  clawRig: document.querySelector("#clawRig"),
  moveLeft: document.querySelector("#moveLeft"),
  moveRight: document.querySelector("#moveRight"),
  dropClaw: document.querySelector("#dropClaw"),
  completeTask: document.querySelector("#completeTask"),
  resetRun: document.querySelector("#resetRun"),
  revealModal: document.querySelector("#revealModal"),
  revealTitle: document.querySelector("#revealTitle"),
  revealMeta: document.querySelector("#revealMeta"),
  closeReveal: document.querySelector("#closeReveal"),
  currentTaskTitle: document.querySelector("#currentTaskTitle"),
  currentTaskMeta: document.querySelector("#currentTaskMeta"),
  messageBox: document.querySelector("#messageBox"),
  score: document.querySelector("#score"),
  streak: document.querySelector("#streak"),
  timer: document.querySelector("#timer"),
  taskForm: document.querySelector("#taskForm"),
  taskInput: document.querySelector("#taskInput"),
  difficultyInput: document.querySelector("#difficultyInput"),
  taskList: document.querySelector("#taskList"),
  storePoints: document.querySelector("#storePoints"),
  bestStreak: document.querySelector("#bestStreak"),
  storeList: document.querySelector("#storeList")
};

function taskPoints(difficulty) {
  return { Easy: 10, Medium: 20, Boss: 35 }[difficulty] || 10;
}

function hasPurchase(id) {
  return state.purchases.includes(id);
}

function timerDuration() {
  return hasPurchase("time-chip") ? 40 : 30;
}

function completionPoints(task) {
  const base = taskPoints(task.difficulty);
  const doubledBase = hasPurchase("point-doubler") ? base * 2 : base;
  const randomBonus = Math.random() < 0.3 ? 5 : 0;
  const storeBonus = hasPurchase("bonus-booster") ? 5 : 0;
  return {
    base,
    doubledBase,
    doubled: doubledBase > base,
    randomBonus,
    storeBonus,
    total: doubledBase + randomBonus + storeBonus
  };
}

function pointPreview(task) {
  const base = taskPoints(task.difficulty);
  return hasPurchase("point-doubler") ? base * 2 : base;
}

function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function keyToDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function daysBetween(startKey, endKey) {
  const dayMs = 24 * 60 * 60 * 1000;
  return Math.round((keyToDate(endKey) - keyToDate(startKey)) / dayMs);
}

function updateDailyStreak() {
  const today = dateKey();

  if (state.lastCompletionDate === today) {
    return "Daily streak already checked in today.";
  }

  let nextStreak = 1;
  if (state.lastCompletionDate) {
    const gap = daysBetween(state.lastCompletionDate, today);
    if (gap === 1 || (gap > 1 && hasPurchase("streak-saver"))) {
      nextStreak = state.streak + 1;
    }
  }

  state.streak = nextStreak;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  state.lastCompletionDate = today;
  return `Daily streak is now ${state.streak}.`;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function updateStats() {
  els.score.textContent = state.score;
  els.streak.textContent = state.streak;
  els.timer.textContent = state.time;
  els.storePoints.textContent = state.score;
  els.bestStreak.textContent = state.bestStreak;
  document.body.classList.toggle("has-neon-claw", hasPurchase("neon-claw"));
  document.body.classList.toggle("has-golden-claw", hasPurchase("golden-claw"));
  document.body.classList.toggle("has-rainbow-cards", hasPurchase("rainbow-cards"));
  renderStore();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function renderPrizes() {
  els.prizeFloor.innerHTML = "";
  const baseSlots = [
    { left: 5, bottom: 20, rotate: -7 },
    { left: 24, bottom: 36, rotate: 6 },
    { left: 43, bottom: 18, rotate: -2 },
    { left: 62, bottom: 42, rotate: 8 },
    { left: 63, bottom: 22, rotate: -5 },
    { left: 14, bottom: 72, rotate: 4 },
    { left: 52, bottom: 78, rotate: -8 },
    { left: 61, bottom: 82, rotate: 3 }
  ];
  const slots = shuffle(baseSlots);

  state.tasks.forEach((task, index) => {
    const baseSlot = slots[index % slots.length];
    const slot = {
      left: clamp(baseSlot.left + randomBetween(-3.5, 3.5), 4, 67),
      bottom: clamp(baseSlot.bottom + randomBetween(-10, 14), 12, 94),
      rotate: clamp(baseSlot.rotate + randomBetween(-9, 9), -15, 15)
    };
    const prize = document.createElement("button");
    prize.type = "button";
    prize.className = `task-prize mystery tone-${(index % 4) + 1}`;
    prize.dataset.index = index;
    prize.dataset.catchX = slot.left + 9;
    prize.setAttribute("aria-label", `Mystery task ${index + 1}`);
    prize.style.left = `${slot.left}%`;
    prize.style.bottom = `${slot.bottom}px`;
    prize.style.setProperty("--tilt", `${slot.rotate}deg`);

    const title = document.createElement("strong");
    const difficulty = document.createElement("span");
    title.textContent = "Mystery task";
    difficulty.textContent = "???";
    prize.append(title, difficulty);

    prize.addEventListener("click", () => aimAtPrize(index));
    els.prizeFloor.appendChild(prize);
  });

  renderTaskList();
}

function renderTaskList() {
  els.taskList.innerHTML = "";

  if (!state.tasks.length) {
    const empty = document.createElement("p");
    empty.textContent = "Prize pit cleared. Add another task to keep playing.";
    empty.className = "empty-list";
    els.taskList.appendChild(empty);
    return;
  }

  state.tasks.forEach((task, index) => {
    const item = document.createElement("div");
    const title = document.createElement("span");
    item.className = "task-chip";
    title.textContent = `Hidden task ${index + 1}`;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "x";
    remove.setAttribute("aria-label", `Remove hidden task ${index + 1}`);
    remove.disabled = Boolean(state.grabbed);
    remove.addEventListener("click", () => {
      state.tasks.splice(index, 1);
      saveState();
      renderPrizes();
      setMessage("Task removed from the prize pit.");
    });

    item.append(title, remove);
    els.taskList.appendChild(item);
  });
}

function renderStore() {
  els.storeList.innerHTML = "";

  storeItems.forEach((item) => {
    const owned = hasPurchase(item.id);
    const canBuy = state.score >= item.cost && !owned;
    const card = document.createElement("article");
    card.className = `store-card ${owned ? "owned" : ""}`;

    const meta = document.createElement("div");
    const type = document.createElement("span");
    const name = document.createElement("h3");
    const description = document.createElement("p");
    const cost = document.createElement("strong");

    type.className = "label";
    type.textContent = item.type;
    name.textContent = item.name;
    description.textContent = item.description;
    cost.textContent = owned ? "Owned" : `${item.cost} points`;
    meta.append(type, name, description, cost);

    const buy = document.createElement("button");
    buy.type = "button";
    buy.textContent = owned ? "Owned" : "Buy";
    buy.disabled = !canBuy;
    buy.addEventListener("click", () => buyStoreItem(item.id));

    card.append(meta, buy);
    els.storeList.appendChild(card);
  });
}

function aimAtPrize(index) {
  const prize = els.prizeFloor.querySelector(`[data-index="${index}"]`);
  if (!prize || state.busy) return;

  const floorBox = els.prizeFloor.getBoundingClientRect();
  const prizeBox = prize.getBoundingClientRect();
  const center = prizeBox.left + prizeBox.width / 2 - floorBox.left;
  state.clawX = clamp((center / floorBox.width) * 100, 8, 92);
  updateClawPosition();
}

function updateClawPosition() {
  els.clawRig.style.left = `${state.clawX}%`;
}

function moveClaw(amount) {
  if (state.busy) return;
  state.clawX = clamp(state.clawX + amount, 8, 92);
  updateClawPosition();
}

function setMessage(text) {
  els.messageBox.textContent = text;
}

function showReveal(task) {
  els.revealTitle.textContent = task.title;
  els.revealMeta.textContent = `${task.difficulty} task, worth at least ${pointPreview(task)} points. Finish it before the timer runs out.`;
  els.revealModal.classList.add("is-open");
  els.revealModal.setAttribute("aria-hidden", "false");
  els.closeReveal.focus();
}

function resetRevealContent() {
  els.revealTitle.textContent = "Task unlocked";
  els.revealMeta.textContent = "Finish it before the timer runs out.";
}

function hideReveal() {
  els.revealModal.classList.remove("is-open");
  els.revealModal.setAttribute("aria-hidden", "true");
  resetRevealContent();
  els.dropClaw.focus();
}

function findTargetPrize() {
  const prizes = [...els.prizeFloor.querySelectorAll(".task-prize")];
  const targetX = state.clawX;
  let closest = null;

  prizes.forEach((prize) => {
    const catchX = Number(prize.dataset.catchX);
    const distance = Math.abs(catchX - targetX);
    const grabWindow = randomBetween(9, hasPurchase("lucky-magnet") ? 18 : 14);
    if (distance < grabWindow && (!closest || distance < closest.distance)) {
      closest = { prize, distance, index: Number(prize.dataset.index) };
    }
  });

  return closest;
}

function resetTimer() {
  clearInterval(state.timerId);
  state.time = timerDuration();
  updateStats();
  state.timerId = setInterval(() => {
    if (!state.grabbed) return;
    state.time -= 1;
    updateStats();

    if (state.time <= 0) {
      clearInterval(state.timerId);
      state.grabbed = null;
      els.completeTask.disabled = true;
      els.currentTaskTitle.textContent = "Time ran out";
      els.currentTaskMeta.textContent = "Drop the claw again and grab a new mystery task.";
      setMessage("Time ran out, but your daily streak is safe. Grab another task.");
      saveState();
      updateStats();
      renderPrizes();
    }
  }, 1000);
}

function dropClaw() {
  if (state.busy || state.grabbed) return;
  if (!state.tasks.length) {
    setMessage("No tasks in the machine. Add one below.");
    return;
  }

  state.busy = true;
  els.clawRig.classList.add("dropping");
  setMessage("Claw dropping...");

  window.setTimeout(() => {
    const target = findTargetPrize();
    els.clawRig.classList.add("grabbing");

    if (target) {
      const task = state.tasks[target.index];
      target.prize.classList.add("captured");
      state.grabbed = { ...task, index: target.index };
      els.currentTaskTitle.textContent = task.title;
      els.currentTaskMeta.textContent = `${task.difficulty} task, worth at least ${pointPreview(task)} points.`;
      els.completeTask.disabled = false;
      setMessage(randomItem(catchMessages));
      showReveal(task);
      resetTimer();
      renderTaskList();
    } else {
      setMessage(randomItem(missMessages));
    }
  }, 430);

  window.setTimeout(() => {
    els.clawRig.classList.remove("dropping", "grabbing");
    state.busy = false;
  }, 930);
}

function completeGrabbedTask() {
  if (!state.grabbed) return;

  const task = state.grabbed;
  const points = completionPoints(task);
  const streakMessage = updateDailyStreak();
  state.score += points.total;
  state.tasks.splice(task.index, 1);
  state.tasks = shuffle(state.tasks);
  state.grabbed = null;
  state.time = timerDuration();
  clearInterval(state.timerId);
  saveState();

  els.completeTask.disabled = true;
  els.currentTaskTitle.textContent = "Task banked";
  els.currentTaskMeta.textContent = "Grab another task to keep the run going.";
  setMessage(`Completed: ${task.title}. +${points.total} points. ${streakMessage} ${randomItem(completeMessages)}${points.doubled ? " Base points doubled." : ""}${points.randomBonus ? " +5 random bonus." : ""}${points.storeBonus ? " +5 store bonus." : ""}`);
  updateStats();
  renderPrizes();
}

function buyStoreItem(id) {
  const item = storeItems.find((storeItem) => storeItem.id === id);
  if (!item || hasPurchase(id)) return;

  if (state.score < item.cost) {
    setMessage(`You need ${item.cost - state.score} more points for ${item.name}.`);
    return;
  }

  state.score -= item.cost;
  state.purchases.push(id);
  if (id === "time-chip" && !state.grabbed) {
    state.time = timerDuration();
  }
  saveState();
  updateStats();
  setMessage(`${item.name} purchased. Stored in your arcade account.`);
}

function resetRun() {
  clearInterval(state.timerId);
  state.tasks = shuffle([...defaultTasks]);
  state.grabbed = null;
  state.busy = false;
  state.time = timerDuration();
  state.clawX = 50;

  els.revealModal.classList.remove("is-open");
  els.revealModal.setAttribute("aria-hidden", "true");
  resetRevealContent();
  els.completeTask.disabled = true;
  els.currentTaskTitle.textContent = "No task yet";
  els.currentTaskMeta.textContent = "Move the claw and drop it over a task card.";
  setMessage("Fresh randomized run loaded. The prize pit is full again.");
  updateClawPosition();
  updateStats();
  renderPrizes();
  saveState();
}

els.moveLeft.addEventListener("click", () => moveClaw(-8));
els.moveRight.addEventListener("click", () => moveClaw(8));
els.dropClaw.addEventListener("click", dropClaw);
els.completeTask.addEventListener("click", completeGrabbedTask);
els.resetRun.addEventListener("click", resetRun);
els.closeReveal.addEventListener("click", hideReveal);

els.revealModal.addEventListener("click", (event) => {
  if (event.target === els.revealModal) {
    hideReveal();
  }
});

els.taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (state.grabbed) {
    setMessage("Bank the grabbed task before adding another one.");
    return;
  }

  const title = els.taskInput.value.trim();
  if (!title) return;

  const insertAt = Math.floor(Math.random() * (state.tasks.length + 1));
  state.tasks.splice(insertAt, 0, { title, difficulty: els.difficultyInput.value });
  els.taskInput.value = "";
  saveState();
  renderPrizes();
  setMessage("New task dropped into a random spot in the machine.");
});

window.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") {
    moveClaw(-8);
  }
  if (event.key === "ArrowRight") {
    moveClaw(8);
  }
  if (event.key === " " || event.key === "ArrowDown") {
    event.preventDefault();
    dropClaw();
  }
  if (event.key === "Escape" && els.revealModal.classList.contains("is-open")) {
    hideReveal();
  }
});

loadSavedState();
updateClawPosition();
updateStats();
renderPrizes();
