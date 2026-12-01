(() => {
  "use strict";

  const soundToggle = document.querySelector("#sound-toggle");
  const leftFlipper = document.querySelector("#left-flipper");
  const rightFlipper = document.querySelector("#right-flipper");
  const launchButton = document.querySelector("#launch-button");
  const playButton = document.querySelector("#play-button");
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let audioContext;
  let masterGain;

  function getAudioContext() {
    if (!AudioContextClass) return null;
    audioContext ??= new AudioContextClass();
    if (!masterGain) {
      masterGain = audioContext.createGain();
      masterGain.gain.setValueAtTime(1.8, audioContext.currentTime);
      masterGain.connect(audioContext.destination);
    }
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
  }

  function playTone(frequency, duration, type = "triangle", volume = 0.16, endFrequency = null) {
    if (soundToggle.getAttribute("aria-pressed") !== "true") return;
    const context = getAudioContext();
    if (!context) return;

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(masterGain);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function playFlipperSound() {
    playTone(260, 0.09, "square", 0.24, 95);
  }

  function playLaunchSound() {
    playTone(95, 0.24, "sawtooth", 0.28, 360);
  }

  function playScoreSound() {
    playTone(520, 0.09, "triangle", 0.22, 780);
  }

  function playBallLossSound() {
    playTone(180, 0.32, "sawtooth", 0.30, 55);
  }

  [leftFlipper, rightFlipper].forEach((button) => {
    button.addEventListener("pointerdown", playFlipperSound);
  });

  launchButton?.addEventListener("pointerdown", playLaunchSound);
  playButton?.addEventListener("click", playScoreSound);

  document.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (["a", "arrowleft", "d", "arrowright"].includes(key)) playFlipperSound();
    if (event.code === "Space") playLaunchSound();
  });

  window.addEventListener("beforeunload", () => {
    audioContext?.close();
  });

  window.pinballSounds = {
    flipper: playFlipperSound,
    launch: playLaunchSound,
    score: playScoreSound,
    loss: playBallLossSound,
    tone: playTone
  };
})();
