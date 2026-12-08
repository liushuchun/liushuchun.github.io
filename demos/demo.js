const video = document.getElementById("ink-video");
const play = document.getElementById("video-play");
const title = document.getElementById("current-title");
const message = document.getElementById("clip-message");
const buttons = [...document.querySelectorAll("[data-video]")];
const videoRoot = "https://inkworlds.github.io/static/videos/";

function playExample() {
  message.hidden = true;
  play.hidden = true;
  video.play().catch(error => {
    if (error.name !== "AbortError" && !video.error) play.hidden = false;
  });
}

function choose(button) {
  for (const sample of buttons) sample.setAttribute("aria-pressed", String(sample === button));
  const name = button.querySelector("span").firstChild.textContent;
  const detail = button.querySelector("small").textContent;
  title.textContent = name + " · " + detail;
  video.poster = button.querySelector("img").src;
  const source = new URL(button.dataset.video, videoRoot).href;
  if (video.src !== source) video.src = source;
  playExample();
}

for (const button of buttons) button.addEventListener("click", () => choose(button));
play.addEventListener("click", playExample);
video.addEventListener("playing", () => { play.hidden = true; });
video.addEventListener("error", () => {
  message.hidden = false;
  message.textContent = "This clip could not be loaded. Choose another sample or visit the project page.";
  play.hidden = false;
});
