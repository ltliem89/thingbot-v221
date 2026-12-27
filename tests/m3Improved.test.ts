import assert from 'node:assert/strict';
import {
  auditPetFlapTrajectory,
  buildWedgeGeometry,
  compareSecondaryRatios,
  computeBeltVerticalPullN,
  computeRollerMassBreakdown,
  evalPetFlapCurve,
  getPetFlapProperties,
  M3_IMP_CONST,
  solveRollerSeriesEquilibrium,
  solveSecondaryBeltGeometry,
} from '../src/domain/m3ImprovedMechanics';
import {
  captureFull9Snapshot,
  createFull9SimState,
  resumeFull9DischargeFromPause,
  stepFull9Sim,
} from '../src/domain/m3Full9Physics';
import {
  computeBall9ClearanceAtLatchMm,
  computeCrestHoodPaddleClearanceMm,
  computeSlideGateClearanceReport,
} from '../src/domain/m3Qa4Mechanics';

function run() {
  // 1) Nêm đáy phẳng 0.5 / 1.0 mm, KHÔNG xuyên sân Y=0
  for (const c of [0.5, 1.0] as const) {
    const w = buildWedgeGeometry(c);
    assert.equal(w.minY, c, `Wedge minY must equal clearance ${c}`);
    assert.ok(w.minY > 0, 'Wedge must never penetrate field Y=0');
    for (const [, y] of w.profileZY) {
      assert.ok(y >= c - 1e-6, `Profile point y=${y} below clearance ${c}`);
    }
    assert.equal(w.noseTopY, c + M3_IMP_CONST.wedgeNoseTipThickMm);
  }
  console.log('[OK] 1. Wedge flat bottom 0.5 / 1.0 mm, zero field penetration.');

  // 2) Lá PET 0.15 mm từ Y=14 tới Y=38 tại Z=64, kiểm tra quỹ đạo uốn bảo toàn độ dài
  assert.equal(M3_IMP_CONST.petBotY, 14);
  assert.equal(M3_IMP_CONST.petTopY, 38);
  assert.equal(M3_IMP_CONST.petZ, 64);
  assert.equal(M3_IMP_CONST.petThickMm, 0.15);
  const restCurve = evalPetFlapCurve(0, 12, 'cantilever');
  assert.equal(restCurve[0].z, 64);
  assert.equal(restCurve[0].y, 38);
  assert.ok(Math.abs(restCurve[restCurve.length - 1].y - 14) < 1e-6);
  const petAudit05 = auditPetFlapTrajectory(0.5);
  const petAudit10 = auditPetFlapTrajectory(1.0);
  const petProps = getPetFlapProperties(0.5);
  assert.ok(petAudit05.curveLengthErrorMm < 0.05, 'PET curve must conserve length');
  assert.ok(petAudit05.passesScoopClearance, `PET scoop gap too small: ${petAudit05.minGapToScoopMm}`);
  assert.ok(petAudit05.passesAssistClearance, `PET assist gap too small: ${petAudit05.minGapToAssistRollerMm}`);
  assert.ok(petAudit10.passesScoopClearance && petAudit10.passesAssistClearance);
  console.log(
    `[OK] 2. PET 0.15mm Y14..38 Z64: scoopGap=${petAudit05.minGapToScoopMm}mm, assistGap=${petAudit05.minGapToAssistRollerMm}mm, lenErr=${petAudit05.curveLengthErrorMm}mm, clampedF@10mm=${petProps.clampedForceAt10mmN.toFixed(3)}N (${petProps.ratioToBallWeight.toFixed(2)}x ball).`
  );

  // 3) Dung sai rãnh trượt Ø6/10 và Ø5/14
  assert.equal(M3_IMP_CONST.frontShaftDiaMm, 6);
  assert.equal(M3_IMP_CONST.frontMaxLiftMm, 10);
  assert.equal(M3_IMP_CONST.assistShaftDiaMm, 5);
  assert.equal(M3_IMP_CONST.assistMaxLiftMm, 14);
  assert.equal(Number((M3_IMP_CONST.frontShaftDiaMm + M3_IMP_CONST.frontSlotTolMm).toFixed(2)), 6.3);
  assert.equal(Number((M3_IMP_CONST.assistShaftDiaMm + M3_IMP_CONST.assistSlotTolMm).toFixed(2)), 5.3);
  console.log('[OK] 3. Slotted bearing plate tolerances Ø6.30×10 & Ø5.30×14 verified.');

  // 4 & 6) Đai phụ GT2-156 (38T/16T) vs GT2-150 (32T/16T), bù tăng đai 2 trục & báo trung thực lỗi khe hở
  const cmp = compareSecondaryRatios(90);
  const r38 = cmp.find((r) => r.ratioId === '38_16')!;
  const r32 = cmp.find((r) => r.ratioId === '32_16')!;
  assert.ok(r38.allPosesValidOnTarget, `38T/16T on GT2-156 must be valid across all lift poses: ${r38.worstIssue}`);
  assert.ok(r38.minIdlerUpperGapMm > 1.5, `38T/16T upper span gap=${r38.minIdlerUpperGapMm}mm`);
  for (const lf of [0, 5, 10]) {
    for (const la of [0, 7, 14]) {
      const p38 = solveSecondaryBeltGeometry('38_16', lf, la, 156);
      assert.ok(Math.abs(p38.lengthErrorMm) < 0.05, `38/16 belt err=${p38.lengthErrorMm} at (${lf},${la})`);
      const p32 = solveSecondaryBeltGeometry('32_16', lf, la, 150);
      assert.ok(Math.abs(p32.lengthErrorMm) < 0.05, `32/16 belt err=${p32.lengthErrorMm} at (${lf},${la})`);
    }
  }
  assert.ok(!r32.allPosesValidOnTarget, '32T/16T must honestly report idler clearance failure at max combined lift');
  assert.ok(r32.gt2156SlackRestMm > 5, '32T/16T on GT2-156 must honestly report excess slack');
  console.log(
    `[OK] 4 & 6. Belts: 38T/16T GT2-156 VALID (minUpperGap=${r38.minIdlerUpperGapMm}mm, travel=${r38.idlerTravelMm}mm, wrapA=${r38.minWrapAssistDeg}°); 32T/16T GT2-150 FLAGGED (minUpperGap=${r32.minIdlerUpperGapMm}mm, issue="${r32.worstIssue}").`
  );

  // 5) Trục ống Ø6/4 & Ø5/3 đầu đặc, trọng lực, lực căng đai, cân bằng NỐI TIẾP (không cộng lực)
  const frontAlu = computeRollerMassBreakdown('front', 'alu', '38_16');
  const frontSteel = computeRollerMassBreakdown('front', 'steel', '38_16');
  const assistAlu = computeRollerMassBreakdown('assist', 'alu', '38_16');
  assert.ok(frontAlu.massSavedPct > 25 && assistAlu.massSavedPct > 20, 'Hollow tube must save shaft mass');
  assert.ok(frontAlu.totalMovingMassG < frontSteel.totalMovingMassG);
  const pullF = computeBeltVerticalPullN('front', '38_16', 0, 0, 1.2);
  const eq = solveRollerSeriesEquilibrium({
    totalOverlapMm: 3.5,
    maxLiftMm: 10,
    weightDownN: frontAlu.weightN,
    beltDownN: pullF.fyDownN,
    kSpringTotalNpmm: 0.02,
    springPreloadDownN: -(frontAlu.weightN + pullF.fyDownN) + 0.05,
    kFoamNpmm: 0.08,
    maxFoamCompMm: 6.0,
  });
  assert.equal(eq.regime, 'series_balanced');
  assert.ok(eq.balanceErrorN < 1e-4, `Series balance error must be ~0, got ${eq.balanceErrorN}`);
  assert.ok(Math.abs(eq.equilibriumForceN - eq.foamForceN) < 1e-3);
  assert.ok(Math.abs(eq.equilibriumForceN - eq.carrierTotalDownN) < 1e-3);
  assert.ok(eq.equilibriumForceN < eq.foamForceN + eq.carrierTotalDownN, 'Must NEVER sum series forces');
  console.log(
    `[OK] 5. Hollow shafts: F_alu=${frontAlu.totalMovingMassG}g (-${frontAlu.massSavedPct}%), A_alu=${assistAlu.totalMovingMassG}g (-${assistAlu.massSavedPct}%), beltDownF=${pullF.fyDownN.toFixed(3)}N, seriesEq=${eq.equilibriumForceN.toFixed(4)}N (err=${eq.balanceErrorN}).`
  );

  // 7) Mô phỏng VẬT LÝ ĐA BÓNG THẬT 9 quả trên toàn xe F1-610 M3 Cải tiến (QA3: OBB 3D + ray nghiêng +10° cố định + khay gốc 141×175 mm)
  const sim = createFull9SimState({
    m3Rpm: 90,
    s1RailEnabled: true,
    improvedOpts: { wedgeClearanceMm: 0.5, secondaryRatio: '38_16', tubeMaterial: 'alu' },
  });
  while (!sim.finished) {
    stepFull9Sim(sim, 0.05);
  }
  const snap = captureFull9Snapshot(sim);
  for (const b of snap.balls) {
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.z), `Ball #${b.id} NaN`);
  }
  const conserved =
    snap.inFieldCount +
    snap.inElevatorCount +
    snap.inUCount +
    snap.inChuteOrFallCount +
    snap.settledInTrayCount +
    snap.jammedCount +
    snap.rolledBackCount +
    snap.droppedCount;
  assert.equal(conserved, 9, `Ball conservation violated: got ${conserved}`);
  assert.equal(
    snap.inFieldCount + snap.inElevatorCount,
    snap.inIntakeOrElevCount,
    'inFieldCount + inElevatorCount must match legacy inIntakeOrElevCount'
  );
  assert.equal(snap.s1RailYawDeg, 10, 'Improved M3 S1 angled rail must be +10°');
  assert.equal(snap.passedS3Count, 9, `Expected 9 balls passing S3, got ${snap.passedS3Count}`);
  assert.equal(snap.leftS1Count, 9, `Expected 9 balls leaving S1 edge, got ${snap.leftS1Count}`);
  assert.equal(snap.settledInTrayCount, 9, `Expected 9 balls settled in original tray, got ${snap.settledInTrayCount}`);
  assert.equal(snap.flatInTrayCount, 9, `Expected 9 balls flat on tray floor, got ${snap.flatInTrayCount}`);
  assert.equal(snap.stackedInTrayCount, 0, `Expected 0 stacked balls, got ${snap.stackedInTrayCount}`);
  assert.equal(snap.droppedCount, 0, `Expected 0 dropped balls, got ${snap.droppedCount}`);
  assert.equal(snap.s3Phase, 'done', 's3Phase must be done when all 9 balls settle flat in original tray');
  assert.ok(snap.maxRigidPenMm < 1.0, `maxRigidPenMm too high: ${snap.maxRigidPenMm} (${snap.maxRigidPenSource})`);
  assert.ok(snap.maxPinPenMm < 0.8, `maxPinPenMm too high: ${snap.maxPinPenMm}`);
  assert.ok(snap.maxPetPenMm < 0.5, `maxPetPenMm too high: ${snap.maxPetPenMm}`);
  assert.ok(snap.maxBallBallPenMm < 0.6, `maxBallBallPenMm too high: ${snap.maxBallBallPenMm}`);
  assert.ok(
    snap.maxTransitionJumpMm < 1.0,
    `maxTransitionJumpMm too high: ${snap.maxTransitionJumpMm} (${snap.maxTransitionJumpPair})`
  );
  console.log(
    `[OK] 7. QA3 Full 9-ball 3D physics (S1 rail +10°): t=${snap.t.toFixed(2)}s, phase=${snap.s3Phase}, all9InU=${snap.allNineInUTime}s, S3=${snap.passedS3Count}/9, leftS1=${snap.leftS1Count}/9, tray=${snap.settledInTrayCount}/9 (flat=${snap.flatInTrayCount}, stacked=${snap.stackedInTrayCount}), dropped=${snap.droppedCount}, jammed=${snap.jammedCount}, rolledBack=${snap.rolledBackCount}, history=${sim.history.length} snaps.`
  );
  console.log(
    `     Contacts: rigid=${snap.maxRigidPenMm.toFixed(3)}mm (${snap.maxRigidPenSource}), pin=${snap.maxPinPenMm.toFixed(3)}mm, pet=${snap.maxPetPenMm.toFixed(3)}mm, BB=${snap.maxBallBallPenMm.toFixed(3)}mm, jump=${snap.maxTransitionJumpMm.toFixed(3)}mm (${snap.maxTransitionJumpPair}), minGap=${snap.minGapMm.toFixed(3)}mm (${snap.minGapPair}).`
  );
  console.log(`     Finish reason: ${sim.finishReason}`);

  // 8) QA4: Mui cong đỉnh, cửa chéo trượt ống lồng 3 đốt (0 servo thêm, v·n ≡ 0), nạp 12 bóng ở 90 / 105 / 120 rpm
  const hoodGap = computeCrestHoodPaddleClearanceMm();
  const sg = computeSlideGateClearanceReport();
  const ball9Gap = computeBall9ClearanceAtLatchMm();
  assert.ok(hoodGap > 2.0, `Crest hood paddle clearance too tight: ${hoodGap}mm`);
  assert.ok(sg.stowedMaxZMm <= 146.0, `Stowed slide gate maxZ ${sg.stowedMaxZMm} > 146mm`);
  assert.ok(sg.bladeToMouthMinGapMm > 0, `Blade hits mouth wall: ${sg.bladeToMouthMinGapMm}mm`);
  assert.ok(sg.bladeToWedgeMinGapMm > 0, `Blade hits wedge: ${sg.bladeToWedgeMinGapMm}mm`);
  assert.ok(sg.bladeToRollerArmMinGapMm > 0, `Blade hits roller arm: ${sg.bladeToRollerArmMinGapMm}mm`);
  assert.ok(sg.bladeToRollerBotMinGapMm > 0, `Blade hits roller bottom: ${sg.bladeToRollerBotMinGapMm}mm`);
  assert.ok(sg.housingToV22ShelfMinGapMm > 0, `Housing hits V22 shelf: ${sg.housingToV22ShelfMinGapMm}mm`);
  assert.ok(sg.housingToWheelMinGapMm > 0, `Housing hits right wheel: ${sg.housingToWheelMinGapMm}mm`);
  assert.ok(sg.fenderToHousingMinGapMm > 0, `Fender hits housing: ${sg.fenderToHousingMinGapMm}mm`);
  assert.ok(sg.fenderToWheelMinGapMm > 0, `Fender hits right wheel: ${sg.fenderToWheelMinGapMm}mm`);
  assert.ok(ball9Gap > 0, `Blade hits ball #9 at latch: ${ball9Gap}mm`);

  for (const rpm of [90, 105, 120]) {
    const s12 = createFull9SimState({
      m3Rpm: rpm,
      ballCount: 12,
      initialPhaseMm: 0,
      funnelThroatWidthMm: 48,
      crestHoodEnabled: true,
      diverterGateEnabled: true,
      stopAtFull9Plus3: true,
    });
    while (!s12.finished && !s12.awaitingDischargeResume && s12.t < 32) {
      stepFull9Sim(s12, 0.05);
    }
    const snPause = captureFull9Snapshot(s12);
    assert.equal(snPause.s3Phase, 'paused_full9', `Expected pause at 9+3 for ${rpm} rpm (got ${snPause.s3Phase}, inU=${snPause.inUCount}, clr=${snPause.exitedClearCount}, flung=${snPause.flungFarCount}, atG=${snPause.atGateExcessCount})`);
    assert.equal(snPause.acceptedTotalCount, 9, `Accepted count must latch at 9 (${rpm} rpm)`);
    assert.equal(snPause.inUCount, 9, `All 9 accepted balls must be in U (${rpm} rpm)`);
    assert.equal(snPause.exitedClearCount, 3, `All 3 excess balls must exit clear (${rpm} rpm)`);
    assert.equal(snPause.flungFarCount, 0, `Zero flung-far balls allowed (${rpm} rpm)`);
    assert.equal(snPause.atGateExcessCount, 0, `No excess ball left at gate (${rpm} rpm)`);
    assert.equal(snPause.reSuckedCount, 0, `Zero re-suck allowed (${rpm} rpm)`);
    assert.equal(snPause.droppedCount, 0, `Zero dropped balls (${rpm} rpm)`);
    assert.ok(snPause.maxRigidPenMm < 1.0, `Rigid pen too high at ${rpm} rpm: ${snPause.maxRigidPenMm}`);
    assert.ok(snPause.maxTransitionJumpMm < 1.0, `Jump too high at ${rpm} rpm: ${snPause.maxTransitionJumpMm}`);

    // Tiếp tục xả S3 như QA3
    resumeFull9DischargeFromPause(s12);
    while (!s12.finished && s12.t < 55) {
      stepFull9Sim(s12, 0.05);
    }
    const snDone = captureFull9Snapshot(s12);
    assert.equal(snDone.flatInTrayCount, 9, `Expected 9 flat in tray after QA4 resume (${rpm} rpm)`);
    assert.equal(snDone.stackedInTrayCount, 0, `Expected 0 stacked (${rpm} rpm)`);
    assert.equal(snDone.exitedClearCount, 3, `Excess must remain exited (${rpm} rpm)`);
    assert.equal(snDone.flungFarCount, 0, `Zero flung-far after resume (${rpm} rpm)`);
    assert.equal(snDone.reSuckedCount, 0, `Zero re-suck after resume (${rpm} rpm)`);
    const excessCoords = snDone.balls
      .filter((b) => snDone.excessBallIds.includes(b.id))
      .map((b) => `#${b.id}(${b.x.toFixed(0)},${b.z.toFixed(0)})`)
      .join(' ');
    console.log(
      `[OK] 8. QA4 12-ball @ ${rpm}rpm: t1U=${snPause.firstInUTime}s, t9U=${snPause.allNineInUTime}s, pause@9+3 OK, resume=>${snDone.flatInTrayCount}/9 flat, ${snDone.exitedClearCount}/3 exit, flung=${snDone.flungFarCount}, reSuck=${snDone.reSuckedCount}, rPen=${snDone.maxRigidPenMm}mm, jump=${snDone.maxTransitionJumpMm}mm, excess=[${excessCoords}].`
    );
  }
  console.log(
    `     QA4 clearances (strict min): hood↔paddle=${hoodGap}mm, blade↔mouth=${sg.bladeToMouthMinGapMm}mm, blade↔wedge=${sg.bladeToWedgeMinGapMm}mm, blade↔arm=${sg.bladeToRollerArmMinGapMm}mm, blade↔rollerY=${sg.bladeToRollerBotMinGapMm}mm, housing↔V22=${sg.housingToV22ShelfMinGapMm}mm, housing↔wheel=${sg.housingToWheelMinGapMm}mm, fender↔housing=${sg.fenderToHousingMinGapMm}mm, blade↔#9=${ball9Gap}mm, stowedMaxZ=${sg.stowedMaxZMm}mm, deployed=(X≤+${sg.deployedMaxXMm}, Z≤${sg.deployedMaxZMm})mm.`
  );
}

run();
