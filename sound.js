(() => {
  const track = document.getElementById("ambience");
  const button = document.getElementById("sound");
  const glitch = document.getElementById("glitch");
  const song = document.getElementById("song");
  glitch.volume = 0.32;
  song.volume = 0.32;
  let active = track;
  track.volume = 0.55;
  track.preservesPitch = false;
  let enabled = false;
  let ended = false;

  function toggle(on) {
    enabled = on;
    button.textContent = on ? "Sound on" : "Sound off";
    button.setAttribute("aria-pressed", String(on));
    if (on && !document.hidden) {
      active.play().catch(error => {
        if (error.name !== "AbortError") toggle(false);
      });
    } else active.pause();
  }

  function begin(event) {
    if (event.target === button || enabled || ended || event.isComposing) return;
    if (event.type === "keydown" && !["Escape", " ", "Home", "End"].includes(event.key)
        && !event.key.startsWith("Arrow")) return;
    toggle(true);
  }
  function stopAutoStart() {
    window.removeEventListener("click", begin);
    window.removeEventListener("pointerup", begin);
    window.removeEventListener("keydown", begin);
  }
  window.addEventListener("click", begin);
  window.addEventListener("pointerup", begin);
  window.addEventListener("keydown", begin);
  button.addEventListener("click", () => {
    stopAutoStart();
    toggle(!enabled);
  });
  button.addEventListener("keydown", event => {
    if (event.key === " ") event.stopPropagation();
  });
  document.addEventListener("visibilitychange", () => toggle(enabled));

  function switchTo(clip) {
    active.pause();
    active = clip;
    toggle(enabled);
  }

  window.addEventListener("invasion", () => {
    switchTo(glitch);
    const start = performance.now();
    function fade(now) {
      const seconds = (now - start) / 1000;
      if (seconds >= 1.35 && active === glitch) {
        if (song.hasAttribute("src") && !song.error) {
          switchTo(song);
          return;
        }
        switchTo(track);
      }
      track.playbackRate = 1 - 0.32 * Math.min(1, seconds / 2.2);
      track.volume = 0.55 * Math.max(0, Math.min(1, (6.4 - seconds) / 2));
      if (seconds < 6.4) return requestAnimationFrame(fade);
      ended = true;
      stopAutoStart();
      toggle(false);
      button.hidden = true;
    }
    requestAnimationFrame(fade);
  }, { once: true });
})();
