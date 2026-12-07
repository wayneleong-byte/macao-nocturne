import { LOOP, mod, smooth, pathPosition } from './timeline.js';

// This loop remains behind the front glazing and both enclosed jetbridge walls.
const WALK_ROUTE = [[-11, 1.28, -4.7], [10, 1.28, -4.7], [10, 1.28, -3.7], [-11, 1.28, -3.7]];
const edgeOpacity = x => 1 - smooth((Math.abs(x) - 14) / 3.4);

/**
 * Pure 72-second harbour clock. Vessels face local +X; angle is Y yaw.
 * 0–16 approach; 16–46 moored; 18–21 gangway out; 22–39 boarding;
 * 40–43 gangway in; 46–63 departure; 63–72 outside the miniature.
 * Both resets happen at +/-38, with hulls and wakes fully invisible.
 */
export function harbourState(time) {
  const clock = mod(Number.isFinite(time) ? time : 0, LOOP);
  let x = -3, z = 3.6, speed = 0, angle = 0, phase = 'arrived';
  const docked = clock >= 16 && clock < 46;
  const boarding = clock >= 22 && clock < 39;
  let gangway = 0;

  if (clock < 16) {
    const p = clock / 16;
    x = -3 - 35 * (1 - p) ** 2;
    z += 2.4 * (1 - smooth(p));
    speed = Math.hypot(70 * (1 - p) / 16, 14.4 * p * (1 - p) / 16);
    angle = .12 * Math.sin(Math.PI * p);
    phase = 'approaching';
  } else if (clock >= 46 && clock < 63) {
    const p = (clock - 46) / 17;
    x += 41 * p * p;
    z += 2.4 * smooth(p);
    speed = Math.hypot(82 * p / 17, 14.4 * p * (1 - p) / 17);
    angle = -.12 * Math.sin(Math.PI * p);
    phase = 'departing';
  } else if (clock >= 63) {
    x = 38; z = 6; phase = 'channel';
  } else if (boarding) {
    phase = 'boarding';
  }
  if (clock >= 18 && clock < 21) gangway = smooth((clock - 18) / 3);
  else if (clock >= 21 && clock < 40) gangway = 1;
  else if (clock >= 40 && clock < 43) gangway = 1 - smooth((clock - 40) / 3);

  const opacity = edgeOpacity(x);
  const ferry = {
    x, y: docked ? 0 : .035 * Math.sin(clock * Math.PI / 3) * Math.min(speed, 1),
    z, angle, speed, phase, docked, boarding, gangway, opacity, visible: opacity > 0,
  };
  const passClock = mod(clock + 14, LOOP);
  const passX = 38 - 76 * passClock / LOOP;
  const passOpacity = edgeOpacity(passX);
  const passing = {
    x: passX, y: .035 * Math.sin(clock * Math.PI / 4), z: 11.1,
    angle: Math.PI, speed: 76 / LOOP, phase: 'passing',
    opacity: passOpacity, visible: passOpacity > 0,
  };
  const passengers = Array.from({ length: 7 }, (_, i) => {
    const p = (clock - 22 - i * 1.05) / 8;
    const visible = boarding && p >= 0 && p < 1;
    return {
      x: -4.6 + (i % 2 ? .15 : -.15), y: 1.28,
      z: -3.4 + 6.1 * Math.max(0, Math.min(1, p)), angle: 0, visible,
      scale: visible ? smooth(p / .08) * smooth((1 - p) / .1) : 0,
    };
  });
  const walkers = Array.from({ length: 10 }, (_, i) => ({
    ...pathPosition(WALK_ROUTE, clock / LOOP + i / 10), visible: true, scale: 1,
  }));
  const primary = phase === 'approaching' ? '高速客船減速靠泊'
    : boarding ? '離境旅客正在登船'
      : phase === 'departing' ? '客船離港・前往香港'
        : phase === 'channel' ? '航道暢通・候船大堂開放'
          : gangway > 0 ? '客船已靠泊・接駁登船橋' : '客船已靠泊・繫纜作業';
  return {
    clock, ferry, passing, passengers, walkers, primary,
    secondary: passing.visible ? '藍白客船正通過近岸航道' : '氹仔客運碼頭・一號泊位',
    progress: clock / LOOP, traffic: null,
    activity: boarding ? '核驗船票・旅客有序登船'
      : gangway > 0 ? '登船橋接駁中・請在閘口等候'
        : phase === 'departing' ? '收回登船橋・客船緩緩離岸' : '辦理離境・行李分流・的士候客',
  };
}
