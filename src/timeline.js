// Animation time is in seconds, except shouldAutoOrbit's millisecond timestamps.
export const LOOP = 72;
const CYCLE = 36;

/** Positive modulo for a positive period n, including negative time. */
export function mod(t, n) {
  return ((t % n) + n) % n;
}

/** Cubic smoothstep, clamped to [0, 1]. */
export function smooth(t) {
  const p = Math.max(0, Math.min(1, t));
  return p * p * (3 - 2 * p);
}

/**
 * Offset advances the train's clock. Progress is cycle time normalized to [0, 1).
 * 'arrived' covers the closed-door dwell; 'boarding' includes opening/closing.
 * x is the center of the 24-unit train; doors is its opening fraction.
 */
export function trainState(t, offset = 0) {
  const clock = mod(t + offset, CYCLE);
  const progress = clock / CYCLE;
  let x = 0;
  let doors = 0;
  let phase = 'arrived';

  if (clock < 7) {
    x = -46 * (1 - clock / 7) ** 2;
    phase = 'approaching';
  } else if (clock >= 8 && clock < 17) {
    doors = clock < 9 ? smooth(clock - 8)
      : clock < 16 ? 1 : 1 - smooth(clock - 16);
    phase = 'boarding';
  } else if (clock >= 19 && clock < 27) {
    x = 46 * ((clock - 19) / 8) ** 2;
    phase = 'departing';
  } else if (clock >= 27) {
    x = 46;
    phase = 'tunnel';
  }

  // At the cycle seam both +/-46 positions put the whole train beyond +/-17.
  return { x, doors, phase, progress };
}

/** Signal phase is elapsed seconds in [0, 36); intervals are half-open. */
export function trafficState(t) {
  const phase = mod(t, CYCLE);
  return {
    vehicles: phase < 14 ? 'green' : phase < 17 ? 'amber' : 'red',
    pedestrians: phase >= 20 && phase < 31,
    phase,
  };
}

/**
 * Deterministic queued car, with a nonnegative integer queue index.
 * Cars start queued, release on green, recycle offscreen at 14s, approach on
 * amber, and remain stopped throughout red. Bounded release delays ensure even
 * long queues clear before the pedestrian interval, without shifting signals.
 * Opposing traffic mirrors about x=2, the center of the crosswalk [0, 4].
 */
export function streetCarX(t, index = 0, direction = 1) {
  const clock = mod(t, CYCLE);
  const stop = -2.2 - index * 4.3;
  let x = stop;

  if (clock < 14) {
    const release = 0.5 + Math.min(index * 0.65, 4.5);
    x = stop + (32 - stop) * smooth((clock - release) / 8);
  } else if (clock < 17) {
    const entry = -32 - index * 4.3;
    const remaining = (17 - clock) / 3;
    x = stop + (entry - stop) * remaining ** 2;
  }

  // Reset endpoints are 32 -> <=-32, or -28 -> >=36 for opposing traffic.
  return direction < 0 ? 4 - x : x;
}

/**
 * Arc-length interpolation around a closed path of [x, y, z] triples.
 * Progress wraps at 1; no duplicated closing point is needed. Angle is Y-axis
 * yaw in radians (atan2(dx, dz)), for a model whose forward direction is +Z.
 * Exact corners use the outgoing segment. Zero-length segments are skipped;
 * an empty path rests at the origin, and a degenerate path at its first point.
 */
export function pathPosition(points, progress) {
  const first = points[0] ?? [0, 0, 0];
  const rest = { x: first[0], y: first[1], z: first[2], angle: 0 };
  if (points.length < 2) return rest;

  const lengths = points.map((point, i) => {
    const next = points[(i + 1) % points.length];
    return Math.hypot(next[0] - point[0], next[1] - point[1], next[2] - point[2]);
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (total === 0) return rest;

  let distance = mod(progress, 1) * total;
  for (let i = 0; i < points.length; i++) {
    const length = lengths[i];
    if (length === 0) continue;
    if (distance < length) {
      const start = points[i];
      const end = points[(i + 1) % points.length];
      const p = distance / length;
      const dx = end[0] - start[0];
      const dy = end[1] - start[1];
      const dz = end[2] - start[2];
      return {
        x: start[0] + dx * p,
        y: start[1] + dy * p,
        z: start[2] + dz * p,
        angle: Math.atan2(dx, dz),
      };
    }
    distance -= length;
  }
  return rest;
}

/** Both timestamps must use the same millisecond clock. */
export function shouldAutoOrbit(now, lastInteraction, enabled, interacting = false) {
  return Boolean(enabled && !interacting && now - lastInteraction >= 4500);
}
