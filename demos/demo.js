import { weights } from "./rover-model.js";

const dt = 0.05;
const frames = 120;
const colors = { a: "#78f3d0", b: "#ffb27a" };
const scenarios = {
  ridge: { label: "West ridge", state: [-250, 28, -.12, 49, 0] },
  flats: { label: "South flats", state: [-270, 135, -.25, 63, 0] },
  basin: { label: "Blue basin", state: [-190, -67, .06, 42, 0] }
};
const actions = {
  straight: { label: "Hold course", steps: [[6, .38, 0]] },
  left: { label: "Veer left", steps: [[.7, .42, 0], [1.7, .22, -.73], [2.7, .40, .50], [6, .42, .03]] },
  right: { label: "Veer right", steps: [[.7, .42, 0], [1.7, .22, .73], [2.7, .40, -.50], [6, .42, -.03]] },
  boost: { label: "Accelerate", steps: [[6, .84, 0]] },
  brake: { label: "Brake, then coast", steps: [[2.4, -.40, 0], [6, 0, 0]] }
};
const defaults = { a: "left", b: "right", start: "ridge" };
const $ = id => document.getElementById(id);
const canvas = $("map");
const ctx = canvas.getContext("2d");
const timeline = $("timeline");
const play = $("play");
const actionA = $("action-a");
const actionB = $("action-b");
const start = $("start");

function fillSelect(select, options) {
  for (const [value, { label }] of Object.entries(options)) {
    select.add(new Option(label, value));
  }
}

function terrainGrip(x, y) {
  const centerY = -62 + .26 * x;
  return 1 - .68 * Math.exp(-(((y - centerY) / 65) ** 2 + (x / 230) ** 2));
}

function predict(state, throttle, steer) {
  const [x, y, heading, speed, yaw] = state;
  const v = speed / 100;
  const grip = terrainGrip(x, y);
  const features = [1, v, v*v, yaw, throttle, steer, grip, v*grip, v*steer, grip*steer,
    yaw*grip, throttle*grip, v*grip*steer, v*yaw];
  const delta = [0, 0, 0, 0];
  for (let i = 0; i < features.length; i++) {
    for (let j = 0; j < delta.length; j++) delta[j] += features[i] * weights[i][j];
  }
  const nextSpeed = Math.max(0, Math.min(125, speed + delta[0]));
  const nextYaw = yaw + delta[1];
  const theta = heading + (yaw + nextYaw) * dt * .5;
  const mid = (heading + theta) * .5;
  const forward = Math.max(0, delta[2]);
  const lateral = delta[3];
  return [x + Math.cos(mid)*forward - Math.sin(mid)*lateral,
    y + Math.sin(mid)*forward + Math.cos(mid)*lateral, theta, nextSpeed, nextYaw];
}

function rollout(initial, action) {
  const states = [initial];
  for (let step = 0; step < frames; step++) {
    const [, throttle, steer] = action.steps.find(([until]) => step < until / dt);
    states.push(predict(states[step], throttle, steer));
  }
  return states;
}

const backdrop = document.createElement("canvas");
backdrop.width = canvas.width;
backdrop.height = canvas.height;

function makeMap() {
  const map = backdrop.getContext("2d");
  const field = map.createLinearGradient(0, 0, 950, 490);
  field.addColorStop(0, "#101a29");
  field.addColorStop(.7, "#101925");
  field.addColorStop(1, "#192330");
  map.fillStyle = field;
  map.fillRect(0, 0, 1000, 500);

  map.save();
  map.translate(500, 188);
  map.rotate(Math.atan(.26));
  for (let i = 8; i > 0; i--) {
    map.beginPath();
    map.ellipse(0, 0, 49 * i, 12.5 * i, 0, 0, 2 * Math.PI);
    map.fillStyle = "rgba(103, 142, 203, .042)";
    map.fill();
    map.strokeStyle = "rgba(125, 159, 208, .13)";
    map.lineWidth = 1.1;
    map.stroke();
  }
  map.restore();

  map.strokeStyle = "rgba(193, 217, 236, .095)";
  map.lineWidth = 1;
  map.beginPath();
  for (let x = 0; x <= 1000; x += 40) {
    map.moveTo(x + .5, 0);
    map.lineTo(x + .5, 500);
  }
  for (let y = 10; y <= 500; y += 40) {
    map.moveTo(0, y + .5);
    map.lineTo(1000, y + .5);
  }
  map.stroke();

  const ambient = map.createRadialGradient(485, 248, 145, 490, 248, 565);
  ambient.addColorStop(0, "#0c111900");
  ambient.addColorStop(1, "#0a0e16ba");
  map.fillStyle = ambient;
  map.fillRect(0, 0, 1000, 500);

  map.strokeStyle = "#7b8da980";
  map.beginPath();
  map.moveTo(46, 465);
  map.lineTo(146, 465);
  map.moveTo(46, 459);
  map.lineTo(46, 465);
  map.moveTo(146, 459);
  map.lineTo(146, 465);
  map.stroke();
  map.fillStyle = "#94a6bf";
  map.font = "16px system-ui";
  map.fillText("100 units", 46, 452);
}

function trace(states, frame, color) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < states.length; i++) {
    const [x, y] = states[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = color + "50";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  for (let i = 0; i <= frame; i++) {
    const [x, y] = states[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = color + "29";
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();
}

function drawRover(state, color) {
  const [x, y, heading] = state;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.fillStyle = color + "2b";
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = "#17232f";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

let pathA;
let pathB;
let playFrame = 0;
let startTime = 0;

function render(frame) {
  timeline.value = frame;
  const time = (frame * dt).toFixed(1) + " s";
  timeline.setAttribute("aria-valuetext", time);
  $("metric-time").textContent = time;
  const [ax, ay] = pathA[frame];
  const [bx, by] = pathB[frame];
  $("distance").textContent = Math.hypot(ax-bx, ay-by).toFixed(1) + " units";
  ctx.drawImage(backdrop, 0, 0);
  ctx.save();
  ctx.translate(500, 250);
  const [initialX, initialY] = pathA[0];
  ctx.strokeStyle = "#d3deec";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(initialX, initialY, 8, 0, 2 * Math.PI);
  ctx.stroke();
  for (const [states, color] of [[pathA, colors.a], [pathB, colors.b]]) {
    trace(states, frame, color);
    drawRover(states[frame], color);
  }
  ctx.restore();
}

function stopPlayback() {
  cancelAnimationFrame(playFrame);
  playFrame = 0;
  play.textContent = "Play rollout";
}

function refresh() {
  stopPlayback();
  const initial = scenarios[start.value].state;
  pathA = rollout(initial, actions[actionA.value]);
  pathB = rollout(initial, actions[actionB.value]);
  render(frames);
}

function animate(now) {
  const frame = Math.min(frames, Math.floor((now - startTime) / (dt * 1000)));
  render(frame);
  if (frame < frames) playFrame = requestAnimationFrame(animate);
  else stopPlayback();
}

function reset() {
  actionA.value = defaults.a;
  actionB.value = defaults.b;
  start.value = defaults.start;
  refresh();
}

fillSelect(actionA, actions);
fillSelect(actionB, actions);
fillSelect(start, scenarios);
makeMap();
reset();
for (const input of [actionA, actionB, start]) input.addEventListener("change", refresh);
$("reset").addEventListener("click", reset);
timeline.addEventListener("input", () => {
  stopPlayback();
  render(timeline.valueAsNumber);
});
play.addEventListener("click", () => {
  if (playFrame) {
    stopPlayback();
    return;
  }
  const frame = timeline.valueAsNumber === frames ? 0 : timeline.valueAsNumber;
  startTime = performance.now() - frame * dt * 1000;
  render(frame);
  play.textContent = "Pause";
  playFrame = requestAnimationFrame(animate);
});

const video = $("ink-video");
const clipButtons = [...document.querySelectorAll("[data-clip]")];
const videoPlay = $("video-play");
const message = $("clip-message");
const videoPaths = ["quick/0.mp4", "quick/4.mp4", "slow/0.mp4"];
let selected = 0;

function loadClip(index) {
  selected = index;
  for (const [i, button] of clipButtons.entries()) {
    button.setAttribute("aria-pressed", String(i === index));
  }
  message.hidden = true;
  videoPlay.hidden = true;
  const url = new URL(videoPaths[index], "https://inkworlds.github.io/static/videos/").href;
  if (video.src !== url) video.src = url;
  video.play().catch(error => {
    if (error.name !== "AbortError" && !video.error) videoPlay.hidden = false;
  });
}

for (const [index, button] of clipButtons.entries()) {
  button.addEventListener("click", () => loadClip(index));
}
videoPlay.addEventListener("click", () => loadClip(selected));
video.addEventListener("playing", () => { videoPlay.hidden = true; });
video.addEventListener("error", () => {
  message.hidden = false;
  message.textContent = "This clip could not be loaded. Try another example or open the InkWorld project.";
  videoPlay.hidden = false;
});
