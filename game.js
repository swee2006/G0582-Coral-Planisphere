(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const LOGICAL_W = 1280;
  const LOGICAL_H = 760;
  const CX = 640;
  const CY = 442;
  const TAU = Math.PI * 2;
  const ALIGN_TOLERANCE = 0.24; // ~13.7 deg

  // =========================================================================
  // PROCEDURAL WEB AUDIO (No external assets required)
  // =========================================================================
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastTickTime = 0;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, dur, type = "sine", gainVal = 0.08, slideTo = null) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    spinTick(speed) {
      const ac = this.ensure();
      if (!ac) return;
      const now = performance.now();
      if (now - this.lastTickTime < 85) return;
      this.lastTickTime = now;
      this.tone(240 + Math.min(200, Math.abs(speed) * 45), 0.035, "triangle", 0.022);
    }

    hop() {
      this.tone(330, 0.14, "sine", 0.08, 620);
    }

    lockStar() {
      this.tone(587.33, 0.16, "triangle", 0.07, 880);
    }

    portalOpen() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        setTimeout(() => this.tone(n, 0.42, "sine", 0.08), idx * 75);
      });
    }

    clash() {
      this.tone(175, 0.24, "sawtooth", 0.11, 70);
      setTimeout(() => this.tone(125, 0.22, "square", 0.08, 55), 50);
    }

    barrierHit() {
      this.tone(110, 0.3, "sawtooth", 0.12, 42);
    }

    stageClear() {
      const notes = [440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((n, i) => {
        setTimeout(() => this.tone(n, 0.5, "triangle", 0.085), i * 90);
      });
    }

    gameOver() {
      const notes = [329.63, 277.18, 220, 146.83];
      notes.forEach((n, i) => {
        setTimeout(() => this.tone(n, 0.35, "sawtooth", 0.075), i * 110);
      });
    }
  }

  const sfx = new SoundFX();

  // =========================================================================
  // LEVEL DEFINITIONS
  // =========================================================================
  const LEVELS = [
    {
      id: 1,
      name: "Stage 1: Luminous Shallows",
      subtitle: "Introductory Two-Node Planisphere — No Active Calcifying Tide Barriers",
      rails: [
        { name: "INNER", radius: 112, maskInner: 74, maskOuter: 146, initAngle: 0.4, apertureLocal: 0 },
        { name: "OUTER", radius: 198, maskInner: 158, maskOuter: 236, initAngle: 2.8, apertureLocal: 0 },
      ],
      nodes: [
        { id: "N1", label: "+1", charge: "+", rail: 0, angle: 2.1 },
        { id: "N2", label: "-1", charge: "-", rail: 1, angle: 5.1 },
      ],
      constellations: [
        {
          name: "The Manta Ray",
          portalName: "Azure Crest Portal",
          starAngles: [5.45, 0.72],
          reqRails: { 1: ["+"] },
          reqText: "OUTER RAIL: +",
          color: "#3cf2ff",
        },
        {
          name: "The Nautilus",
          portalName: "Sun-Reef Portal",
          starAngles: [2.25, 3.85],
          reqRails: { 0: ["-"], 1: ["+"] },
          reqText: "INNER: -   |   OUTER: +",
          color: "#ffd166",
        },
      ],
      hasBarriers: false,
      maxBarriers: 0,
      barrierInterval: 999,
    },
    {
      id: 2,
      name: "Stage 2: Abyssal Tide Shelf",
      subtitle: "Multi-Node Network — Keep Identical Charges Off Same Rail & Dodge Tide Barriers",
      rails: [
        { name: "INNER", radius: 92, maskInner: 58, maskOuter: 122, initAngle: 1.9, apertureLocal: 0 },
        { name: "MIDDLE", radius: 162, maskInner: 128, maskOuter: 194, initAngle: 4.1, apertureLocal: 0 },
        { name: "OUTER", radius: 232, maskInner: 200, maskOuter: 262, initAngle: 0.3, apertureLocal: 0 },
      ],
      nodes: [
        { id: "N1", label: "+1", charge: "+", rail: 0, angle: 0.9 },
        { id: "N2", label: "+2", charge: "+", rail: 2, angle: 3.9 },
        { id: "N3", label: "-1", charge: "-", rail: 1, angle: 2.4 },
        { id: "N4", label: "-2", charge: "-", rail: 2, angle: 5.4 },
      ],
      constellations: [
        {
          name: "The Sea Crown",
          portalName: "Crown Sky Portal",
          starAngles: [5.05, 0.0, 1.02],
          reqRails: { 0: ["-"], 1: ["+"] },
          reqText: "INNER: -   |   MID: +",
          color: "#4bf7d4",
        },
        {
          name: "The Tide Trident",
          portalName: "Trident Sky Portal",
          starAngles: [1.52, 2.55, 3.62],
          reqRails: { 0: ["+"], 1: ["-"], 2: ["+"] },
          reqText: "INNER: +   |   MID: -   |   OUTER: +",
          color: "#69b7ff",
        },
        {
          name: "Abyssal Leviathan",
          portalName: "Zenith Sky Portal",
          starAngles: [3.75, 4.71, 5.72],
          reqRails: { 0: ["-"], 1: ["+"], 2: ["+", "-"] },
          reqText: "INNER: -   |   MID: +   |   OUTER: ±",
          color: "#ffd166",
        },
      ],
      hasBarriers: true,
      maxBarriers: 2,
      barrierInterval: 4.0,
    },
  ];

  // =========================================================================
  // MATH HELPERS
  // =========================================================================
  function normAngle(a) {
    let r = a % TAU;
    if (r < 0) r += TAU;
    return r;
  }

  function angleDiff(a, b) {
    let d = normAngle(a) - normAngle(b);
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }

  function absAngleDiff(a, b) {
    return Math.abs(angleDiff(a, b));
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function pointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  // =========================================================================
  // GAME STATE
  // =========================================================================
  const state = {
    screen: "title", // "title" | "playing" | "paused" | "stage_clear" | "victory" | "gameover"
    levelIndex: 0,
    time: 0,
    stageTime: 0,
    score: 0,
    totalScore: 0,
    integrity: 3,
    maxIntegrity: 3,
    activeWheel: 0,
    selectedNode: 0,
    activeConstellationIdx: 0,
    wheels: [],
    nodes: [],
    constellations: [],
    portals: [],
    barriers: [],
    barrierTimer: 2.0,
    particles: [],
    arcs: [],
    floaters: [],
    shake: 0,
    failReason: "",
    clashFlashRail: -1,
    clashFlashTimer: 0,
    keys: new Set(),
    pointer: {
      x: 0,
      y: 0,
      down: false,
      mode: null, // "spin" | "dragNode"
      wheelIdx: -1,
      nodeIdx: -1,
      startX: 0,
      startY: 0,
      lastAngle: 0,
      moved: false,
      hoverRail: -1,
      hoverNode: -1,
    },
    uiButtons: [],
    ambient: {
      plankton: [],
      corals: [],
      caustics: [],
    },
  };

  function initAmbient() {
    state.ambient.plankton = [];
    for (let i = 0; i < 65; i++) {
      state.ambient.plankton.push({
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H,
        r: 1 + Math.random() * 2.4,
        vy: -8 - Math.random() * 14,
        vx: (Math.random() - 0.5) * 10,
        phase: Math.random() * TAU,
        hue: Math.random() < 0.65 ? "cyan" : Math.random() < 0.5 ? "teal" : "coral",
      });
    }

    state.ambient.corals = [];
    const coralPositions = [
      38, 86, 136, 194, 250, 322, 956, 1020, 1085, 1142, 1196, 1244,
    ];
    coralPositions.forEach((x, idx) => {
      state.ambient.corals.push({
        x,
        h: 55 + ((idx * 37) % 75),
        w: 16 + ((idx * 13) % 18),
        phase: idx * 0.9,
        color: idx % 3 === 0 ? "#125b6e" : idx % 3 === 1 ? "#1b4469" : "#2d2a5c",
        glow: idx % 2 === 0 ? "rgba(0, 238, 255, 0.38)" : "rgba(255, 126, 107, 0.34)",
      });
    });

    state.ambient.caustics = [];
    for (let i = 0; i < 7; i++) {
      state.ambient.caustics.push({
        x: 160 + i * 160,
        w: 60 + (i % 3) * 35,
        phase: i * 1.1,
      });
    }
  }

  function loadLevel(idx, keepTotalScore = false) {
    const def = LEVELS[idx];
    state.levelIndex = idx;
    state.stageTime = 0;
    if (!keepTotalScore) {
      state.totalScore = 0;
    }
    state.score = 0;
    state.integrity = state.maxIntegrity;
    state.activeWheel = 0;
    state.selectedNode = 0;
    state.activeConstellationIdx = 0;
    state.barriers = [];
    state.barrierTimer = 1.8;
    state.particles = [];
    state.arcs = [];
    state.floaters = [];
    state.shake = 0;
    state.failReason = "";
    state.clashFlashRail = -1;
    state.clashFlashTimer = 0;

    state.wheels = def.rails.map((r, i) => ({
      index: i,
      name: r.name,
      radius: r.radius,
      maskInner: r.maskInner,
      maskOuter: r.maskOuter,
      angle: r.initAngle,
      angularVel: 0,
      apertureLocal: r.apertureLocal,
      alignedNow: false,
    }));

    state.nodes = def.nodes.map((n, i) => ({
      index: i,
      id: n.id,
      label: n.label,
      charge: n.charge,
      rail: n.rail,
      angle: n.angle,
      visualRadius: def.rails[n.rail].radius,
      hopFromRadius: def.rails[n.rail].radius,
      hopProgress: 1,
      reboundTimer: 0,
      reboundTargetR: def.rails[n.rail].radius,
      invulnTimer: 0,
      pulse: Math.random() * TAU,
    }));

    state.constellations = def.constellations.map((c, i) => ({
      ...c,
      index: i,
      chargeProgress: 0,
      revealed: false,
      starAligned: c.starAngles.map(() => false),
      railsSatisfied: false,
    }));

    const portalSpan = def.constellations.length === 2 ? 220 : 185;
    const startX = CX - ((def.constellations.length - 1) * portalSpan) / 2;
    state.portals = def.constellations.map((c, i) => ({
      x: startX + i * portalSpan,
      y: 78,
      name: c.portalName,
      color: c.color,
      charge: 0,
      open: false,
      openAnim: 0,
    }));

    state.screen = "playing";
  }

  // =========================================================================
  // GAMEPLAY LOGIC: RAILS, NODES, BARRIERS, CONSTELLATIONS
  // =========================================================================
  function getRailCharges(railIdx, excludeNodeIdx = -1) {
    const charges = [];
    for (let i = 0; i < state.nodes.length; i++) {
      if (i === excludeNodeIdx) continue;
      if (state.nodes[i].rail === railIdx) {
        charges.push(state.nodes[i].charge);
      }
    }
    return charges;
  }

  function railHasCharge(railIdx, charge, excludeNodeIdx = -1) {
    return getRailCharges(railIdx, excludeNodeIdx).includes(charge);
  }

  function addFloater(x, y, text, color = "#ffffff") {
    state.floaters.push({ x, y, text, color, life: 1.35, maxLife: 1.35 });
  }

  function spawnParticles(x, y, color, count = 16, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const s = (0.3 + Math.random() * 0.7) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: 2 + Math.random() * 3.2,
        color,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
      });
    }
  }

  function getNodeXY(node) {
    const r =
      node.reboundTimer > 0
        ? lerp(node.visualRadius, node.reboundTargetR, Math.sin((node.reboundTimer / 0.22) * Math.PI))
        : node.visualRadius;
    return {
      x: CX + Math.cos(node.angle) * r,
      y: CY + Math.sin(node.angle) * r,
      r,
    };
  }

  function triggerDamage(reason, x, y, color) {
    state.integrity = Math.max(0, state.integrity - 1);
    state.shake = 16;
    spawnParticles(x, y, color, 26, 210);
    if (state.integrity <= 0) {
      state.failReason = reason;
      state.screen = "gameover";
      sfx.gameOver();
    }
  }

  function attemptHopNode(nodeIdx, targetRail) {
    if (state.screen !== "playing") return;
    if (targetRail < 0 || targetRail >= state.wheels.length) return;
    const node = state.nodes[nodeIdx];
    if (!node || targetRail === node.rail) return;

    const currentPos = getNodeXY(node);
    // Check identical charge on target rail!
    const clashingPeer = state.nodes.find(
      (other, idx) => idx !== nodeIdx && other.rail === targetRail && other.charge === node.charge
    );

    if (clashingPeer) {
      const peerPos = getNodeXY(clashingPeer);
      state.arcs.push({
        x1: currentPos.x,
        y1: currentPos.y,
        x2: peerPos.x,
        y2: peerPos.y,
        life: 0.42,
        color: node.charge === "+" ? "#4efcff" : "#ff6b6b",
      });
      node.reboundTimer = 0.22;
      node.reboundTargetR = lerp(node.visualRadius, state.wheels[targetRail].radius, 0.52);
      state.clashFlashRail = targetRail;
      state.clashFlashTimer = 0.7;
      sfx.clash();
      addFloater(currentPos.x, currentPos.y - 24, "POLARITY CLASH! -1", "#ff5e7e");
      triggerDamage(
        `Two identically charged (${node.charge}) nodes touched the ${state.wheels[targetRail].name} Rail!`,
        currentPos.x,
        currentPos.y,
        "#ff5e7e"
      );
      return;
    }

    // Legal hop!
    node.hopFromRadius = node.visualRadius;
    node.rail = targetRail;
    node.hopProgress = 0;
    state.activeWheel = targetRail;
    sfx.hop();
    spawnParticles(
      currentPos.x,
      currentPos.y,
      node.charge === "+" ? "#3cf2ff" : "#ff8c5a",
      10,
      90
    );
  }

  function smartHopNode(nodeIdx) {
    const node = state.nodes[nodeIdx];
    if (!node) return;
    if (state.wheels.length === 2) {
      attemptHopNode(nodeIdx, node.rail === 0 ? 1 : 0);
      return;
    }
    // 3 rails: prefer adjacent rail without identical charge; fallback to next adjacent
    const candidates = node.rail === 0 ? [1] : node.rail === 2 ? [1] : [0, 2];
    const safe = candidates.find((r) => !railHasCharge(r, node.charge, nodeIdx));
    attemptHopNode(nodeIdx, safe !== undefined ? safe : candidates[0]);
  }

  function spawnBarrier() {
    const def = LEVELS[state.levelIndex];
    if (!def.hasBarriers) return;
    if (state.barriers.length >= def.maxBarriers) return;

    const progressFactor = state.activeConstellationIdx / state.constellations.length;
    const isScythe = state.barriers.length === 0 ? Math.random() < 0.58 : state.barriers[0].type === "wedge";

    if (isScythe) {
      // Choose a rail not already blocked by another scythe
      const usedSingleRails = new Set(
        state.barriers.filter((b) => b.type === "scythe").map((b) => b.rails[0])
      );
      const avail = [0, 1, 2].filter((r) => !usedSingleRails.has(r));
      const rail = avail.length > 0 ? avail[Math.floor(Math.random() * avail.length)] : 2;
      // Pick spawn angle away from nodes on that rail
      let angle = Math.random() * TAU;
      for (let tries = 0; tries < 8; tries++) {
        const test = Math.random() * TAU;
        const tooClose = state.nodes.some(
          (n) => n.rail === rail && absAngleDiff(n.angle, test) < 0.72
        );
        if (!tooClose) {
          angle = test;
          break;
        }
      }
      const dir = Math.random() < 0.5 ? 1 : -1;
      state.barriers.push({
        type: "scythe",
        rails: [rail],
        angle,
        arcHalf: 0.4,
        phase: "telegraph",
        timer: 1.75 - progressFactor * 0.2,
        maxTelegraph: 1.75 - progressFactor * 0.2,
        activeDur: 3.2,
        speed: dir * (0.58 + progressFactor * 0.22),
      });
    } else {
      // Wedge across 2 adjacent rails, leaving 1 rail completely open
      const railPair = Math.random() < 0.5 ? [0, 1] : [1, 2];
      const angle = Math.random() * TAU;
      state.barriers.push({
        type: "wedge",
        rails: railPair,
        angle,
        arcHalf: 0.44,
        phase: "telegraph",
        timer: 2.0 - progressFactor * 0.2,
        maxTelegraph: 2.0 - progressFactor * 0.2,
        activeDur: 2.4,
        speed: 0,
      });
    }
  }

  function updateBarriers(dt) {
    const def = LEVELS[state.levelIndex];
    if (!def.hasBarriers) return;

    state.barrierTimer -= dt;
    if (state.barrierTimer <= 0) {
      spawnBarrier();
      const pace = 3.8 - state.activeConstellationIdx * 0.55;
      state.barrierTimer = Math.max(2.3, pace);
    }

    for (let i = state.barriers.length - 1; i >= 0; i--) {
      const b = state.barriers[i];
      b.timer -= dt;
      if (b.phase === "telegraph") {
        if (b.timer <= 0) {
          b.phase = "active";
          b.timer = b.activeDur;
        }
      } else if (b.phase === "active") {
        b.angle = normAngle(b.angle + b.speed * dt);
        // Sprite collision against all nodes
        for (let nIdx = 0; nIdx < state.nodes.length; nIdx++) {
          const node = state.nodes[nIdx];
          if (node.invulnTimer > 0) continue;
          const pos = getNodeXY(node);
          const hitsRail = b.rails.some(
            (rIdx) => Math.abs(pos.r - state.wheels[rIdx].radius) < 24
          );
          if (!hitsRail) continue;

          // Node radius ~15px converted to angle at radius pos.r
          const nodeAngularPad = 15 / Math.max(60, pos.r);
          if (absAngleDiff(node.angle, b.angle) <= b.arcHalf + nodeAngularPad) {
            node.invulnTimer = 1.45;
            sfx.barrierHit();
            addFloater(pos.x, pos.y - 26, "CALCIFIED! -1", "#f4f6ff");
            triggerDamage(
              "A Calcifying Tide Barrier struck an exposed node!",
              pos.x,
              pos.y,
              "#e8f1ff"
            );
            if (state.screen !== "playing") return;
          }
        }
        if (b.timer <= 0) {
          state.barriers.splice(i, 1);
        }
      }
    }
  }

  function checkConstellationProgress(dt) {
    const c = state.constellations[state.activeConstellationIdx];
    if (!c || c.revealed) return;

    // 1. Check each wheel aperture alignment to constellation star angle
    let allStarsAligned = true;
    for (let wIdx = 0; wIdx < state.wheels.length; wIdx++) {
      const w = state.wheels[wIdx];
      const apertureWorld = normAngle(w.angle + w.apertureLocal);
      const targetAngle = c.starAngles[wIdx];
      const diff = absAngleDiff(apertureWorld, targetAngle);
      const aligned = diff <= ALIGN_TOLERANCE;
      if (aligned && !c.starAligned[wIdx]) {
        sfx.lockStar();
        const sx = CX + Math.cos(targetAngle) * w.radius;
        const sy = CY + Math.sin(targetAngle) * w.radius;
        spawnParticles(sx, sy, c.color, 12, 110);
      }
      c.starAligned[wIdx] = aligned;
      w.alignedNow = aligned;
      if (!aligned) allStarsAligned = false;
    }

    // 2. Check required rail polarity conditions
    let railsSatisfied = true;
    for (const [railKey, reqList] of Object.entries(c.reqRails)) {
      const rIdx = Number(railKey);
      const present = getRailCharges(rIdx);
      for (const reqCharge of reqList) {
        if (!present.includes(reqCharge)) {
          railsSatisfied = false;
          break;
        }
      }
      if (!railsSatisfied) break;
    }
    c.railsSatisfied = railsSatisfied;

    // 3. Charge Sky Portal!
    const portal = state.portals[state.activeConstellationIdx];
    if (allStarsAligned && railsSatisfied) {
      c.chargeProgress = clamp(c.chargeProgress + dt * 1.15, 0, 1);
      portal.charge = c.chargeProgress;

      // Stream celestial motes toward portal
      if (Math.random() < 0.55) {
        const starIdx = Math.floor(Math.random() * state.wheels.length);
        const w = state.wheels[starIdx];
        const a = c.starAngles[starIdx];
        const sx = CX + Math.cos(a) * w.radius;
        const sy = CY + Math.sin(a) * w.radius;
        state.particles.push({
          x: sx,
          y: sy,
          vx: (portal.x - sx) * 2.1 + (Math.random() - 0.5) * 30,
          vy: (portal.y - sy) * 2.1 + (Math.random() - 0.5) * 30,
          r: 2.5 + Math.random() * 2,
          color: c.color,
          life: 0.45,
          maxLife: 0.45,
        });
      }

      if (c.chargeProgress >= 1) {
        c.revealed = true;
        portal.open = true;
        portal.charge = 1;
        const bonus = 500 + state.integrity * 100;
        state.score += bonus;
        state.totalScore += bonus;
        sfx.portalOpen();
        spawnParticles(portal.x, portal.y, c.color, 36, 220);
        addFloater(portal.x, portal.y + 42, `PORTAL OPEN! +${bonus}`, c.color);

        // Advance to next constellation or finish stage
        if (state.activeConstellationIdx < state.constellations.length - 1) {
          state.activeConstellationIdx += 1;
        } else {
          // Stage complete!
          const pristineBonus = state.integrity === state.maxIntegrity ? 400 : 0;
          state.score += pristineBonus;
          state.totalScore += pristineBonus;
          sfx.stageClear();
          if (state.levelIndex < LEVELS.length - 1) {
            state.screen = "stage_clear";
          } else {
            state.screen = "victory";
          }
        }
      }
    } else {
      c.chargeProgress = clamp(c.chargeProgress - dt * 0.4, 0, 1);
      portal.charge = c.chargeProgress;
    }
  }

  function spinWheel(wheelIdx, deltaAngle) {
    const w = state.wheels[wheelIdx];
    if (!w) return;
    w.angle = normAngle(w.angle + deltaAngle);
    for (let i = 0; i < state.nodes.length; i++) {
      if (state.nodes[i].rail === wheelIdx) {
        state.nodes[i].angle = normAngle(state.nodes[i].angle + deltaAngle);
      }
    }
  }

  // =========================================================================
  // UPDATE LOOP
  // =========================================================================
  function update(dt) {
    state.time += dt;

    // Ambient plankton always animates
    for (const p of state.ambient.plankton) {
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(state.time * 1.4 + p.phase) * 8) * dt;
      if (p.y < -10) {
        p.y = LOGICAL_H + 10;
        p.x = Math.random() * LOGICAL_W;
      }
      if (p.x < -10) p.x = LOGICAL_W + 10;
      if (p.x > LOGICAL_W + 10) p.x = -10;
    }

    if (state.screen !== "playing") {
      // Animate open portals on victory/stage clear too
      for (const p of state.portals) {
        if (p.open && p.openAnim < 1) {
          p.openAnim = Math.min(1, p.openAnim + dt * 2.2);
        }
      }
      return;
    }

    state.stageTime += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 36);
    if (state.clashFlashTimer > 0) state.clashFlashTimer = Math.max(0, state.clashFlashTimer - dt);

    // Keyboard wheel spinning
    let spinDir = 0;
    if (state.keys.has("KeyA") || state.keys.has("ArrowLeft")) spinDir -= 1;
    if (state.keys.has("KeyD") || state.keys.has("ArrowRight")) spinDir += 1;
    if (spinDir !== 0) {
      const spinSpeed = 2.05;
      spinWheel(state.activeWheel, spinDir * spinSpeed * dt);
      sfx.spinTick(spinDir * spinSpeed);
    }

    // Update nodes smooth hop & invulnerability
    for (const n of state.nodes) {
      n.pulse += dt * 4;
      if (n.invulnTimer > 0) n.invulnTimer = Math.max(0, n.invulnTimer - dt);
      if (n.reboundTimer > 0) n.reboundTimer = Math.max(0, n.reboundTimer - dt);
      if (n.hopProgress < 1) {
        n.hopProgress = Math.min(1, n.hopProgress + dt * 8.5);
        const targetR = state.wheels[n.rail].radius;
        const ease = 1 - Math.pow(1 - n.hopProgress, 3);
        n.visualRadius = lerp(n.hopFromRadius, targetR, ease);
      } else {
        n.visualRadius = state.wheels[n.rail].radius;
      }
    }

    // Portals open anim
    for (const p of state.portals) {
      if (p.open && p.openAnim < 1) {
        p.openAnim = Math.min(1, p.openAnim + dt * 2.4);
      }
    }

    // Update barriers & collisions
    updateBarriers(dt);
    if (state.screen !== "playing") return;

    // Update constellation alignment & portal charging
    checkConstellationProgress(dt);

    // Particles, arcs, floaters
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.arcs.length - 1; i >= 0; i--) {
      state.arcs[i].life -= dt;
      if (state.arcs[i].life <= 0) state.arcs.splice(i, 1);
    }

    for (let i = state.floaters.length - 1; i >= 0; i--) {
      const f = state.floaters[i];
      f.y -= 28 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
  }

  // =========================================================================
  // RENDERING HELPERS
  // =========================================================================
  function drawRoundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawBackground() {
    // Deep ocean gradient
    const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    bg.addColorStop(0, "#072943");
    bg.addColorStop(0.35, "#05192e");
    bg.addColorStop(1, "#020b15");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Caustic shafts descending from top
    ctx.save();
    for (const c of state.ambient.caustics) {
      const shift = Math.sin(state.time * 0.55 + c.phase) * 28;
      const g = ctx.createLinearGradient(c.x + shift, 0, c.x + shift + 80, LOGICAL_H * 0.85);
      g.addColorStop(0, "rgba(60, 242, 255, 0.06)");
      g.addColorStop(0.5, "rgba(30, 175, 210, 0.025)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(c.x - c.w * 0.5 + shift, 0);
      ctx.lineTo(c.x + c.w * 0.5 + shift, 0);
      ctx.lineTo(c.x + c.w * 1.45 + shift + 60, LOGICAL_H * 0.85);
      ctx.lineTo(c.x - c.w * 0.95 + shift + 60, LOGICAL_H * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Distant reef shelves (layered silhouettes)
    ctx.fillStyle = "#041222";
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_H);
    ctx.lineTo(0, 610);
    ctx.quadraticCurveTo(180, 565, 340, 650);
    ctx.quadraticCurveTo(520, 710, 640, 690);
    ctx.quadraticCurveTo(800, 665, 970, 635);
    ctx.quadraticCurveTo(1140, 560, 1280, 615);
    ctx.lineTo(LOGICAL_W, LOGICAL_H);
    ctx.closePath();
    ctx.fill();

    // Foreground bioluminescent reef shelf rim + swaying coral fronds
    for (const cr of state.ambient.corals) {
      const sway = Math.sin(state.time * 1.6 + cr.phase) * 8;
      ctx.save();
      ctx.strokeStyle = cr.color;
      ctx.lineWidth = cr.w * 0.45;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cr.x, LOGICAL_H);
      ctx.quadraticCurveTo(cr.x + sway * 0.5, LOGICAL_H - cr.h * 0.5, cr.x + sway, LOGICAL_H - cr.h);
      ctx.stroke();

      // Bioluminescent tip bulb
      ctx.fillStyle = cr.glow;
      ctx.beginPath();
      ctx.arc(cr.x + sway, LOGICAL_H - cr.h, 4.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Bioluminescent plankton motes
    for (const p of state.ambient.plankton) {
      const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(state.time * 2.5 + p.phase));
      ctx.fillStyle =
        p.hue === "cyan"
          ? `rgba(72, 244, 255, ${alpha})`
          : p.hue === "teal"
          ? `rgba(88, 255, 198, ${alpha})`
          : `rgba(255, 146, 118, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
  }

  function drawSkyPortals() {
    for (let i = 0; i < state.portals.length; i++) {
      const p = state.portals[i];
      const isActiveTarget = i === state.activeConstellationIdx && state.screen === "playing";
      const radius = 34;

      ctx.save();
      // Sky portal arch halo
      const haloR = p.open ? 56 : isActiveTarget ? 46 : 38;
      const halo = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, haloR);
      halo.addColorStop(0, p.open ? p.color : isActiveTarget ? "rgba(75, 240, 255, 0.28)" : "rgba(50, 120, 160, 0.12)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, haloR, 0, TAU);
      ctx.fill();

      // Portal outer bezel
      ctx.fillStyle = "#06192c";
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.fill();

      ctx.lineWidth = isActiveTarget ? 3 : 2;
      ctx.strokeStyle = p.open ? p.color : isActiveTarget ? "#8cf6ff" : "rgba(130, 190, 220, 0.35)";
      ctx.stroke();

      // Charge arc progress & celestial beam from planisphere
      if (p.charge > 0 && !p.open) {
        ctx.save();
        const beamGrad = ctx.createLinearGradient(CX, CY - 60, p.x, p.y);
        beamGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
        beamGrad.addColorStop(0.5, p.color);
        beamGrad.addColorStop(1, "#ffffff");
        ctx.globalAlpha = 0.22 + p.charge * 0.48;
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 4 + p.charge * 10;
        ctx.beginPath();
        ctx.moveTo(CX, CY - 85);
        ctx.lineTo(p.x, p.y + radius);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(p.x, p.y, radius + 5, -Math.PI / 2, -Math.PI / 2 + p.charge * TAU);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // Open celestial vortex inside portal
      if (p.open) {
        const swirlR = radius * 0.84 * (0.4 + 0.6 * p.openAnim);
        const vortex = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, swirlR);
        vortex.addColorStop(0, "#ffffff");
        vortex.addColorStop(0.45, p.color);
        vortex.addColorStop(1, "rgba(8, 28, 56, 0.2)");
        ctx.fillStyle = vortex;
        ctx.beginPath();
        ctx.arc(p.x, p.y, swirlR, 0, TAU);
        ctx.fill();

        // Swirling starlight arms
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.lineWidth = 1.6;
        for (let arm = 0; arm < 3; arm++) {
          const baseA = state.time * 2.2 + arm * (TAU / 3);
          ctx.beginPath();
          ctx.arc(p.x, p.y, swirlR * 0.55, baseA, baseA + 1.1);
          ctx.stroke();
        }
      } else {
        // Locked/dormant star sigil
        ctx.fillStyle = isActiveTarget ? "rgba(140, 246, 255, 0.65)" : "rgba(120, 170, 200, 0.3)";
        ctx.font = "600 11px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.charge > 0 ? `${Math.round(p.charge * 100)}%` : `P${i + 1}`, p.x, p.y);
      }

      // Portal label
      ctx.fillStyle = p.open ? "#ffffff" : isActiveTarget ? "#9ff9ff" : "rgba(180, 215, 235, 0.6)";
      ctx.font = "600 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.name.toUpperCase(), p.x, p.y + radius + 16);
      ctx.restore();
    }
  }

  function drawPlanisphere() {
    const outerMaxR = state.wheels[state.wheels.length - 1].maskOuter + 24;

    // Planisphere reef pedestal base
    ctx.save();
    const baseGrad = ctx.createRadialGradient(CX, CY, 25, CX, CY, outerMaxR + 18);
    baseGrad.addColorStop(0, "rgba(10, 48, 74, 0.95)");
    baseGrad.addColorStop(0.75, "rgba(6, 25, 45, 0.92)");
    baseGrad.addColorStop(1, "rgba(3, 14, 26, 0.4)");
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(CX, CY, outerMaxR, 0, TAU);
    ctx.fill();

    // Outer degree ticks
    ctx.strokeStyle = "rgba(95, 215, 245, 0.22)";
    for (let deg = 0; deg < 360; deg += 10) {
      const a = (deg * Math.PI) / 180;
      const len = deg % 30 === 0 ? 11 : 5;
      ctx.lineWidth = deg % 30 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * (outerMaxR - len), CY + Math.sin(a) * (outerMaxR - len));
      ctx.lineTo(CX + Math.cos(a) * outerMaxR, CY + Math.sin(a) * outerMaxR);
      ctx.stroke();
    }

    // Radial Atoll Current guide spokes (subtle)
    ctx.strokeStyle = "rgba(60, 210, 240, 0.08)";
    ctx.lineWidth = 1;
    for (let s = 0; s < 8; s++) {
      const a = (s * TAU) / 8;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * 32, CY + Math.sin(a) * 32);
      ctx.lineTo(CX + Math.cos(a) * (outerMaxR - 14), CY + Math.sin(a) * (outerMaxR - 14));
      ctx.stroke();
    }

    // Submerged Reef Bed Stars for Constellations
    drawSubmergedConstellations();

    // Rotating Star-Wheel Masks
    for (let i = 0; i < state.wheels.length; i++) {
      drawStarWheelMask(state.wheels[i], i === state.activeWheel);
    }

    // Concentric Current Rails (drawn crisp on top of mask edge)
    for (let i = 0; i < state.wheels.length; i++) {
      drawCurrentRail(state.wheels[i], i);
    }

    // Calcifying Tide Barriers (Level 2)
    drawBarriers();

    // Charged Nodes
    for (let i = 0; i < state.nodes.length; i++) {
      drawNode(state.nodes[i], i === state.selectedNode);
    }

    // Center Atoll Core Hub
    const corePulse = 0.85 + 0.15 * Math.sin(state.time * 3);
    const coreG = ctx.createRadialGradient(CX, CY, 2, CX, CY, 34);
    coreG.addColorStop(0, "#b8ffff");
    coreG.addColorStop(0.5, "rgba(38, 224, 245, 0.55)");
    coreG.addColorStop(1, "rgba(8, 35, 58, 0)");
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(CX, CY, 34 * corePulse, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#082238";
    ctx.strokeStyle = "#54f2ff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(CX, CY, 22, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#c8ffff";
    ctx.font = "700 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ATOLL", CX, CY);
    ctx.restore();
  }

  function drawSubmergedConstellations() {
    // Draw already-revealed constellations subtly in gold/cyan, and active target clearly
    for (let cIdx = 0; cIdx < state.constellations.length; cIdx++) {
      const c = state.constellations[cIdx];
      const isActive = cIdx === state.activeConstellationIdx;
      if (!isActive && !c.revealed) continue;

      const pts = c.starAngles.map((a, wIdx) => ({
        x: CX + Math.cos(a) * state.wheels[wIdx].radius,
        y: CY + Math.sin(a) * state.wheels[wIdx].radius,
        aligned: c.starAligned[wIdx],
      }));

      ctx.save();
      // Constellation lines
      ctx.beginPath();
      ctx.moveTo(CX, CY);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      if (c.revealed) {
        ctx.strokeStyle = "rgba(255, 215, 115, 0.45)";
        ctx.lineWidth = 2.5;
      } else {
        const allAl = c.starAligned.every(Boolean);
        ctx.strokeStyle = allAl ? c.color : "rgba(120, 215, 245, 0.25)";
        ctx.lineWidth = allAl ? 3 : 1.5;
        if (!allAl) ctx.setLineDash([6, 6]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Star beacons on the reef bed
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k];
        const starGlowR = c.revealed ? 15 : p.aligned ? 22 : 16;
        const sg = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, starGlowR);
        sg.addColorStop(0, c.revealed || p.aligned ? "#ffffff" : "rgba(130, 235, 255, 0.7)");
        sg.addColorStop(0.5, c.revealed ? "rgba(255, 210, 100, 0.4)" : p.aligned ? c.color : "rgba(60, 180, 220, 0.22)");
        sg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, starGlowR, 0, TAU);
        ctx.fill();

        if (isActive && !c.revealed) {
          // Dashed target ring on reef floor so alignment target is unmistakable
          ctx.strokeStyle = p.aligned ? c.color : "rgba(160, 235, 255, 0.55)";
          ctx.lineWidth = p.aligned ? 2.5 : 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 13, 0, TAU);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawStarWheelMask(w, isActiveWheel) {
    const apAngle = normAngle(w.angle + w.apertureLocal);
    const apHalf = 0.24; // visual aperture half-width matching ALIGN_TOLERANCE

    ctx.save();
    // Draw the opaque/translucent dark mask sector everywhere EXCEPT the Star-Lens Aperture!
    const maskStart = apAngle + apHalf;
    const maskEnd = apAngle - apHalf + TAU;

    ctx.beginPath();
    ctx.arc(CX, CY, w.maskOuter, maskStart, maskEnd, false);
    ctx.arc(CX, CY, w.maskInner, maskEnd, maskStart, true);
    ctx.closePath();

    ctx.fillStyle = isActiveWheel ? "rgba(10, 38, 62, 0.76)" : "rgba(7, 25, 44, 0.78)";
    ctx.fill();

    ctx.lineWidth = isActiveWheel ? 2.5 : 1.5;
    ctx.strokeStyle = isActiveWheel ? "rgba(95, 245, 255, 0.85)" : "rgba(75, 165, 200, 0.35)";
    ctx.stroke();

    // Engraved filigree ticks rotating with the wheel mask
    ctx.strokeStyle = isActiveWheel ? "rgba(110, 235, 255, 0.28)" : "rgba(100, 185, 215, 0.14)";
    ctx.lineWidth = 1.2;
    for (let t = 0; t < 12; t++) {
      const a = normAngle(w.angle + (t * TAU) / 12);
      if (absAngleDiff(a, apAngle) < apHalf + 0.08) continue;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * (w.maskInner + 6), CY + Math.sin(a) * (w.maskInner + 6));
      ctx.lineTo(CX + Math.cos(a) * (w.maskOuter - 6), CY + Math.sin(a) * (w.maskOuter - 6));
      ctx.stroke();
    }

    // Glowing Star-Lens Aperture Frame (the cutout window!)
    ctx.beginPath();
    ctx.arc(CX, CY, w.maskOuter + 2, apAngle - apHalf, apAngle + apHalf, false);
    ctx.arc(CX, CY, w.maskInner - 2, apAngle + apHalf, apAngle - apHalf, true);
    ctx.closePath();
    ctx.fillStyle = w.alignedNow ? "rgba(110, 255, 225, 0.22)" : "rgba(70, 225, 255, 0.09)";
    ctx.fill();
    ctx.lineWidth = w.alignedNow ? 3 : 2;
    ctx.strokeStyle = w.alignedNow ? "#ffd166" : isActiveWheel ? "#64f6ff" : "#38b6d6";
    ctx.stroke();

    // Lens reticle center mark
    const midR = (w.maskInner + w.maskOuter) * 0.5;
    ctx.fillStyle = w.alignedNow ? "#ffd166" : "#8cf6ff";
    ctx.beginPath();
    ctx.arc(CX + Math.cos(apAngle) * (w.maskOuter + 4), CY + Math.sin(apAngle) * (w.maskOuter + 4), 4, 0, TAU);
    ctx.fill();
    // Subtle label on mask edge opposite aperture
    const oppA = normAngle(apAngle + Math.PI);
    ctx.save();
    ctx.translate(CX + Math.cos(oppA) * midR, CY + Math.sin(oppA) * midR);
    ctx.fillStyle = isActiveWheel ? "rgba(155, 245, 255, 0.72)" : "rgba(120, 185, 215, 0.38)";
    ctx.font = "700 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(w.name, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  function drawCurrentRail(w, railIdx) {
    const charges = getRailCharges(railIdx);
    const hasPlus = charges.includes("+");
    const hasMinus = charges.includes("-");
    const isFlashing = state.clashFlashTimer > 0 && state.clashFlashRail === railIdx;

    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, w.radius, 0, TAU);
    if (isFlashing) {
      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 5;
    } else if (hasPlus && hasMinus) {
      ctx.strokeStyle = "rgba(165, 235, 255, 0.75)";
      ctx.lineWidth = 3;
    } else if (hasPlus) {
      ctx.strokeStyle = "rgba(60, 242, 255, 0.65)";
      ctx.lineWidth = 2.6;
    } else if (hasMinus) {
      ctx.strokeStyle = "rgba(255, 140, 90, 0.65)";
      ctx.lineWidth = 2.6;
    } else {
      ctx.strokeStyle = "rgba(100, 170, 200, 0.25)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 6]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawBarriers() {
    for (const b of state.barriers) {
      ctx.save();
      const minR = state.wheels[b.rails[0]].maskInner + 4;
      const maxR = state.wheels[b.rails[b.rails.length - 1]].maskOuter - 4;
      const a1 = b.angle - b.arcHalf;
      const a2 = b.angle + b.arcHalf;

      ctx.beginPath();
      ctx.arc(CX, CY, maxR, a1, a2, false);
      ctx.arc(CX, CY, minR, a2, a1, true);
      ctx.closePath();

      if (b.phase === "telegraph") {
        const pct = 1 - b.timer / b.maxTelegraph;
        const pulse = 0.25 + 0.2 * Math.sin(state.time * 14);
        ctx.fillStyle = `rgba(235, 245, 255, ${0.1 + pct * 0.16 + pulse * 0.25})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Countdown label at barrier center
        const midR = (minR + maxR) * 0.5;
        const bx = CX + Math.cos(b.angle) * midR;
        const by = CY + Math.sin(b.angle) * midR;
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 12px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`CALCIFYING ${b.timer.toFixed(1)}s`, bx, by);
      } else {
        // Solid calcified coral crust!
        const crust = ctx.createRadialGradient(CX, CY, minR, CX, CY, maxR);
        crust.addColorStop(0, "rgba(218, 228, 242, 0.92)");
        crust.addColorStop(0.5, "rgba(245, 248, 255, 0.95)");
        crust.addColorStop(1, "rgba(186, 206, 224, 0.9)");
        ctx.fillStyle = crust;
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Jagged coral calcification spikes inside barrier
        ctx.strokeStyle = "rgba(120, 145, 175, 0.7)";
        ctx.lineWidth = 1.8;
        const steps = 6;
        for (let s = 0; s <= steps; s++) {
          const sa = lerp(a1 + 0.04, a2 - 0.04, s / steps);
