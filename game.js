(() => {
  "use strict";

  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  const scoreDisplay = document.querySelector("#score");
  const highScoreDisplay = document.querySelector("#high-score");
  const livesDisplay = document.querySelector("#lives");
  const message = document.querySelector("#table-message");
  const messageTitle = document.querySelector("#message-title");
  const messageCopy = document.querySelector("#message-copy");
  const playButton = document.querySelector("#play-button");
  const soundButton = document.querySelector("#sound-toggle");
  const launchButton = document.querySelector("#launch-button");

  const width = canvas.width;
  const height = canvas.height;

  const bumpers = [
    { x: 255, y: 280, radius: 48, color: "#ff55b9", points: 100, cooldown: 0 },
    { x: 465, y: 280, radius: 48, color: "#54f4e8", points: 100, cooldown: 0 },
    { x: 360, y: 445, radius: 53, color: "#ffd166", points: 250, cooldown: 0 }
  ];

  const targets = [
    { x: 170, y: 540, width: 22, height: 54, points: 500, active: true, cooldown: 0 },
    { x: 360, y: 585, width: 22, height: 54, points: 500, active: true, cooldown: 0 },
    { x: 550, y: 540, width: 22, height: 54, points: 500, active: true, cooldown: 0 }
  ];

  const jackpot = {
    x: 360,
    y: 135,
    radius: 20,
    points: 5000,
    active: true,
    resetTimer: null
  };

  const keys = { left: false, right: false };

  const flippers = [
    {
      x: 276,
      y: 813,
      length: 126,
      side: "left",
      angle: -0.18,
      activeAngle: -0.88,
      active: false
    },
    {
      x: 444,
      y: 813,
      length: 126,
      side: "right",
      angle: Math.PI + 0.18,
      activeAngle: Math.PI + 0.88,
      active: false
    }
  ];

  let score = 0;
  let highScore = Number(localStorage.getItem("neon-nights-high-score") || 0);
  let lives = 3;
  let extraBallAwarded = false;
  let running = false;
  let gameOver = false;
  let ballLaunched = false;
  let laneLaunchActive = false;
  let laneExitStarted = false;
  let ballLost = false;
  let soundOn = true;
  let audioContext;
  let lastFrame = 0;
  let elapsed = 0;
  let shake = 0;
  let ball = { x: 680, y: 858, vx: 0, vy: 0, radius: 12, trail: [] };
  let particles = [];
  let popups = [];
  let lights = 0;

  highScoreDisplay.textContent = formatScore(highScore);

  function formatScore(value) {
    return String(Math.max(0, Math.min(Math.round(value), 999999))).padStart(6, "0");
  }

  function updateScore(points, x, y) {
    score = Math.min(score + points, 999999);
    scoreDisplay.textContent = formatScore(score);

    if (score >= 10000 && !extraBallAwarded) {
      extraBallAwarded = true;
      lives += 1;
      updateLives();
      popups.push({ x: 360, y: 680, text: "EXTRA BALL!", life: 1.4 });
      beep(760, 0.3, "triangle", 0.06);
    }

    if (score > highScore) {
      highScore = score;
      highScoreDisplay.textContent = formatScore(highScore);
      localStorage.setItem("neon-nights-high-score", String(highScore));
    }

    if (x !== undefined) {
      popups.push({ x, y, text: `+${points}`, life: 0.8 });
    }

    beep(340 + Math.min(points, 300), 0.07, "sine", 0.045);
  }

  function setMessage(title, copy, buttonText, visible = true) {
    messageTitle.textContent = title;
    messageCopy.innerHTML = copy;
    playButton.innerHTML =
      `${buttonText} <span aria-hidden="true">→</span>`;
    message.classList.toggle("hidden", !visible);
  }

  function resetTargets() {
    targets.forEach((target) => {
      target.active = true;
      target.cooldown = 0;
    });
  }

  function startGame() {
    score = 0;
    lives = 3;
    extraBallAwarded = false;
    gameOver = false;
    running = true;
    ballLost = false;

    resetTargets();
    jackpot.active = true;

    if (jackpot.resetTimer !== null) {
      clearTimeout(jackpot.resetTimer);
      jackpot.resetTimer = null;
    }

    scoreDisplay.textContent = formatScore(score);
    updateLives();
    resetBall();
    setMessage(
      "LIGHT IT UP",
      "Press <kbd>SPACE</kbd> to launch",
      "START GAME",
      false
    );
  }

  function resetBall() {
    ball = {
      x: 680,
      y: 858,
      vx: 0,
      vy: 0,
      radius: 12,
      trail: []
    };

    ballLaunched = false;
    laneLaunchActive = false;
    laneExitStarted = false;
    ballLost = false;
  }

  function launchBall() {
    if (!running || gameOver || ballLaunched || ballLost) return;

    ballLaunched = true;
    laneLaunchActive = true;
    laneExitStarted = false;
    ball.x = 680;
    ball.y = Math.min(ball.y, 858);
    ball.vx = 0;
    ball.vy = -1250;
    message.classList.add("hidden");
    beep(180, 0.16, "triangle", 0.07);
  }

  function updateLives() {
    const filled = "● ".repeat(Math.max(0, lives)).trim();
    const empty = "○ ".repeat(Math.max(0, 3 - lives)).trim();
    livesDisplay.textContent =
      `${filled}${empty ? ` ${empty}` : ""}`;
  }

  function loseBall() {
    if (ballLost) return;
    ballLost = true;
    ballLaunched = false;

    lives = Math.max(0, lives - 1);
    updateLives();
    shake = 9;
    beep(100, 0.3, "sawtooth", 0.045);

    if (lives <= 0) {
      running = false;
      gameOver = true;
      setMessage(
        "GAME OVER",
        `FINAL SCORE&nbsp; <strong style="color:#51f6ed">${formatScore(score)}</strong>`,
        "PLAY AGAIN",
        true
      );
      return;
    }

    resetBall();
    setMessage(
      `BALL ${4 - lives}`,
      "Press <kbd>SPACE</kbd> to launch",
      "CONTINUE",
      true
    );

    window.setTimeout(() => {
      if (running && !gameOver && !ballLaunched) {
        message.classList.add("hidden");
      }
    }, 1100);
  }

  function beep(frequency, duration, type = "sine", volume = 0.04) {
    if (!soundOn) return;

    try {
      audioContext ??= new (
        window.AudioContext ||
        window.webkitAudioContext
      )();

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(
        frequency,
        audioContext.currentTime
      );

      gain.gain.setValueAtTime(
        volume,
        audioContext.currentTime
      );

      gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
      );

      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch {
      // Audio is optional.
    }
  }

  function addBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 230;

      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        color,
        size: 2 + Math.random() * 4
      });
    }
  }

  function resolveBumper(bumper) {
    if (bumper.cooldown > 0) return;

    const dx = ball.x - bumper.x;
    const dy = ball.y - bumper.y;
    const distance = Math.hypot(dx, dy);
    const minimum = ball.radius + bumper.radius;

    if (distance >= minimum) return;

    const nx = distance > 0 ? dx / distance : 0;
    const ny = distance > 0 ? dy / distance : -1;

    ball.x = bumper.x + nx * minimum;
    ball.y = bumper.y + ny * minimum;

    const approaching =
      ball.vx * nx + ball.vy * ny;

    const incomingSpeed =
      Math.max(630, Math.hypot(ball.vx, ball.vy) * 1.12);

    ball.vx = nx * incomingSpeed + (Math.random() - 0.5) * 70;
    ball.vy = ny * incomingSpeed;

    if (approaching < 0) {
      bumpers.forEach((item) => {
        if (item === bumper) item.cooldown = 0.12;
      });

      updateScore(
        bumper.points,
        bumper.x,
        bumper.y - bumper.radius - 12
      );

      addBurst(bumper.x, bumper.y, bumper.color, 15);
      shake = 4;
    }
  }

  function resolveTargets() {
    targets.forEach((target) => {
      if (!target.active || target.cooldown > 0) return;

      const left = target.x - target.width / 2;
      const right = target.x + target.width / 2;
      const top = target.y - target.height / 2;
      const bottom = target.y + target.height / 2;

      const closestX = Math.max(left, Math.min(ball.x, right));
      const closestY = Math.max(top, Math.min(ball.y, bottom));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;

      if (dx * dx + dy * dy > ball.radius * ball.radius) return;

      target.active = false;
      target.cooldown = 0.18;

      updateScore(target.points, target.x, target.y);
      addBurst(target.x, target.y, "#51f6ed", 25);
      shake = 8;
      beep(950, 0.15, "square", 0.07);

      const overlapLeft = ball.x + ball.radius - left;
      const overlapRight = right - (ball.x - ball.radius);
      const overlapTop = ball.y + ball.radius - top;
      const overlapBottom = bottom - (ball.y - ball.radius);

      const smallest = Math.min(
        overlapLeft,
        overlapRight,
        overlapTop,
        overlapBottom
      );

      if (smallest === overlapLeft) {
        ball.x = left - ball.radius;
        ball.vx = -Math.abs(ball.vx);
      } else if (smallest === overlapRight) {
        ball.x = right + ball.radius;
        ball.vx = Math.abs(ball.vx);
      } else if (smallest === overlapTop) {
        ball.y = top - ball.radius;
        ball.vy = -Math.abs(ball.vy);
      } else {
        ball.y = bottom + ball.radius;
        ball.vy = Math.abs(ball.vy);
      }

      checkTargetBank();
    });
  }

  function checkTargetBank() {
    if (!targets.every((target) => !target.active)) return;

    updateScore(2000, 360, 250);

    popups.push({
      x: 360,
      y: 250,
      text: "BONUS BANK!",
      life: 2
    });

    targets.forEach((target) => {
      target.active = true;
      target.cooldown = 0.25;
    });

    addBurst(360, 250, "#ffd166", 45);
    shake = 14;
    beep(1200, 0.35, "triangle", 0.08);
  }

  function resolveJackpot() {
    if (!jackpot.active) return;

    const dx = ball.x - jackpot.x;
    const dy = ball.y - jackpot.y;
    const distance = Math.hypot(dx, dy);
    const minimum = ball.radius + jackpot.radius;

    if (distance >= minimum) return;

    jackpot.active = false;

    const nx = distance > 0 ? dx / distance : 0;
    const ny = distance > 0 ? dy / distance : -1;

    ball.x = jackpot.x + nx * minimum;
    ball.y = jackpot.y + ny * minimum;
    ball.vx = nx * 780;
    ball.vy = ny * 780;

    updateScore(jackpot.points, jackpot.x, jackpot.y);

    popups.push({
      x: jackpot.x,
      y: jackpot.y + 40,
      text: "JACKPOT!",
      life: 2
    });

    addBurst(jackpot.x, jackpot.y, "#ffd166", 60);
    shake = 18;
    beep(1500, 0.5, "triangle", 0.12);

    jackpot.resetTimer = window.setTimeout(() => {
      jackpot.active = true;
      jackpot.resetTimer = null;
    }, 15000);
  }

  function collideSegment(
    ax,
    ay,
    bx,
    by,
    restitution = 0.82,
    extraFriction = 0
  ) {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) return false;

    const projection =
      ((ball.x - ax) * dx + (ball.y - ay) * dy) /
      lengthSquared;

    const t = Math.max(0, Math.min(1, projection));
    const px = ax + t * dx;
    const py = ay + t * dy;

    const dxBall = ball.x - px;
    const dyBall = ball.y - py;
    const distance = Math.hypot(dxBall, dyBall);
    const minimum = ball.radius + 6;

    if (distance >= minimum) return false;

    const nx = distance > 0 ? dxBall / distance : -dy / Math.sqrt(lengthSquared);
    const ny = distance > 0 ? dyBall / distance : dx / Math.sqrt(lengthSquared);

    ball.x = px + nx * minimum;
    ball.y = py + ny * minimum;

    const normalSpeed =
      ball.vx * nx + ball.vy * ny;

    if (normalSpeed < 0) {
      ball.vx -=
        (1 + restitution) * normalSpeed * nx;
      ball.vy -=
        (1 + restitution) * normalSpeed * ny;

      if (extraFriction !== 0) {
        const tangentX = -ny;
        const tangentY = nx;
        const tangentSpeed =
          ball.vx * tangentX + ball.vy * tangentY;
        const corrected =
          tangentSpeed * (1 - extraFriction);

        ball.vx -= tangentX * (tangentSpeed - corrected);
        ball.vy -= tangentY * (tangentSpeed - corrected);
      }
    }

    return true;
  }

  function resolveTableBounds() {
    if (ball.x < 73 + ball.radius) {
      ball.x = 73 + ball.radius;
      ball.vx = Math.abs(ball.vx) * 0.78;
    }

    if (ball.x > 647 - ball.radius && ball.y < 790) {
      ball.x = 647 - ball.radius;
      ball.vx = -Math.max(
        220,
        Math.abs(ball.vx) * 0.78
      );
    }

    if (
      ball.y < 86 + ball.radius &&
      ball.x <= 639 &&
      ball.vy < 0
    ) {
      ball.y = 86 + ball.radius;
      ball.vy = Math.abs(ball.vy) * 0.78;
    }

    if (ball.x > 649 && ball.y < 200) {
      ball.x = 649;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }

    if (ball.x < ball.radius) {
      ball.x = ball.radius;
      ball.vx = Math.abs(ball.vx);
    }

    if (ball.x > width - ball.radius) {
      ball.x = width - ball.radius;
      ball.vx = -Math.abs(ball.vx);
    }
  }

  function update(dt) {
    elapsed += dt;
    lights = Math.max(0, lights - dt);
    shake = Math.max(0, shake - dt * 25);

    bumpers.forEach((bumper) => {
      bumper.cooldown = Math.max(0, bumper.cooldown - dt);
    });

    targets.forEach((target) => {
      target.cooldown = Math.max(0, target.cooldown - dt);
    });

    flippers.forEach((flipper) => {
      flipper.active =
        flipper.side === "left" ? keys.left : keys.right;

      const target = flipper.active
        ? flipper.activeAngle
        : (flipper.side === "left" ? -0.18 : Math.PI + 0.18);

      flipper.angle +=
        (target - flipper.angle) *
        Math.min(1, dt * 30);
    });

    if (running && ballLaunched) {
      const substeps = 4;
      const step = dt / substeps;

      for (let i = 0; i < substeps; i++) {
        if (laneLaunchActive) {
          if (!laneExitStarted) {
            ball.x = 680;
            ball.vx = 0;
            ball.y -= 1250 * step;

            if (ball.y <= 72) {
              ball.y = 72;
              laneExitStarted = true;
            }
          } else {
            ball.x -= 420 * step;
            ball.y = 72;

            if (ball.x <= 635) {
              ball.x = 635;
              laneLaunchActive = false;
              ball.vx = -180;
              ball.vy = 120;
            }
          }

          continue;
        }

        ball.vy += 660 * step;
        ball.x += ball.vx * step;
        ball.y += ball.vy * step;
        ball.vx *= Math.pow(0.999, step * 60);

        resolveTableBounds();

        bumpers.forEach(resolveBumper);

        collideSegment(75, 655, 170, 735);
        collideSegment(645, 655, 550, 735);
        collideSegment(168, 735, 228, 790);
        collideSegment(552, 735, 492, 790);

        flippers.forEach((flipper) => {
          const endX =
            flipper.x +
            Math.cos(flipper.angle) * flipper.length;
          const endY =
            flipper.y +
            Math.sin(flipper.angle) * flipper.length;

          const hit = collideSegment(
            flipper.x,
            flipper.y,
            endX,
            endY,
            flipper.active ? 1.08 : 0.82,
            flipper.active ? 0.08 : 0.02
          );

          if (hit && flipper.active) {
            ball.vy -= 430;
            ball.vx +=
              flipper.side === "left" ? 165 : -165;
            updateScore(10);
          }
        });

        resolveTargets();
        resolveJackpot();
      }

      if (ball.y > height + ball.radius && running) {
        loseBall();
      }

      if (running) {
        ball.trail.push({ x: ball.x, y: ball.y });

        if (ball.trail.length > 8) {
          ball.trail.shift();
        }
      }
    } else if (running && !ballLaunched) {
      ball.y = 858 + Math.sin(elapsed * 3) * 2;
      ball.x = 680;
    }

    particles = particles.filter((particle) => {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 230 * dt;
      return particle.life > 0;
    });

    popups = popups.filter((popup) => {
      popup.life -= dt;
      popup.y -= 28 * dt;
      return popup.life > 0;
    });
  }

  function draw() {
    ctx.save();

    if (shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * shake,
        (Math.random() - 0.5) * shake
      );
    }

    ctx.clearRect(0, 0, width, height);
    drawTable();
    drawBumpers();
    drawTargets();
    drawJackpot();
    drawRails();
    drawFlippers();
    drawParticles();
    drawBall();
    drawPopups();
    ctx.restore();
  }

  function drawTable() {
    const background =
      ctx.createLinearGradient(0, 80, 0, 1000);

    background.addColorStop(0, "#1c1441");
    background.addColorStop(0.52, "#241442");
    background.addColorStop(1, "#10142d");

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(72, 85);
    ctx.lineTo(647, 85);
    ctx.lineTo(647, 652);
    ctx.lineTo(556, 728);
    ctx.lineTo(501, 786);
    ctx.lineTo(219, 786);
    ctx.lineTo(164, 728);
    ctx.lineTo(72, 652);
    ctx.closePath();
    ctx.clip();

    ctx.strokeStyle = "rgba(133,97,193,.12)";
    ctx.lineWidth = 1;

    for (let x = 95; x < 640; x += 35) {
      ctx.beginPath();
      ctx.moveTo(x, 90);
      ctx.lineTo(x, 780);
      ctx.stroke();
    }

    for (let y = 110; y < 790; y += 35) {
      ctx.beginPath();
      ctx.moveTo(70, y);
      ctx.lineTo(650, y);
      ctx.stroke();
    }

    const glow =
      ctx.createRadialGradient(360, 410, 20, 360, 410, 360);

    glow.addColorStop(0, "rgba(112,39,149,.25)");
    glow.addColorStop(1, "rgba(26,13,54,0)");

    ctx.fillStyle = glow;
    ctx.fillRect(70, 85, 580, 710);

    drawText("MIDNIGHT", 360, 170, 27, "rgba(255,79,184,.88)", "700");
    drawText("★  BONUS ZONE  ★", 360, 205, 11, "rgba(81,246,237,.72)", "500");
    drawText("100", 360, 372, 14, "rgba(255,255,255,.45)", "500");
    drawText("250", 360, 522, 14, "rgba(255,255,255,.45)", "500");
    drawText("500", 360, 606, 13, "rgba(255,210,107,.7)", "500");
    ctx.restore();

    drawShooterLane();

    ctx.strokeStyle = "#b765d9";
    ctx.lineWidth = 4;
    ctx.shadowColor = "#e94bdb";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(69, 84);
    ctx.lineTo(651, 84);
    ctx.lineTo(651, 640);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,125,225,.5)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(77, 95);
    ctx.lineTo(77, 640);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(643, 95);
    ctx.lineTo(643, 640);
    ctx.stroke();

    drawLaneLight(151, 92, "50");
    drawLaneLight(570, 92, "50");
    drawText(
      "★  EXTRA BALL AT 10,000  ★",
      360,
      750,
      10,
      "rgba(255,210,107,.78)",
      "500"
    );
    drawText(
      "NEON  •  ARCADE  •  NIGHT",
      360,
      959,
      10,
      "rgba(81,246,237,.6)",
      "500"
    );
  }

  function drawShooterLane() {
    const lane = ctx.createLinearGradient(655, 0, 705, 0);

    lane.addColorStop(0, "rgba(8,8,25,.7)");
    lane.addColorStop(0.5, "rgba(46,28,73,.8)");
    lane.addColorStop(1, "rgba(12,8,29,.8)");

    ctx.fillStyle = lane;
    ctx.fillRect(654, 85, 56, 795);

    ctx.strokeStyle = "rgba(81,246,237,.55)";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#51f6ed";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(655, 85);
    ctx.lineTo(655, 875);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,79,184,.4)";
    ctx.beginPath();
    ctx.moveTo(703, 85);
    ctx.lineTo(703, 875);
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const y = 165 + i * 120;
      const on = Math.sin(elapsed * 2 + i * 1.3) > -0.2;

      ctx.fillStyle = on
        ? "rgba(81,246,237,.75)"
        : "rgba(81,246,237,.14)";
      ctx.shadowColor = "#51f6ed";
      ctx.shadowBlur = on ? 10 : 0;

      ctx.beginPath();
      ctx.arc(680, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
    ctx.save();
    ctx.translate(680, 530);
    ctx.rotate(-Math.PI / 2);
    drawText(
      "SHOOTER LANE",
      0,
      0,
      9,
      "rgba(197,177,225,.6)",
      "500"
    );
    ctx.restore();

    drawText(
      "500",
      680,
      815,
      11,
      "rgba(255,210,107,.7)",
      "500"
    );
  }

  function drawLaneLight(x, y, label) {
    const active =
      Math.sin(elapsed * 3 + x) > -0.15 || lights > 0;

    ctx.fillStyle = active ? "#ff4fb8" : "#593767";
    ctx.shadowColor = "#ff4fb8";
    ctx.shadowBlur = active ? 12 : 0;

    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    drawText(
      label,
      x,
      y + 23,
      10,
      "rgba(255,255,255,.62)",
      "500"
    );
  }

  function drawBumpers() {
    bumpers.forEach((bumper, index) => {
      const pulse =
        0.9 +
        Math.max(0, Math.sin(elapsed * 3 + index * 2)) * 0.1;
      const radius = bumper.radius * pulse;

      const gradient =
        ctx.createRadialGradient(
          bumper.x - 12,
          bumper.y - 15,
          2,
          bumper.x,
          bumper.y,
          radius
        );

      gradient.addColorStop(0, "#fff5ff");
      gradient.addColorStop(0.14, bumper.color);
      gradient.addColorStop(0.57, `${bumper.color}aa`);
      gradient.addColorStop(1, "#201438");

      ctx.shadowColor = bumper.color;
      ctx.shadowBlur = 20;
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = bumper.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, radius - 5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255,255,255,.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, radius - 11, -0.8, 1.5);
      ctx.stroke();

      drawText(
        index === 2 ? "250" : "100",
        bumper.x,
        bumper.y + 5,
        12,
        "#fff",
        "700"
      );
    });
  }

  function drawTargets() {
    targets.forEach((target) => {
      if (!target.active) return;

      ctx.shadowColor = "#51f6ed";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "#51f6ed";

      ctx.fillRect(
        target.x - target.width / 2,
        target.y - target.height / 2,
        target.width,
        target.height
      );

      ctx.shadowBlur = 0;
    });
  }

  function drawJackpot() {
    if (!jackpot.active) return;

    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 25;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(
      jackpot.x,
      jackpot.y,
      jackpot.radius,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.shadowBlur = 0;

    drawText(
      "★",
      jackpot.x,
      jackpot.y,
      14,
      "#201438",
      "700"
    );
  }

  function drawRails() {
    const rails = [
      [75, 655, 170, 735],
      [645, 655, 550, 735],
      [168, 735, 228, 790],
      [552, 735, 492, 790]
    ];

    rails.forEach(([ax, ay, bx, by], i) => {
      ctx.strokeStyle =
        i < 4
          ? "rgba(255,79,184,.86)"
          : "rgba(81,246,237,.62)";
      ctx.lineWidth = i < 4 ? 9 : 6;
      ctx.lineCap = "round";
      ctx.shadowColor =
        i < 4 ? "#ff4fb8" : "#51f6ed";
      ctx.shadowBlur = 13;

      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    });

    ctx.shadowBlur = 0;
    ctx.lineCap = "butt";
    ctx.strokeStyle = "rgba(255,210,107,.75)";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.moveTo(278, 883);
    ctx.lineTo(360, 906);
    ctx.lineTo(442, 883);
    ctx.stroke();

    drawText(
      "DRAIN",
      360,
      937,
      9,
      "rgba(255,79,184,.7)",
      "500"
    );

    [170, 550].forEach((x) => {
      ctx.fillStyle = "#ffd166";
      ctx.shadowColor = "#ffd166";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x, 675, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });
  }

  function drawFlippers() {
    flippers.forEach((flipper) => {
      const endX =
        flipper.x +
        Math.cos(flipper.angle) * flipper.length;
      const endY =
        flipper.y +
        Math.sin(flipper.angle) * flipper.length;

      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(7,5,21,.85)";
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(flipper.x, flipper.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.strokeStyle = flipper.active ? "#fff0a0" : "#ffd166";
      ctx.shadowColor =
        flipper.active ? "#fff4b0" : "#ffad4f";
      ctx.shadowBlur = flipper.active ? 23 : 15;
      ctx.lineWidth = 18;

      ctx.beginPath();
      ctx.moveTo(flipper.x, flipper.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff1bd";
      ctx.beginPath();
      ctx.arc(flipper.x, flipper.y, 13, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.lineCap = "butt";
  }

  function drawBall() {
    ball.trail.forEach((point, index) => {
      ctx.globalAlpha =
        (index / ball.trail.length) * 0.24;
      ctx.fillStyle = "#a9ffff";
      ctx.beginPath();
      ctx.arc(
        point.x,
        point.y,
        ball.radius * (index / ball.trail.length),
        0,
        Math.PI * 2
      );
      ctx.fill();
    });

    ctx.globalAlpha = 1;

    const gradient =
      ctx.createRadialGradient(
        ball.x - 4,
        ball.y - 5,
        1,
        ball.x,
        ball.y,
        ball.radius
      );

    gradient.addColorStop(0, "#fff");
    gradient.addColorStop(0.38, "#e5ffff");
    gradient.addColorStop(1, "#75c9e8");

    ctx.fillStyle = gradient;
    ctx.shadowColor = "#a7ffff";
    ctx.shadowBlur = 17;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.8)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius - 1, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawParticles() {
    particles.forEach((particle) => {
      ctx.globalAlpha =
        Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.shadowColor = particle.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(
        particle.x,
        particle.y,
        particle.size,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function drawPopups() {
    popups.forEach((popup) => {
      ctx.globalAlpha = Math.min(1, popup.life * 2);
      drawText(
        popup.text,
        popup.x,
        popup.y,
        16,
        "#fff3a0",
        "700"
      );
    });

    ctx.globalAlpha = 1;
  }

  function drawText(text, x, y, size, color, weight) {
    ctx.fillStyle = color;
    ctx.font =
      `${weight} ${size}px "Space Grotesk", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y);
  }

  function frame(timestamp) {
    const dt = lastFrame
      ? Math.min((timestamp - lastFrame) / 1000, 0.04)
      : 0;

    lastFrame = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function setFlipper(side, active) {
    keys[side] = active;
  }

  function bindHoldButton(element, side) {
    element.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      element.setPointerCapture(event.pointerId);
      element.classList.add("pressed");
      setFlipper(side, true);
    });

    const release = () => {
      element.classList.remove("pressed");
      setFlipper(side, false);
    };

    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("lostpointercapture", release);
  }

  playButton.addEventListener("click", () => {
    if (!running || gameOver) {
      startGame();
    }

    message.classList.add("hidden");

    if (!ballLaunched) {
      launchBall();
    }
  });

  launchButton.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    launchBall();
  });

  launchButton.addEventListener("click", launchBall);

  bindHoldButton(
    document.querySelector("#left-flipper"),
    "left"
  );

  bindHoldButton(
    document.querySelector("#right-flipper"),
    "right"
  );

  document.addEventListener("keydown", (event) => {
    if (
      ["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(event.key)
    ) {
      event.preventDefault();
    }

    if (event.repeat) return;

    if (
      event.key === "ArrowLeft" ||
      event.key.toLowerCase() === "a"
    ) {
      setFlipper("left", true);
    }

    if (
      event.key === "ArrowRight" ||
      event.key.toLowerCase() === "d"
    ) {
      setFlipper("right", true);
    }

    if (event.code === "Space") {
      if (!running || gameOver) {
        startGame();
      }

      launchBall();
      message.classList.add("hidden");
    }
  });

  document.addEventListener("keyup", (event) => {
    if (
      event.key === "ArrowLeft" ||
      event.key.toLowerCase() === "a"
    ) {
      setFlipper("left", false);
    }

    if (
      event.key === "ArrowRight" ||
      event.key.toLoweredCase() === "d"
    ) {
      setFlipper("right", false);
    }
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
  });

  soundButton.addEventListener("click", () => {
    soundOn = !soundOn;

    soundButton.setAttribute(
      "aria-pressed",
      String(soundOn)
    );
    soundButton.setAttribute(
      "aria-label",
      soundOn ? "Turn sound off" : "Turn sound on"
    );

    soundButton.querySelector("span").textContent =
      soundOn ? "SOUND ON" : "SOUND OFF";

    if (soundOn) {
      beep(520, 0.08, "sine", 0.035);
    }
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/service-worker.js")
        .catch(() => { });
    });
  }

  requestAnimationFrame(frame);
})();