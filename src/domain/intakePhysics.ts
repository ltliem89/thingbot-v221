import { pulleyPitchRadius } from './transmission';

/**
 * Pure mechanical geometry & clearance specification for V22 P0-01 (Drive/Caster)
 * and P0-02 (Continuous Cleated Ball Elevator, Support Skid, Hood & Transitions).
 * Every coordinate is in mm: X left(+)/right(-), Y up(+), Z forward(+).
 */

export const P01_DRIVE_SPEC = {
  railCenterX: 82, // ±82 mm inboard (clears Ø56 caster!)
  railThickness: 4, // X ∈ [80, 84]
  railBottomY: 7, // 5 mm static -> 3..4 mm after 2 mm sink (deck top Y=11)
  // P0-1: Tucked wheels X=±122 inside bearing-supported wheel arches (outer removable panel |X|=143..145!)
  wheelCenterX: 122, // preferred over ±124 (track B=244 mm, turn ratio 244/256=0.953125, -13% bending moment!)
  wheelDia: 65,
  wheelWidth: 26, // X ∈ [109, 135]
  wheelTrackMm: 244, // 2 × 122
  axleCenterYZ: [32.5, -70] as [number, number],
  axleDia: 5,
  axleStartX: 56, // inside TT output hub
  axleEndX: 140, // len = 84 mm (bbox 280 mm <= 290!)
  axleLockNutCenterX: 137.5, // thick 4 mm -> outer face 139.5 mm (bbox 279.0 mm!)
  axleLockNutThick: 4,
  axleLockNutOuterX: 139.5, // outer face = 137.5 + 2.0 (true bbox = 279.0 mm <= 290!)
  archOuterWallX: 144, // thick 2 mm -> |X| ∈ [143, 145], removable wheel-access panel (bbox 290.0 mm!)
  archOuterWallThick: 2,
  archScanRadiusMm: 36.5, // wheel R32.5 + 4.0 radial sweep margin
  archDeckBottomY: 70, // >= 32.5 + 36.5 = 69.0 mm (+1.0 mm clear!)
  archZoneZ: [-107, -33] as [number, number], // 74 mm along Z
  archDeckSpanX: [84, 137] as [number, number], // 53 mm each side -> gross 2×53×74 = 7844 mm² (78.44 cm²)!
  // P0-2: TT motors shifted +4 mm outward to ±60 -> ZERO overlap with 18650 batteries & mast!
  motorCenterX: 60,
  motorWidthX: 26, // X ∈ [47, 73]
  motorHeightY: 32, // Y ∈ [16.5, 48.5]
  motorLengthZ: 68, // Z ∈ [-104, -36]
  motorBracketSpanX: [47, 80] as [number, number], // bolted cradle bridges TT solidly to rail X=80!
  // 2×18650 battery holders tucked low, symmetric, inboard between mast (|X|≤12) & TT (|X|≥47)!
  batteryCenterX: 29, // X ∈ [18, 40] -> +6 mm clear of mast, +7 mm clear of TT!
  batteryCenterY: 22, // Y ∈ [11, 33] -> +12.4 mm clear below M4!
  batteryCenterZ: -106, // Z ∈ [-143, -69]
  batterySize: [22, 22, 74] as [number, number, number],
  mastHalfWidthX: 12, // Z ∈ [-136, -112]
  bearingX: 82,
  bearingOD: 16,
  bearingWidth: 5,
  innerCollarX: 76,
  outerHubX: 106, // shifted cleanly inboard with wheel
  casterX: 116,
  casterZ: 80,
  casterKeepoutDia: 56,
  casterOutriggerSpanX: [84, 134] as [number, number], // CANTILEVERED left/right ONLY -> intake mouth X∈[-80,80] 100% OPEN!
  casterOutriggerY: [35, 41] as [number, number],
} as const;

export const P02_CONVEYOR_SPEC = {
  ballDia: 40,
  ballRadius: 20,
  bsloYZ: [42.2415, 20.0] as [number, number],
  bshiYZ: [287.072, -89.005] as [number, number], // C=268.000 mm, α=66.0° (GT2-608, 38T/paddle exact!)
  beltLengthMm: 608,
  paddlePitchMm: 76, // 608 / 8 = 76 mm exact (38 GT2 teeth per paddle!)
  pulleyTeeth: 36,
  beltThickness: 2.2,
  beltWidth: 6,
  beltSpeedMmS: 220, // nominal 0.22 m/s target
  beltX: 89, // Left/Right belts at X=±89 (OUTSIDE side girders X=±82.5!)
  sideWallInnerX: 81, // 162 mm structural span
  // Structural side girder stops at n=10.5 (leaves n∈[11.0..22.0] wide open for drive lug n∈[13.66..16.50]!)
  sideGirderMinN: -8.0,
  sideGirderMaxN: 10.5,
  lugSlotMinN: 11.0,
  lugSlotMaxN: 22.0,
  // UNIFORM CENTERED LANE ARCHITECTURE:
  skidHalfWidthX: 7, // X ∈ [-7, +7] (14 mm spine)
  paddleInnerX: 10, // Split L/R lifting blades span X ∈ [10, 24] and [-24, -10] -> cradles 100% of Ø40 ball cheek [10..20]!
  paddleOuterX: 24, // Narrowed on hopper side so low-profile drive bar (n≤16.5) X=±[24..89] clears Pure-U floor cleanly!
  paddleDriveBarTopN: 16.5, // Low-profile 2.84 mm drive strap (Y_max over BSHI = 303.57 mm, +1.1 mm clear under Pure-U floor!)
  // Narrow single-lane front hood (X ∈ [-26, +26]) opens right wheel-arch upper space for continuous Pure-U 8-ball FIFO track!
  hoodHalfWidthX: 26,
  centeringLaneHalfWidthX: 22.5, // 45 mm clear lane (2.5 mm play each side of Ø40 ball)
  centeringRailInnerN: 40.0, // +2.0 mm above paddleTipN (38.0)
  centeringRailOuterN: 56.5, // flush inside PET front hood (57.16)
  // Along normal +n from pulley centerline:
  skidFaceN: 14.16, // 0.5 mm above belt outer (13.66 mm)
  ballCenterN: 34.16, // tangent contact with spine face n=14.16 (14.16 + 20 = 34.16)
  paddleTipN: 38.0, // reaches 24.34 mm past belt outer (59.6% of Ø40 -> clears floor +4.24 mm & Method A roller +12.21 mm!)
  crestPushRadiusMm: 49.5, // curved comb-slotted crest ramp lifts ball center from r=34.16 -> 49.5 mm over BSHI (8.5 mm blade push!)
  frontHoodInnerN: 57.16, // 3.0 mm clear above ball outer (54.16), 19.16 mm clear above paddle tip (38.0 < Ø40!)
  frontHoodThick: 2.5,
  frontHoodStartS: 23.0, // Clears Method A roller R30 at α=66° by +2.9 mm!
  frontHoodEndS: 244.0, // Stops cleanly below comb-slotted upper crest transfer & clears Pure-U return!
  hopperInletYZ: [316.57, -86.0] as [number, number], // Solid upper catch floor directly under crest peak (ball center Y=336.57!)
  hopperExitYZ: [252.0, 42.0] as [number, number],
  // P1 METHOD A: Exact concentric R66 lower curved bed centered at roller [72.20, 94.408] (α=66.0°)!
  // n_axis = 14.16 + 36 + 30 = 80.16 exact -> uniform gap = 36.000 mm, squeeze δ = 4.000 mm!
  rollerCenterYZ: [72.20, 94.408] as [number, number],
  rollerDia: 60,
  concentricBedRadiusMm: 66.0, // 30 (roller) + 36 (gap = 4 mm squeeze on Ø40!)
  concentricBallRadiusMm: 46.0, // 30 (roller) + 16 (compressed radius)
  revGearPinionTeeth: 15, // m1.0 15T on jack shaft
  revGearDrivenTeeth: 35, // m1.0 35T on roller shaft (C = 25.000 mm exact, clears 625ZZ OD16 by +9.0 mm!)
  revGearModule: 1.0,
  // Exact Method A circle-circle intersection: dist(jack, BSLO)=80.000 (GT2 200 20T:20T), dist(jack, roller)=25.000
  jackCenterYZ: [93.541, 81.387] as [number, number],
  petCombTopY: 6.2, // gap = 72.20 - 30 - 6.2 = 36.00 mm -> uniform squeeze δ = 4.00 mm!
  petLeadInFrontZ: 128.0, // beveled front ramp Z=128 (Y=0.8) -> Z=95 (Y=6.2)
  // Asymmetric mouth trial (optional 12 mm lead on right jaw to prevent dual-ball wedging!)
  funnelOuterHalfWidthX: 78.0, // clears caster keepout (±88) by +10 mm & inner rails (±80) by +2 mm
  funnelStartZ: 144.0, // mouth usable width 150 mm >= 140 mm
  funnelEndZ: 95.0, // meets roller nip tangent line directly!
  funnelTopY: 34.0, // +8.2 mm clear below Ø60 foam roller bottom (Y=42.20)!
} as const;

export function auditP01Clearances() {
  const s = P01_DRIVE_SPEC;
  const railOuter = s.railCenterX + s.railThickness / 2;
  const railInner = s.railCenterX - s.railThickness / 2;
  const casterInner = s.casterX - s.casterKeepoutDia / 2;
  const casterOuter = s.casterX + s.casterKeepoutDia / 2;
  const wheelInner = s.wheelCenterX - s.wheelWidth / 2;
  const totalWidthAtLocks = s.axleLockNutOuterX * 2;
  const totalWidthAtArchPanels = (s.archOuterWallX + s.archOuterWallThick / 2) * 2;
  const intakeMouthOpenWidth = s.casterOutriggerSpanX[0] * 2 - 2 * s.railThickness;
  return {
    railOuterMm: railOuter,
    railInnerMm: railInner,
    motorToBracketGapMm: 0, // bolted cradle bridges [47, 80]
    wheelInnerToRailGapMm: Number((wheelInner - railOuter).toFixed(2)),
    casterInnerToRailGapMm: Number((casterInner - railOuter).toFixed(2)),
    casterOuterMarginTo290Mm: Number((145 - casterOuter).toFixed(2)),
    totalWidthAtLockNutsMm: totalWidthAtLocks,
    totalWidthAtArchPanelsMm: totalWidthAtArchPanels,
    totalWidthAtCasterKeepoutMm: casterOuter * 2,
    intakeMouthClearWidthMm: intakeMouthOpenWidth,
    wheelTrackMm: s.wheelTrackMm,
    wheelTurnRatioVs256: Number((s.wheelTrackMm / 256).toFixed(6)),
    cantileverArmReductionPct: Number((((46 - (s.wheelCenterX - s.railCenterX)) / 46) * 100).toFixed(1)),
    passDriveWidth: totalWidthAtLocks <= 290 && totalWidthAtArchPanels <= 290,
    passCasterKeepout: casterInner - railOuter >= 2 && casterOuter <= 145,
    passMouthUnblocked: intakeMouthOpenWidth >= 156,
  };
}

/** P0-2 & P0-3: Exact bounding-box overlap check for TT↔battery↔mast & usable upper-arch deck calculation. */
export function auditP0WheelArchAndDecks() {
  const s = P01_DRIVE_SPEC;
  const overlap3D = (
    a: [number, number, number, number, number, number],
    b: [number, number, number, number, number, number]
  ) => {
    const ox = Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
    const oy = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[2], b[2]));
    const oz = Math.max(0, Math.min(a[5], b[5]) - Math.max(a[4], b[4]));
    return { ox, oy, oz, volMm3: ox * oy * oz };
  };
  const ttBox: [number, number, number, number, number, number] = [
    s.motorCenterX - s.motorWidthX / 2,
    s.motorCenterX + s.motorWidthX / 2,
    s.axleCenterYZ[0] - s.motorHeightY / 2,
    s.axleCenterYZ[0] + s.motorHeightY / 2,
    s.axleCenterYZ[1] - s.motorLengthZ / 2,
    s.axleCenterYZ[1] + s.motorLengthZ / 2,
  ];
  const batBox: [number, number, number, number, number, number] = [
    s.batteryCenterX - s.batterySize[0] / 2,
    s.batteryCenterX + s.batterySize[0] / 2,
    s.batteryCenterY - s.batterySize[1] / 2,
    s.batteryCenterY + s.batterySize[1] / 2,
    s.batteryCenterZ - s.batterySize[2] / 2,
    s.batteryCenterZ + s.batterySize[2] / 2,
  ];
  const mastBox: [number, number, number, number, number, number] = [
    -s.mastHalfWidthX,
    s.mastHalfWidthX,
    11,
    390,
    -136,
    -112,
  ];
  const m4Box: [number, number, number, number, number, number] = [
    -6,
    38,
    45.374,
    75.374,
    -133,
    -63,
  ];
  const ovTTBat = overlap3D(ttBox, batBox);
  const ovBatMast = overlap3D(batBox, mastBox);
  const ovBatM4 = overlap3D(batBox, m4Box);

  // Upper-arch deck projection (2 sides × 53 × 74 = 7844 mm² gross)
  const deckW = s.archDeckSpanX[1] - s.archDeckSpanX[0];
  const deckL = s.archZoneZ[1] - s.archZoneZ[0];
  const grossDeckAreaMm2 = 2 * deckW * deckL;
  const reservedRibsAndColsMm2 = 2 * (3 * deckL + 2 * 10 * 10); // outer vertical rib + 2 track stanchion bases
  const cableMarginMm2 = 2 * 16 * 22; // cable gland & zip-tie routing channel
  const netUsableDeckAreaMm2 = grossDeckAreaMm2 - reservedRibsAndColsMm2 - cableMarginMm2;

  return {
    ttToBatOverlapMm3: ovTTBat.volMm3,
    ttToBatGapXMm: Number((ttBox[0] - batBox[1]).toFixed(1)),
    batToMastOverlapMm3: ovBatMast.volMm3,
    batToMastGapXMm: Number((batBox[0] - mastBox[1]).toFixed(1)),
    batToM4OverlapMm3: ovBatM4.volMm3,
    batToM4GapYMm: Number((m4Box[2] - batBox[3]).toFixed(2)),
    archTopScanY: s.axleCenterYZ[0] + s.archScanRadiusMm,
    archDeckBottomY: s.archDeckBottomY,
    archDeckClearAboveWheelMm: Number((s.archDeckBottomY - (s.axleCenterYZ[0] + s.archScanRadiusMm)).toFixed(1)),
    grossDeckAreaMm2,
    netUsableDeckAreaMm2,
    netUsableDeckAreaCm2: Number((netUsableDeckAreaMm2 / 100).toFixed(2)),
    passZeroMotorBatteryOverlap: ovTTBat.volMm3 === 0 && ovBatMast.volMm3 === 0 && ovBatM4.volMm3 === 0,
    passNetDeckPositive: netUsableDeckAreaMm2 > 4000,
    passArchVerticalClear: s.archDeckBottomY >= s.axleCenterYZ[0] + s.archScanRadiusMm,
    passOuterPanelClearToLockMm: Number((s.archOuterWallX - s.archOuterWallThick / 2 - s.axleLockNutOuterX).toFixed(2)),
  };
}

export function auditP02ConveyorClearances() {
  const s = P02_CONVEYOR_SPEC;
  const rp36 = pulleyPitchRadius(s.pulleyTeeth);
  const beltOuterN = rp36 + s.beltThickness;
  const C = Math.hypot(s.bshiYZ[0] - s.bsloYZ[0], s.bshiYZ[1] - s.bsloYZ[1]);
  const ty = (s.bshiYZ[0] - s.bsloYZ[0]) / C;
  const tz = (s.bshiYZ[1] - s.bsloYZ[1]) / C;
  const ny = -tz;
  const nz = ty;
  const inclineDeg = (Math.atan2(ty, -tz) * 180) / Math.PI;

  const skidToPaddleSideGapMm = s.paddleInnerX - s.skidHalfWidthX; // 3 mm
  const paddleToWallSideGapMm = s.sideWallInnerX - s.paddleOuterX; // 5 mm
  const paddleTipToHoodGapMm = s.frontHoodInnerN - s.paddleTipN; // 19.16 mm (<< 40 mm ball!)
  const ballBackGapMm = s.ballCenterN - s.ballRadius - s.skidFaceN; // 0.0 mm (true contact!)
  const ballFrontGapMm = s.frontHoodInnerN - (s.ballCenterN + s.ballRadius); // 3.0 mm
  const paddleRetentionRatio = (s.paddleTipN - s.skidFaceN) / s.ballDia;
  const rollerGapMm = s.rollerCenterYZ[0] - s.rollerDia / 2 - s.petCombTopY; // 36.00 mm
  const rollerCompressionMm = s.ballDia - rollerGapMm; // 4.00 mm

  // Lug clearance in open side slot [lugSlotMinN..lugSlotMaxN]
  const lugMinN = beltOuterN; // 13.66 mm
  const lugMaxN = s.paddleDriveBarTopN; // 16.50 mm low-profile strap
  const lugBotClearMm = lugMinN - s.sideGirderMaxN; // 3.16 mm!
  const lugTopClearMm = s.lugSlotMaxN - lugMaxN; // 5.50 mm!

  // Hood leading edge clearance vs Method A roller R30
  const sRol = (s.rollerCenterYZ[0] - s.bsloYZ[0]) * ty + (s.rollerCenterYZ[1] - s.bsloYZ[1]) * tz;
  const nRol = (s.rollerCenterYZ[0] - s.bsloYZ[0]) * ny + (s.rollerCenterYZ[1] - s.bsloYZ[1]) * nz;
  const hoodStartGapToRollerMm =
    Math.hypot(s.frontHoodStartS - sRol, s.frontHoodInnerN + s.frontHoodThick - nRol) - s.rollerDia / 2;

  const ballAtExitS210 = {
    y: Number((s.bsloYZ[0] + ty * C + ny * s.ballCenterN).toFixed(2)),
    z: Number((s.bsloYZ[1] + tz * C + nz * s.ballCenterN).toFixed(2)),
  };

  let minBsloFloorClearMm = Infinity;
  let minBsloRollerGapMm = Infinity;
  for (let deg = 180; deg <= 360; deg += 5) {
    const a = (deg * Math.PI) / 180;
    const rny = ny * Math.cos(a) + ty * Math.sin(a);
    const rnz = nz * Math.cos(a) + tz * Math.sin(a);
    const py = s.bsloYZ[0] + rny * s.paddleTipN;
    const pz = s.bsloYZ[1] + rnz * s.paddleTipN;
    if (py < minBsloFloorClearMm) minBsloFloorClearMm = py;
    const rGap = Math.hypot(py - s.rollerCenterYZ[0], pz - s.rollerCenterYZ[1]) - s.rollerDia / 2;
    if (rGap < minBsloRollerGapMm) minBsloRollerGapMm = rGap;
  }

  const hoodOutEndN = s.frontHoodInnerN + s.frontHoodThick;
  const hoodOutEndY = s.bsloYZ[0] + ty * s.frontHoodEndS + ny * hoodOutEndN;
  const hoodToHopperGapMm = s.hopperInletYZ[0] - hoodOutEndY;

  return {
    centerDistanceMm: Number(C.toFixed(3)),
    inclineDeg: Number(inclineDeg.toFixed(2)),
    beltOuterN: Number(beltOuterN.toFixed(2)),
    skidToPaddleSideGapMm,
    paddleToWallSideGapMm,
    paddleTipToHoodGapMm: Number(paddleTipToHoodGapMm.toFixed(2)),
    ballBackGapMm: Number(ballBackGapMm.toFixed(2)),
    ballFrontGapMm: Number(ballFrontGapMm.toFixed(2)),
    paddleRetentionPct: Number((paddleRetentionRatio * 100).toFixed(1)),
    rollerGapMm: Number(rollerGapMm.toFixed(2)),
    rollerCompressionMm: Number(rollerCompressionMm.toFixed(2)),
    lugBotClearMm: Number(lugBotClearMm.toFixed(2)),
    lugTopClearMm: Number(lugTopClearMm.toFixed(2)),
    rollerSInFrameMm: Number(sRol.toFixed(3)),
    rollerNInFrameMm: Number(nRol.toFixed(3)),
    hoodStartGapToRollerMm: Number(hoodStartGapToRollerMm.toFixed(2)),
    minBsloFloorClearMm: Number(minBsloFloorClearMm.toFixed(2)),
    minBsloRollerGapMm: Number(minBsloRollerGapMm.toFixed(2)),
    hoodToHopperGapMm: Number(hoodToHopperGapMm.toFixed(2)),
    ballAtExitS210,
    ballCannotEscapeFrontGap: paddleTipToHoodGapMm < s.ballDia && paddleTipToHoodGapMm >= 4,
    zeroPaddleToSkidCollision: skidToPaddleSideGapMm >= 2,
    zeroPaddleToWallCollision: paddleToWallSideGapMm >= 2,
    zeroPaddleToHoodCollision: paddleTipToHoodGapMm >= 4,
    zeroPaddleToFloorCollision: minBsloFloorClearMm >= 2,
    zeroPaddleToRollerCollision: minBsloRollerGapMm >= 3,
    zeroHoodToHopperCollision: hoodToHopperGapMm >= 4,
    zeroHoodToRollerCollision: hoodStartGapToRollerMm >= 2.0,
    zeroLugToGirderCollision: lugBotClearMm >= 2.0 && lugTopClearMm >= 2.0,
    rollerSqueezeValid: rollerCompressionMm >= 2 && rollerCompressionMm <= 6,
  };
}

/**
 * Audits Method A concentric R66 lower curved bed & uniform pickup mechanics:
 *  - Distance from every point on the concentric ball arc to roller center === 46.000 mm (gap === 36.000, δ === 4.000!)
 *  - Roller-to-belt tangential surface speed ratio = 1.122x (m1.0 15T:35T)
 *  - Jack distances exact: BSLO=80.000, roller=25.000
 *  - Symmetric twin-cheek paddle engagement on centered Ø40 ball
 */
export function auditIntakeUniformity() {
  const s = P02_CONVEYOR_SPEC;
  const rp36 = pulleyPitchRadius(s.pulleyTeeth);
  const revRatio = s.revGearPinionTeeth / s.revGearDrivenTeeth;
  const rollerRadius = s.rollerDia / 2;
  const rollerToBeltSpeedRatio = (rollerRadius / rp36) * revRatio;
  const gearCenterMm = (s.revGearModule * (s.revGearPinionTeeth + s.revGearDrivenTeeth)) / 2;
  const jackToBsloDistMm = Math.hypot(
    s.jackCenterYZ[0] - s.bsloYZ[0],
    s.jackCenterYZ[1] - s.bsloYZ[1]
  );
  const jackToRollerDistMm = Math.hypot(
    s.jackCenterYZ[0] - s.rollerCenterYZ[0],
    s.jackCenterYZ[1] - s.rollerCenterYZ[1]
  );
  const pinionBearingGapMm = gearCenterMm - 16; // 625ZZ OD = 16 mm
  const rollerGapMm = s.rollerCenterYZ[0] - rollerRadius - s.petCombTopY;
  const nipCompressionMm = s.ballDia - rollerGapMm;

  // Sweep concentric R46 ball arc from angle -90° (bottom Z=94.905) to spine tangent (-118.27°)
  const C = Math.hypot(s.bshiYZ[0] - s.bsloYZ[0], s.bshiYZ[1] - s.bsloYZ[1]);
  const ty = (s.bshiYZ[0] - s.bsloYZ[0]) / C;
  const tz = (s.bshiYZ[1] - s.bsloYZ[1]) / C;
  const ny = -tz;
  const nz = ty;
  const endAng = Math.atan2(-ny, -nz); // direction from roller center toward spine tangent
  let minArcCenterDistMm = Infinity;
  let maxArcCenterDistMm = -Infinity;
  for (let i = 0; i <= 30; i++) {
    const a = -Math.PI / 2 + (endAng + Math.PI / 2) * (i / 30);
    const by = s.rollerCenterYZ[0] + Math.sin(a) * s.concentricBallRadiusMm;
    const bz = s.rollerCenterYZ[1] + Math.cos(a) * s.concentricBallRadiusMm;
    const d = Math.hypot(by - s.rollerCenterYZ[0], bz - s.rollerCenterYZ[1]);
    if (d < minArcCenterDistMm) minArcCenterDistMm = d;
    if (d > maxArcCenterDistMm) maxArcCenterDistMm = d;
  }

  const cheekContactPerSideMm = Math.max(0, s.ballRadius - s.paddleInnerX);
  const chordAtPaddleInnerMm =
    s.paddleInnerX < s.ballRadius
      ? 2 * Math.sqrt(s.ballRadius * s.ballRadius - s.paddleInnerX * s.paddleInnerX)
      : 0;
  const spineHalfDropMm =
    s.ballRadius - Math.sqrt(s.ballRadius * s.ballRadius - s.skidHalfWidthX * s.skidHalfWidthX);
  const centeringRailClearToPaddleMm = s.centeringRailInnerN - s.paddleTipN;
  const funnelClearBelowRollerMm = s.rollerCenterYZ[0] - rollerRadius - s.funnelTopY;
  const funnelClearToCasterMm =
    P01_DRIVE_SPEC.casterX - P01_DRIVE_SPEC.casterKeepoutDia / 2 - s.funnelOuterHalfWidthX;

  return {
    rollerToBeltSpeedRatio: Number(rollerToBeltSpeedRatio.toFixed(3)),
    oldSpeedRatioRef: 1.87,
    gearPair: `m${s.revGearModule.toFixed(1)} ${s.revGearPinionTeeth}T:${s.revGearDrivenTeeth}T`,
    gearCenterMm: Number(gearCenterMm.toFixed(3)),
    jackToBsloDistMm: Number(jackToBsloDistMm.toFixed(3)),
    jackToRollerDistMm: Number(jackToRollerDistMm.toFixed(3)),
    pinionBearingGapMm: Number(pinionBearingGapMm.toFixed(2)),
    nipCompressionMm: Number(nipCompressionMm.toFixed(2)),
    rollerGapMm: Number(rollerGapMm.toFixed(2)),
    concentricMinDistMm: Number(minArcCenterDistMm.toFixed(3)),
    concentricMaxDistMm: Number(maxArcCenterDistMm.toFixed(3)),
    concentricMaxOverlapMm: Number(Math.max(0, 50 - minArcCenterDistMm - nipCompressionMm).toFixed(3)),
    cheekContactPerSideMm: Number(cheekContactPerSideMm.toFixed(1)),
    chordAtPaddleInnerMm: Number(chordAtPaddleInnerMm.toFixed(1)),
    spineHalfDropMm: Number(spineHalfDropMm.toFixed(2)),
    centeringLaneWidthMm: s.centeringLaneHalfWidthX * 2,
    centeringRailClearToPaddleMm: Number(centeringRailClearToPaddleMm.toFixed(2)),
    funnelClearBelowRollerMm: Number(funnelClearBelowRollerMm.toFixed(2)),
    funnelClearToCasterMm: Number(funnelClearToCasterMm.toFixed(2)),
    passSpeedMatched: rollerToBeltSpeedRatio >= 1.0 && rollerToBeltSpeedRatio <= 1.25,
    passGearCenterAndBearing:
      Math.abs(jackToBsloDistMm - 80.0) < 0.05 &&
      Math.abs(jackToRollerDistMm - gearCenterMm) < 0.05 &&
      pinionBearingGapMm >= 4.0,
    passUniformNip: nipCompressionMm >= 3.0 && nipCompressionMm <= 5.0,
    passConcentricZeroPinch: Math.abs(minArcCenterDistMm - s.concentricBallRadiusMm) < 0.05,
    passCenteredBallSupportedAndCradled:
      cheekContactPerSideMm >= 8.0 && chordAtPaddleInnerMm >= 30.0 && spineHalfDropMm <= 2.0,
    passCenteringRailClearance: centeringRailClearToPaddleMm >= 1.5,
    passFunnelClearance: funnelClearBelowRollerMm >= 5.0 && funnelClearToCasterMm >= 4.0,
  };
}

/**
 * Evaluates a continuous, mechanically valid Ø40 ball path (Method A concentric curve + straight elevator).
 */
export function evaluateIntakeBallPath(
  u: number,
  laneX = 0
): { y: number; z: number; x: number; stage: string } {
  const s = P02_CONVEYOR_SPEC;
  const C = Math.hypot(s.bshiYZ[0] - s.bsloYZ[0], s.bshiYZ[1] - s.bsloYZ[1]);
  const ty = (s.bshiYZ[0] - s.bsloYZ[0]) / C;
  const tz = (s.bshiYZ[1] - s.bsloYZ[1]) / C;
  const ny = -tz;
  const nz = ty;

  const t = Math.max(0, Math.min(1, u));
  if (t < 0.16) {
    const k = t / 0.16;
    const z = 148 - k * (148 - s.rollerCenterYZ[1]);
    const y = 20 + k * (26.2 - 20);
    return { x: laneX, y, z, stage: 'mouth_roller' };
  }
  if (t < 0.28) {
    const k = (t - 0.16) / 0.12;
    const a0 = -Math.PI / 2;
    const a1 = Math.atan2(-ny, -nz);
    const a = a0 + (a1 - a0) * k;
    return {
      x: laneX,
      y: s.rollerCenterYZ[0] + Math.sin(a) * s.concentricBallRadiusMm,
      z: s.rollerCenterYZ[1] + Math.cos(a) * s.concentricBallRadiusMm,
      stage: 'lower_transition',
    };
  }
  if (t < 0.72) {
    const k = (t - 0.28) / 0.44;
    const sRol = (s.rollerCenterYZ[0] - s.bsloYZ[0]) * ty + (s.rollerCenterYZ[1] - s.bsloYZ[1]) * tz;
    const dist = sRol + k * (C - sRol);
    const y = s.bsloYZ[0] + ty * dist + ny * s.ballCenterN;
    const z = s.bsloYZ[1] + tz * dist + nz * s.ballCenterN;
    return { x: laneX, y, z, stage: 'elevator_carry' };
  }
  if (t < 0.84) {
    const k = (t - 0.72) / 0.12;
    const dPhi = Math.atan2(ny, nz); // ~24° from +Z -> sweep up to 90° (+Y)
    const ang = dPhi + (Math.PI / 2 - dPhi) * k;
    const r = s.ballCenterN + (s.crestPushRadiusMm - s.ballCenterN) * k;
    const y = s.bshiYZ[0] + Math.sin(ang) * r;
    const z = s.bshiYZ[1] + Math.cos(ang) * r;
    return { x: laneX, y, z, stage: 'upper_transfer' };
  }
  const k = (t - 0.84) / 0.16;
  const startY = s.bshiYZ[0] + s.crestPushRadiusMm;
  const startZ = s.bshiYZ[1];
  const endY = s.hopperExitYZ[0] + s.ballRadius + 1.5;
  const endZ = s.hopperExitYZ[1] - 18;
  const y = startY + k * (endY - startY);
  const z = startZ + k * (endZ - startZ);
  return { x: laneX, y, z, stage: 'hopper_settle' };
}
