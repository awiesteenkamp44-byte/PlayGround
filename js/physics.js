// VLAMSPOOR — drag racing physics. Pure functions so the sim can also run in Node for tuning.
export const RACE = {
  DIST: 402.336,
  GEARS: [3.30, 2.06, 1.46, 1.10, 0.87],
  FINAL: 3.90,
  WHEEL_R: 0.335,
  IDLE: 1050,
  REDLINE: 7800,
  SHIFT_GREEN_MIN: 6600,
  SHIFT_GREEN_MAX: 7750,
  SHIFT_OK_MIN: 6100,
  LAUNCH_RPM: 3900,
  NOS_MAX_BURST: 2.2,
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function torqueFactor(rpm) {
  const r = clamp(rpm, 700, 7900);
  const peak = 5300;
  if (r <= peak) return 0.6 + 0.4 * Math.sin(((r - 700) / (peak - 700)) * Math.PI * 0.5);
  return 1 - 0.2 * Math.pow((r - peak) / (7900 - peak), 1.6);
}

export function speedForRpm(gear, rpm) {
  return (rpm / 60) * (2 * Math.PI * RACE.WHEEL_R) / (RACE.GEARS[gear - 1] * RACE.FINAL);
}

export function rpmForSpeed(gear, speed) {
  return (speed / (2 * Math.PI * RACE.WHEEL_R)) * 60 * RACE.GEARS[gear - 1] * RACE.FINAL;
}

export function createRacer(params = {}) {
  const r = {
    torque: 320,
    mass: 1300,
    grip: 0.98,
    turboMult: 1,
    nosMult: 1.28,
    nosCapacity: 2.0,
    ...params,
  };
  return Object.assign(r, {
    gear: 1,
    speed: 0,
    dist: 0,
    rpm: RACE.IDLE,
    accel: 0,
    throttle: 0,
    launched: false,
    finished: false,
    finishTime: null,
    finishSpeed: null,
    reaction: null,
    time: 0,
    shiftTimer: 0,
    lastShift: null,
    shiftBoost: 1,
    boostTimer: 0,
    nosLeft: r.nosCapacity,
    nosTimer: 0,
    nosActive: false,
    nosUsed: false,
    atLimiter: false,
    limiterTime: 0,
    wheelspin: 0,
    wheelAngle: 0,
    shifts: 0,
    perfectShifts: 0,
    earlyShifts: 0,
    lateShifts: 0,
    sixtyFoot: null,
    topSpeed: 0,
    launchTime: null,
  });
}

export function launchRacer(r, time) {
  if (r.launched) return;
  r.launched = true;
  r.launchTime = time;
  r.rpm = RACE.LAUNCH_RPM;
}

const SHIFT_RESULT = {
  perfect: { time: 0.09, boost: 1.12, boostTime: 1.15, label: 'PERFEK!' },
  ok: { time: 0.135, boost: 1.04, boostTime: 0.6, label: 'GOED' },
  early: { time: 0.24, boost: 1, boostTime: 0, label: 'TE VRØE' },
  late: { time: 0.2, boost: 1, boostTime: 0, label: 'TE LAAT' },
};

export function shiftUp(r) {
  if (!r.launched || r.finished) return { ok: false, reason: 'inactive' };
  if (r.gear >= RACE.GEARS.length) return { ok: false, reason: 'max' };
  if (r.shiftTimer > 0) return { ok: false, reason: 'busy' };
  const rpm = r.rpm;
  let quality;
  if (r.atLimiter || rpm > RACE.SHIFT_GREEN_MAX) quality = 'late';
  else if (rpm >= RACE.SHIFT_GREEN_MIN) quality = 'perfect';
  else if (rpm >= RACE.SHIFT_OK_MIN) quality = 'ok';
  else quality = 'early';
  const def = SHIFT_RESULT[quality];
  r.gear += 1;
  r.shiftTimer = def.time;
  r.shiftBoost = def.boost;
  r.boostTimer = def.boostTime;
  r.lastShift = quality;
  r.shifts += 1;
  if (quality === 'perfect') r.perfectShifts += 1;
  if (quality === 'early') r.earlyShifts += 1;
  if (quality === 'late') r.lateShifts += 1;
  r.atLimiter = false;
  return { ok: true, quality, rpm, label: def.label };
}

export function activateNos(r) {
  if (!r.launched || r.finished) return { ok: false, reason: 'inactive' };
  if (r.nosLeft <= 0.03) return { ok: false, reason: 'empty' };
  if (r.nosTimer > 0) return { ok: false, reason: 'active' };
  if (r.gear < 2) return { ok: false, reason: 'gear' };
  if (r.shiftTimer > 0) return { ok: false, reason: 'busy' };
  r.nosTimer = Math.min(RACE.NOS_MAX_BURST, r.nosLeft);
  r.nosUsed = true;
  r.nosActive = true;
  return { ok: true };
}

export function stepRacer(r, dt, throttle) {
  r.throttle = throttle ? 1 : 0;
  if (!r.launched || r.finished) {
    if (!r.launched) {
      // idle / staging revs
      const target = RACE.IDLE + Math.sin(r.time * 2.2) * 35 + (throttle ? 0 : 0);
      r.rpm += (target - r.rpm) * Math.min(1, dt * 5);
      r.time += dt;
    }
    return;
  }
  r.time += dt;

  if (r.boostTimer > 0) {
    r.boostTimer -= dt;
    if (r.boostTimer <= 0) {
      r.shiftBoost = 1;
      r.boostTimer = 0;
    }
  }

  let nosActive = false;
  if (r.nosTimer > 0) {
    if (throttle && r.nosLeft > 0) {
      const use = Math.min(dt, r.nosLeft, r.nosTimer);
      r.nosLeft -= use;
      r.nosTimer -= dt;
      nosActive = r.nosTimer > 0 || r.nosLeft > 0;
      if (r.nosLeft <= 0.001 || r.nosTimer <= 0) {
        r.nosTimer = 0;
        nosActive = false;
      }
    }
  }
  r.nosActive = nosActive;

  if (r.shiftTimer > 0) r.shiftTimer = Math.max(0, r.shiftTimer - dt);
  const shifting = r.shiftTimer > 0;
  const ratio = RACE.GEARS[r.gear - 1];
  const speedRpm = rpmForSpeed(r.gear, r.speed);

  let limiter = false;
  if (shifting) {
    r.atLimiter = false;
    // clutch is in: revs drop toward the new gear's road speed
    const target = Math.max(RACE.IDLE, speedRpm * 0.86);
    r.rpm += (target - r.rpm) * Math.min(1, dt * 16);
  } else if (throttle) {
    let launchRpm = 0;
    if (r.gear === 1) launchRpm = RACE.LAUNCH_RPM * (1 - clamp(r.speed / 17, 0, 1));
    r.rpm = Math.max(speedRpm, launchRpm, RACE.IDLE);
    if (r.rpm >= RACE.REDLINE) {
      limiter = true;
      r.atLimiter = true;
      r.rpm = RACE.REDLINE - 140 + Math.sin(r.time * 82) * 120;
    } else {
      r.atLimiter = false;
    }
  } else {
    r.atLimiter = false;
    const target = Math.max(RACE.IDLE, speedRpm * 0.4 + RACE.IDLE * 0.6);
    r.rpm += (target - r.rpm) * Math.min(1, dt * 4.5);
  }

  let drive = 0;
  let wheelspin = 0;
  if (throttle && !shifting) {
    let tf = torqueFactor(r.rpm);
    if (limiter) tf *= 0.1;
    const torque = r.torque * tf * r.turboMult * r.shiftBoost * (nosActive ? r.nosMult : 1);
    const raw = (torque * ratio * RACE.FINAL * 0.9) / RACE.WHEEL_R;
    // Traction budget: a little extra bite at launch from weight transfer
    const traction = r.mass * 9.81 * r.grip * (1 + 0.14 * Math.exp(-Math.pow(r.speed / 20, 2)));
    if (raw > traction) {
      drive = traction;
      wheelspin = clamp((raw / traction - 1) * 2.2, 0, 1);
    } else {
      drive = raw;
    }
  }
  r.wheelspin += (wheelspin - r.wheelspin) * Math.min(1, dt * 10);

  const drag = 0.5 * 1.2 * 0.7 * r.speed * r.speed;
  let resist = drag + 0.014 * r.mass * 9.81;
  if (!throttle || shifting) resist += 140; // engine braking / clutch drag
  const accel = (drive - resist) / r.mass;
  r.accel = accel;
  r.speed = Math.max(0, r.speed + accel * dt);
  const prevDist = r.dist;
  r.dist += r.speed * dt;
  r.wheelAngle += (r.speed * dt) / RACE.WHEEL_R;
  r.topSpeed = Math.max(r.topSpeed, r.speed);

  if (r.sixtyFoot == null && r.dist >= 18.288) {
    r.sixtyFoot = r.time - r.launchTime;
  }
  if (!r.finished && r.dist >= RACE.DIST) {
    // interpolate the exact crossing moment for an accurate ET
    const overshoot = r.dist - RACE.DIST;
    const frac = r.speed > 0 ? overshoot / (r.speed * dt) : 0;
    r.dist = RACE.DIST;
    r.finished = true;
    r.finishTime = r.time - frac * dt;
    r.finishSpeed = r.speed;
    r.nosActive = false;
  }
}

// Headless quarter-mile run (used for tuning + AI benchmarking).
export function simulateRun(params, opts = {}) {
  const r = createRacer(params);
  const dt = 1 / 240;
  const reaction = opts.reaction ?? 0.2;
  const shiftRpm = opts.shiftRpm ?? 7050;
  const nosAt = opts.nosAt ?? 999;
  let t = 0;
  let launched = false;
  let nosDone = false;
  for (let i = 0; i < 240 * 40 && !r.finished; i++) {
    t += dt;
    if (!launched && t >= reaction) {
      launchRacer(r, t);
      launched = true;
    }
    if (launched && !r.finished) {
      const canShift = r.gear < RACE.GEARS.length && (opts.shiftDelay == null || (r.time - r.launchTime) >= 0);
      if (canShift && r.rpm >= shiftRpm && r.shiftTimer <= 0) shiftUp(r);
      if (!nosDone && r.gear >= 2 && r.dist >= nosAt && r.nosCapacity > 0) {
        if (activateNos(r).ok) nosDone = true;
      }
    }
    stepRacer(r, dt, launched);
  }
  return {
    et: r.finishTime,
    speed: (r.finishSpeed || r.speed) * 3.6,
    sixty: r.sixtyFoot,
    reaction,
    perfectShifts: r.perfectShifts,
    totalTime: r.finishTime != null ? r.finishTime + reaction : null,
    racer: r,
  };
}
