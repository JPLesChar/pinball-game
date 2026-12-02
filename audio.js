(() => {
  "use strict";

  const soundToggle = document.querySelector("#sound-toggle");
  const leftFlipper = document.querySelector("#left-flipper");
  const rightFlipper = document.querySelector("#right-flipper");
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let audioContext;

  function playFlipperSound() {
    if (!AudioContextClass || soundToggle.getAttribute("aria-pressed") !== "true") return;

    audioContext ??= new AudioContextClass();
    if (audioContext.state === "suspended") audioContext.resume();

    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(240, now);
    oscillator.frequency.exponentialRampToValueAtTime(95, now + 0.055);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.07);
  }

  [leftFlipper, rightFlipper].forEach((button) => {
    button.addEventListener("pointerdown", playFlipperSound);
  });

  document.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    if (["a", "arrowleft", "d", "arrowright"].includes(event.key.toLowerCase())) {
      playFlipperSound();
    }
  });

  // Register with a path relative to this script so GitHub Pages project sites work too.
  if ("serviceWorker" in navigator) {
    const scriptUrl = document.currentScript.src;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(new URL("./service-worker.js", scriptUrl));
    });
  }
})();
