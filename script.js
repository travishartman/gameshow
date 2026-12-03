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
const scoreElements = {
  left: document.querySelector("[data-score-left]"),
  right: document.querySelector("[data-score-right]")
};
const voteFrames = [...document.querySelectorAll("[data-vote-side]")];
const timerDuration = 60;
let remainingSeconds = timerDuration;
let timerId;
let flashTimerId;
let roundActive = false;
let roundVotes = { left: 0, right: 0 };
let activeRoundId = null;
let pendingVotes = [];
let selectedMatchup = null;
let pickerIntervalIds = [];
let pickerPhaseTimeouts = [];
let pickerStopId;
const usedContestantIndices = new Set();
const usedTopicIds = new Set();
const voteAnimations = [
  "vote-starburst", "vote-rotate", "vote-bounce", "vote-shake", "vote-flash",
  "vote-pop", "vote-confetti", "vote-glow", "vote-flip", "vote-spotlight"
];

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

function finishPicker() {
  pickerPhaseTimeouts.forEach((timeoutId) => window.clearTimeout(timeoutId));
  pickerIntervalIds.forEach((intervalId) => window.clearInterval(intervalId));
  pickerPhaseTimeouts = [];
  pickerIntervalIds = [];
  const finalValues = pickRandomValues();
  selectedMatchup = finalValues;
  updatePicker(finalValues.left, finalValues.right, finalValues.topic);
  pickerButton.disabled = false;
  pickerButton.textContent = "Pick topic and contestants";
}

function startPicker() {
  if (!topics.length || pickerButton.disabled) return;
  pickerButton.disabled = true;
  pickerButton.textContent = "Picking...";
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
  pickerStopId = window.setTimeout(finishPicker, 5000);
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
  timerButton.disabled = false;
  timerButton.textContent = "START AGAIN";
  clockBooth.classList.add("is-finished");
  clockBooth.classList.remove("is-running");
  scoreboard.classList.remove("is-running");
  roundActive = false;
  await finishSharedRound();
  document.body.classList.add("timer-flash");
  flashTimerId = window.setTimeout(() => {
    resetTimer({ hideResults: false });
  }, 1500);
}

function revealLocalResults() {
  const { left, right } = roundVotes;
  scoreElements.left.textContent = `${left} vote${left === 1 ? "" : "s"}`;
  scoreElements.right.textContent = `${right} vote${right === 1 ? "" : "s"}`;
  Object.values(scoreElements).forEach((element) => { element.hidden = false; });
  pickerResult.textContent = left === right ? `It's a tie: ${left} to ${right}` : left > right ? `Left side wins: ${left} to ${right}` : `Right side wins: ${right} to ${left}`;
  pickerResult.hidden = false;
}

function supabaseReady() {
  return Boolean(window.SUPABASE_CONFIG?.url && window.SUPABASE_CONFIG?.anonKey);
}

async function supabaseRpc(functionName, body) {
  const response = await fetch(`${window.SUPABASE_CONFIG.url}/rest/v1/rpc/${functionName}`, {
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

async function startSharedRound() {
  if (!supabaseReady() || !selectedMatchup) return;
  const round = await supabaseRpc("start_round", {
    p_left_contestant: selectedMatchup.left.name,
    p_right_contestant: selectedMatchup.right.name,
    p_left_topic: selectedMatchup.topic.sides[0],
    p_right_topic: selectedMatchup.topic.sides[1],
    p_duration_seconds: timerDuration
  });
  activeRoundId = round.id;
  const queuedVotes = pendingVotes;
  pendingVotes = [];
  await Promise.all(queuedVotes.map((side) => submitRemoteVote(side)));
}

async function submitRemoteVote(side) {
  if (!activeRoundId) return;
  try {
    await supabaseRpc("submit_vote", { p_round_id: activeRoundId, p_side: side });
  } catch (error) {
    console.error(error);
  }
}

async function finishSharedRound() {
  if (!supabaseReady() || !activeRoundId) {
    revealLocalResults();
    return;
  }
  try {
    const result = await supabaseRpc("close_round", { p_round_id: activeRoundId });
    roundVotes = { left: result.left_votes, right: result.right_votes };
    revealLocalResults();
  } catch (error) {
    pickerResult.textContent = "Final tally unavailable";
    pickerResult.hidden = false;
    console.error(error);
  }
}

function submitVote(side) {
  roundVotes[side] += 1;
  if (supabaseReady() && !activeRoundId) pendingVotes.push(side);
  else submitRemoteVote(side);
}

function animateVote(frame) {
  const animation = voteAnimations[Math.floor(Math.random() * voteAnimations.length)];
  frame.classList.remove(...voteAnimations);
  void frame.offsetWidth;
  frame.classList.add(animation);
  window.setTimeout(() => frame.classList.remove(animation), 950);
}

function handleVote(frame) {
  if (!roundActive || frame.classList.contains("is-waiting")) return;
  const side = frame.dataset.voteSide;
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
  roundVotes = { left: 0, right: 0 };
  Object.values(scoreElements).forEach((element) => { element.hidden = true; });
  pickerResult.hidden = true;
  startSharedRound().catch((error) => console.error(error));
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

renderTimer();