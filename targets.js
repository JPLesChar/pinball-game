(() => {
  "use strict";

  const table = document.querySelector(".table-wrap");
  const gameCanvas = document.querySelector("#game");
  const messageTitle = document.querySelector("#message-title");
  if (!table || !gameCanvas) return;

  const overlay = document.createElement("canvas");
  overlay.width = gameCanvas.width;
  overlay.height = gameCanvas.height;
  overlay.setAttribute("aria-hidden", "true");
  Object.assign(overlay.style, {
    position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none"
  });
  table.insertBefore(overlay, table.querySelector(".table-message"));

  const ctx = overlay.getContext("2d");
  const gameContext = gameCanvas.getContext("2d");
  const originalArc = gameContext.arc.bind(gameContext);
  const targets = [
    { x: 150, y: 510, width: 76, height: 18, color: "#51f6ed", hit: false },
    { x: 570, y: 510, width: 76, height: 18, color: "#ff4fb8", hit: false }
  ];
  const bonusBalls = [];
  const held = { left: false, right: false };
  const flippers = [
    { x: 276, y: 813, length: 126, side: "left", angle: -0.18, rest: -0.18, active: -0.88 },
    { x: 444, y: 813, length: 126, side: "right", angle: Math.PI + 0.18, rest: Math.PI + 0.18, active: Math.PI + 0.88 }
  ];
  const bonusFlippers = [
    { x: 228, y: 790, length: 85, side: "left", angle: -2.40, rest: -2.40, active: -1.55 },
    { x: 492, y: 790, length: 85, side: "right", angle: -0.74, rest: -0.74, active: -1.59 }
  ];
  const ballHolders = [
    { x: 120, y: 125, ball: null, side: "left" },
    { x: 600, y: 125, ball: null, side: "right" }
  ];
  const flipperButtons = [
    document.querySelector("#left-flipper"),
    document.querySelector("#right-flipper")
  ].filter(Boolean);

  let playerBall = null;
  let lastTime = 0;
  let pairFlashUntil = 0;
  let bonusFlippersEnabled = false;
  let locked = false;
  let holdersLocked = false;
  let bothHeldReleaseAt = null;
  let gameOverMode = false;

  gameContext.arc = function (x, y, radius, ...rest) {
    if (radius === 12) playerBall = { x, y, radius };
    return originalArc(x, y, radius, ...rest);
  };

  function holderFor(ball) {
    return ballHolders.find((holder) => holder.ball === ball);
  }

  // Stored balls don't count as active balls for the lower-flipper bonus.
  function hasUnheldBonusBall() {
    return bonusBalls.some((ball) => !holderFor(ball));
  }

  function areBonusFlippersActive() {
    return !gameOverMode && bonusFlippersEnabled && hasUnheldBonusBall();
  }

  function clearFlipperInputs() {
    held.left = false;
    held.right = false;
    ["ArrowLeft", "ArrowRight", "a", "d"].forEach((key) => {
      document.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
    });
    flipperButtons.forEach((button) => {
      button.classList.remove("pressed");
      button.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    });
  }

  function releaseHeldBalls() {
    ballHolders.forEach((holder) => {
      if (!holder.ball) return;
      const ball = holder.ball;
      ball.x = holder.x;
      ball.y = holder.y + ball.radius + 3;
      ball.vx = holder.side === "left" ? -190 : 190;
      ball.vy = 260;
      // Released locker balls must not get recaptured and retrigger multiball.
      ball.canBeHeld = false;
      holder.ball = null;
    });
    holdersLocked = false;
    bothHeldReleaseAt = null;
  }

  function spawnMultiball(count = 12) {
    for (let i = 0; i < count; i++) {
      const column = i % 4;
      const row = Math.floor(i / 4);
      bonusBalls.push({
        x: 300 + column * 40 + (Math.random() - 0.5) * 12,
        y: 720 - row * 22,
        vx: (column - 1.5) * 115 + (Math.random() - 0.5) * 70,
        vy: -620 - Math.random() * 150,
        radius: 12,
        // These are a single multiball wave, not new locker triggers.
        canBeHeld: false
      });
    }
  }

  function releaseLockerMultiball() {
    // Release the two stored balls, then spawn exactly one 12-ball wave.
    releaseHeldBalls();
    spawnMultiball(12);
    bonusFlippersEnabled = true;
  }

  function clearBonusState() {
    releaseHeldBalls();
    ballHolders.forEach((holder) => { holder.ball = null; });
    bonusBalls.length = 0;
    bonusFlippersEnabled = false;
    holdersLocked = false;
    bothHeldReleaseAt = null;
    locked = false;
    targets.forEach((target) => { target.hit = false; });
    clearFlipperInputs();
    bonusFlippers.forEach((flipper) => { flipper.angle = flipper.rest; });
  }

  function enterGameOver() {
    if (gameOverMode) return;
    gameOverMode = true;
    clearBonusState();
    flipperButtons.forEach((button) => { button.disabled = true; });
  }

  function resetForNewGame() {
    if (!gameOverMode) return;
    clearBonusState();
    gameOverMode = false;
    flipperButtons.forEach((button) => { button.disabled = false; });
  }

  if (messageTitle) {
    const gameStateObserver = new MutationObserver(() => {
      const title = messageTitle.textContent.trim().toUpperCase();
      if (title === "GAME OVER") enterGameOver();
      else if (title === "LIGHT IT UP") resetForNewGame();
    });
    gameStateObserver.observe(messageTitle, { childList: true, characterData: true, subtree: true });
  }

  document.addEventListener("keydown", (event) => {
    if (!gameOverMode || event.code === "Space") return;
    if (["ArrowLeft", "ArrowRight", "a", "d"].includes(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  function tryHoldBall(ball, now) {
    const existingHolder = holderFor(ball);
    if (gameOverMode || holdersLocked || existingHolder || ball.canBeHeld === false) {
      return Boolean(existingHolder);
    }

    const holder = ballHolders.find((candidate) => !candidate.ball &&
      Math.hypot(ball.x - candidate.x, ball.y - candidate.y) <= ball.radius + 20);
    if (!holder) return false;

    holder.ball = ball;
    ball.x = holder.x;
    ball.y = holder.y;
    ball.vx = 0;
    ball.vy = 0;

    if (ballHolders.every((candidate) => candidate.ball !== null)) {
      holdersLocked = true;
      bothHeldReleaseAt = now + 2000;
    }
    return true;
  }

  function isHeldBall(ball) {
    const holder = holderFor(ball);
    if (!holder) return false;
    ball.x = holder.x;
    ball.y = holder.y;
    ball.vx = 0;
    ball.vy = 0;
    return true;
  }

  window.pinballBallHolders = { isHeld: isHeldBall, tryHold: tryHoldBall };

  function launchBonusBall() {
    if (gameOverMode) return;
    bonusBalls.push({ x: 360, y: 745, vx: (Math.random() < 0.5 ? -1 : 1) * 210, vy: -690, radius: 12 });
    bonusFlippersEnabled = true;
  }

  function distanceToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function update(dt, now) {
    if (holdersLocked && bothHeldReleaseAt !== null && now >= bothHeldReleaseAt) {
      releaseLockerMultiball();
    }

    const flippersDisabled = gameOverMode;
    if (flippersDisabled) clearFlipperInputs();
    flippers.forEach((flipper) => {
      const target = !flippersDisabled && held[flipper.side] ? flipper.active : flipper.rest;
      flipper.angle += (target - flipper.angle) * Math.min(1, dt * 30);
    });

    const bonusFlippersActive = areBonusFlippersActive();
    bonusFlippers.forEach((flipper) => {
      const target = bonusFlippersActive && held[flipper.side] ? flipper.active : flipper.rest;
      flipper.angle += (target - flipper.angle) * Math.min(1, dt * 30);
    });

    if (playerBall && !locked && !gameOverMode) {
      targets.forEach((target) => {
        if (target.hit) return;
        const nearestX = Math.max(target.x - target.width / 2, Math.min(playerBall.x, target.x + target.width / 2));
        const nearestY = Math.max(target.y - target.height / 2, Math.min(playerBall.y, target.y + target.height / 2));
        if (Math.hypot(playerBall.x - nearestX, playerBall.y - nearestY) <= playerBall.radius) target.hit = true;
      });
      if (targets.every((target) => target.hit)) {
        locked = true;
        pairFlashUntil = now + 650;
        launchBonusBall();
        window.setTimeout(() => {
          targets.forEach((target) => { target.hit = false; });
          locked = false;
        }, 700);
      }
    }

    const gravity = 660;
    bonusBalls.forEach((ball) => {
      if (isHeldBall(ball)) return;
      ball.vy += gravity * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.x - ball.radius < 82) {
        ball.x = 82 + ball.radius;
        ball.vx = Math.abs(ball.vx) * 0.78;
      } else if (ball.x + ball.radius > 638) {
        ball.x = 638 - ball.radius;
        ball.vx = -Math.abs(ball.vx) * 0.78;
      }
      if (ball.y - ball.radius < 96) {
        ball.y = 96 + ball.radius;
        ball.vy = Math.abs(ball.vy) * 0.78;
      }

      if (!flippersDisabled) {
        for (const flipper of flippers) {
          const endX = flipper.x + Math.cos(flipper.angle) * flipper.length;
          const endY = flipper.y + Math.sin(flipper.angle) * flipper.length;
          if (distanceToSegment(ball.x, ball.y, flipper.x, flipper.y, endX, endY) < ball.radius + 9 && ball.vy > 0) {
            ball.vy = held[flipper.side] ? -850 : -Math.max(260, Math.abs(ball.vy) * 0.72);
            ball.vx += flipper.side === "left" ? 110 : -110;
            ball.y -= 5;
          }
        }
        if (bonusFlippersActive) {
          for (const flipper of bonusFlippers) {
            const endX = flipper.x + Math.cos(flipper.angle) * flipper.length;
            const endY = flipper.y + Math.sin(flipper.angle) * flipper.length;
            if (distanceToSegment(ball.x, ball.y, flipper.x, flipper.y, endX, endY) < ball.radius + 9 && ball.vy > 0) {
              ball.vy = held[flipper.side] ? -850 : -Math.max(260, Math.abs(ball.vy) * 0.72);
              ball.vx += flipper.side === "left" ? 145 : -145;
              ball.y -= 5;
            }
          }
        }
      }
      tryHoldBall(ball, now);
    });

    for (let i = bonusBalls.length - 1; i >= 0; i--) {
      if (bonusBalls[i].y > gameCanvas.height + bonusBalls[i].radius) bonusBalls.splice(i, 1);
    }
    if (!hasUnheldBonusBall()) bonusFlippersEnabled = false;
  }

  function drawTarget(target, now) {
    const pairFlash = now < pairFlashUntil;
    const color = pairFlash ? "#ffd166" : target.hit ? "#a8ff60" : target.color;
    const x = target.x - target.width / 2;
    const y = target.y - target.height / 2;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = target.hit || pairFlash ? 22 : 12;
    const gradient = ctx.createLinearGradient(x, y, x, y + target.height);
    gradient.addColorStop(0, "#fff");
    gradient.addColorStop(0.25, color);
    gradient.addColorStop(1, "#241638");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(x, y, target.width, target.height, 5);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }

  function drawBonusFlipper(flipper, active) {
    const endX = flipper.x + Math.cos(flipper.angle) * flipper.length;
    const endY = flipper.y + Math.sin(flipper.angle) * flipper.length;
    const color = active ? "#fff0a0" : "#ff4fb8";
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(7, 5, 21, .92)";
    ctx.lineWidth = 23;
    ctx.beginPath(); ctx.moveTo(flipper.x, flipper.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.strokeStyle = color;
    ctx.shadowColor = active ? "#fff4b0" : "#ff4fb8";
    ctx.shadowBlur = active ? 23 : 14;
    ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(flipper.x, flipper.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(flipper.x, flipper.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBallHolder(holder) {
    const occupied = Boolean(holder.ball);
    ctx.save();
    ctx.shadowColor = occupied ? "#51f6ed" : "#ff4fb8";
    ctx.shadowBlur = occupied ? 22 : 12;
    ctx.strokeStyle = occupied ? "#51f6ed" : "#ff4fb8";
    ctx.fillStyle = occupied ? "rgba(81,246,237,.18)" : "rgba(255,79,184,.12)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(holder.x, holder.y, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    if (occupied) drawBonusBall(holder.ball);
  }

  function drawBonusBall(ball) {
    const gradient = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 1, ball.x, ball.y, ball.radius);
    gradient.addColorStop(0, "#fff");
    gradient.addColorStop(0.38, "#e5ffff");
    gradient.addColorStop(1, "#75c9e8");
    ctx.save();
    ctx.fillStyle = gradient;
    ctx.shadowColor = "#a7ffff";
    ctx.shadowBlur = 17;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function frame(timestamp) {
    const now = timestamp || performance.now();
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.04) : 0;
    lastTime = now;
    update(dt, now);
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    targets.forEach((target) => drawTarget(target, now));
    if (areBonusFlippersActive()) {
      ctx.save();
      ctx.fillStyle = "#241442";
      ctx.beginPath(); ctx.moveTo(168, 735); ctx.lineTo(228, 790); ctx.lineTo(219, 786); ctx.lineTo(164, 728); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(552, 735); ctx.lineTo(492, 790); ctx.lineTo(501, 786); ctx.lineTo(556, 728); ctx.closePath(); ctx.fill();
      ctx.restore();
      bonusFlippers.forEach((flipper) => drawBonusFlipper(flipper, held[flipper.side]));
    }
    ballHolders.forEach(drawBallHolder);
    bonusBalls.forEach(drawBonusBall);
    requestAnimationFrame(frame);
  }

  document.addEventListener("keydown", (event) => {
    if (event.repeat || gameOverMode) return;
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") held.left = true;
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") held.right = true;
  });
  document.addEventListener("keyup", (event) => {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") held.left = false;
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") held.right = false;
  });
  window.addEventListener("blur", clearFlipperInputs);

  ["left-flipper", "right-flipper"].forEach((id, index) => {
    const button = document.querySelector(`#${id}`);
    button?.addEventListener("pointerdown", () => {
      if (!gameOverMode) held[index === 0 ? "left" : "right"] = true;
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => {
      button?.addEventListener(type, () => { held[index === 0 ? "left" : "right"] = false; });
    });
  });

  requestAnimationFrame(frame);
})();
