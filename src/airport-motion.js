import { LOOP, mod, smooth } from './timeline.js';

// All dimensions are artistic model units, not a survey of the real airport.
export const AIRPORT_LAYOUT = Object.freeze({
  halfWidth: 25, halfDepth: 17, waterY: 0, bottomY: -4,
  deckY: .6, touchdownY: 1.3, runwayZ: 8, apronZ: -3, bridgeX: 15,
});
export const AIRPORT_PHASES = Object.freeze({
  touchdown: 10, runwayExit: 20, eastBridge: 24, apronTurn: 28,
  gateApproach: 32, boarding: 38, departure: 48, westTurn: 54,
  westBridge: 58, runwayTurn: 61, takeoff: 64, liftoff: 66, climb: 68, loop: LOOP,
});

// Cubic Hermite scalar position: endpoint velocities are in units/second.
function travel(a, b, va, vb, seconds, u) {
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * seconds * va
    + (-2 * u3 + 3 * u2) * b + (u3 - u2) * seconds * vb;
}
const QUARTER = Math.PI / 2;
const inboundTurnSpeed = 3 * QUARTER / 4;
const outboundTurnSpeed = 3 * QUARTER / 3;
const acceleration = (32 - outboundTurnSpeed * 4) / 8;
const departureSpeed = outboundTurnSpeed + 4 * acceleration;
const labels = {
  approach: ['航班進場', '海上跑道 · 迎接抵澳航班', '飛機沿海面下降，準備著陸'],
  landing: ['著陸減速', '海上跑道 · 滑向東側出口', '起落架接地，航班平穩減速'],
  taxiIn: ['滑行入位', '跨海滑行橋 · 前往客運大樓', '航班沿藍色燈帶穿越海面'],
  boarding: ['登機中', '停機坪 · 行李裝載與旅客登機', '廊橋接通，旅客準備啟程'],
  taxiOut: ['滑行離港', '西側滑行橋 · 前往起飛位置', '航班離開機位，繞行至海上跑道'],
  takeoff: ['加速起飛', '海上跑道 · 準備離澳', '引擎加速，飛機抬頭離地'],
  climb: ['航班離港', '海天之間 · 飛往下一站', '起落架收起，航班持續爬升'],
  offscene: ['海空接力', '航路之外 · 等候下一班抵達', '離港航班遠去，機場持續運作'],
};

/**
 * Pure, random-access 72-second choreography. Aircraft forward is local +Z;
 * heading is Y yaw, pitch is positive nose-up, gear is extension [0, 1].
 * Wheel bottom is local -0.7, so touchdownY 1.3 rests on the 0.6 deck.
 * Only the airborne, hidden seam jumps: +80 -> -70, well outside the island.
 */
export function airportState(time) {
  const t = mod(Number.isFinite(time) ? time : 0, LOOP);
  let x = 0, z = -3, y = AIRPORT_LAYOUT.touchdownY;
  let heading = 3 * QUARTER, pitch = 0, gear = 1, phase = 'boarding';
  if (t < 10) {
    const u = t / 10;
    x = travel(-70, -14, 7.2, 4, 10, u); z = 8;
    y += 16 * (1 - u) ** 2; heading = QUARTER;
    pitch = .055 * (1 - smooth((t - 8) / 2)); phase = 'approach';
  } else if (t < 20) {
    x = travel(-14, 12, 4, inboundTurnSpeed, 10, (t - 10) / 10);
    z = 8; heading = QUARTER; phase = 'landing';
  } else if (t < 24) {
    const a = (t - 20) / 4 * QUARTER;
    x = 12 + 3 * Math.sin(a); z = 5 + 3 * Math.cos(a);
    heading = QUARTER + a; phase = 'taxiIn';
  } else if (t < 28) {
    x = 15; z = travel(5, 0, -inboundTurnSpeed, -inboundTurnSpeed, 4, (t - 24) / 4);
    heading = Math.PI; phase = 'taxiIn';
  } else if (t < 32) {
    const a = (t - 28) / 4 * QUARTER;
    x = 12 + 3 * Math.cos(a); z = -3 * Math.sin(a);
    heading = Math.PI + a; phase = 'taxiIn';
  } else if (t < 38) {
    x = travel(12, 0, -inboundTurnSpeed, 0, 6, (t - 32) / 6);
    phase = 'taxiIn';
  } else if (t < 48) {
    // Both position and orientation remain exactly fixed throughout boarding.
    x = 0;
  } else if (t < 54) {
    x = travel(0, -12, 0, -inboundTurnSpeed, 6, (t - 48) / 6);
    phase = 'taxiOut';
  } else if (t < 58) {
    const a = (t - 54) / 4 * QUARTER;
    x = -12 - 3 * Math.sin(a); z = -3 * Math.cos(a);
    heading = 3 * QUARTER + a; phase = 'taxiOut';
  } else if (t < 61) {
    x = -15; z = travel(0, 5, inboundTurnSpeed, outboundTurnSpeed, 3, (t - 58) / 3);
    heading = 2 * Math.PI; phase = 'taxiOut';
  } else if (t < 64) {
    const a = (t - 61) / 3 * QUARTER;
    x = -12 - 3 * Math.cos(a); z = 5 + 3 * Math.sin(a);
    heading = 2 * Math.PI + a; phase = 'taxiOut';
  } else if (t < 68) {
    const d = t - 64;
    x = -12 + outboundTurnSpeed * d + .5 * acceleration * d * d;
    z = 8; heading = 5 * QUARTER;
    y += .8 * Math.max(0, t - 66) ** 2;
    pitch = .19 * smooth((t - 66) / 2); phase = 'takeoff';
  } else {
    x = travel(20, 80, departureSpeed, 16, 4, (t - 68) / 4);
    z = 8; heading = 5 * QUARTER;
    y = travel(4.5, 18, 3.2, 3.6, 4, (t - 68) / 4);
    pitch = .19; phase = 'climb';
  }
  if (t >= 67) gear = 1 - smooth((t - 67) / 2);
  const visible = x > -55 && x < 55;
  if (!visible) phase = 'offscene';
  const [primary, secondary, activity] = labels[phase];
  return { x, y, z, heading, pitch, gear, visible, phase, boarding: phase === 'boarding',
    primary, secondary, activity, traffic: null, progress: t / LOOP };
}
