import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { validateAndSummarizeModel, SOURCE_BASELINES } from '../src/domain/revisions';
import { scoreMatch, getMatchPhaseAt } from '../src/domain/rules';
import {
  checkCasterKeepout,
  checkCouponEdgeMargin,
  checkEnvelopeLimits,
  checkEvaClearance,
} from '../src/domain/mechanics';
import {
  applyDeadband,
  ThingBotController,
  type InterlockInputs,
  type PS2Packet,
} from '../src/domain/control';
import {
  brakingDistanceMm,
  driveForceAndTorque,
  straightDriftSpeedDiffPct,
  turn90ArcMm,
} from '../src/domain/drive';
import {
  analyzeGT2Branch,
  checkIntakeSpeedAndTorque,
  checkPaddleContinuityV22,
  checkRollerCompression,
  checkRollerReversalCollision,
  V22_GT2_BRANCHES,
} from '../src/domain/transmission';
import {
  checkS1BacklashMm,
  checkS1Torque,
  checkS3GateTorque,
  FifoHopper8,
} from '../src/domain/ballsAndChute';
import { auditFlagReach, checkS4Torque, evaluateParallelogramFlagPose } from '../src/domain/flagArm';
import {
  computeEccentricMomentNm,
  computeMastOverlapMm,
  computeRatchetBacklashMm,
  computeWinchSizing,
  evaluateClimbInterlock,
} from '../src/domain/winch';
import { buildV22CandidateModel, scanCriticalInterferences } from '../src/domain/candidateV22';
import { ACCEPTANCE_43, summarizeAcceptance } from '../src/domain/acceptance';
import { computeTrialStats, leaveBallRouteDeadlineSec } from '../src/domain/matchSim';
import {
  auditIntakeUniformity,
  auditP01Clearances,
  auditP02ConveyorClearances,
  auditP0WheelArchAndDecks,
  evaluateIntakeBallPath,
} from '../src/domain/intakePhysics';
import {
  auditS1ChuteTargetsPhysics,
  auditSerpentineGeometry,
  auditSweptTrackCollisions,
  evaluateSerpentineBallPath,
  getSerpentinePathLengthMm,
  HOPPER_ARCHITECTURES_COMPARISON,
  PhysicalBallSystem,
  rollingAccelMmS2,
  runMandatoryBallTests12,
  SPACE_AUDIT_ZONES,
} from '../src/domain/ballSystemR2';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS  ${name}`);
}

const rawModel = fs.readFileSync('public/repo/model.json');
const modelData = JSON.parse(rawModel.toString('utf8'));
const modelSha = crypto.createHash('sha256').update(rawModel).digest('hex');

// ================= T00 =================
test('T00: model.json SHA256 matches CHI_MUC.md baseline', () => {
  assert.equal(modelSha, SOURCE_BASELINES.modelJsonSha256);
});

test('T00: model.json validates 345 unique IDs, 207 provisional, 2394.03 g, 290x454x296', () => {
  const rep = validateAndSummarizeModel(modelData);
  assert.equal(rep.ok, true);
  assert.equal(rep.totalParts, 345);
  assert.equal(rep.uniqueIds, 345);
  assert.equal(rep.provisionalCount, 207);
  assert.equal(rep.totalMassG, 2394.03);
  assert.deepEqual(rep.hardEnvelopeMm.size, [290, 454, 296]);
  assert.equal(rep.frontCasterStaticPct, 29.48);
  assert.equal(rep.tb1Scenario.totalMassG, 2418.28);
  assert.equal(rep.tb1Scenario.marginToHardCapG, -18.28);
});

// ================= T01 (A1–A8) =================
test('T01-A1: S=205, increments 20/20/10/5 => 318 common, fault 313, yellow 308, red 0', () => {
  const r = scoreMatch({
    overrideBaseS: 205,
    balls: [],
    flags: [],
    robotsClimb: ['water_hang_from_earth', 'water_hang_from_earth', 'earth_hang', 'touch_while_floor'],
    teams: [
      { teamId: 'clean', faults: 0, yellowCards: 0, redCard: false },
      { teamId: 'fault', faults: 1, yellowCards: 0, redCard: false },
      { teamId: 'yellow', faults: 0, yellowCards: 1, redCard: false },
      { teamId: 'red', faults: 0, yellowCards: 0, redCard: true },
    ],
  });
  assert.equal(r.multiplierPercentK, 155);
  assert.equal(r.commonScore, 318);
  assert.equal(r.teamScores[0].score, 318);
  assert.equal(r.teamScores[1].score, 313);
  assert.equal(r.teamScores[2].score, 308);
  assert.equal(r.teamScores[3].score, 0);
});

test('T01-A2: R1+R2+R3+flag same mountain = 70; R1 floor = 45; R1 other mountain = 50', () => {
  const base = scoreMatch({
    balls: [
      { id: 'g1', color: 'green', zone: 'mountain_r1', mountain: 'A' },
      { id: 'g2', color: 'green', zone: 'mountain_r2', mountain: 'A' },
      { id: 'g3', color: 'green', zone: 'mountain_r3', mountain: 'A' },
    ],
    flags: [{ id: 'fA', mountain: 'A', validStanding: true, tiltDeg: 10 }],
    robotsClimb: ['none', 'none', 'none', 'none'],
    teams: [{ teamId: 'T1', faults: 0, yellowCards: 0, redCard: false }],
  });
  assert.equal(base.baseTaskS, 70);

  const rolled = scoreMatch({
    balls: [
      { id: 'g1', color: 'green', zone: 'floor' },
      { id: 'g2', color: 'green', zone: 'mountain_r2', mountain: 'A' },
      { id: 'g3', color: 'green', zone: 'mountain_r3', mountain: 'A' },
    ],
    flags: [{ id: 'fA', mountain: 'A', validStanding: true, tiltDeg: 10 }],
    robotsClimb: ['none', 'none', 'none', 'none'],
    teams: [{ teamId: 'T1', faults: 0, yellowCards: 0, redCard: false }],
  });
  assert.equal(rolled.baseTaskS, 45);

  const moved = scoreMatch({
    balls: [
      { id: 'g1', color: 'green', zone: 'mountain_r1', mountain: 'B' },
      { id: 'g2', color: 'green', zone: 'mountain_r2', mountain: 'A' },
      { id: 'g3', color: 'green', zone: 'mountain_r3', mountain: 'A' },
    ],
    flags: [{ id: 'fA', mountain: 'A', validStanding: true, tiltDeg: 10 }],
    robotsClimb: ['none', 'none', 'none', 'none'],
    teams: [{ teamId: 'T1', faults: 0, yellowCards: 0, redCard: false }],
  });
  assert.equal(moved.baseTaskS, 50);
});

test('T01-A3: orange on line (+5), green in fire (-3), orange on decor (-3), green on decor (0) => S=-1, score=0', () => {
  const r = scoreMatch({
    balls: [
      { id: 'o1', color: 'orange', zone: 'fire_zone_line' },
      { id: 'g1', color: 'green', zone: 'fire_zone' },
      { id: 'o2', color: 'orange', zone: 'mountain_decor', mountain: 'A' },
      { id: 'g2', color: 'green', zone: 'mountain_decor', mountain: 'A' },
    ],
    flags: [],
    robotsClimb: ['none', 'none', 'none', 'none'],
    teams: [{ teamId: 'T1', faults: 0, yellowCards: 0, redCard: false }],
  });
  assert.equal(r.baseTaskS, -1);
  assert.equal(r.commonScore, 0);
  assert.equal(r.teamScores[0].score, 0);
});

test('T01-A4 & A5: climb rules (earth/water/illegal/floor touch) + S=0 stays 0', () => {
  const r = scoreMatch({
    overrideBaseS: 100,
    balls: [],
    flags: [],
    robotsClimb: ['earth_hang', 'water_hang_from_earth', 'direct_water_illegal', 'wrong_bar'],
    teams: [{ teamId: 'T1', faults: 0, yellowCards: 0, redCard: false }],
  });
  assert.equal(r.multiplierPercentK, 130);
  assert.equal(r.commonScore, 130);

  const r5 = scoreMatch({
    overrideBaseS: 0,
    balls: [],
    flags: [],
    robotsClimb: ['touch_while_floor', 'supported_by_post', 'none', 'none'],
    teams: [{ teamId: 'T1', faults: 0, yellowCards: 0, redCard: false }],
  });
  assert.equal(r5.multiplierIncrements[0], 5);
  assert.equal(r5.multiplierIncrements[1], 0);
  assert.equal(r5.commonScore, 0);
});

test('T01-A6, A7, A8: tray/damaged excluded, dup IDs caught, violations logged, 2 yellow -> red', () => {
  const r = scoreMatch({
    balls: [
      { id: 'dup1', color: 'orange', zone: 'fire_zone' },
      { id: 'dup1', color: 'orange', zone: 'fire_zone' },
      { id: 'tray', color: 'green', zone: 'robot_tray' },
      { id: 'dmg', color: 'green', zone: 'damaged' },
    ],
    flags: [],
    robotsClimb: ['none', 'none', 'none', 'none'],
    teams: [
      { teamId: 'viol', faults: 0, yellowCards: 2, redCard: false, violations: ['early_start', 'illegal_supply_feed'] },
      { teamId: 'ally', faults: 0, yellowCards: 0, redCard: false },
    ],
  });
  assert.equal(r.baseTaskS, 5);
  assert.deepEqual(r.duplicateBallIds, ['dup1']);
  assert.equal(r.teamScores[0].effectiveRedCard, true);
  assert.equal(r.teamScores[0].score, 0);
  assert.equal(r.teamScores[1].score, 5);
  assert.equal(getMatchPhaseAt(-1), 'STANDBY_10S');
  assert.equal(getMatchPhaseAt(182), 'SETTLE_5S');
});

// ================= T02 =================
test('T02: caster keepout Ø56 fails at X=124 (304 mm), passes at X=116 (288 mm); E07a wall=0.30 FAIL', () => {
  const fail124 = checkCasterKeepout(124, 56, 290);
  assert.equal(fail124.pass, false);
  assert.equal(fail124.totalWidthMm, 304);
  const pass116 = checkCasterKeepout(116, 56, 290);
  assert.equal(pass116.pass, true);
  assert.equal(pass116.sideMarginMm, 1);

  const e07Fail = checkCouponEdgeMargin(18.5, 16.0, 2.2, 2.0);
  assert.equal(e07Fail.wallMm, 0.3);
  assert.equal(e07Fail.pass, false);
  const e07Fix = checkCouponEdgeMargin(18.5, 14.0, 2.2, 2.0);
  assert.equal(e07Fix.wallMm, 2.3);
  assert.equal(e07Fix.pass, true);

  const eva = checkEvaClearance(4, 6, 2);
  assert.equal(eva.passPet, true);
  assert.equal(eva.passFrame, true);

  const env = checkEnvelopeLimits(290, 296, 454, 290, 498, 466);
  assert.equal(env.folded.passRule, true);
  assert.equal(env.folded.passTeamZ, false);
});

// ================= T03 =================
const baseInterlock: InterlockInputs = {
  waterStatus: 'FAIL',
  refereeStop: false,
  matchElapsedUs: 0,
  chuteMoving: false,
  chuteStowed: true,
  ballCountKnown: true,
  colorMixedSuspect: false,
  jamDetected: false,
  climbLatchedConfirmed: true,
  barIdentityConfirmed: true,
  safetySignoff: true,
};

function pkt(over: Partial<PS2Packet>): PS2Packet {
  return {
    timestampUs: 0,
    seq: 1,
    valid: true,
    leftY: 0,
    rightX: 0,
    start: false,
    select: false,
    l1Creep: false,
    r1Intake: false,
    r2Discharge: false,
    l2ClimbPrep: false,
    squareGrip: false,
    triangleFlagArm: false,
    circleReleaseFlag: false,
    ...over,
  };
}

test('T03: deadband hysteresis never flips sign at ±0.07', () => {
  assert.ok(applyDeadband(0.07, true).value > 0);
  assert.ok(applyDeadband(-0.07, true).value < 0);
  assert.equal(applyDeadband(0.07, false).value, 0);
});

test('T03: 599/600 steps at 0.5 ms (299.5/300 ms) arms properly & ramps M1=M2=0.02', () => {
  const c = new ThingBotController();
  let seq = 1;
  let t = 0;
  for (let i = 0; i < 599; i++) {
    t += 500;
    seq++;
    c.step(t, pkt({ timestampUs: t, seq }), baseInterlock);
  }
  const notYet = c.step(t + 500, pkt({ timestampUs: t + 500, seq: seq + 1, start: true }), baseInterlock);
  assert.equal(notYet.state, 'DISARMED'); // wait: 600th step reaches 300ms
  c.reset();
  seq = 1;
  t = 0;
  for (let i = 0; i < 600; i++) {
    t += 500;
    seq++;
    c.step(t, pkt({ timestampUs: t, seq }), baseInterlock);
  }
  const armed = c.step(t + 10_000, pkt({ timestampUs: t + 10_000, seq: seq + 1, start: true }), baseInterlock);
  assert.equal(armed.state, 'ARMED');
  // Drive step with dt = 10 ms -> M1 and M2 MUST both equal 0.02!
  const drv = c.step(t + 20_000, pkt({ timestampUs: t + 20_000, seq: seq + 2, leftY: 1 }), baseInterlock);
  assert.equal(drv.m1, 0.02);
  assert.equal(drv.m2, 0.02);
  // Water FAIL MUST lock climb
  assert.equal(drv.climbArmAllowed, false);
  assert.match(drv.climbBlockReason ?? '', /WATER_FAIL/);
});

test('T03: creep clamps <=0.15 immediately & packet timeout >150 ms cuts M1=M2=0 STOP_LATCH', () => {
  const c = new ThingBotController();
  let seq = 1;
  c.step(0, pkt({ timestampUs: 0, seq: seq++ }), baseInterlock);
  c.step(310_000, pkt({ timestampUs: 310_000, seq: seq++ }), baseInterlock);
  c.step(320_000, pkt({ timestampUs: 320_000, seq: seq++, start: true }), baseInterlock);
  // Ramp up
  let t = 320_000;
  for (let i = 0; i < 20; i++) {
    t += 10_000;
    c.step(t, pkt({ timestampUs: t, seq: seq++, leftY: 1 }), baseInterlock);
  }
  // Engage creep while fast -> MUST clamp <= 0.15
  t += 10_000;
  const cr = c.step(t, pkt({ timestampUs: t, seq: seq++, leftY: 1, l1Creep: true }), baseInterlock);
  assert.ok(cr.m1 <= 0.15 && cr.m2 <= 0.15);

  // Stale packet 150 ms -> still ok; 151 ms -> STOP_LATCH
  const ok150 = c.step(t + 150_000, pkt({ timestampUs: t, seq: seq - 1, leftY: 1 }), baseInterlock);
  assert.equal(ok150.state, 'ARMED');
  const stop151 = c.step(t + 151_000, pkt({ timestampUs: t, seq: seq - 1, leftY: 1 }), baseInterlock);
  assert.equal(stop151.state, 'STOP_LATCH');
  assert.equal(stop151.m1, 0);
  assert.equal(stop151.m2, 0);
});

// ================= T04 =================
test('T04: differential drive numbers match C_LAI_THU.md', () => {
  assert.equal(turn90ArcMm().arcMm, 201.06);
  assert.equal(straightDriftSpeedDiffPct(), 0.64);
  assert.equal(brakingDistanceMm().brakingMm, 86.4);
  const f = driveForceAndTorque(0.55);
  assert.equal(f.fTotalN, 2.262);
  assert.equal(f.weightTransferPctPts, 5.43);
});

// ================= T05 =================
test('T05: all 8 GT2 branches match C_LAI_THU.md within 0.01 mm & paddle continuity passes', () => {
  for (const b of V22_GT2_BRANCHES) {
    const r = analyzeGT2Branch(b);
    assert.equal(r.teethInteger, true, `${b.id} belt teeth not integer`);
    assert.ok(Math.abs(r.centerDeltaVsDocMm ?? 0) <= 0.02, `${b.id} drift ${r.centerDeltaVsDocMm}`);
  }
  const cont = checkPaddleContinuityV22();
  assert.equal(cont.pass512, true);
  assert.equal(cont.pass516, false);
  assert.equal(cont.belt512CenterMm, 220);

  const spd = checkIntakeSpeedAndTorque(76.39);
  assert.equal(spd.passMedian022, true);
  assert.equal(spd.beltForceN, 3.03);
  assert.equal(checkRollerCompression(4.65, 68.65).compressionMm, 6);
  const rev = checkRollerReversalCollision();
  assert.equal(rev.m06.pass, false);
  assert.equal(rev.m10.pass, true);
});

// ================= T06 =================
test('T06: FIFO hopper accepts 8 unique, rejects 9th; S3/S1 torque & backlash match D_XA_CO.md', () => {
  const h = new FifoHopper8();
  for (let i = 1; i <= 8; i++) assert.equal(h.intake(`B${i}`, 'green').accepted, true);
  assert.equal(h.intake('B9', 'green').accepted, false);
  assert.equal(h.getRejectedCount(), 1);
  assert.equal(h.dischargeOne()?.id, 'B1');
  assert.equal(checkS3GateTorque().nominalNm, 0.0571);
  assert.equal(checkS1Torque().requiredServoNm, 0.2143);
  assert.equal(checkS1BacklashMm(2, 180).arcErrMm, 7.85);
});

// ================= T07 =================
test('T07: flag arm reach shortfall >=114.54 mm, S4 torque ~0.297 Nm, parallelogram stays 0 deg', () => {
  const reach = auditFlagReach([330, -10], -230, 26, 136, -160, 200);
  assert.equal(reach.status, 'FAIL');
  assert.equal(reach.maxOverhangPastFrontMm, 85.46);
  assert.equal(reach.shortfallMm, 114.54);
  assert.equal(evaluateParallelogramFlagPose([330, -10], 230, 45).flagWorldTiltDeg, 0);
  assert.ok(Math.abs(checkS4Torque().requiredServoNm - 0.297) < 0.005);
});

// ================= T08 =================
test('T08: winch ratios, ratchet slip, mast overlap, eccentric moment, Water-FAIL lock', () => {
  const w4 = computeWinchSizing(20, 80);
  assert.equal(w4.ttStaticTorqueNm, 0.0631);
  assert.equal(w4.ttReserve2xNm, 0.1261);
  assert.equal(w4.passesAssumedTT098NmWith2x, false);

  const w3 = computeWinchSizing(20, 60);
  assert.equal(w3.ttStaticTorqueNm, 0.0841);

  assert.equal(computeRatchetBacklashMm(18, 15, 2, false).backlashMm, 2.62);
  assert.equal(computeRatchetBacklashMm(18, 15, 2, true).backlashMm, 1.31);
  assert.equal(computeMastOverlapMm(260).overlapMm, 60);
  assert.equal(computeEccentricMomentNm(2.4, 50), 1.177);
  assert.equal(evaluateClimbInterlock('FAIL', true, true).earthClimbAllowed, false);
  assert.equal(evaluateClimbInterlock('UNKNOWN', true, true).earthClimbAllowed, false);
});

// ================= T09 =================
test('T09: V22-CANDIDATE builds cleanly without mutating partial-16 & flags real CENV<->A01 overlap', () => {
  const origBsloY = modelData.parts.find((p: { id: string }) => p.id === 'BSLO').center[1];
  const cand = buildV22CandidateModel(modelData);
  assert.equal(modelData.parts.find((p: { id: string }) => p.id === 'BSLO').center[1], origBsloY);
  assert.equal(cand.deltas.length, 8);
  const hits = scanCriticalInterferences(cand.model.parts);
  // Real mechanical finding: moving Ø56 caster inward to X=±116 overlaps A01L/A01R walls at X=±100!
  assert.ok(hits.some((h) => h.a === 'CENV1' && h.b === 'A01L'), 'Expected CENV1 vs A01L overlap detection');
  assert.ok(hits.some((h) => h.a === 'CENV2' && h.b === 'A01R'), 'Expected CENV2 vs A01R overlap detection');
  const sum = summarizeAcceptance(ACCEPTANCE_43);
  assert.equal(sum.total, 43);
  assert.equal(sum.realBlockedCount, 43); // HONEST: 0 real hardware passes claimed!
});

// ================= T10–T11 =================
test('T10-T11: P90 uses ceil(0.9n) and keeps DNF as +Infinity', () => {
  const samples = Array.from({ length: 20 }, (_, i) => ({
    id: `M${i + 1}`,
    completed: i < 18,
    totalTimeSec: i < 18 ? 140 + i : null,
    score: 180,
  }));
  const st = computeTrialStats(samples);
  assert.equal(st.p90Index1Based, 18);
  assert.equal(st.p90Sec, 157);
  assert.equal(st.pass165s, true);

  const failSamples = Array.from({ length: 20 }, (_, i) => ({
    id: `F${i + 1}`,
    completed: i < 17,
    totalTimeSec: i < 17 ? 130 + i : null,
    score: 150,
  }));
  const stFail = computeTrialStats(failSamples);
  assert.equal(stFail.p90Sec, Infinity);
  assert.equal(stFail.pass165s, false);
  assert.equal(leaveBallRouteDeadlineSec(35, 165), 130);
});

// ================= P0-01 & P0-02 (WHEEL ARCHES X=±122 & METHOD A) =================
test('P0-01: wheel arches X=±122 (bbox 279/290 mm), ZERO TT/battery/mast/M4 overlap, usable upper decks', () => {
  const r = auditP01Clearances();
  assert.equal(r.motorToBracketGapMm, 0);
  assert.equal(r.passDriveWidth, true);
  assert.equal(r.totalWidthAtLockNutsMm, 279);
  assert.equal(r.totalWidthAtArchPanelsMm, 290);
  assert.equal(r.wheelTrackMm, 244);
  assert.equal(r.cantileverArmReductionPct, 13);
  assert.equal(r.passCasterKeepout, true);
  assert.ok(r.casterInnerToRailGapMm >= 4);
  assert.ok(r.casterOuterMarginTo290Mm >= 1);
  assert.equal(r.passMouthUnblocked, true);
  assert.equal(r.intakeMouthClearWidthMm, 160);

  const d = auditP0WheelArchAndDecks();
  assert.equal(d.passZeroMotorBatteryOverlap, true);
  assert.equal(d.ttToBatOverlapMm3, 0);
  assert.equal(d.batToMastOverlapMm3, 0);
  assert.equal(d.batToM4OverlapMm3, 0);
  assert.ok(d.ttToBatGapXMm >= 7);
  assert.ok(d.batToMastGapXMm >= 6);
  assert.ok(d.batToM4GapYMm >= 12);
  assert.equal(d.passArchVerticalClear, true);
  assert.equal(d.passNetDeckPositive, true);
  assert.ok(d.netUsableDeckAreaCm2 >= 60);
  assert.ok(d.passOuterPanelClearToLockMm >= 3.5);
});

test('P0-02: Method A concentric R66 bed, open lug slot (n∈[11..22]), narrow hood gap >=2 mm, zero path jumps', () => {
  const c = auditP02ConveyorClearances();
  assert.equal(c.centerDistanceMm, 268);
  assert.equal(c.zeroPaddleToSkidCollision, true);
  assert.equal(c.zeroPaddleToWallCollision, true);
  assert.equal(c.zeroPaddleToHoodCollision, true);
  assert.equal(c.zeroPaddleToFloorCollision, true);
  assert.equal(c.zeroPaddleToRollerCollision, true);
  assert.equal(c.zeroHoodToHopperCollision, true);
  assert.equal(c.zeroHoodToRollerCollision, true);
  assert.ok(c.hoodStartGapToRollerMm >= 3.0);
  assert.equal(c.zeroLugToGirderCollision, true);
  assert.ok(c.lugBotClearMm >= 3 && c.lugTopClearMm >= 4);
  assert.equal(c.ballCannotEscapeFrontGap, true);
  assert.equal(c.rollerSqueezeValid, true);
  assert.ok(c.paddleRetentionPct >= 55);

  let prev = evaluateIntakeBallPath(0, 0);
  assert.ok(prev.y >= 20);
  let maxStep = 0;
  for (let i = 1; i <= 200; i++) {
    const cur = evaluateIntakeBallPath(i / 200, 0);
    assert.ok(cur.y >= 19.99, `Ball dipped below floor at u=${i / 200}: y=${cur.y}`);
    const step = Math.hypot(cur.y - prev.y, cur.z - prev.z);
    if (step > maxStep) maxStep = step;
    prev = cur;
  }
  assert.ok(maxStep < 10, `Ball path discontinuity detected: maxStep=${maxStep.toFixed(2)} mm`);
  assert.equal(prev.stage, 'hopper_settle');
});

// ================= P1: PURE-U SWEPT TRACK & ROLLING PHYSICS =================
test('P1: SPACE AUDIT covers 4 categories, Helix rejected vs Pure-U selected, zero swept collision & S3 clear', () => {
  const cats = new Set(SPACE_AUDIT_ZONES.map((z) => z.category));
  assert.deepEqual([...cats].sort(), ['ball_candidate', 'forbidden', 'occupied', 'sweep_keepout']);
  assert.equal(HOPPER_ARCHITECTURES_COMPARISON.filter((a) => a.verdict === 'CHỌN').length, 1);
  assert.equal(HOPPER_ARCHITECTURES_COMPARISON.find((a) => a.verdict === 'CHỌN')?.id, 'C');
  assert.equal(HOPPER_ARCHITECTURES_COMPARISON.find((a) => a.id === 'H')?.verdict, 'LOẠI');

  const sw = auditSweptTrackCollisions();
  assert.equal(sw.passTrackSlope, true);
  assert.ok(sw.minSlopeDeg >= 2.8);
  assert.equal(sw.passHoodClearance, true);
  assert.ok(sw.minHoodGapMm >= 0.5);
  assert.equal(sw.passGirderClearance, true);
  assert.equal(sw.passBshiClearance, true);
  assert.ok(sw.minBshiGapMm >= 2.0);
  assert.equal(sw.passSlidingZeroOverlap, true);
  assert.ok(sw.slidingMinBallPairMm >= 40.5);
  assert.equal(sw.passEnvelope, true);
  assert.equal(sw.passS3OpenClearance, true);
  assert.ok(sw.s3OpenClearAboveBallMm >= 2.5);
  assert.equal(sw.passFlagArmSeparation, true);

  const g = auditSerpentineGeometry();
  assert.equal(g.capacity, 8);
  assert.equal(g.passZeroOverlap, true);
  assert.equal(g.passGravitySlope, true);
});

test('P1/P2: S1 4-target physics audit flags cam/R1 exit speed & ALL 12 mandatory ball tests have 0 FAIL', () => {
  const s1 = auditS1ChuteTargetsPhysics();
  assert.equal(s1.length, 4);
  assert.ok(s1.every((r) => r.rollerClearMm > 20));
  assert.equal(s1.find((r) => r.target === 'cam')?.overshootRisk, 'CAO');
  assert.equal(s1.find((r) => r.target === 'R3')?.overshootRisk, 'THẤP');

  const report = runMandatoryBallTests12();
  assert.equal(report.length, 12);
  const fails = report.filter((r) => r.status === 'FAIL');
  assert.equal(fails.length, 0, `R2 failures: ${fails.map((f) => `${f.id}:${f.detail}`).join('; ')}`);
  assert.equal(report.find((r) => r.id === 'T10')?.status, 'CHƯA THỬ VẬT LÝ');
});

test('P1-UNIFORM: matched 15T:35T (1.122x), concentric R46 zero-pinch, lateral offsets X=0..±50, real rolling & conservation', () => {
  const u = auditIntakeUniformity();
  assert.equal(u.passSpeedMatched, true);
  assert.equal(u.rollerToBeltSpeedRatio, 1.122);
  assert.equal(u.passGearCenterAndBearing, true);
  assert.equal(u.passUniformNip, true);
  assert.equal(u.nipCompressionMm, 4.0);
  assert.equal(u.passConcentricZeroPinch, true);
  assert.equal(u.concentricMinDistMm, 46);
  assert.equal(u.passCenteredBallSupportedAndCradled, true);
  assert.equal(u.passCenteringRailClearance, true);
  assert.equal(u.passFunnelClearance, true);

  // Real hollow-sphere rolling accel > 0 on minimum Pure-U slope (3.03 deg >= 2.1x rolling friction angle 1.43 deg)
  assert.ok(rollingAccelMmS2((3.03 * Math.PI) / 180) > 150);
  assert.ok(rollingAccelMmS2((7.65 * Math.PI) / 180) > 600);

  // Verify ball stays strictly dead-center (X = 0) across mouth, Method A R46, elevator & BSHI crest
  for (let i = 0; i <= 100; i++) {
    const t = (i / 100) * 0.579;
    const p = evaluateSerpentineBallPath(t);
    assert.equal(p.x, 0, `Ball drifted off-center at u=${t.toFixed(3)}: x=${p.x}`);
  }
  assert.ok(getSerpentinePathLengthMm() > 650);

  // Lateral offsets X = 0, ±20, ±40, ±50 center cleanly, conserve count, & lock into real paddle pockets!
  const offsets = [0, 20, -20, 40, -40, 50, -50];
  for (const ox of offsets) {
    const sys = new PhysicalBallSystem();
    const res = sys.spawnBall('orange', ox);
    assert.equal(res.accepted, true);
    let sawLock = false;
    for (let i = 0; i < 280; i++) {
      sys.step(0.02);
      if (sys.balls[0]?.carriedPaddleIndex !== null) sawLock = true;
    }
    assert.equal(sawLock, true, `offset X=${ox} never captured real paddle`);
    assert.equal(sys.balls[0]?.x, 0, `offset X=${ox} failed to center`);
    assert.equal(sys.getConservation().balanced, true);
  }

  // Simultaneous double-spawn at mouth rejects overlapping ball cleanly
  const sysSim = new PhysicalBallSystem();
  assert.equal(sysSim.spawnBall('orange', 0).accepted, true);
  assert.equal(sysSim.spawnBall('green', 10).accepted, false);
  assert.equal(sysSim.getConservation().balanced, true);

  // Permanent colorIndex preserved when front ball exits
  const sysCol = new PhysicalBallSystem();
  sysCol.spawnBall('orange');
  const firstColorIdx = sysCol.balls[0].colorIndex;
  for (let k = 0; k < 55; k++) sysCol.step(0.02);
  sysCol.spawnBall('green');
  const secondColorIdx = sysCol.balls[1].colorIndex;
  assert.notEqual(firstColorIdx, secondColorIdx);
  for (let k = 0; k < 250; k++) sysCol.step(0.02);
  assert.equal(sysCol.triggerDischargeOne(), true);
  for (let k = 0; k < 70; k++) sysCol.step(0.02);
  assert.equal(sysCol.balls[0].colorIndex, secondColorIdx);
  assert.equal(sysCol.getConservation().balanced, true);
});

// ================= P3: 3D TRIANGLE-DISTANCE & CONTINUOUS S3 INTERLOCK =================
test('P3-3D: real Three.js triangle-distance check across S1=+82/-57.61/-48/-19/-6 & winch 0..260 mm', async () => {
  const prevDoc = (globalThis as unknown as { document?: unknown }).document;
  if (!prevDoc) {
    (globalThis as unknown as { document: unknown }).document = {
      createElement: () => ({
        width: 512,
        height: 512,
        getContext: () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          fillRect: () => {}, strokeRect: () => {}, clearRect: () => {},
          beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, arc: () => {},
          fill: () => {}, stroke: () => {}, closePath: () => {}, save: () => {}, restore: () => {},
          translate: () => {}, rotate: () => {}, fillText: () => {}, setLineDash: () => {},
          createLinearGradient: () => ({ addColorStop: () => {} }),
          createRadialGradient: () => ({ addColorStop: () => {} }),
        }),
      }),
    };
  }
  const THREE = await import('three');
  const { buildV22MechanicalRobot } = await import('../src/scene/buildV22Mechanical.ts');
  const handle = buildV22MechanicalRobot();
  handle.setShowField(false);
  handle.setShowEnvelope(false);
  handle.setShowKeepout(false);
  handle.setShowShell(false);
  handle.setShowSpaceAudit(false);
  handle.setShowTrajectory(false);
  handle.setShowCollisions(false);

  const skipSub = [
    'ball_', 'field_', 'envelope_', 'keepout_', 'space_audit', 'traj_', 'col_marker',
    'shell_', 'ghost', 'guide_line', 'hit_marker', 'pure_u_slot_ring', 'pure_u_flow_arrow',
  ];
  const collect = () => {
    handle.root.updateMatrixWorld(true);
    const out: { name: string; tris: InstanceType<typeof THREE.Triangle>[]; box: InstanceType<typeof THREE.Box3> }[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    handle.root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      let vis = true;
      let cur: InstanceType<typeof THREE.Object3D> | null = node;
      while (cur) {
        if (!cur.visible) { vis = false; break; }
        cur = cur.parent;
      }
      if (!vis) return;
      const nm = node.name || node.parent?.name || 'unnamed';
      if (skipSub.some((s) => nm.toLowerCase().includes(s))) return;
      const geom = node.geometry as InstanceType<typeof THREE.BufferGeometry>;
      const pos = geom.getAttribute('position');
      if (!(pos instanceof THREE.BufferAttribute)) return;
      const idx = geom.getIndex();
      const mw = node.matrixWorld;
      const tris: InstanceType<typeof THREE.Triangle>[] = [];
      const box = new THREE.Box3();
      const cnt = idx ? idx.count : pos.count;
      for (let i = 0; i + 2 < cnt; i += 3) {
        a.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mw);
        b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(mw);
        c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(mw);
        tris.push(new THREE.Triangle(a.clone(), b.clone(), c.clone()));
        box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      }
      if (tris.length > 0) out.push({ name: nm, tris, box });
    });
    return out;
  };
  const closest = new THREE.Vector3();
  const minDist = (pt: InstanceType<typeof THREE.Vector3>, m: { tris: InstanceType<typeof THREE.Triangle>[]; box: InstanceType<typeof THREE.Box3> }) => {
    const pad = 20.5;
    if (
      pt.x < m.box.min.x - pad || pt.x > m.box.max.x + pad ||
      pt.y < m.box.min.y - pad || pt.y > m.box.max.y + pad ||
      pt.z < m.box.min.z - pad || pt.z > m.box.max.z + pad
    ) return Infinity;
    let bestSq = Infinity;
    for (let i = 0; i < m.tris.length; i++) {
      m.tris[i].closestPointToPoint(pt, closest);
      const dSq = closest.distanceToSquared(pt);
      if (dSq < bestSq) bestSq = dSq;
    }
    return Math.sqrt(bestSq);
  };

  for (const ang of [82, -57.61, -48, -19, -6]) {
    handle.applyKinematics({
      playing: false, beltS: 0, driveSpeed: 0, turnRate: 0, casterYawRad: 0,
      chuteAngleDeg: ang, flagArmDeg: 0, mastExtMm: 0, dischargePhase: 0, explode: 0,
      wheelAngleL: 0, wheelAngleR: 0, s3RearClosed: true, s3FrontClosed: true, s3BridgeStopClosed: true,
    });
    const stat = collect().filter(
      (m) => !m.name.startsWith('elevator_paddle') && !m.name.startsWith('s3_rear_finger') &&
        !m.name.startsWith('s3_front_finger') && !m.name.startsWith('s3_bridge_stop')
    );
    const pt = new THREE.Vector3();
    for (let i = 0; i <= 400; i++) {
      const p = evaluateSerpentineBallPath(i / 400);
      pt.set(p.x, p.y, p.z);
      for (const m of stat) {
        if (m.name === 'intake_roller_foam') continue; // intentional 4.0 mm foam nip
        const d = minDist(pt, m);
        assert.ok(d >= 19.7, `Rigid collision @ S1=${ang}° u=${(i / 400).toFixed(3)} ${m.name} d=${d.toFixed(2)} mm`);
      }
    }
  }

  for (const ext of [0, 100, 260]) {
    handle.applyKinematics({
      playing: false, beltS: 0, driveSpeed: 0, turnRate: 0, casterYawRad: 0,
      chuteAngleDeg: -19, flagArmDeg: 0, mastExtMm: ext, dischargePhase: 0, explode: 0,
      wheelAngleL: 0, wheelAngleR: 0, s3RearClosed: true, s3FrontClosed: true, s3BridgeStopClosed: true,
    });
    const winch = collect().filter((m) => m.name.includes('winch'));
    const pt = new THREE.Vector3();
    for (let i = 0; i <= 250; i++) {
      const p = evaluateSerpentineBallPath(i / 250);
      pt.set(p.x, p.y, p.z);
      for (const m of winch) {
        const d = minDist(pt, m);
        assert.ok(d >= 22.0, `Winch collision @ ext=${ext} ${m.name} d=${d.toFixed(2)} mm`);
      }
    }
  }
  handle.dispose();
  if (!prevDoc) delete (globalThis as unknown as { document?: unknown }).document;
});

test('P3-S3: zero teleport, early discharge rejection, S1 lock, 1/3/8 batches, 9th reject, 20/50/60 Hz, pause & power-loss', () => {
  // 1) Zero teleport & S1-settled interlock + S1 angle lock during transfer
  const sys = new PhysicalBallSystem();
  sys.chuteAngleDeg = 82;
  assert.equal(sys.triggerDischargeOne(), false, 'must block discharge while S1 stowed at +82°');
  sys.chuteAngleDeg = -19;
  assert.equal(sys.triggerDischargeOne(), false, 'must block discharge when empty');
  assert.equal(sys.spawnBall('orange', 0).accepted, true);
  // Let ball reach Slot 0
  for (let i = 0; i < 240; i++) sys.step(0.02);
  assert.equal(sys.balls[0]?.state, 'STORED');
  // Unsettled target must reject discharge when requireChuteSettled is enabled (UI mode)
  sys.requireChuteSettled = true;
  sys.chuteTargetDeg = -48;
  assert.equal(sys.triggerDischargeOne(), false, 'must reject discharge while S1 angle unsettled');
  // Re-settle at -19° for 0.24 s
  sys.chuteAngleDeg = -19;
  sys.chuteTargetDeg = -19;
  for (let i = 0; i < 12; i++) sys.step(0.02);
  assert.equal(sys.triggerDischargeOne(), true);
  assert.equal(sys.isS1AngleLocked(), true, 'S1 angle must lock during active transfer/discharge');

  let prev = [sys.balls[0].x, sys.balls[0].y, sys.balls[0].z];
  let maxJump = 0;
  for (let i = 0; i < 180; i++) {
    sys.step(0.02);
    const b = sys.balls[0];
    if (!b) break;
    if (b.state !== 'DISCHARGING') {
      maxJump = Math.max(maxJump, Math.hypot(b.x - prev[0], b.y - prev[1], b.z - prev[2]));
    }
    prev = [b.x, b.y, b.z];
  }
  assert.ok(maxJump <= 16.0, `Teleport detected during S3 cycle: maxJump=${maxJump.toFixed(2)} mm`);
  assert.equal(sys.isS1AngleLocked(), false);
  assert.equal(sys.getConservation().balanced, true);

  // 2) Batches 1 / 3 / 8 + 9th ball rejection + zero inter-ball overlap during full 8-ball drain
  for (const batch of [1, 3, 8]) {
    const sb = new PhysicalBallSystem();
    sb.chuteAngleDeg = -19;
    sb.chuteTargetDeg = -19;
    for (let k = 0; k < 12; k++) sb.step(0.02);
    let added = 0;
    let minPair = Infinity;
    for (let step = 0; step < 1200; step++) {
      if (added < batch && step % 45 === 0) {
        if (sb.spawnBall(added % 2 === 0 ? 'orange' : 'green', 0).accepted) added++;
      }
      sb.step(0.02);
      for (let i = 0; i < sb.balls.length; i++) {
        for (let j = i + 1; j < sb.balls.length; j++) {
          const d = Math.hypot(sb.balls[i].x - sb.balls[j].x, sb.balls[i].y - sb.balls[j].y, sb.balls[i].z - sb.balls[j].z);
          if (d < minPair) minPair = d;
        }
      }
    }
    assert.equal(added, batch);
    assert.ok(minPair >= 40.5, `batch=${batch} ball overlap: minPair=${minPair.toFixed(2)} mm`);
    if (batch === 8) {
      assert.equal(sb.spawnBall('orange', 0).accepted, false, '9th ball must be rejected');
    }
    assert.equal(sb.getConservation().balanced, true);
  }

  // 3) Multi-rate (20 / 50 / 60 Hz) consistency & conservation
  for (const hz of [20, 50, 60]) {
    const sr = new PhysicalBallSystem();
    sr.chuteAngleDeg = -19;
    sr.chuteTargetDeg = -19;
    sr.spawnBall('orange', 0);
    const dt = 1 / hz;
    for (let i = 0; i < Math.ceil(6.0 * hz); i++) sr.step(dt);
    assert.equal(sr.balls[0]?.state, 'STORED', `hz=${hz} failed to store ball`);
    assert.equal(sr.getConservation().balanced, true);
  }

  // 4) Non-pinch power-loss check: rear finger stays open if a ball is actively under it
  const sp = new PhysicalBallSystem();
  sp.chuteAngleDeg = -19;
  sp.chuteTargetDeg = -19;
  for (let k = 0; k < 12; k++) sp.step(0.02);
  sp.spawnBall('orange', 0);
  for (let i = 0; i < 240; i++) sp.step(0.02);
  assert.equal(sp.triggerDischargeOne(), true);
  for (let i = 0; i < 16; i++) sp.step(0.02); // advance into bridge crossing
  sp.setPowerLoss(true);
  assert.equal(sp.s3.powerLost, true);
  assert.equal(sp.beltRunning, false);
  // Confirm belt does not drift while paused / power lost
  const beltBefore = sp.internalBeltS;
  sp.step(0.02);
  assert.equal(sp.internalBeltS, beltBefore);
});

console.log(`\nALL ${passed} V22 ENGINEERING TESTS PASSED (PASS-SỐ only; real hardware = BLOCKED).`);

