const timerDisplay = document.querySelector("[data-timer]");
const timerButton = document.querySelector("[data-timer-button]");
const clockBooth = document.querySelector(".clock-booth");
const scoreboard = document.querySelector(".scoreboard");
const dotMatrix = document.querySelector("[data-dot-matrix]");
const pickerButton = document.querySelector("[data-picker-button]");
const pickerLeftImage = document.querySelector("[data-picker-left]");
const pickerRightImage = document.querySelector("[data-picker-right]");
const pickerLeftName = document.querySelector("[data-picker-left-name]");
const pickerRightName = document.querySelector("[data-picker-right-name]");
const pickerLeftTopic = document.querySelector("[data-picker-left-topic]");
const pickerRightTopic = document.querySelector("[data-picker-right-topic]");
const pickerLeftPortrait = document.querySelector(".picker-portrait--left");
const pickerRightPortrait = document.querySelector(".picker-portrait--right");
const pickerTopicPanel = document.querySelector(".picker-topic");
const pickerResult = document.querySelector("[data-picker-result]");
const winnersGallery = document.querySelector("[data-winners-gallery]");
const winnersList = document.querySelector("[data-winners-list]");
const scoreElements = {
  left: document.querySelector("[data-score-left]"),
  right: document.querySelector("[data-score-right]")
};
const voteFrames = [...document.querySelectorAll("[data-vote-side]")];
const pickerLeftFrame = document.querySelector('[data-vote-side="left"]');
const pickerRightFrame = document.querySelector('[data-vote-side="right"]');
const pickerLeftNowLabel = pickerLeftPortrait.querySelector("[data-now-label]");
const pickerRightNowLabel = pickerRightPortrait.querySelector("[data-now-label]");
const currentSpeakerLine = document.querySelector("[data-current-speaker]");
const currentSpeakerName = document.querySelector("[data-current-speaker-name]");
const hostNotice = document.querySelector("[data-host-notice]");
const hostTimerNotice = document.querySelector("[data-host-timer-notice]");
const isHost = new URLSearchParams(window.location.search).get("host") === "1";
const timerDuration = 60;
let remainingSeconds = timerDuration;
let timerId;
let flashTimerId;
let guestClockId;
let roundActive = false;
let roundVotes = { left: 0, right: 0 };
let activeRoundId = null;
let pendingVotes = [];
let selectedMatchup = null;
let pickerIntervalIds = [];
let pickerPhaseTimeouts = [];
let pickerStopId;
let currentTurn = null;
let supabaseClient = null;
const voteClickTimestamps = { left: [], right: [] };
const SPAM_CLICK_LIMIT = 15;
const SPAM_WINDOW_MS = 10000;
const SPAM_PENALTY = 10;
const PENALTY_COOLDOWN_MS = 2000;
const penaltyLockUntil = { left: 0, right: 0 };
const usedContestantIndices = new Set();
const usedTopicIds = new Set();
const voteAnimations = [
  "vote-starburst", "vote-rotate", "vote-bounce", "vote-shake", "vote-flash",
  "vote-pop", "vote-confetti", "vote-glow", "vote-flip", "vote-spotlight",
  "vote-megagrow", "vote-earthquake", "vote-supernova",
  "vote-coinflip", "vote-1up", "vote-combo", "vote-ko", "vote-critical",
  "vote-levelup", "vote-powerup", "vote-chomp", "vote-speedlines", "vote-rupee",
  "vote-puffup", "vote-dash", "vote-boing", "vote-wobble", "vote-jelly",
  "vote-stretch", "vote-squash", "vote-heartbeat", "vote-pinwheel", "vote-shimmy",
  "vote-popcorn", "vote-rubber", "vote-skid", "vote-liftoff", "vote-touchdown",
  "vote-whirl", "vote-snap", "vote-zap", "vote-wiggle", "vote-bloom",
  "vote-starpower", "vote-dizzy", "vote-slingshot", "vote-trampoline",
  "vote-camera-flash", "vote-doubletake", "vote-accordion"
];
const burstPhrases = [
  "WOW!", "BLAMMO!", "GOOD POINT!", "HEY WHO LET THE\nBRAINIAC IN HERE?",
  "ZING!", "POW!", "TRUTH BOMB!", "OOF!", "MIC DROP!"
];
const winners = [];

const contestants = [
  { name: "Babs Bellweather", image: "images/contestants/contestant-1.png" },
  { name: "Duke Dazzleton", image: "images/contestants/contestant-2.jpeg" },
  { name: "Mona Marquee", image: "images/contestants/contestant-3.webp" },
  { name: "Rex Razzmatazz", image: "images/contestants/contestant-4.jpeg" },
  { name: "Trixie Turntable", image: "images/contestants/contestant-5.jpeg" },
  { name: "Chip Chatterton", image: "images/contestants/contestant-6.jpeg" },
  { name: "Sunny Sideburns", image: "images/contestants/contestant-7.jpeg" },
  { name: "Penny Punchline", image: "images/contestants/contestant-8.jpg" }
];

let topics = [];
let currentTopicIndex = 0;

const digitPatterns = {
  "0": ["11111", "10001", "10001", "10001", "10001", "10001", "11111"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["11111", "00001", "00001", "11111", "10000", "10000", "11111"],
  "3": ["11111", "00001", "00001", "01111", "00001", "00001", "11111"],
  "4": ["10001", "10001", "10001", "11111", "00001", "00001", "00001"],
  "5": ["11111", "10000", "10000", "11111", "00001", "00001", "11111"],
  "6": ["11111", "10000", "10000", "11111", "10001", "10001", "11111"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["11111", "10001", "10001", "11111", "10001", "10001", "11111"],
  "9": ["11111", "10001", "10001", "11111", "00001", "00001", "11111"],
  ":": ["00000", "00000", "00100", "00000", "00100", "00000", "00000"]
};

function renderTimer() {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = String(remainingSeconds % 60).padStart(2, "0");
  const time = `${minutes}:${seconds}`;
  timerDisplay.textContent = time;
  dotMatrix.replaceChildren();

  [...time].forEach((character) => {
    const digit = document.createElement("span");
    digit.className = `dot-matrix__digit${character === ":" ? " dot-matrix__digit--colon" : ""}`;
    digitPatterns[character].forEach((row) => {
      [...row].forEach((pixel) => {
        const light = document.createElement("span");
        light.className = `dot-matrix__pixel${pixel === "1" ? " is-on" : ""}`;
        digit.append(light);
      });
    });
    dotMatrix.append(digit);
  });
}

function randomContestant(excludedIndex = -1) {
  let index = Math.floor(Math.random() * contestants.length);
  while (contestants.length > 1 && index === excludedIndex) {
    index = Math.floor(Math.random() * contestants.length);
  }
  return { ...contestants[index], index };
}

function drawFinalContestant(excludedIndex = -1) {
  let available = contestants
    .map((contestant, index) => ({ ...contestant, index }))
    .filter((contestant) => !usedContestantIndices.has(contestant.index) && contestant.index !== excludedIndex);

  if (!available.length) {
    usedContestantIndices.clear();
    available = contestants
      .map((contestant, index) => ({ ...contestant, index }))
      .filter((contestant) => contestant.index !== excludedIndex);
  }

  const contestant = available[Math.floor(Math.random() * available.length)];
  usedContestantIndices.add(contestant.index);
  return contestant;
}

function updatePickerPortrait(image, name, portrait, contestant) {
  portrait.classList.add("is-changing");

  window.setTimeout(() => {
    image.src = contestant.image;
    image.alt = `Selected contestant: ${contestant.name}`;
    name.textContent = contestant.name;
    image.closest(".picker-portrait__frame").classList.remove("is-waiting");
    portrait.classList.remove("is-changing");
  }, 140);
}

function updatePickerTopic(topic) {
  pickerTopicPanel.classList.add("is-changing");
  window.setTimeout(() => {
    pickerLeftTopic.textContent = topic.sides[0];
    pickerRightTopic.textContent = topic.sides[1];
    pickerTopicPanel.classList.remove("is-changing");
  }, 140);
}

function updatePicker(left, right, topic) {
  updatePickerPortrait(pickerLeftImage, pickerLeftName, pickerLeftPortrait, left);
  updatePickerPortrait(pickerRightImage, pickerRightName, pickerRightPortrait, right);
  updatePickerTopic(topic);
}

function pickRandomValues() {
  const left = drawFinalContestant();
  const right = drawFinalContestant(left.index);
  let availableTopics = topics.filter((topic) => !usedTopicIds.has(topic.id));

  if (!availableTopics.length) {
    usedTopicIds.clear();
    availableTopics = topics;
  }

  const topic = availableTopics[Math.floor(Math.random() * availableTopics.length)];
  usedTopicIds.add(topic.id);
  currentTopicIndex = topics.indexOf(topic);
  return { left, right, topic };
}

function finishPicker(finalValues) {
  pickerPhaseTimeouts.forEach((timeoutId) => window.clearTimeout(timeoutId));
  pickerIntervalIds.forEach((intervalId) => window.clearInterval(intervalId));
  pickerPhaseTimeouts = [];
  pickerIntervalIds = [];
  selectedMatchup = finalValues;
  updatePicker(finalValues.left, finalValues.right, finalValues.topic);
  prepareTurn("left");
  pickerButton.textContent = "Pick topic and contestants";
}

function startPicker() {
  if (!isHost || !topics.length || pickerButton.disabled) return;
  pickerButton.disabled = true;
  pickerButton.textContent = "Picking...";
  const finalValues = pickRandomValues();
  announcePick(finalValues).catch((error) => console.error(error));
  const phases = [
    () => updatePickerPortrait(pickerLeftImage, pickerLeftName, pickerLeftPortrait, randomContestant()),
    () => updatePickerPortrait(pickerRightImage, pickerRightName, pickerRightPortrait, randomContestant()),
    () => updatePickerTopic(topics[Math.floor(Math.random() * topics.length)])
  ];
  const phaseDelays = [0, 90, 170];
  const phaseIntervals = [260, 260, 130];
  phases.forEach((phase, index) => {
    pickerPhaseTimeouts[index] = window.setTimeout(() => {
      phase();
      pickerIntervalIds[index] = window.setInterval(phase, phaseIntervals[index]);
    }, phaseDelays[index]);
  });
  pickerStopId = window.setTimeout(() => finishPicker(finalValues), 5000);
}

function setFrameLocked(frame, locked) {
  frame.classList.toggle("is-locked", locked);
  if (locked) {
    frame.setAttribute("aria-disabled", "true");
    frame.setAttribute("tabindex", "-1");
  } else {
    frame.removeAttribute("aria-disabled");
    frame.setAttribute("tabindex", "0");
  }
}

function prepareTurn(side) {
  currentTurn = side;
  if (side === "left") {
    roundVotes = { left: 0, right: 0 };
    voteClickTimestamps.left = [];
    voteClickTimestamps.right = [];
    penaltyLockUntil.left = 0;
    penaltyLockUntil.right = 0;
    Object.values(scoreElements).forEach((element) => { element.hidden = true; });
    pickerResult.hidden = true;
  }
  const activeFrame = side === "left" ? pickerLeftFrame : pickerRightFrame;
  const inactiveFrame = side === "left" ? pickerRightFrame : pickerLeftFrame;
  const activeLabel = side === "left" ? pickerLeftNowLabel : pickerRightNowLabel;
  const inactiveLabel = side === "left" ? pickerRightNowLabel : pickerLeftNowLabel;
  activeFrame.classList.add("is-current");
  setFrameLocked(activeFrame, false);
  inactiveFrame.classList.remove("is-current");
  setFrameLocked(inactiveFrame, true);
  activeLabel.hidden = false;
  inactiveLabel.hidden = true;
  const speakerName = side === "left" ? selectedMatchup?.left?.name : selectedMatchup?.right?.name;
  currentSpeakerName.textContent = speakerName ?? "";
  currentSpeakerLine.hidden = !speakerName;
  remainingSeconds = timerDuration;
  renderTimer();
}

function clearTurnUI() {
  currentTurn = null;
  [pickerLeftFrame, pickerRightFrame].forEach((frame) => {
    frame.classList.remove("is-current");
    setFrameLocked(frame, false);
  });
  pickerLeftNowLabel.hidden = true;
  pickerRightNowLabel.hidden = true;
  currentSpeakerLine.hidden = true;
}

function resetPickerDisplay() {
  selectedMatchup = null;
  pickerLeftFrame.classList.add("is-waiting");
  pickerRightFrame.classList.add("is-waiting");
  pickerLeftImage.alt = "Selected left contestant";
  pickerRightImage.alt = "Selected right contestant";
  pickerLeftName.textContent = "Awaiting contestant";
  pickerRightName.textContent = "Awaiting contestant";
  pickerLeftTopic.textContent = "?";
  pickerRightTopic.textContent = "?";
  pickerButton.disabled = false;
}

function resetTimer({ hideResults = true } = {}) {
  window.clearInterval(timerId);
  window.clearTimeout(flashTimerId);
  remainingSeconds = timerDuration;
  timerButton.disabled = false;
  timerButton.textContent = "START";
  clockBooth.classList.remove("is-finished");
  clockBooth.classList.remove("is-running");
  scoreboard.classList.remove("is-running");
  document.body.classList.remove("timer-flash");
  roundActive = false;
  activeRoundId = null;
  pendingVotes = [];
  if (hideResults) {
    roundVotes = { left: 0, right: 0 };
    Object.values(scoreElements).forEach((element) => { element.hidden = true; });
    pickerResult.hidden = true;
  }
  renderTimer();
}

async function finishTimer() {
  window.clearInterval(timerId);
  clockBooth.classList.add("is-finished");
  clockBooth.classList.remove("is-running");
  scoreboard.classList.remove("is-running");
  roundActive = false;

  if (currentTurn === "left") {
    timerButton.disabled = true;
    timerButton.textContent = "NEXT UP";
    document.body.classList.add("timer-flash");
    await closeSharedRound("left");
    flashTimerId = window.setTimeout(() => {
      document.body.classList.remove("timer-flash");
      clockBooth.classList.remove("is-finished");
      prepareTurn("right");
      timerButton.disabled = false;
      timerButton.textContent = "START";
    }, 1500);
    return;
  }

  timerButton.disabled = false;
  timerButton.textContent = "START AGAIN";
  await closeSharedRound("right");
  revealLocalResults();
  document.body.classList.add("timer-flash");
  flashTimerId = window.setTimeout(() => {
    resetTimer({ hideResults: false });
    clearTurnUI();
    resetPickerDisplay();
  }, 1500);
}

function revealLocalResults() {
  const { left, right } = roundVotes;
  scoreElements.left.textContent = `${left} vote${left === 1 ? "" : "s"}`;
  scoreElements.right.textContent = `${right} vote${right === 1 ? "" : "s"}`;
  Object.values(scoreElements).forEach((element) => { element.hidden = false; });
  const leftName = selectedMatchup?.left?.name ?? "Left side";
  const rightName = selectedMatchup?.right?.name ?? "Right side";
  if (left === right) {
    pickerResult.textContent = `It's a tie: ${left} to ${right}`;
  } else if (left > right) {
    pickerResult.textContent = `${leftName} wins: ${left} to ${right}`;
    recordWinner(selectedMatchup?.left);
  } else {
    pickerResult.textContent = `${rightName} wins: ${right} to ${left}`;
    recordWinner(selectedMatchup?.right);
  }
  pickerResult.hidden = false;
}

function supabaseReady() {
  return Boolean(window.SUPABASE_CONFIG?.url && window.SUPABASE_CONFIG?.anonKey);
}

async function supabaseRpc(functionName, body) {
  const response = await fetch(`${window.SUPABASE_CONFIG.url}rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: window.SUPABASE_CONFIG.anonKey,
      Authorization: `Bearer ${window.SUPABASE_CONFIG.anonKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`Supabase ${functionName} failed: ${response.status}`);
  return response.status === 204 ? null : response.json();
}

async function announcePick(matchup) {
  if (!supabaseReady()) return;
  await supabaseRpc("announce_pick", {
    p_left_contestant: matchup.left.name,
    p_right_contestant: matchup.right.name,
    p_left_topic: matchup.topic.sides[0],
    p_right_topic: matchup.topic.sides[1]
  });
}

async function startSharedRound(side) {
  if (!supabaseReady() || !selectedMatchup) return;
  const round = await supabaseRpc("start_round", {
    p_left_contestant: selectedMatchup.left.name,
    p_right_contestant: selectedMatchup.right.name,
    p_left_topic: selectedMatchup.topic.sides[0],
    p_right_topic: selectedMatchup.topic.sides[1],
    p_duration_seconds: timerDuration,
    p_active_side: side
  });
  activeRoundId = round.id;
  const queuedVotes = pendingVotes;
  pendingVotes = [];
  await Promise.all(queuedVotes.map((voteSide) => submitRemoteVote(voteSide)));
}

async function submitRemoteVote(side) {
  if (!activeRoundId) return;
  try {
    await supabaseRpc("submit_vote", { p_round_id: activeRoundId, p_side: side });
  } catch (error) {
    console.error(error);
  }
}

async function closeSharedRound(side) {
  if (!supabaseReady() || !activeRoundId) return;
  try {
    const result = await supabaseRpc("close_round", { p_round_id: activeRoundId });
    roundVotes[side] = side === "left" ? result.left_votes : result.right_votes;
  } catch (error) {
    console.error(error);
  }
}

function submitVote(side) {
  roundVotes[side] += 1;
  if (supabaseReady() && !activeRoundId) pendingVotes.push(side);
  else submitRemoteVote(side);
}

function spawnBurstText(frame) {
  const burst = frame.querySelector("[data-vote-burst]");
  if (!burst) return;
  burst.classList.remove("is-active");
  void burst.offsetWidth;
  const phrase = burstPhrases[Math.floor(Math.random() * burstPhrases.length)];
  burst.textContent = phrase;
  burst.style.setProperty("--burst-rotate", `${Math.round(Math.random() * 24 - 12)}deg`);
  burst.classList.add("is-active");
  window.setTimeout(() => burst.classList.remove("is-active"), 900);
}

function spawnGhostClones(frame) {
  const img = frame.querySelector("img[data-picker-left], img[data-picker-right]");
  if (!img) return;
  const cloneCount = 1 + Math.floor(Math.random() * 2);
  for (let i = 0; i < cloneCount; i += 1) {
    const ghost = img.cloneNode(true);
    ghost.removeAttribute("data-picker-left");
    ghost.removeAttribute("data-picker-right");
    ghost.className = "picker-portrait__ghost";
    const angle = Math.random() * Math.PI * 2;
    const distance = 10 + Math.random() * 14;
    ghost.style.setProperty("--ghost-x", `${Math.round(Math.cos(angle) * distance)}px`);
    ghost.style.setProperty("--ghost-y", `${Math.round(Math.sin(angle) * distance)}px`);
    frame.appendChild(ghost);
    window.setTimeout(() => ghost.remove(), 750);
  }
}

function spawnSparkles(frame) {
  const sparkleCount = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < sparkleCount; i += 1) {
    const sparkle = document.createElement("span");
    sparkle.className = "vote-sparkle";
    sparkle.style.top = `${Math.round(Math.random() * 80)}%`;
    sparkle.style.left = `${Math.round(Math.random() * 80)}%`;
    sparkle.style.animationDelay = `${Math.round(Math.random() * 150)}ms`;
    frame.appendChild(sparkle);
    window.setTimeout(() => sparkle.remove(), 850);
  }
}

function animateVote(frame) {
  const animation = voteAnimations[Math.floor(Math.random() * voteAnimations.length)];
  frame.classList.remove(...voteAnimations);
  void frame.offsetWidth;
  frame.classList.add(animation);
  window.setTimeout(() => frame.classList.remove(animation), 950);
  spawnBurstText(frame);
  spawnGhostClones(frame);
  spawnSparkles(frame);
}

function spawnPenalty(frame, side) {
  const penalty = frame.querySelector("[data-vote-penalty]");
  frame.classList.remove("is-penalized");
  if (penalty) penalty.classList.remove("is-active");
  void frame.offsetWidth;
  frame.classList.add("is-penalized", "is-penalty-cooldown");
  if (penalty) penalty.classList.add("is-active");
  penaltyLockUntil[side] = Date.now() + PENALTY_COOLDOWN_MS;
  window.setTimeout(() => frame.classList.remove("is-penalized"), 650);
  window.setTimeout(() => {
    frame.classList.remove("is-penalty-cooldown");
    if (penalty) penalty.classList.remove("is-active");
  }, PENALTY_COOLDOWN_MS);
}

function recordWinner(contestant) {
  if (!contestant) return;
  winners.push(contestant);
  winnersGallery.hidden = false;
  const item = document.createElement("li");
  item.className = "winners-gallery__item";
  item.innerHTML = `
    <span class="winners-gallery__portrait"><img src="${contestant.image}" alt="${contestant.name}"></span>
    <p class="winners-gallery__name">${contestant.name}</p>
  `;
  winnersList.appendChild(item);
}

function handleVote(frame) {
  if (!roundActive || frame.classList.contains("is-waiting")) return;
  if (frame.dataset.voteSide !== currentTurn) return;
  const side = frame.dataset.voteSide;
  const now = Date.now();
  if (now < penaltyLockUntil[side]) return;
  const timestamps = voteClickTimestamps[side];
  timestamps.push(now);
  while (timestamps.length && now - timestamps[0] > SPAM_WINDOW_MS) timestamps.shift();
  if (timestamps.length > SPAM_CLICK_LIMIT) {
    roundVotes[side] = Math.max(0, roundVotes[side] - SPAM_PENALTY);
    voteClickTimestamps[side] = [];
    spawnPenalty(frame, side);
    return;
  }
  animateVote(frame);
  submitVote(side);
}

function startTimer() {
  if (remainingSeconds === 0) {
    resetTimer();
  }

  timerButton.disabled = true;
  timerButton.textContent = "RUNNING";
  clockBooth.classList.remove("is-finished");
  clockBooth.classList.add("is-running");
  scoreboard.classList.add("is-running");
  roundActive = true;
  activeRoundId = null;
  pendingVotes = [];
  if (isHost) startSharedRound(currentTurn).catch((error) => console.error(error));
  remainingSeconds -= 1;
  renderTimer();

  timerId = window.setInterval(() => {
    remainingSeconds -= 1;
    renderTimer();

    if (remainingSeconds <= 0) {
      finishTimer();
    }
  }, 1000);
}

timerButton.addEventListener("click", () => {
  if (!isHost) return;
  if (remainingSeconds === 0) {
    resetTimer();
  }

  startTimer();
});

pickerButton.addEventListener("click", startPicker);
voteFrames.forEach((frame) => {
  frame.addEventListener("click", () => handleVote(frame));
  frame.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleVote(frame);
    }
  });
});

fetch("debate-topics.json")
  .then((response) => response.json())
  .then((data) => {
    topics = data.topics;
  })
  .catch(() => {
    topics = [{ label: "Bar vs. Line", sides: ["Bar", "Line"] }];
  });

function initHostGating() {
  if (isHost) return;
  pickerButton.hidden = true;
  timerButton.hidden = true;
  if (hostNotice) hostNotice.hidden = false;
  if (hostTimerNotice) hostTimerNotice.hidden = false;
}

function getSupabaseClient() {
  if (!supabaseReady() || typeof window.supabase === "undefined") return null;
  if (!supabaseClient) {
    const projectUrl = window.SUPABASE_CONFIG.url.replace(/\/rest\/v1\/?$/, "");
    supabaseClient = window.supabase.createClient(projectUrl, window.SUPABASE_CONFIG.anonKey);
  }
  return supabaseClient;
}

function findContestantByName(name) {
  return contestants.find((contestant) => contestant.name === name) ?? null;
}

function applyRemotePick(pick) {
  const left = findContestantByName(pick.left_contestant);
  const right = findContestantByName(pick.right_contestant);
  if (!left || !right) return;
  selectedMatchup = { left, right, topic: { sides: [pick.left_topic, pick.right_topic] } };
  updatePicker(left, right, selectedMatchup.topic);
  pickerLeftFrame.classList.remove("is-waiting");
  pickerRightFrame.classList.remove("is-waiting");
  window.clearInterval(guestClockId);
  clearTurnUI();
  roundActive = false;
  activeRoundId = null;
  roundVotes = { left: 0, right: 0 };
  Object.values(scoreElements).forEach((element) => { element.hidden = true; });
  pickerResult.hidden = true;
}

function playRemoteShuffle(pick) {
  pickerPhaseTimeouts.forEach((timeoutId) => window.clearTimeout(timeoutId));
  pickerIntervalIds.forEach((intervalId) => window.clearInterval(intervalId));
  window.clearTimeout(pickerStopId);
  pickerPhaseTimeouts = [];
  pickerIntervalIds = [];
  const phases = [
    () => updatePickerPortrait(pickerLeftImage, pickerLeftName, pickerLeftPortrait, randomContestant()),
    () => updatePickerPortrait(pickerRightImage, pickerRightName, pickerRightPortrait, randomContestant()),
    () => updatePickerTopic(topics.length ? topics[Math.floor(Math.random() * topics.length)] : { sides: ["?", "?"] })
  ];
  const phaseDelays = [0, 90, 170];
  const phaseIntervals = [260, 260, 130];
  phases.forEach((phase, index) => {
    pickerPhaseTimeouts[index] = window.setTimeout(() => {
      phase();
      pickerIntervalIds[index] = window.setInterval(phase, phaseIntervals[index]);
    }, phaseDelays[index]);
  });
  pickerStopId = window.setTimeout(() => {
    pickerPhaseTimeouts.forEach((timeoutId) => window.clearTimeout(timeoutId));
    pickerIntervalIds.forEach((intervalId) => window.clearInterval(intervalId));
    pickerPhaseTimeouts = [];
    pickerIntervalIds = [];
    applyRemotePick(pick);
  }, 5000);
}

function applyRemoteRoundOpen(round) {
  if (!selectedMatchup) return;
  activeRoundId = round.id;
  prepareTurn(round.active_side);
  roundActive = true;
  clockBooth.classList.add("is-running");
  clockBooth.classList.remove("is-finished");
  scoreboard.classList.add("is-running");
  window.clearInterval(guestClockId);
  const endsAt = new Date(round.ends_at).getTime();
  const tick = () => {
    remainingSeconds = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
    renderTimer();
  };
  tick();
  guestClockId = window.setInterval(tick, 1000);
}

function applyRemoteRoundClosed(round) {
  window.clearInterval(guestClockId);
  roundActive = false;
  clockBooth.classList.add("is-finished");
  clockBooth.classList.remove("is-running");
  scoreboard.classList.remove("is-running");
  roundVotes[round.active_side] = round.active_side === "left" ? round.left_votes : round.right_votes;
  if (round.active_side === "left") {
    clearTurnUI();
  } else {
    revealLocalResults();
    window.setTimeout(() => {
      clearTurnUI();
      resetPickerDisplay();
    }, 1500);
  }
}

function subscribeRealtime() {
  const client = getSupabaseClient();
  if (!client) return;
  client
    .channel("rounds-and-picks")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "picks" }, (payload) => playRemoteShuffle(payload.new))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "rounds" }, (payload) => applyRemoteRoundOpen(payload.new))
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rounds" }, (payload) => {
      if (payload.new.status === "closed") applyRemoteRoundClosed(payload.new);
    })
    .subscribe();
}

async function fetchLatestState() {
  if (!supabaseReady()) return;
  const headers = {
    apikey: window.SUPABASE_CONFIG.anonKey,
    Authorization: `Bearer ${window.SUPABASE_CONFIG.anonKey}`
  };
  try {
    const rounds = await fetch(`${window.SUPABASE_CONFIG.url}rounds?select=*&order=started_at.desc&limit=1`, { headers }).then((response) => response.json());
    const latestRound = rounds[0];
    const isLive = Boolean(latestRound && latestRound.status === "open" && new Date(latestRound.ends_at).getTime() > Date.now());
    // only resume state for a round that's actually in progress right now; otherwise stay at the idle "?" placeholder
    if (!isLive) return;
    applyRemotePick({
      left_contestant: latestRound.left_contestant,
      right_contestant: latestRound.right_contestant,
      left_topic: latestRound.left_topic,
      right_topic: latestRound.right_topic
    });
    applyRemoteRoundOpen(latestRound);
  } catch (error) {
    console.error(error);
  }
}

initHostGating();
if (!isHost) {
  fetchLatestState();
  subscribeRealtime();
}


renderTimer();