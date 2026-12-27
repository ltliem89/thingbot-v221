import assert from 'node:assert/strict';
import {
  QA5_SPEC,
  computeQa5BomAndDesign,
  computeQa5TangentCable2D,
  createQa5SimState,
  runQa5PowerCutMatrix,
  stepQa5Sim,
  captureQa5Snapshot,
} from '../src/domain/qa5ClimbPhysics';
import { auditQa5FullTravel } from '../src/domain/f1CollisionAudit';
import { buildV22MechanicalRobot } from '../src/scene/buildV22Mechanical';
import { buildF1FullRobot } from '../src/scene/buildF1FullRobot';
import { computeF1FullFrame } from '../src/domain/f1FullKinematics';

// Minimal canvas stub for Node Three.js geometry builders (field.ts)
const stubCtx = {
  fillRect() {},
  beginPath() {},
  arc() {},
  fill() {},
  stroke() {},
  fillText() {},
  moveTo() {},
  lineTo() {},
  setTransform() {},
  clearRect() {},
  save() {},
  restore() {},
  translate() {},
  rotate() {},
  scale() {},
  measureText: () => ({ width: 10 }),
  createLinearGradient: () => ({ addColorStop() {} }),
};
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 256, height: 256, getContext: () => stubCtx }),
};

// 1. Exact formula check: T = SF2 * (m*(9.81 + 0.5) + F_phu) * 0.0126 / (2 * 8 * 0.70)
const design = computeQa5BomAndDesign('sq30');
const expectedNoAux = (2 * (2.4 * (9.81 + 0.5)) * 0.0126) / (2 * 8 * 0.7);
assert.ok(
  Math.abs(design.torqueFormulaNoAuxNm - expectedNoAux) < 1e-5,
  `Torque formula mismatch: ${design.torqueFormulaNoAuxNm} vs ${expectedNoAux}`
);
assert.ok(design.torqueFormulaWithAuxNm > design.torqueFormulaNoAuxNm, 'F_phu must increase torque');

// 2. BOM QA4+QA5 & CoG alignment <= 15 mm (both empty & +9, NO counterweight)
assert.ok(design.withinRule2400gDry && design.withinRule2400gLoaded9, 'Mass exceeds 2400 g!');
assert.ok(design.cogAlignedWithin15mm, 'CoG offset exceeds 15 mm!');
assert.ok(design.hookOffsetDryTotalMm <= 15 && design.hookOffset9TotalMm <= 15);
assert.ok(design.latchOverlapMm >= QA5_SPEC.minOverlapMm, 'Mast overlap < 130 mm at latch');
assert.ok(design.drumGrooveFitsWidth, '10 turns x 1.32 mm must fit 16 mm drum');
assert.ok(design.pawlSingleRatedFullLoadOk, 'Single pawl must safely handle full catch load');

// 3. Exact 2:1 tangent cable: zero core penetration across full mast travel 0..260
for (const ext of [0, 50, 100, 150, 187, 220, 260]) {
  const c = computeQa5TangentCable2D(ext);
  assert.equal(c.penetratesDrumCore, false, `Cable penetrates drum core at ext=${ext}`);
  assert.ok(c.minDistSeg2ToDrumCenterMm >= QA5_SPEC.drumEffectiveRadiusMm - 0.02);
  assert.ok(c.minDistSeg1ToPulleyCenterMm >= QA5_SPEC.hookPulleyRadiusMm - 0.02);
}

// 4. Full power-cut matrix (with & without ratchet across lift & hold phases, 60s droop)
const matrix = runQa5PowerCutMatrix('sq30');
assert.equal(matrix.length, 6);
for (const r of matrix) {
  if (r.ratchetEnabled) {
    assert.equal(r.hitFloor, false, `${r.caseLabel} unexpectedly hit floor!`);
    assert.ok(r.catchPhaseDeg >= 0 && r.catchPhaseDeg <= QA5_SPEC.pawlOffsetDeg + 0.5);
    assert.ok(r.droop60sMm <= QA5_SPEC.droop60sLimitMm, `${r.caseLabel} droop ${r.droop60sMm} > 2 mm`);
    assert.equal(r.catchState, 'CAUGHT');
  } else {
    // Control case MUST fall to Y=0!
    assert.equal(r.hitFloor, true, `${r.caseLabel} MUST fall to floor without ratchet!`);
    assert.equal(r.catchState, 'HIT_FLOOR');
    assert.ok(r.impactSpeedMmS > 200, 'Expected real free-fall impact speed');
  }
}

// 5. Controlled lowering check: S5 only releases AFTER M4 picks up load
const normalSim = createQa5SimState({
  barSection: 'sq30',
  targetLiftMm: 50,
  ballLoadCount: 9,
  ratchetEnabled: true,
  autoCutMode: 'none',
});
let sawHold = false;
let s5BeforeMotor = false;
for (let i = 0; i < 600 && !normalSim.finished; i++) {
  stepQa5Sim(normalSim, 0.05);
  const s = captureQa5Snapshot(normalSim);
  if (s.phase === 'holding') sawHold = true;
  if (s.phase === 'controlled_lower' && s.s5ReleaseFrac > 0.05 && s.motorTorqueNm <= 0.005) {
    s5BeforeMotor = true;
  }
}
assert.equal(sawHold, true, 'Simulation never reached holding phase');
assert.equal(s5BeforeMotor, false, 'S5 released BEFORE M4 picked up load!');
assert.equal(normalSim.phase, 'done');

// 6. Real 3D full-travel collision audit & stowed envelope check
const v22 = buildV22MechanicalRobot();
v22.setF1HostMode(true);
v22.setQa5MastOverride(true);
v22.applyKinematics({
  playing: false,
  beltS: 0,
  driveSpeed: 0,
  turnRate: 0,
  casterYawRad: 0,
  chuteAngleDeg: 0,
  flagArmDeg: 0,
  mastExtMm: 0,
  dischargePhase: 0,
  explode: 0,
  wheelAngleL: 0,
  wheelAngleR: 0,
});
const f1 = buildF1FullRobot('610', 'B', 'improved');
f1.applyFrame(computeF1FullFrame(0, '610', 'load_hold', undefined, 90), 0);
const audit = auditQa5FullTravel(v22.root, f1, 'sq30');
assert.equal(audit.clashes.length, 0, `QA5 clashes found: ${JSON.stringify(audit.clashes)}`);
assert.equal(audit.stowedWithin500Y, true, `QA5 stowed maxY=${audit.stowedMaxYMm} > 500`);
assert.equal(audit.cableZeroCorePenetration, true);

console.log('QA5 TESTS OK!');
console.log('DESIGN:', {
  dryG: design.qa5DryMassG,
  load9G: design.qa5Loaded9MassG,
  cogDry: design.cogDryMm,
  cog9: design.cogLoaded9Mm,
  hook: [design.hookPivotX, design.hookPivotZ],
  offDryMm: design.hookOffsetDryTotalMm,
  off9Mm: design.hookOffset9TotalMm,
  latchExtMm: design.latchExtMm,
  latchOverlapMm: design.latchOverlapMm,
  T_noAuxNm: design.torqueFormulaNoAuxNm,
  T_withAuxNm: design.torqueFormulaWithAuxNm,
  shaftVM_MPa: design.shaftVonMisesMPa,
  shaftDeflMm: design.shaftDeflectionMm,
  pawlCatchPeakN: design.pawlSingleLoadCatchPeakN,
  pawlPinShearMPa: design.pawlPinShearCatchMPa,
  pawlToothBendMPa: design.pawlToothBendCatchMPa,
});
console.log('AUDIT:', {
  status: audit.status,
  stowedMaxYMm: audit.stowedMaxYMm,
  stowedBbox: audit.stowedBbox,
  clashes: audit.clashes.length,
  cableMinDistMm: audit.cableMinDistToDrumMm,
});
console.log('MATRIX:');
for (const r of matrix) {
  console.log(
    `  ${r.caseLabel} | cutY=${r.cutLiftMm} | phase=${r.catchPhaseDeg}° | droop=${r.droop60sMm}mm | DAF=${r.catchImpactFactor}x | hitFloor=${r.hitFloor} | impact=${r.impactSpeedMmS}mm/s`
  );
}
