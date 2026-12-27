export const RULES_VERSION = 'FANROC-2026-2027-08-12' as const;

export type MatchPhase = 'STANDBY_10S' | 'RUNNING_180S' | 'STOPPED_0S' | 'SETTLE_5S' | 'SCORED';

export type BallColor = 'orange' | 'green';
export type BallZone =
  | 'floor'
  | 'robot_tray'
  | 'damaged'
  | 'fire_zone'
  | 'fire_zone_line'
  | 'mountain_r1'
  | 'mountain_r2'
  | 'mountain_r3'
  | 'mountain_decor'
  | 'ambiguous';

export type MountainId = 'A' | 'B' | 'C' | 'D';

export interface ScoredBall {
  id: string;
  color: BallColor;
  zone: BallZone;
  mountain?: MountainId;
}

export interface ScoredFlag {
  id: string;
  mountain: MountainId;
  validStanding: boolean;
  tiltDeg: number;
}

export type ClimbOutcome =
  | 'none'
  | 'touch_while_floor'
  | 'earth_hang'
  | 'water_hang_from_earth'
  | 'direct_water_illegal'
  | 'wrong_bar'
  | 'supported_by_post'
  | 'disabled';

export type ViolationType = 'early_start' | 'illegal_supply_feed' | 'hand_catch_direct' | 'touch_robot_in_match';

export interface TeamPenalty {
  teamId: string;
  faults: number;
  yellowCards: number;
  redCard: boolean;
  violations?: ViolationType[];
}

export interface MatchScoreInput {
  balls: ScoredBall[];
  flags: ScoredFlag[];
  robotsClimb: [ClimbOutcome, ClimbOutcome, ClimbOutcome, ClimbOutcome];
  teams: TeamPenalty[];
  overrideBaseS?: number; // For pure multiplier test A1
}

export interface ScoreBreakdown {
  rulesVersion: string;
  baseTaskS: number;
  orangeFireCount: number;
  greenR1Count: number;
  greenR2Count: number;
  greenR3Count: number;
  penaltyBallCount: number;
  flagPoints: number;
  flagsFullMountainCount: number;
  multiplierIncrements: [number, number, number, number];
  multiplierPercentK: number;
  commonScore: number;
  ambiguousItems: string[];
  duplicateBallIds: string[];
  teamScores: {
    teamId: string;
    effectiveRedCard: boolean;
    penaltyPoints: number;
    score: number;
    violations: ViolationType[];
  }[];
}

export function climbIncrementPercent(outcome: ClimbOutcome): 0 | 5 | 10 | 20 {
  switch (outcome) {
    case 'touch_while_floor':
      return 5;
    case 'earth_hang':
      return 10;
    case 'water_hang_from_earth':
      return 20;
    default:
      return 0;
  }
}

export function scoreMatch(input: MatchScoreInput): ScoreBreakdown {
  const seenBall = new Set<string>();
  const duplicateBallIds: string[] = [];
  const ambiguousItems: string[] = [];

  let orangeFireCount = 0;
  let greenR1Count = 0;
  let greenR2Count = 0;
  let greenR3Count = 0;
  let penaltyBallCount = 0;

  const mountainSlotGreen: Record<MountainId, { r1: boolean; r2: boolean; r3: boolean }> = {
    A: { r1: false, r2: false, r3: false },
    B: { r1: false, r2: false, r3: false },
    C: { r1: false, r2: false, r3: false },
    D: { r1: false, r2: false, r3: false },
  };

  let computedS = 0;

  for (const ball of input.balls) {
    if (seenBall.has(ball.id)) {
      duplicateBallIds.push(ball.id);
      continue;
    }
    seenBall.add(ball.id);

    if (ball.zone === 'ambiguous') {
      ambiguousItems.push(`ball:${ball.id}`);
      continue;
    }
    if (ball.zone === 'floor' || ball.zone === 'robot_tray' || ball.zone === 'damaged') {
      continue;
    }

    if (ball.color === 'orange') {
      if (ball.zone === 'fire_zone' || ball.zone === 'fire_zone_line') {
        orangeFireCount++;
        computedS += 5;
      } else if (
        ball.zone === 'mountain_r1' ||
        ball.zone === 'mountain_r2' ||
        ball.zone === 'mountain_r3' ||
        ball.zone === 'mountain_decor'
      ) {
        penaltyBallCount++;
        computedS -= 3;
      }
    } else {
      // green ball
      if (ball.zone === 'fire_zone' || ball.zone === 'fire_zone_line') {
        penaltyBallCount++;
        computedS -= 3;
      } else if (ball.zone === 'mountain_r1') {
        greenR1Count++;
        computedS += 5;
        if (ball.mountain) mountainSlotGreen[ball.mountain].r1 = true;
      } else if (ball.zone === 'mountain_r2') {
        greenR2Count++;
        computedS += 10;
        if (ball.mountain) mountainSlotGreen[ball.mountain].r2 = true;
      } else if (ball.zone === 'mountain_r3') {
        greenR3Count++;
        computedS += 15;
        if (ball.mountain) mountainSlotGreen[ball.mountain].r3 = true;
      }
      // green on mountain_decor gives 0 points
    }
  }

  let flagPoints = 0;
  let flagsFullMountainCount = 0;
  const seenFlag = new Set<string>();
  for (const flag of input.flags) {
    if (seenFlag.has(flag.id)) continue;
    seenFlag.add(flag.id);
    if (!flag.validStanding || flag.tiltDeg > 45) continue;
    const m = mountainSlotGreen[flag.mountain];
    if (m.r1 && m.r2 && m.r3) {
      flagPoints += 40;
      flagsFullMountainCount++;
    } else {
      flagPoints += 20;
    }
  }
  computedS += flagPoints;

  const baseTaskS = input.overrideBaseS !== undefined ? input.overrideBaseS : computedS;

  const multiplierIncrements: [number, number, number, number] = [
    climbIncrementPercent(input.robotsClimb[0]),
    climbIncrementPercent(input.robotsClimb[1]),
    climbIncrementPercent(input.robotsClimb[2]),
    climbIncrementPercent(input.robotsClimb[3]),
  ];
  const multiplierPercentK = 100 + multiplierIncrements[0] + multiplierIncrements[1] + multiplierIncrements[2] + multiplierIncrements[3];

  // Integer percentage ceil(S * K / 100). Negative S stays clamped to 0 for common score.
  const commonScore = baseTaskS <= 0 ? Math.max(0, baseTaskS) : Math.ceil((baseTaskS * multiplierPercentK) / 100);

  const teamScores = input.teams.map((team) => {
    const effectiveRedCard = team.redCard || team.yellowCards >= 2;
    const penaltyPoints = team.faults * 5 + team.yellowCards * 10;
    const score = effectiveRedCard ? 0 : Math.max(0, commonScore - penaltyPoints);
    return {
      teamId: team.teamId,
      effectiveRedCard,
      penaltyPoints,
      score,
      violations: team.violations ?? [],
    };
  });

  return {
    rulesVersion: RULES_VERSION,
    baseTaskS,
    orangeFireCount,
    greenR1Count,
    greenR2Count,
    greenR3Count,
    penaltyBallCount,
    flagPoints,
    flagsFullMountainCount,
    multiplierIncrements,
    multiplierPercentK,
    commonScore,
    ambiguousItems,
    duplicateBallIds,
    teamScores,
  };
}

export function getMatchPhaseAt(elapsedSec: number): MatchPhase {
  if (elapsedSec < 0) return 'STANDBY_10S';
  if (elapsedSec < 180) return 'RUNNING_180S';
  if (elapsedSec === 180) return 'STOPPED_0S';
  if (elapsedSec < 185) return 'SETTLE_5S';
  return 'SCORED';
}

export const FIELD_SPEC = {
  sizeMm: 2400,
  wallHeightMm: 300,
  evaTileMm: 600,
  ballDiameterMm: 40,
  orangeCount: 100,
  greenCount: 200,
  startZoneMm: [700, 300] as [number, number],
  supplyZoneMm: [375, 375] as [number, number],
  driverZoneMm: [1200, 600] as [number, number],
  fireZoneMm: [600, 600] as [number, number],
  mountainFootMm: [400, 400] as [number, number],
  mountainLevelsMm: { r1: 15, decor: 50, r2: 95, r3: 130, peak: 160 },
  flagSocketMm: { diameter: 45, depth: 45 },
  barLengthMm: 1300,
  barHeightMm: 650,
  barEarthMm: 430,
  barWaterMm: 870,
  barApproachZoneMm: [375, 375] as [number, number],
  r07ToleranceMm: 25,
} as const;
