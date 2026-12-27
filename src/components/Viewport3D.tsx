import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  buildThingBotScene,
  PlateId,
  SceneHandles,
} from '../scene/buildScene';
import {
  KinematicsState,
  loadPartial16Assembly,
  Partial16Handle,
  RepoPart,
} from '../scene/loadPartial16';
import {
  BallTestMode,
  buildV22MechanicalRobot,
  CutawayMode,
  V22MechHandle,
  V22MechKinematics,
} from '../scene/buildV22Mechanical';
import { PhysicalBallSystem, S3CycleStep } from '../domain/ballSystemR2';
import { P02_CONVEYOR_SPEC } from '../domain/intakePhysics';
import {
  F1_S3_CYCLE_DUR,
  type F1Mode,
} from '../domain/f1Kinematics';
import {
  computeF1FullFrame,
  DEFAULT_F1_M3_RPM,
  F1_M3_RPM_OPTIONS,
  getF1FullTimings,
  type F1BeltVariant,
  type F1FullFrameState,
  type F1M3Rpm,
} from '../domain/f1FullKinematics';
import {
  auditQa5FullTravel,
  runF1CollisionAudit,
  type F1CollisionAuditReport,
  type Qa5CollisionAuditReport,
} from '../domain/f1CollisionAudit';
import {
  captureQa5Snapshot,
  createQa5SimState,
  stepQa5Sim,
  triggerQa5PowerCut,
  type Qa5BarSectionId,
  type Qa5SimOptions,
  type Qa5SimState,
  type Qa5Snapshot,
} from '../domain/qa5ClimbPhysics';
import { Qa5ClimbPanel } from './Qa5ClimbPanel';
import {
  buildF1FullRobot,
  type F1FullRobotHandle,
} from '../scene/buildF1FullRobot';
import { F1_MOUNT_META, type F1MountId } from '../scene/f1Mounts';
import {
  DEFAULT_F1_LOAD_INPUTS,
  type F1LoadInputs,
} from '../domain/f1Engineering';
import { AssemblyLoadPanel } from './AssemblyLoadPanel';
import {
  DEFAULT_MASS_M4_INPUTS,
  type F1M4GearConfig,
  type MassAndM4Inputs,
} from '../domain/f1MassAndWinch';
import { MassAndM4Panel } from './MassAndM4Panel';
import {
  DEFAULT_M3_IMPROVED_OPTS,
  type M3ImprovedOptions,
  type M3Variant,
} from '../domain/m3Physics2D';
import {
  captureFull9Snapshot,
  createFull9SimState,
  resumeFull9DischargeFromPause,
  stepFull9Sim,
  type Full9SimState,
  type Full9Snapshot,
} from '../domain/m3Full9Physics';
import { M3_QA4_CONST, type FunnelThroatWidthMm } from '../domain/m3Qa4Mechanics';
import {
  auditPetFlapTrajectory,
  compareSecondaryRatios,
  computeRollerMassBreakdown,
  getPetFlapProperties,
  M3_IMP_CONST,
} from '../domain/m3ImprovedMechanics';
import { M3TestLabPanel } from './M3TestLabPanel';

type ViewMode = 'f1full' | 'v22clean' | 'partial16' | 'coupon' | 'envelope';

interface Viewport3DProps {
  className?: string;
}

const F1_MOUNT_ORDER: F1MountId[] = ['M1', 'M2', 'M3', 'M4', 'S1', 'S2', 'S3', 'S4', 'S5'];

const CAMERA_PRESETS: Record<
  string,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  f1Overview: { pos: [490, 355, 620], target: [20, 185, 85] },
  f1Top: { pos: [20, 760, 110], target: [20, 160, 95] },
  f1Side: { pos: [660, 215, 70], target: [0, 195, 70] },
  f1Intake: { pos: [215, 115, 310], target: [-10, 52, 82] },
  f1Handover: { pos: [195, 425, 185], target: [-10, 352, 52] },
  f1Exit: { pos: [315, 305, 325], target: [100, 265, 155] },
  f1Chassis: { pos: [240, -190, 230], target: [0, 28, -25] },
  f1Winch: { pos: [215, 185, -165], target: [20, 118, -82] },
  f1M3Side: { pos: [470, 155, 72], target: [-20, 155, 68] },
  repoIso: { pos: [430, 340, 520], target: [0, 185, -10] },
  repoFront: { pos: [0, 210, 620], target: [0, 185, -10] },
  repoSide: { pos: [620, 210, -10], target: [0, 185, -10] },
  repoTop: { pos: [0, 740, 1], target: [0, 140, -10] },
  repoBottom: { pos: [0, -480, 120], target: [0, 35, 10] },
  topArrows: { pos: [110, 560, 260], target: [45, 245, 5] },
  cutLong: { pos: [370, 152, 26], target: [0, 144, 14] },
  cutCross: { pos: [0, 315, -72], target: [0, 134, 8] },
  couponIso: { pos: [215, 225, 245], target: [0, 4, 0] },
  couponTop: { pos: [0, 355, 1], target: [0, 0, 0] },
  envelopeIso: { pos: [430, 340, 470], target: [0, 180, 0] },
  envelopeSide: { pos: [540, 190, 0], target: [0, 180, 0] },
};

export function Viewport3D({ className = '' }: Viewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const handlesRef = useRef<SceneHandles | null>(null);
  const partial16Ref = useRef<Partial16Handle | null>(null);
  const v22Ref = useRef<V22MechHandle | null>(null);
  const f1Ref = useRef<F1FullRobotHandle | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
  } | null>(null);

  const [mode, setMode] = useState<ViewMode>('f1full');
  const [f1Belt, setF1Belt] = useState<F1BeltVariant>('610');
  const [f1M4Config, setF1M4Config] = useState<F1M4GearConfig>('B');
  const [f1M3Rpm, setF1M3Rpm] = useState<F1M3Rpm>(DEFAULT_F1_M3_RPM);
  const [f1Mode, setF1Mode] = useState<F1Mode>('auto');
  const [f1Speed, setF1Speed] = useState<number>(1);
  const [f1Stowed, setF1Stowed] = useState(false);
  const [showLoadPanel, setShowLoadPanel] = useState(false);
  const [loadInputs, setLoadInputs] = useState<F1LoadInputs>(DEFAULT_F1_LOAD_INPUTS);
  const [showMassM4Panel, setShowMassM4Panel] = useState(false);
  const [massM4Inputs, setMassM4Inputs] = useState<MassAndM4Inputs>(DEFAULT_MASS_M4_INPUTS);
  const [lightweightFrame, setLightweightFrame] = useState(true);
  const [isolateWinch, setIsolateWinch] = useState(false);
  const [showM3Lab, setShowM3Lab] = useState(false);
  const [f1M3Variant, setF1M3Variant] = useState<M3Variant>('original');
  const [m3ImpOpts, setM3ImpOpts] = useState<M3ImprovedOptions>(() => ({
    ...DEFAULT_M3_IMPROVED_OPTS,
  }));
  const [m3CoverVisible, setM3CoverVisible] = useState(true);
  const [full9Active, setFull9Active] = useState(false);
  const [full9Playing, setFull9Playing] = useState(false);
  const [full9Speed, setFull9Speed] = useState<number>(1);
  const [full9ScrubIdx, setFull9ScrubIdx] = useState<number | null>(null);
  const [full9Snap, setFull9Snap] = useState<Full9Snapshot | null>(null);
  const [full9HistoryLen, setFull9HistoryLen] = useState(0);
  const [full9Finished, setFull9Finished] = useState(false);
  const [full9FinishReason, setFull9FinishReason] = useState('');
  const [qa4BallCount, setQa4BallCount] = useState<9 | 12>(9);
  const [qa4ThroatWidth, setQa4ThroatWidth] = useState<FunnelThroatWidthMm>(M3_QA4_CONST.defaultThroatWidthMm);
  const [qa4PhaseMm, setQa4PhaseMm] = useState<number>(0);
  const [qa4SweepRows, setQa4SweepRows] = useState<
    {
      rpm: number;
      t1U: number | null;
      t9U: number | null;
      inU: number;
      clr: number;
      atG: number;
      flung: number;
      reS: number;
      drop: number;
      jam: number;
      rPen: number;
      jump: number;
      flex: number;
    }[]
  >([]);
  const [qa4Sweeping, setQa4Sweeping] = useState(false);
  const [showM3ImpDetails, setShowM3ImpDetails] = useState(false);
  const full9Ref = useRef<Full9SimState | null>(null);
  const full9CtrlRef = useRef({
    active: false,
    playing: false,
    speed: 1,
    scrubIdx: null as number | null,
    lastUiPush: 0,
  });
  // QA5 Đu xà state (giữ nguyên M4 cũ, QA4 12 bóng, QA3 9 bóng!)
  const [qa5Active, setQa5Active] = useState(false);
  const [qa5Playing, setQa5Playing] = useState(false);
  const [qa5Speed, setQa5Speed] = useState(1);
  const [qa5BarSection, setQa5BarSection] = useState<Qa5BarSectionId>('sq30');
  const [qa5TargetLift, setQa5TargetLift] = useState<50 | 100>(100);
  const [qa5BallLoad, setQa5BallLoad] = useState<0 | 9>(9);
  const [qa5Ratchet, setQa5Ratchet] = useState(true);
  const [qa5AutoCut, setQa5AutoCut] = useState<NonNullable<Qa5SimOptions['autoCutMode']>>('none');
  const [qa5Test60s, setQa5Test60s] = useState(false);
  const [qa5Snap, setQa5Snap] = useState<Qa5Snapshot | null>(null);
  const [qa5HistoryLen, setQa5HistoryLen] = useState(0);
  const [qa5ScrubIdx, setQa5ScrubIdx] = useState<number | null>(null);
  const [qa5Audit, setQa5Audit] = useState<Qa5CollisionAuditReport | null>(null);
  const qa5Ref = useRef<Qa5SimState | null>(null);
  const qa5CtrlRef = useRef({
    active: false,
    playing: false,
    speed: 1,
    scrubIdx: null as number | null,
    barSection: 'sq30' as Qa5BarSectionId,
    targetLiftMm: 100 as 50 | 100,
    ballLoadCount: 9 as 0 | 9,
    ratchetEnabled: true,
    autoCutMode: 'none' as NonNullable<Qa5SimOptions['autoCutMode']>,
    test60sDroop: false,
    lastUiPush: 0,
  });
  const [f1Hud, setF1Hud] = useState<F1FullFrameState>(() =>
    computeF1FullFrame(0, '610', 'auto', [], DEFAULT_F1_M3_RPM)
  );
  const [activeMount, setActiveMount] = useState<F1MountId | null>(null);
  const [auditReport, setAuditReport] = useState<F1CollisionAuditReport | null>(null);
  const [showAuditDetails, setShowAuditDetails] = useState(false);
  const [openMenu, setOpenMenu] = useState<'none' | 'views' | 'mounts'>('none');
  const f1CameraRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    mount: HTMLDivElement;
  } | null>(null);
  const f1LastPresetRef = useRef<'f1Overview' | 'f1Top' | 'f1Side' | 'f1Intake' | 'f1Handover' | 'f1Exit' | 'f1Chassis' | 'f1Winch' | 'f1M3Side' | 'custom'>('f1Overview');
  const f1SimRef = useRef({
    t: 0,
    belt: '610' as F1BeltVariant,
    m4Config: 'B' as F1M4GearConfig,
    m3Variant: 'original' as M3Variant,
    m3ImpOpts: { ...DEFAULT_M3_IMPROVED_OPTS } as M3ImprovedOptions,
    m3Rpm: DEFAULT_F1_M3_RPM as F1M3Rpm,
    qa4BallCount: 9 as 9 | 12,
    qa4ThroatWidth: M3_QA4_CONST.defaultThroatWidthMm as FunnelThroatWidthMm,
    qa4PhaseMm: 0,
    mode: 'auto' as F1Mode,
    speed: 1,
    manualReleaseTimes: [] as number[],
    lastUiPush: 0,
    wheelAngle: 0,
    chuteStowed: false,
  });
  const [plate, setPlate] = useState<PlateId>(1);
  const [showDefects, setShowDefects] = useState(true);
  const [showOpenBudget, setShowOpenBudget] = useState(false);
  const [showKeepout, setShowKeepout] = useState(true);
  const [casterYaw, setCasterYaw] = useState(0);
  const [dischargeTick, setDischargeTick] = useState(0);
  const [cutaway, setCutaway] = useState<CutawayMode>('none');
  const [ballTest, setBallTest] = useState<BallTestMode>('idle');
  const [showSpaceAudit, setShowSpaceAudit] = useState(false);
  const [xRayMode, setXRayMode] = useState(false);
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [showCollisions, setShowCollisions] = useState(false);
  const [powerLost, setPowerLost] = useState(false);
  const [hudStats, setHudStats] = useState<{
    accepted: number;
    stored: number;
    returned: number;
    balanced: boolean;
    rejected: number;
    s3Step: S3CycleStep;
    rearClosed: boolean;
    frontClosed: boolean;
    discharged: number;
  }>({
    accepted: 0,
    stored: 0,
    returned: 0,
    balanced: true,
    rejected: 0,
    s3Step: 'SAFE_IDLE',
    rearClosed: true,
    frontClosed: true,
    discharged: 0,
  });

  // Real physical ball state machine — defaults EMPTY (0/8) for honest match start!
  const ballSysRef = useRef<PhysicalBallSystem | null>(null);
  if (!ballSysRef.current) {
    const sys = new PhysicalBallSystem();
    sys.requireChuteSettled = true;
    ballSysRef.current = sys;
  }
  const hudSyncCounterRef = useRef(0);
  const spawnQueueRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const simAccumRef = useRef(0);
  const pendingDischargeRef = useRef(false);
  const [s1Locked, setS1Locked] = useState(false);

  // Partial-16 interactive state
  const [repoLoading, setRepoLoading] = useState(true);
  const [repoError, setRepoError] = useState<string | null>(null);
  const [repoPartsCount, setRepoPartsCount] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [explode, setExplode] = useState(0);
  const [mast, setMast] = useState(0);
  const [chuteAngle, setChuteAngle] = useState(82);
  const [flagArm, setFlagArm] = useState(0);
  const [showShell, setShowShell] = useState(false);
  const [showField, setShowField] = useState(false);
  const [showRepoEnv, setShowRepoEnv] = useState(false);
  const [showMechanisms, setShowMechanisms] = useState(false);
  const [selectedPart, setSelectedPart] = useState<RepoPart | null>(null);

  const [dockOpen, setDockOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  // Mutable ref read inside animation loop without rebuilding WebGL
  const animStateRef = useRef<{
    mode: ViewMode;
    playing: boolean;
    explode: number;
    explodeTarget: number;
    mast: number;
    mastTarget: number;
    chuteAngle: number;
    chuteTarget: number;
    flagArm: number;
    flagTarget: number;
    beltS: number;
    wheelAngle: number;
    rollerAngle: number;
    casterYaw: number;
    dischargePhase: number;
    showKeepout: boolean;
    ballTestMode: BallTestMode;
    ballTestTime: number;
  }>({
    mode: 'f1full',
    playing: true,
    explode: 0,
    explodeTarget: 0,
    mast: 0,
    mastTarget: 0,
    chuteAngle: 82,
    chuteTarget: 82,
    flagArm: 0,
    flagTarget: 0,
    beltS: 0,
    wheelAngle: 0,
    rollerAngle: 0,
    casterYaw: 0,
    dischargePhase: 0,
    showKeepout: true,
    ballTestMode: 'idle',
    ballTestTime: 0,
  });

  // Sync UI state -> refs + scene visibility
  useEffect(() => {
    const a = animStateRef.current;
    a.mode = mode;
    a.playing = playing;
    a.explodeTarget = explode / 100;
    a.mastTarget = mast / 100;
    a.chuteTarget = chuteAngle;
    a.flagTarget = flagArm;
    a.casterYaw = (casterYaw * Math.PI) / 180;
    a.showKeepout = showKeepout;
    a.ballTestMode = ballTest;

    const h = handlesRef.current;
    if (h) {
      h.couponGroup.visible = mode === 'coupon';
      h.plateGroups[1].visible = mode === 'coupon' && plate === 1;
      h.plateGroups[2].visible = mode === 'coupon' && plate === 2;
      h.plateGroups[3].visible = mode === 'coupon' && plate === 3;
      h.envelopeGroup.visible = mode === 'envelope';
      h.openBudgetMesh.visible = mode === 'envelope' && showOpenBudget;
      h.defectHighlights.forEach((m) => {
        m.visible = mode === 'coupon' && plate === 1 && showDefects;
      });
    }
    const v22 = v22Ref.current;
    const f1 = f1Ref.current;
    if (v22) {
      const isF1 = mode === 'f1full';
      v22.root.visible = mode === 'v22clean' || isF1;
      v22.setF1HostMode(isF1);
      v22.setLightweightFrame(isF1 && lightweightFrame);
      v22.setWinchIsolate(isF1 && isolateWinch);
      v22.setShowShell(showShell);
      v22.setShowField(showField);
      v22.setShowEnvelope(showRepoEnv);
      v22.setXRayMode(xRayMode);
      if (!isF1) {
        v22.setShowKeepout(showKeepout);
        v22.setCutawayMode(cutaway);
        v22.setShowSpaceAudit(showSpaceAudit);
        v22.setShowTrajectory(showTrajectory);
        v22.setShowCollisions(showCollisions);
      }
    }
    if (f1) {
      const isF1 = mode === 'f1full';
      f1.robotGroup.visible = isF1;
      f1.setWinchIsolate(isF1 && isolateWinch);
      f1.trayGroup.visible = isF1 && !isolateWinch;
      f1.ballsGroup.visible =
        isF1 && !isolateWinch && (f1.m3Variant === 'original' || full9Active);
      f1.setXRay(xRayMode);
      f1.setM3CoverVisible(m3CoverVisible);
      f1.setChuteStowed(f1Stowed);
    }
    full9CtrlRef.current.active = full9Active;
    full9CtrlRef.current.playing = full9Playing;
    full9CtrlRef.current.speed = full9Speed;
    full9CtrlRef.current.scrubIdx = full9ScrubIdx;
    f1SimRef.current.mode = f1Mode;
    f1SimRef.current.speed = f1Speed;
    f1SimRef.current.chuteStowed = f1Stowed;
    const p16 = partial16Ref.current;
    if (p16) {
      p16.root.visible = mode === 'partial16';
      p16.setGroupVisibility({
        shell: showShell,
        field: showField,
        envelope: showRepoEnv,
      });
    }
    if (mode !== 'partial16') {
      setSelectedPart(null);
      p16?.highlightPart(null);
    }
    requestRenderRef.current();
  }, [
    mode,
    plate,
    showDefects,
    showOpenBudget,
    showKeepout,
    casterYaw,
    cutaway,
    ballTest,
    showSpaceAudit,
    xRayMode,
    showTrajectory,
    showCollisions,
    playing,
    explode,
    mast,
    chuteAngle,
    flagArm,
    showShell,
    showField,
    showRepoEnv,
    f1Mode,
    f1Speed,
    f1Stowed,
    lightweightFrame,
    isolateWinch,
    m3CoverVisible,
    full9Active,
    full9Playing,
    full9Speed,
    full9ScrubIdx,
  ]);

  useEffect(() => {
    if (dischargeTick > 0 && ballSysRef.current) {
      const sys = ballSysRef.current;
      // Refuse discharge on power loss or empty robot
      if (sys.s3.powerLost || sys.getStoredCount() === 0) return;
      // If S1 is stowed upward (> -2 deg) or still moving toward target, queue & lower S1 first!
      if (animStateRef.current.chuteAngle > -2 || Math.abs(animStateRef.current.chuteAngle - animStateRef.current.chuteTarget) > 0.5) {
        pendingDischargeRef.current = true;
      } else {
        sys.chuteAngleDeg = animStateRef.current.chuteAngle;
        sys.chuteTargetDeg = animStateRef.current.chuteTarget;
        if (!sys.triggerDischargeOne()) {
          pendingDischargeRef.current = true;
        }
      }
      requestRenderRef.current();
    }
  }, [dischargeTick]);

  const syncHudFromSystem = (sys: PhysicalBallSystem) => {
    const cons = sys.getConservation();
    setHudStats({
      accepted: cons.accepted,
      stored: cons.inSystem,
      returned: cons.returned,
      balanced: cons.balanced,
      rejected: sys.rejectedCount,
      s3Step: sys.s3.step,
      rearClosed: sys.s3.rearClosed,
      frontClosed: sys.s3.frontClosed,
      discharged: cons.discharged,
    });
  };

  const computeFittedPose = (
    key: keyof typeof CAMERA_PRESETS,
    cam: THREE.PerspectiveCamera
  ): { pos: [number, number, number]; target: [number, number, number] } => {
    const aspect = cam.aspect || 900 / 680;
    const vFov = (cam.fov * Math.PI) / 180;
    const tanV = Math.tan(vFov / 2);
    const tanH = tanV * aspect;

    // Fit box corners with safe margins for top badge + compact bottom dock at 900×680!
    const fitBox = (
      min: [number, number, number],
      max: [number, number, number],
      dir: [number, number, number],
      fillX: number,
      fillY: number,
      targetShiftY = 0
    ): { pos: [number, number, number]; target: [number, number, number] } => {
      const center = new THREE.Vector3(
        (min[0] + max[0]) / 2,
        (min[1] + max[1]) / 2 + targetShiftY,
        (min[2] + max[2]) / 2
      );
      const fwd = new THREE.Vector3(...dir).normalize(); // vector from target -> camera
      const worldUp = Math.abs(fwd.y) > 0.96 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(worldUp, fwd).normalize();
      const up = new THREE.Vector3().crossVectors(fwd, right).normalize();

      const corners: THREE.Vector3[] = [];
      for (const x of [min[0], max[0]]) {
        for (const y of [min[1], max[1]]) {
          for (const z of [min[2], max[2]]) {
            corners.push(new THREE.Vector3(x, y, z).sub(center));
          }
        }
      }
      let dist = 120;
      for (const c of corners) {
        const px = Math.abs(c.dot(right));
        const py = Math.abs(c.dot(up));
        const pz = c.dot(fwd);
        dist = Math.max(dist, px / (tanH * fillX) + pz, py / (tanV * fillY) + pz);
      }
      const pos = center.clone().addScaledVector(fwd, dist);
      return { pos: [pos.x, pos.y, pos.z], target: [center.x, center.y, center.z] };
    };

    if (key === 'f1Overview') {
      // Bao trọn từ bánh Y=0, miệng thu, đỉnh cột Y=454 tới khay nhận Z=422, hơi nâng target để tránh thanh đáy
      return fitBox([-148, 0, -150], [174, 454, 422], [0.76, 0.44, 0.8], 0.82, 0.68, -28);
    }
    if (key === 'f1Top') {
      // Đỉnh nhìn rõ TOÀN BỘ máng U (kể cả nửa vòng sau R60), cầu đỉnh, miệng thu & cả 9 bóng không bị che
      return fitBox([-92, 20, -122], [152, 395, 148], [0, 1, 0.04], 0.80, 0.64, 0);
    }
    if (key === 'f1Side') {
      return fitBox([-148, 0, -150], [148, 454, 422], [1, 0.08, 0], 0.82, 0.72, -18);
    }
    return CAMERA_PRESETS[key];
  };

  const goToPreset = (key: keyof typeof CAMERA_PRESETS) => {
    const fc = f1CameraRef.current;
    const p = fc ? computeFittedPose(key, fc.camera) : CAMERA_PRESETS[key];
    if (
      key === 'f1Overview' ||
      key === 'f1Top' ||
      key === 'f1Side' ||
      key === 'f1Intake' ||
      key === 'f1Handover' ||
      key === 'f1Exit' ||
      key === 'f1Chassis' ||
      key === 'f1Winch' ||
      key === 'f1M3Side'
    ) {
      f1LastPresetRef.current = key;
    } else {
      f1LastPresetRef.current = 'custom';
    }
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
    requestRenderRef.current();
  };

  const focusMount = (id: F1MountId) => {
    setActiveMount(id);
    f1LastPresetRef.current = 'custom';
    const meta = F1_MOUNT_META[id];
    const [fx, fy, fz] = meta.defaultFocus;
    const [ox, oy, oz] = meta.cameraOffset;
    cameraGoalRef.current = {
      pos: new THREE.Vector3(fx + ox, fy + oy, fz + oz),
      target: new THREE.Vector3(fx, fy, fz),
    };
    requestRenderRef.current();
  };

  const rerunAudit = () => {
    const v22 = v22Ref.current;
    const f1 = f1Ref.current;
    if (!v22 || !f1) return;
    const prevStow = f1SimRef.current.chuteStowed;
    v22.setF1HostMode(true);
    v22.applyKinematics({
      playing: false,
      beltS: 0,
      driveSpeed: 0,
      turnRate: 0,
      casterYawRad: 0,
      chuteAngleDeg: 82,
      flagArmDeg: 0,
      mastExtMm: 0,
      dischargePhase: 0,
      explode: 0,
      wheelAngleL: 0,
      wheelAngleR: 0,
    });
    // Dùng ĐÚNG CÙNG phép quét dày ≥1000 mẫu đều + mốc đổi trạng thái như lúc load!
    const report = runF1CollisionAudit(v22.root, f1, undefined, f1SimRef.current.m3Rpm);
    f1.setChuteStowed(prevStow);
    setAuditReport(report);
    setShowAuditDetails(true);
    requestRenderRef.current();
  };

  const applyFull9SnapshotToRobot = (f1: F1FullRobotHandle, snap: Full9Snapshot) => {
    f1.applyM3ImprovedDynamics({
      liftFrontMm: snap.frontRoller.liftMm,
      liftAssistMm: snap.assistRoller.liftMm,
      petAngleRad: snap.petAngleRad,
      frontAngleRad: snap.frontRoller.angleRad,
      assistAngleRad: snap.assistRoller.angleRad,
      beltS: snap.beltS,
      s3RockerAngleDeg: snap.s3AngleDeg,
      gateExtMm: snap.gateExtMm,
      balls: snap.balls,
    });
  };

  const resetFull9Sim = (
    rpm = f1SimRef.current.m3Rpm,
    opts: M3ImprovedOptions = f1SimRef.current.m3ImpOpts,
    autoPlay = true,
    ballCount: 9 | 12 = f1SimRef.current.qa4BallCount,
    throatWidth: FunnelThroatWidthMm = f1SimRef.current.qa4ThroatWidth,
    phaseMm: number = f1SimRef.current.qa4PhaseMm
  ) => {
    f1SimRef.current.qa4BallCount = ballCount;
    f1SimRef.current.qa4ThroatWidth = throatWidth;
    f1SimRef.current.qa4PhaseMm = phaseMm;
    setQa4BallCount(ballCount);
    setQa4ThroatWidth(throatWidth);
    setQa4PhaseMm(phaseMm);

    const sim = createFull9SimState({
      m3Rpm: rpm,
      ballCount,
      initialPhaseMm: phaseMm,
      funnelThroatWidthMm: throatWidth,
      crestHoodEnabled: true,
      diverterGateEnabled: ballCount === 12,
      stopAtFull9Plus3: ballCount === 12,
      improvedOpts: opts,
    });
    full9Ref.current = sim;
    const snap = captureFull9Snapshot(sim);
    full9CtrlRef.current.active = true;
    full9CtrlRef.current.playing = autoPlay;
    full9CtrlRef.current.scrubIdx = null;
    setFull9Active(true);
    setFull9Playing(autoPlay);
    setFull9ScrubIdx(null);
    setFull9Snap(snap);
    setFull9HistoryLen(sim.history.length);
    setFull9Finished(false);
    setFull9FinishReason('');
    if (f1Ref.current && f1Ref.current.m3Variant === 'improved') {
      f1Ref.current.ballsGroup.visible = animStateRef.current.mode === 'f1full' && !isolateWinch;
      applyFull9SnapshotToRobot(f1Ref.current, snap);
    }
    requestRenderRef.current();
  };

  const handleResumeQa4Discharge = () => {
    const sim = full9Ref.current;
    if (!sim) return;
    resumeFull9DischargeFromPause(sim);
    full9CtrlRef.current.playing = true;
    full9CtrlRef.current.scrubIdx = null;
    setFull9ScrubIdx(null);
    setFull9Playing(true);
    setFull9Snap(captureFull9Snapshot(sim));
    requestRenderRef.current();
  };

  const runQa4RpmSweep = () => {
    if (qa4Sweeping) return;
    setQa4Sweeping(true);
    const rpms = [90, 95, 100, 105, 110, 120];
    const results: typeof qa4SweepRows = [];
    const tw = f1SimRef.current.qa4ThroatWidth;
    const ph = f1SimRef.current.qa4PhaseMm;
    const opts = f1SimRef.current.m3ImpOpts;
    let idx = 0;
    const runNext = () => {
      if (idx >= rpms.length) {
        setQa4SweepRows([...results]);
        setQa4Sweeping(false);
        return;
      }
      const rpm = rpms[idx++];
      const s = createFull9SimState({
        m3Rpm: rpm,
        ballCount: 12,
        initialPhaseMm: ph,
        funnelThroatWidthMm: tw,
        crestHoodEnabled: true,
        diverterGateEnabled: true,
        stopAtFull9Plus3: true,
        improvedOpts: opts,
      });
      while (!s.finished && !s.awaitingDischargeResume && s.t < 31) {
        stepFull9Sim(s, 0.05);
      }
      const sn = captureFull9Snapshot(s);
      results.push({
        rpm,
        t1U: sn.firstInUTime,
        t9U: sn.allNineInUTime,
        inU: sn.inUCount,
        clr: sn.exitedClearCount,
        atG: sn.atGateExcessCount,
        flung: sn.flungFarCount,
        reS: sn.reSuckedCount,
        drop: sn.droppedCount,
        jam: sn.jammedCount,
        rPen: sn.maxRigidPenMm,
        jump: sn.maxTransitionJumpMm,
        flex: sn.maxThroatFlexMm,
      });
      setQa4SweepRows([...results]);
      window.setTimeout(runNext, 16);
    };
    window.setTimeout(runNext, 16);
  };

  const switchF1M3Rpm = (rpm: F1M3Rpm) => {
    f1SimRef.current.m3Rpm = rpm;
    f1SimRef.current.t = 0;
    f1SimRef.current.manualReleaseTimes = [];
    setF1M3Rpm(rpm);
    setLoadInputs((prev) => ({ ...prev, m3Rpm: rpm }));
    const initFrame = computeF1FullFrame(0, f1SimRef.current.belt, f1SimRef.current.mode, [], rpm);
    setF1Hud(initFrame);
    const v22 = v22Ref.current;
    const f1 = f1Ref.current;
    if (v22 && f1) {
      f1.applyFrame(initFrame, f1SimRef.current.wheelAngle);
      if (f1.m3Variant === 'improved' && full9CtrlRef.current.active) {
        resetFull9Sim(rpm, f1SimRef.current.m3ImpOpts, true);
      }
      setAuditReport(runF1CollisionAudit(v22.root, f1, undefined, rpm));
    }
    requestRenderRef.current();
  };

  const switchF1Belt = (next: F1BeltVariant) => {
    if (next === f1SimRef.current.belt && f1Ref.current?.variant === next) return;
    const scene = sceneRef.current;
    const v22 = v22Ref.current;
    if (!scene || !v22) return;

    const oldF1 = f1Ref.current;
    if (oldF1) {
      scene.remove(oldF1.robotGroup, oldF1.trayGroup, oldF1.ballsGroup, oldF1.qa5BarGroup);
      oldF1.dispose();
    }

    const nextF1 = buildF1FullRobot(
      next,
      f1SimRef.current.m4Config,
      f1SimRef.current.m3Variant,
      f1SimRef.current.m3ImpOpts
    );
    const isF1 = animStateRef.current.mode === 'f1full';
    nextF1.robotGroup.visible = isF1;
    nextF1.setWinchIsolate(isF1 && isolateWinch);
    nextF1.trayGroup.visible = isF1 && !isolateWinch;
    nextF1.ballsGroup.visible =
      isF1 && !isolateWinch && (nextF1.m3Variant === 'original' || full9CtrlRef.current.active);
    nextF1.setXRay(xRayMode);
    nextF1.setM3CoverVisible(m3CoverVisible);
    nextF1.setChuteStowed(false);

    f1SimRef.current.belt = next;
    f1SimRef.current.t = 0;
    f1SimRef.current.mode = 'auto';
    f1SimRef.current.manualReleaseTimes = [];
    f1SimRef.current.chuteStowed = false;

    const rpm = f1SimRef.current.m3Rpm;
    const initFrame = computeF1FullFrame(0, next, 'auto', [], rpm);
    nextF1.applyFrame(initFrame, f1SimRef.current.wheelAngle);
    nextF1.setQa5Visible(qa5CtrlRef.current.active, qa5CtrlRef.current.barSection);
    scene.add(nextF1.robotGroup, nextF1.trayGroup, nextF1.ballsGroup, nextF1.qa5BarGroup);
    f1Ref.current = nextF1;

    setF1Belt(next);
    setLoadInputs((prev) => ({ ...prev, variant: next }));
    setF1Mode('auto');
    setF1Stowed(false);
    setF1Hud(initFrame);

    v22.setF1HostMode(true);
    v22.applyKinematics({
      playing: false,
      beltS: 0,
      driveSpeed: 0,
      turnRate: 0,
      casterYawRad: 0,
      chuteAngleDeg: 82,
      flagArmDeg: 0,
      mastExtMm: 0,
      dischargePhase: 0,
      explode: 0,
      wheelAngleL: 0,
      wheelAngleR: 0,
    });
    setAuditReport(runF1CollisionAudit(v22.root, nextF1, undefined, rpm));
    requestRenderRef.current();
  };

  const switchF1M4Config = (
    next: F1M4GearConfig,
    nextM3Variant: M3Variant = f1SimRef.current.m3Variant,
    nextImpOpts: M3ImprovedOptions = f1SimRef.current.m3ImpOpts,
    forceRebuild = false
  ) => {
    const optsChanged =
      nextImpOpts.wedgeClearanceMm !== f1SimRef.current.m3ImpOpts.wedgeClearanceMm ||
      nextImpOpts.secondaryRatio !== f1SimRef.current.m3ImpOpts.secondaryRatio ||
      nextImpOpts.tubeMaterial !== f1SimRef.current.m3ImpOpts.tubeMaterial;
    if (
      !forceRebuild &&
      !optsChanged &&
      next === f1SimRef.current.m4Config &&
      f1Ref.current?.m4Config === next &&
      nextM3Variant === f1SimRef.current.m3Variant
    ) return;
    const scene = sceneRef.current;
    const v22 = v22Ref.current;
    if (!scene || !v22) return;

    const oldF1 = f1Ref.current;
    if (oldF1) {
      scene.remove(oldF1.robotGroup, oldF1.trayGroup, oldF1.ballsGroup, oldF1.qa5BarGroup);
      oldF1.dispose();
    }

    const belt = f1SimRef.current.belt;
    const rpm = f1SimRef.current.m3Rpm;
    f1SimRef.current.m3ImpOpts = { ...nextImpOpts };
    setM3ImpOpts({ ...nextImpOpts });

    const nextF1 = buildF1FullRobot(
      belt,
      next,
      nextM3Variant,
      nextImpOpts,
      f1SimRef.current.qa4ThroatWidth
    );
    nextF1.setM3CoverVisible(m3CoverVisible);
    f1SimRef.current.m3Variant = nextM3Variant;
    setF1M3Variant(nextM3Variant);

    if (nextM3Variant === 'original') {
      full9CtrlRef.current.active = false;
      full9CtrlRef.current.playing = false;
      full9CtrlRef.current.scrubIdx = null;
      setFull9Active(false);
      setFull9Playing(false);
      setFull9ScrubIdx(null);
    }

    const isF1 = animStateRef.current.mode === 'f1full';
    nextF1.robotGroup.visible = isF1;
    nextF1.setWinchIsolate(isF1 && isolateWinch);
    nextF1.trayGroup.visible = isF1 && !isolateWinch;
    nextF1.ballsGroup.visible =
      isF1 && !isolateWinch && (nextF1.m3Variant === 'original' || full9CtrlRef.current.active);
    nextF1.setXRay(xRayMode);
    nextF1.setChuteStowed(f1SimRef.current.chuteStowed);

    const curFrame = computeF1FullFrame(
      f1SimRef.current.t,
      belt,
      f1SimRef.current.mode,
      f1SimRef.current.mode === 'load_hold' ? f1SimRef.current.manualReleaseTimes : undefined,
      rpm
    );
    nextF1.applyFrame(curFrame, f1SimRef.current.wheelAngle);
    if (nextM3Variant === 'improved') {
      if (full9CtrlRef.current.active && optsChanged) {
        const sim = createFull9SimState({
          m3Rpm: rpm,
          ballCount: f1SimRef.current.qa4BallCount,
          initialPhaseMm: f1SimRef.current.qa4PhaseMm,
          funnelThroatWidthMm: f1SimRef.current.qa4ThroatWidth,
          crestHoodEnabled: true,
          diverterGateEnabled: f1SimRef.current.qa4BallCount === 12,
          stopAtFull9Plus3: f1SimRef.current.qa4BallCount === 12,
          improvedOpts: nextImpOpts,
        });
        full9Ref.current = sim;
        const snap = captureFull9Snapshot(sim);
        setFull9Snap(snap);
        setFull9HistoryLen(sim.history.length);
        setFull9Finished(false);
        setFull9FinishReason('');
        setFull9ScrubIdx(null);
        full9CtrlRef.current.scrubIdx = null;
        applyFull9SnapshotToRobot(nextF1, snap);
      } else if (!full9CtrlRef.current.active) {
        nextF1.applyM3ImprovedDynamics({
          liftFrontMm: 0,
          liftAssistMm: 0,
          petAngleRad: 0,
          frontAngleRad: 0,
          assistAngleRad: 0,
          beltS: 0,
          s3RockerAngleDeg: 40,
        });
      }
    }
    nextF1.setQa5Visible(qa5CtrlRef.current.active, qa5CtrlRef.current.barSection);
    scene.add(nextF1.robotGroup, nextF1.trayGroup, nextF1.ballsGroup, nextF1.qa5BarGroup);
    f1Ref.current = nextF1;
    f1SimRef.current.m4Config = next;

    setF1M4Config(next);
    setMassM4Inputs((prev) => ({ ...prev, m4GearConfig: next }));
    setLoadInputs((prev) => ({ ...prev, m4GearConfig: next }));
    setAuditReport(runF1CollisionAudit(v22.root, nextF1, undefined, rpm));
    requestRenderRef.current();
  };

  const switchF1M3Variant = (variant: M3Variant) => {
    switchF1M4Config(f1SimRef.current.m4Config, variant, f1SimRef.current.m3ImpOpts);
  };

  const updateM3ImprovedOpts = (patch: Partial<M3ImprovedOptions>) => {
    const next = { ...f1SimRef.current.m3ImpOpts, ...patch };
    if (f1SimRef.current.m3Variant === 'improved') {
      switchF1M4Config(f1SimRef.current.m4Config, 'improved', next, true);
    } else {
      f1SimRef.current.m3ImpOpts = next;
      setM3ImpOpts(next);
    }
  };

  const resetQa5RobotTransform = () => {
    const f1 = f1Ref.current;
    const v22 = v22Ref.current;
    if (f1) {
      f1.robotGroup.position.set(0, 0, 0);
      f1.robotGroup.rotation.set(0, 0, 0);
      f1.ballsGroup.position.set(0, 0, 0);
      f1.ballsGroup.rotation.set(0, 0, 0);
    }
    if (v22) {
      v22.root.position.set(0, 0, 0);
      v22.root.rotation.set(0, 0, 0);
    }
  };

  const applyQa5WorldTransform = (snap: Qa5Snapshot) => {
    const f1 = f1Ref.current;
    const v22 = v22Ref.current;
    if (!f1 || !v22) return;
    f1.applyQa5Pose(snap);
    const pitchRad = (snap.pitchDeg * Math.PI) / 180;
    const rollRad = (snap.rollDeg * Math.PI) / 180;
    v22.root.position.set(0, snap.liftMm, 0);
    v22.root.rotation.set(pitchRad, 0, rollRad);
    f1.robotGroup.position.set(0, snap.liftMm, 0);
    f1.robotGroup.rotation.set(pitchRad, 0, rollRad);
  };

  const restartQa5Sim = (patch: Partial<Qa5SimOptions> = {}, autoPlay = true) => {
    const qc = qa5CtrlRef.current;
    if (patch.barSection !== undefined) {
      qc.barSection = patch.barSection;
      setQa5BarSection(patch.barSection);
    }
    if (patch.targetLiftMm !== undefined) {
      qc.targetLiftMm = patch.targetLiftMm;
      setQa5TargetLift(patch.targetLiftMm);
    }
    if (patch.ballLoadCount !== undefined) {
      qc.ballLoadCount = patch.ballLoadCount;
      setQa5BallLoad(patch.ballLoadCount);
    }
    if (patch.ratchetEnabled !== undefined) {
      qc.ratchetEnabled = patch.ratchetEnabled;
      setQa5Ratchet(patch.ratchetEnabled);
    }
    if (patch.autoCutMode !== undefined) {
      qc.autoCutMode = patch.autoCutMode;
      setQa5AutoCut(patch.autoCutMode);
    }
    if (patch.test60sDroop !== undefined) {
      qc.test60sDroop = patch.test60sDroop;
      setQa5Test60s(patch.test60sDroop);
    }
    const sim = createQa5SimState({
      barSection: qc.barSection,
      targetLiftMm: qc.targetLiftMm,
      ballLoadCount: qc.ballLoadCount,
      ratchetEnabled: qc.ratchetEnabled,
      autoCutMode: qc.autoCutMode,
      autoCutSeed: Math.floor(Date.now() % 10000),
      test60sDroop: qc.test60sDroop,
    });
    qa5Ref.current = sim;
    qc.active = true;
    qc.playing = autoPlay;
    qc.scrubIdx = null;
    setQa5Active(true);
    setQa5Playing(autoPlay);
    setQa5ScrubIdx(null);
    const f1 = f1Ref.current;
    const v22 = v22Ref.current;
    if (f1 && v22) {
      v22.setQa5MastOverride(true);
      f1.setQa5Visible(true, qc.barSection);
      f1.setChuteStowed(false);
      const snap = captureQa5Snapshot(sim);
      setQa5Snap(snap);
      setQa5HistoryLen(sim.history.length);
      applyQa5WorldTransform(snap);
    }
    requestRenderRef.current();
  };

  const handleOpenQa5 = () => {
    setMode('f1full');
    setIsolateWinch(false);
    setActiveMount(null);
    setShowM3Lab(false);
    setShowLoadPanel(false);
    setShowMassM4Panel(false);
    setF1Stowed(false);
    full9CtrlRef.current.active = false;
    full9CtrlRef.current.playing = false;
    setFull9Active(false);
    setFull9Playing(false);
    restartQa5Sim({}, true);
    const f1 = f1Ref.current;
    const v22 = v22Ref.current;
    if (f1 && v22) {
      setQa5Audit(auditQa5FullTravel(v22.root, f1, qa5CtrlRef.current.barSection));
    }
    cameraGoalRef.current = {
      pos: new THREE.Vector3(460, 470, 560),
      target: new THREE.Vector3(0, 340, -50),
    };
    requestRenderRef.current();
  };

  const handleCloseQa5 = () => {
    qa5CtrlRef.current.active = false;
    qa5CtrlRef.current.playing = false;
    qa5CtrlRef.current.scrubIdx = null;
    setQa5Active(false);
    setQa5Playing(false);
    setQa5ScrubIdx(null);
    const f1 = f1Ref.current;
    const v22 = v22Ref.current;
    if (f1) f1.setQa5Visible(false);
    if (v22) v22.setQa5MastOverride(false);
    resetQa5RobotTransform();
    goToPreset('f1Overview');
    requestRenderRef.current();
  };

  const handleStartReal9BallTest = () => {
    if (qa5CtrlRef.current.active) handleCloseQa5();
    setMode('f1full');
    setIsolateWinch(false);
    setActiveMount(null);
    setShowM3Lab(false);
    setShowLoadPanel(false);
    setShowMassM4Panel(false);
    setF1Stowed(false);
    if (f1SimRef.current.belt !== '610') {
      f1SimRef.current.belt = '610';
      setF1Belt('610');
    }
    if (f1SimRef.current.m3Variant !== 'improved' || !f1Ref.current || f1Ref.current.variant !== '610') {
      switchF1M4Config(f1SimRef.current.m4Config, 'improved', f1SimRef.current.m3ImpOpts, true);
    }
    resetFull9Sim(f1SimRef.current.m3Rpm, f1SimRef.current.m3ImpOpts, true, 9);
    goToPreset('f1Overview');
  };

  const handleStartReal12BallTest = () => {
    if (qa5CtrlRef.current.active) handleCloseQa5();
    setMode('f1full');
    setIsolateWinch(false);
    setActiveMount(null);
    setShowM3Lab(false);
    setShowLoadPanel(false);
    setShowMassM4Panel(false);
    setF1Stowed(false);
    if (f1SimRef.current.belt !== '610') {
      f1SimRef.current.belt = '610';
      setF1Belt('610');
    }
    if (f1SimRef.current.m3Variant !== 'improved' || !f1Ref.current || f1Ref.current.variant !== '610') {
      switchF1M4Config(f1SimRef.current.m4Config, 'improved', f1SimRef.current.m3ImpOpts, true);
    }
    resetFull9Sim(f1SimRef.current.m3Rpm, f1SimRef.current.m3ImpOpts, true, 12);
    goToPreset('f1Overview');
  };

  const updateQa4ThroatWidth = (tw: FunnelThroatWidthMm) => {
    f1SimRef.current.qa4ThroatWidth = tw;
    setQa4ThroatWidth(tw);
    if (f1SimRef.current.m3Variant === 'improved') {
      switchF1M4Config(f1SimRef.current.m4Config, 'improved', f1SimRef.current.m3ImpOpts, true);
    }
  };

  const selectQa4Rpm = (rpm: number) => {
    f1SimRef.current.m3Rpm = rpm as F1M3Rpm;
    setF1M3Rpm(rpm as F1M3Rpm);
    if (full9CtrlRef.current.active) {
      resetFull9Sim(rpm as F1M3Rpm, f1SimRef.current.m3ImpOpts, true, f1SimRef.current.qa4BallCount);
    }
  };

  const handleF1Restart = () => {
    const { belt, m3Rpm } = f1SimRef.current;
    f1SimRef.current.mode = 'auto';
    f1SimRef.current.manualReleaseTimes = [];
    f1SimRef.current.t = 0;
    setF1Mode('auto');
    setF1Stowed(false);
    setPlaying(true);
    setF1Hud(computeF1FullFrame(0, belt, 'auto', [], m3Rpm));
    requestRenderRef.current();
  };

  const handleF1LoadHold = () => {
    const { belt, m3Rpm } = f1SimRef.current;
    f1SimRef.current.mode = 'load_hold';
    f1SimRef.current.manualReleaseTimes = [];
    f1SimRef.current.t = 0;
    setF1Mode('load_hold');
    setF1Stowed(false);
    setPlaying(true);
    setF1Hud(computeF1FullFrame(0, belt, 'load_hold', [], m3Rpm));
    requestRenderRef.current();
  };

  const handleF1DischargeOne = () => {
    const { belt, m3Rpm } = f1SimRef.current;
    f1SimRef.current.mode = 'load_hold';
    setF1Mode('load_hold');
    setF1Stowed(false);
    const curT = f1SimRef.current.t;
    const baseT = Math.max(curT, getF1FullTimings(belt, m3Rpm).loadCompleteTime);
    const rel = f1SimRef.current.manualReleaseTimes;
    if (rel.length >= 9) return;
    const lastStart = rel.length > 0 ? rel[rel.length - 1] : -Infinity;
    const nextStart = Math.max(baseT, lastStart + F1_S3_CYCLE_DUR);
    f1SimRef.current.manualReleaseTimes = [...rel, nextStart];
    f1SimRef.current.t = baseT;
    setPlaying(true);
    requestRenderRef.current();
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6ebf0);
    scene.fog = new THREE.Fog(0xe6ebf0, 1250, 3800);
    sceneRef.current = scene;

    const width = mount.clientWidth || 1280;
    const height = mount.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(42, width / height, 2, 8000);
    camera.position.set(...CAMERA_PRESETS.f1Overview.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Balanced 3-point studio lighting rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0xcbd5e1, 0.92);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e0, 1.85);
    key.position.set(380, 560, 360);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 60;
    key.shadow.camera.far = 1800;
    const d = 420;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.05;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.72);
    rim.position.set(-360, 260, -400);
    scene.add(rim);

    // Build Coupon P17-E + Envelope P17-D scenes
    const handles = buildThingBotScene(
      scene,
      renderer.capabilities.getMaxAnisotropy()
    );
    handles.couponGroup.visible = false;
    handles.envelopeGroup.visible = false;
    handlesRef.current = handles;

    // Build clean, physically connected HG-1 V22 mechanical assembly (shared host for F1 toàn xe!)
    const v22 = buildV22MechanicalRobot();
    const isInitialF1 = animStateRef.current.mode === 'f1full';
    v22.root.visible = animStateRef.current.mode === 'v22clean' || isInitialF1;
    v22.setF1HostMode(isInitialF1);
    v22.setShowKeepout(!isInitialF1 && animStateRef.current.showKeepout);
    v22.applyKinematics({
      playing: false,
      beltS: 0,
      driveSpeed: 0,
      turnRate: 0,
      casterYawRad: 0,
      chuteAngleDeg: 82,
      flagArmDeg: 0,
      mastExtMm: 0,
      dischargePhase: 0,
      explode: 0,
      wheelAngleL: 0,
      wheelAngleR: 0,
    });
    scene.add(v22.root);
    v22Ref.current = v22;

    // Build F1 toàn xe 9-ball assembly + all 9 bolted mounts (M1–M4, S1–S5) in the exact same mm scene!
    // Default belt: GT2 610×6 (305 răng, C=269 mm). Control: 672×6 (336 răng, C=300 mm).
    const f1 = buildF1FullRobot(f1SimRef.current.belt, f1SimRef.current.m4Config, f1SimRef.current.m3Variant);
    f1.robotGroup.visible = isInitialF1;
    f1.trayGroup.visible = isInitialF1;
    f1.ballsGroup.visible = isInitialF1;
    f1.applyFrame(
      computeF1FullFrame(0, f1SimRef.current.belt, 'auto', [], f1SimRef.current.m3Rpm),
      0
    );
    scene.add(f1.robotGroup, f1.trayGroup, f1.ballsGroup, f1.qa5BarGroup);
    f1Ref.current = f1;

    // Run real dense world-transform collision audit (≥1000 uniform + transition timestamps) on load!
    setAuditReport(runF1CollisionAudit(v22.root, f1, undefined, f1SimRef.current.m3Rpm));

    const controls = new OrbitControls(camera, renderer.domElement);
    const initialPose = computeFittedPose('f1Overview', camera);
    camera.position.set(...initialPose.pos);
    controls.target.set(...initialPose.target);
    f1CameraRef.current = { camera, controls, mount };
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 85;
    controls.maxDistance = 3200;
    controls.maxPolarAngle = Math.PI * 0.95; // allow inspecting underside & wheel arches!
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster for clicking any of the 345 original parts
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos: { x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist > 4) return;
      const p16 = partial16Ref.current;
      if (!p16 || animStateRef.current.mode !== 'partial16') return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        p16.pickables.filter((m) => m.visible),
        false
      );
      if (hits.length > 0) {
        const part = hits[0].object.userData.part as RepoPart;
        p16.highlightPart(part.id);
        setSelectedPart(part);
      } else {
        p16.highlightPart(null);
        setSelectedPart(null);
      }
      requestRender();
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    const kinPayload: KinematicsState = {
      explode: 0,
      mast: 0,
      chuteAngle: 82,
      gate: 0,
      flagArm: -90,
      beltS: 0,
      wheelAngle: 0,
      rollerAngle: 0,
    };

    const v22Kin: V22MechKinematics = {
      playing: true,
      beltS: 0,
      driveSpeed: 0,
      turnRate: 0,
      casterYawRad: 0,
      chuteAngleDeg: 82,
      flagArmDeg: 0,
      mastExtMm: 0,
      dischargePhase: 0,
      explode: 0,
      wheelAngleL: 0,
      wheelAngleR: 0,
      ballTestMode: 'idle',
      ballTestTime: 0,
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const a = animStateRef.current;
        let animating = false;

        // Smooth exponential damping for camera presets
        if (cameraGoalRef.current) {
          const { pos, target } = cameraGoalRef.current;
          const k = isSoftwareGl ? 1 : 1 - Math.exp(-7 * dt);
          camera.position.lerp(pos, k);
          controls.target.lerp(target, k);
          if (
            camera.position.distanceTo(pos) < 1.0 &&
            controls.target.distanceTo(target) < 1.0
          ) {
            camera.position.copy(pos);
            controls.target.copy(target);
            cameraGoalRef.current = null;
          } else {
            animating = true;
          }
        }

        // Smooth kinematics / real physics for F1 toàn xe 9-ball assembly inside real V22 robot
        const f1 = f1Ref.current;
        if (f1 && a.mode === 'f1full') {
          const fs = f1SimRef.current;
          const fc = full9CtrlRef.current;
          const qc = qa5CtrlRef.current;
          if (qc.active && qa5Ref.current) {
            const qsim = qa5Ref.current;
            let qSnap: Qa5Snapshot | null = null;
            if (qc.scrubIdx !== null && qsim.history.length > 0) {
              const idx = Math.max(0, Math.min(qsim.history.length - 1, qc.scrubIdx));
              qSnap = qsim.history[idx];
            } else {
              if (qc.playing && !qsim.finished && !isSoftwareGl) {
                stepQa5Sim(qsim, Math.min(0.05, dt) * qc.speed);
                animating = !qsim.finished;
              }
              qSnap = captureQa5Snapshot(qsim);
            }
            if (qSnap) {
              applyQa5WorldTransform(qSnap);
              if (now - qc.lastUiPush > 80 || qsim.finished || isSoftwareGl) {
                qc.lastUiPush = now;
                setQa5Snap(qSnap);
                setQa5HistoryLen(qsim.history.length);
                if (qsim.finished && qc.playing) {
                  qc.playing = false;
                  setQa5Playing(false);
                }
              }
            }
          } else if (f1.m3Variant === 'improved') {
            const sim = full9Ref.current;
            if (fc.active && sim) {
              let snap: Full9Snapshot | null = null;
              if (fc.scrubIdx !== null && sim.history.length > 0) {
                const idx = Math.max(0, Math.min(sim.history.length - 1, fc.scrubIdx));
                snap = sim.history[idx];
              } else {
                if (fc.playing && !sim.finished && !sim.awaitingDischargeResume && !isSoftwareGl) {
                  stepFull9Sim(sim, Math.min(0.05, dt) * fc.speed);
                  animating = !sim.finished && !sim.awaitingDischargeResume;
                }
                snap = captureFull9Snapshot(sim);
              }
              if (snap) {
                f1.applyM3ImprovedDynamics({
                  liftFrontMm: snap.frontRoller.liftMm,
                  liftAssistMm: snap.assistRoller.liftMm,
                  petAngleRad: snap.petAngleRad,
                  frontAngleRad: snap.frontRoller.angleRad,
                  assistAngleRad: snap.assistRoller.angleRad,
                  beltS: snap.beltS,
                  s3RockerAngleDeg: snap.s3AngleDeg,
                  gateExtMm: snap.gateExtMm,
                  balls: snap.balls,
                });
                if (now - fc.lastUiPush > 80 || sim.finished || sim.awaitingDischargeResume || isSoftwareGl) {
                  fc.lastUiPush = now;
                  setFull9Snap(snap);
                  setFull9HistoryLen(sim.history.length);
                  if (sim.awaitingDischargeResume && fc.playing) {
                    fc.playing = false;
                    setFull9Playing(false);
                  }
                  if (sim.finished) {
                    fc.playing = false;
                    setFull9Playing(false);
                    setFull9Finished(true);
                    setFull9FinishReason(sim.finishReason);
                  }
                }
              }
            } else {
              // Resting geometry pose for M3 Cải tiến (no fake old animation)
              f1.applyM3ImprovedDynamics({
                liftFrontMm: 0,
                liftAssistMm: 0,
                petAngleRad: 0,
                frontAngleRad: 0,
                assistAngleRad: 0,
                beltS: 0,
                s3RockerAngleDeg: 40,
              });
            }
          } else {
            const timings = getF1FullTimings(fs.belt, fs.m3Rpm);
            if (a.playing && !isSoftwareGl) {
              fs.t += dt * fs.speed;
              fs.wheelAngle += dt * fs.speed * 4.5;
              if (fs.mode === 'auto' && fs.t > timings.autoTotalDuration + 1.2) {
                fs.t = 0; // tự lặp chu trình đầy đủ
              }
              animating = true;
            }
            const st = computeF1FullFrame(
              fs.t,
              fs.belt,
              fs.mode,
              fs.mode === 'load_hold' ? fs.manualReleaseTimes : undefined,
              fs.m3Rpm
            );
            f1.applyFrame(st, fs.wheelAngle);
            if (now - fs.lastUiPush > 80 || isSoftwareGl) {
              fs.lastUiPush = now;
              setF1Hud(st);
            }
          }
        }

        // Smooth kinematics for V22 clean mechanical assembly
        const v22 = v22Ref.current;
        if (v22 && a.mode === 'v22clean') {
          const k = isSoftwareGl ? 1 : 1 - Math.exp(-8 * dt);
          const dampVal = (cur: number, tgt: number) => {
            if (Math.abs(cur - tgt) > 0.001) {
              animating = true;
              return cur + (tgt - cur) * k;
            }
            return tgt;
          };
          a.explode = dampVal(a.explode, a.explodeTarget);
          a.mast = dampVal(a.mast, a.mastTarget);
          a.chuteAngle = dampVal(a.chuteAngle, a.chuteTarget);
          a.flagArm = dampVal(a.flagArm, a.flagTarget);

          const sys = ballSysRef.current;
          if (sys) {
            sys.beltRunning = a.playing && !sys.s3.powerLost;
            const lockedNow = sys.isS1AngleLocked();
            if (!lockedNow) {
              sys.chuteTargetDeg = a.chuteTarget;
              sys.chuteAngleDeg = a.chuteAngle;
            } else {
              // Keep S1 physically locked during active transfer/discharge!
              a.chuteAngle = sys.chuteAngleDeg;
              a.chuteTarget = sys.chuteTargetDeg;
            }

            // Fixed-dt (0.02 s) physics accumulator ALWAYS advances when playing — NEVER blocked by isSoftwareGl!
            if (a.playing) {
              simAccumRef.current = Math.min(0.1, simAccumRef.current + dt);
              const FIXED_DT = 0.02;
              while (simAccumRef.current >= FIXED_DT) {
                simAccumRef.current -= FIXED_DT;
                if (!sys.s3.powerLost) {
                  a.beltS = (a.beltS + FIXED_DT * 220) % P02_CONVEYOR_SPEC.beltLengthMm; // 0.22 m/s nominal target (GT2-608)
                  a.wheelAngle += FIXED_DT * 7.38; // ~0.24 m/s on Ø65 mm wheel
                  if (spawnQueueRef.current > 0) {
                    spawnTimerRef.current -= FIXED_DT;
                    if (spawnTimerRef.current <= 0) {
                      // Unified queue: decrement ONLY when spawnBall() returns accepted: true!
                      const res = sys.spawnBall(
                        spawnQueueRef.current % 2 === 0 ? 'orange' : 'green'
                      );
                      if (res.accepted) {
                        spawnQueueRef.current--;
                        spawnTimerRef.current = 0.72;
                      } else if (res.reason === 'FULL_8_BALLS_9TH_REJECTED') {
                        spawnQueueRef.current = 0; // stop queuing once robot is full 8/8
                      } else {
                        spawnTimerRef.current = 0.08; // mouth busy -> retry smoothly!
                      }
                    }
                  }
                }
                sys.step(FIXED_DT, 0, 0, a.beltS);
                // Fire queued S3 discharge ONLY after S1 chute physically settles (<=0.5° for 0.15 s)!
                if (
                  pendingDischargeRef.current &&
                  sys.chuteAngleDeg <= -2 &&
                  sys.s3.step === 'SAFE_IDLE' &&
                  sys.triggerDischargeOne()
                ) {
                  pendingDischargeRef.current = false;
                }
              }
              animating = true;
            }
            if (a.dischargePhase > 0) {
              a.dischargePhase += dt * 0.85;
              if (a.dischargePhase >= 1) a.dischargePhase = 0;
              else animating = true;
            }

            v22Kin.playing = a.playing && !sys.s3.powerLost;
            v22Kin.beltS = a.beltS;
            v22Kin.casterYawRad = a.casterYaw;
            v22Kin.chuteAngleDeg = a.chuteAngle;
            v22Kin.flagArmDeg = a.flagArm;
            v22Kin.mastExtMm = a.mast * 260;
            v22Kin.dischargePhase = a.dischargePhase;
            v22Kin.explode = a.explode;
            v22Kin.wheelAngleL = a.wheelAngle;
            v22Kin.wheelAngleR = a.wheelAngle;
            v22Kin.ballTestMode = a.ballTestMode;
            v22Kin.ballTestTime = a.ballTestTime;
            v22Kin.liveBalls = sys.balls;
            v22Kin.s3BridgeStopClosed = sys.s3.bridgeStopClosed;
            v22Kin.s3RearClosed = sys.s3.rearClosed;
            v22Kin.s3FrontClosed = sys.s3.frontClosed;
            v22.applyKinematics(v22Kin);

            hudSyncCounterRef.current++;
            if (hudSyncCounterRef.current % 6 === 0 || isSoftwareGl) {
              syncHudFromSystem(sys);
              setS1Locked(sys.isS1AngleLocked());
            }
          }
        }

        // Smooth kinematics for legacy partial-16 assembly (read-only comparison)
        const p16 = partial16Ref.current;
        if (p16 && a.mode === 'partial16') {
          const k = isSoftwareGl ? 1 : 1 - Math.exp(-8 * dt);
          const dampVal = (cur: number, tgt: number) => {
            if (Math.abs(cur - tgt) > 0.001) {
              animating = true;
              return cur + (tgt - cur) * k;
            }
            return tgt;
          };
          a.explode = dampVal(a.explode, a.explodeTarget);
          a.mast = dampVal(a.mast, a.mastTarget);
          a.chuteAngle = dampVal(a.chuteAngle, a.chuteTarget);
          a.flagArm = dampVal(a.flagArm, a.flagTarget);

          if (a.playing && !isSoftwareGl) {
            a.beltS = (a.beltS + dt * 115) % 512;
            a.wheelAngle += dt * 1.4;
            a.rollerAngle += dt * 4.5;
            animating = true;
          }

          kinPayload.explode = a.explode;
          kinPayload.mast = a.mast;
          kinPayload.chuteAngle = a.chuteAngle;
          kinPayload.flagArm = a.flagArm;
          kinPayload.beltS = a.beltS;
          kinPayload.wheelAngle = a.wheelAngle;
          kinPayload.rollerAngle = a.rollerAngle;
          kinPayload.gate = a.chuteAngle < 25 ? 0.85 : 0;
          p16.applyKinematics(kinPayload);
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || animating)) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    // Load original repo model.json asynchronously
    loadPartial16Assembly()
      .then((p16) => {
        if (disposed) {
          p16.dispose();
          return;
        }
        partial16Ref.current = p16;
        p16.root.visible = animStateRef.current.mode === 'partial16';
        scene.add(p16.root);
        setRepoPartsCount(p16.totalParts);
        setRepoLoading(false);
        requestRender();
      })
      .catch((err) => {
        if (disposed) return;
        setRepoError(err instanceof Error ? err.message : String(err));
        setRepoLoading(false);
      });

    const onControlsChange = () => requestRender();
    const onControlsStart = () => {
      cameraGoalRef.current = null;
      f1LastPresetRef.current = 'custom';
    };
    controls.addEventListener('change', onControlsChange);
    controls.addEventListener('start', onControlsStart);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const resizeObserver = new ResizeObserver(() => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        // Fit lại góc nhìn chuẩn khi resize nếu đang ở preset F1
        if (
          animStateRef.current.mode === 'f1full' &&
          f1LastPresetRef.current !== 'custom' &&
          (f1LastPresetRef.current === 'f1Overview' ||
            f1LastPresetRef.current === 'f1Top' ||
            f1LastPresetRef.current === 'f1Side')
        ) {
          const fitted = computeFittedPose(f1LastPresetRef.current, camera);
          camera.position.set(...fitted.pos);
          controls.target.set(...fitted.target);
          cameraGoalRef.current = null;
        }
        requestRender();
      }
    });
    resizeObserver.observe(mount);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      handles.dispose();
      v22Ref.current?.dispose();
      f1Ref.current?.dispose();
      partial16Ref.current?.dispose();
      envTex.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#E6EBF0] ${className}`}>
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Minimal top-left spec badge (zero backdrop-filter, zero pills) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-[330px] rounded-lg border border-slate-300/90 bg-[#F8FAFC]/95 px-3 py-2 text-[#0F172A] shadow-sm">
        <div className="text-xs font-semibold tracking-tight">
          {mode === 'f1full'
            ? `F1 toàn xe · ${f1Hud.beltCode}${xRayMode ? ' · Xem xuyên' : ''}${f1Stowed ? ' · S1 gập' : ''}`
            : mode === 'v22clean'
              ? `HG-1 V22 · Hốc bánh ±122 & Đường bóng Pure-U 1 dòng${
                  cutaway === 'longitudinal'
                    ? ' · Cắt dọc'
                    : cutaway === 'transverse'
                      ? ' · Cắt ngang'
                      : ''
                }${xRayMode ? ' · Xuyên thân' : ''}${powerLost ? ' · MẤT ĐIỆN' : ''}`
              : mode === 'partial16'
                ? `Mô hình gốc repo (partial-16 · ${repoPartsCount || 345} chi tiết)`
                : mode === 'coupon'
                  ? `Coupon P17-E · Mặt ${plate} / 3 (256 × 256 mm)`
                  : 'Mockup Bao hình P17-D · Không phải STL 362 chi tiết'}
        </div>
        <div className="mt-0.5 text-[10.5px] text-slate-600 tabular-nums">
          {mode === 'f1full'
            ? `M3 ${f1Hud.m3Rpm} RPM (v=${f1Hud.beltSpeedMmS.toFixed(0)} mm/s · nhịp ${f1Hud.pickIntervalS.toFixed(2)}s) · GT2-290 16T→40T · S3 1×MG90S · Mô phỏng động học`
            : mode === 'v22clean'
              ? 'B=244 (279/290) · GT2-608 (C=268, 66°) · v_r/v_b=1,122× · δ=4,0 mm · Pure-U 316 mm (3,1°–26,9°) · PASS-SỐ / CHƯA THỬ VẬT LÝ'
              : mode === 'partial16'
                ? 'ĐỐI CHỨNG CŨ (còn FAST*, 7 cụm lơ lửng, hở DRSH 14,5 mm, cờ lật ngang)'
                : mode === 'coupon'
                  ? plate === 1
                    ? '14 thân · Fit caster · Vùng đỏ = biên 0,30 mm lỗi trên E07a/shim'
                    : plate === 2
                      ? '4 thân · E02 CAD (1 khối liền thay voxel 5 khối) · E03 · E04×2'
                      : '4 thân · Máng dây U cong R30 (E06a–d)'
                  : 'Gập 290×454×289 mm · CG [0,19; 145,33; −27,94] · SIM_UNCALIBRATED'}
        </div>
        {mode === 'f1full' && activeMount && (
          <div className="mt-1.5 border-t border-slate-200 pt-1.5 text-[10.5px]">
            <div className="font-semibold text-[#1D4ED8]">{F1_MOUNT_META[activeMount].title}</div>
            <div className="text-slate-700 font-mono text-[9.5px]">{F1_MOUNT_META[activeMount].hardwareSpec}</div>
            <div className="text-slate-600">{F1_MOUNT_META[activeMount].role}</div>
          </div>
        )}
      </div>

      {/* Collapsible Lắp ráp & tải engineering panel */}
      {mode === 'f1full' && showLoadPanel && (
        <AssemblyLoadPanel
          inputs={{ ...loadInputs, variant: f1Belt, m3Rpm: f1M3Rpm, m4GearConfig: f1M4Config }}
          onChange={(next) => setLoadInputs(next)}
          onM3RpmChange={switchF1M3Rpm}
          onClose={() => setShowLoadPanel(false)}
        />
      )}

      {/* Collapsible Khối lượng & Tời M4 engineering panel */}
      {mode === 'f1full' && showMassM4Panel && (
        <MassAndM4Panel
          inputs={{ ...massM4Inputs, m4GearConfig: f1M4Config }}
          lightweightFrame={lightweightFrame}
          isolateWinch={isolateWinch}
          onChange={(next) => {
            if (next.m4GearConfig !== f1M4Config) switchF1M4Config(next.m4GearConfig);
            setMassM4Inputs(next);
          }}
          onM4GearConfigChange={switchF1M4Config}
          onToggleLightweightFrame={setLightweightFrame}
          onFocusChassis={() => {
            setIsolateWinch(false);
            setActiveMount(null);
            goToPreset('f1Chassis');
          }}
          onToggleIsolateWinch={() => {
            setActiveMount(null);
            setIsolateWinch((prev) => {
              const next = !prev;
              if (next) goToPreset('f1Winch');
              else goToPreset('f1Overview');
              return next;
            });
          }}
          onClose={() => setShowMassM4Panel(false)}
        />
      )}

      {/* QA5 Đu xà — Panel điều khiển & đo đạc vật lý toàn robot */}
      {mode === 'f1full' && qa5Active && (
        <Qa5ClimbPanel
          snap={qa5Snap}
          historyLen={qa5HistoryLen}
          scrubIdx={qa5ScrubIdx}
          playing={qa5Playing}
          speed={qa5Speed}
          barSection={qa5BarSection}
          targetLiftMm={qa5TargetLift}
          ballLoadCount={qa5BallLoad}
          ratchetEnabled={qa5Ratchet}
          autoCutMode={qa5AutoCut}
          test60sDroop={qa5Test60s}
          audit={qa5Audit}
          onClose={handleCloseQa5}
          onChangeOpts={(patch) => restartQa5Sim(patch, true)}
          onTogglePlay={() => {
            const next = !qa5CtrlRef.current.playing;
            qa5CtrlRef.current.playing = next;
            if (next) qa5CtrlRef.current.scrubIdx = null;
            setQa5Playing(next);
            if (next) setQa5ScrubIdx(null);
            requestRenderRef.current();
          }}
          onRestart={() => restartQa5Sim({}, true)}
          onPowerCut={() => {
            if (qa5Ref.current) {
              triggerQa5PowerCut(qa5Ref.current);
              const snap = captureQa5Snapshot(qa5Ref.current);
              setQa5Snap(snap);
              setQa5HistoryLen(qa5Ref.current.history.length);
              qa5CtrlRef.current.playing = true;
              qa5CtrlRef.current.scrubIdx = null;
              setQa5Playing(true);
              setQa5ScrubIdx(null);
              applyQa5WorldTransform(snap);
              requestRenderRef.current();
            }
          }}
          onChangeSpeed={(spd) => {
            qa5CtrlRef.current.speed = spd;
            setQa5Speed(spd);
          }}
          onScrub={(idx) => {
            qa5CtrlRef.current.playing = false;
            qa5CtrlRef.current.scrubIdx = idx;
            setQa5Playing(false);
            setQa5ScrubIdx(idx);
            const s = qa5Ref.current?.history[idx];
            if (s) {
              setQa5Snap(s);
              applyQa5WorldTransform(s);
            }
            requestRenderRef.current();
          }}
          onRunAudit={() => {
            const f1 = f1Ref.current;
            const v22 = v22Ref.current;
            if (f1 && v22) {
              setQa5Audit(auditQa5FullTravel(v22.root, f1, qa5CtrlRef.current.barSection));
            }
          }}
        />
      )}

      {/* Thử M3 · Mặt cắt 2D vật lý độc lập + đối chiếu Gốc vs Cải tiến trên xe 3D */}
      {mode === 'f1full' && showM3Lab && (
        <M3TestLabPanel
          m3Variant={f1M3Variant}
          m3ImprovedOpts={m3ImpOpts}
          m3Rpm={f1M3Rpm}
          m3CoverVisible={m3CoverVisible}
          onVariantChange={switchF1M3Variant}
          onImprovedOptsChange={updateM3ImprovedOpts}
          onToggleCover={() => setM3CoverVisible((v) => !v)}
          onFocusM3Side={() => {
            setIsolateWinch(false);
            setActiveMount(null);
            goToPreset('f1M3Side');
          }}
          onStartFull9Test={handleStartReal9BallTest}
          onClose={() => setShowM3Lab(false)}
        />
      )}

      {/* Bảng kiểm tra THẬT 9 bóng & thông số cơ khí cho M3 Cải tiến (KHÔNG backdrop-filter, KHÔNG chấm nhấp nháy) */}
      {mode === 'f1full' && f1M3Variant === 'improved' && !showM3Lab && (() => {
        const cmpRatios = compareSecondaryRatios(f1M3Rpm);
        const frontMass = computeRollerMassBreakdown('front', m3ImpOpts.tubeMaterial, m3ImpOpts.secondaryRatio);
        const assistMass = computeRollerMassBreakdown('assist', m3ImpOpts.tubeMaterial, m3ImpOpts.secondaryRatio);
        const petAudit = auditPetFlapTrajectory(m3ImpOpts.wedgeClearanceMm);
        const petProps = getPetFlapProperties(m3ImpOpts.wedgeClearanceMm);
        const m3Audit = auditReport?.m3ImprovedAudit;
        const S3_LABEL: Record<Full9Snapshot['s3Phase'], string> = {
          holding_all: 'Giữ gom đủ 9 quả trong U',
          paused_full9: 'TẠM DỪNG XEM: 9 trong U + 3 dư ngoài cửa',
          wait_discharge: 'Đủ 9 · ổn định trước xả',
          release_one: 'MG90S −40°: xả 1 quả',
          reset_catch: 'MG90S +40°: đón quả kế',
          draining: 'Đã rời U · đang chảy xuống khay',
          done: 'Đã xong 9/9 trong khay',
        };
        const is12Run = (full9Active ? full9Snap?.ballCount : qa4BallCount) === 12;
        const isTrueDone =
          full9Snap !== null &&
          full9Snap.flatInTrayCount === 9 &&
          full9Snap.stackedInTrayCount === 0 &&
          (!is12Run ||
            (full9Snap.exitedClearCount === 3 &&
              full9Snap.flungFarCount === 0 &&
              full9Snap.reSuckedCount === 0)) &&
          full9Snap.s3Phase === 'done';
        const hasStoppedIncomplete =
          full9Finished && full9Snap !== null && !isTrueDone;
        const hasAnyIssue =
          full9Snap !== null &&
          (full9Snap.jammedCount > 0 ||
            full9Snap.rolledBackCount > 0 ||
            full9Snap.droppedCount > 0 ||
            full9Snap.flungFarCount > 0 ||
            full9Snap.reSuckedCount > 0 ||
            full9Snap.stackedInTrayCount > 0 ||
            hasStoppedIncomplete);
        return (
          <div className="absolute top-2.5 right-2.5 z-20 w-[332px] max-h-[82vh] overflow-y-auto rounded-lg border border-slate-300 bg-[#F8FAFC] px-2.5 py-2 text-[10px] text-[#0F172A] shadow-md tabular-nums">
            <div className="flex items-center justify-between gap-1">
              <div className="font-semibold text-emerald-900">
                {is12Run ? 'Chế độ 12 bóng · QA4' : 'M3 Cải tiến · 9 bóng (QA3)'}
              </div>
              <button
                onClick={() => switchF1M3Variant('original')}
                className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[9px] font-medium text-slate-700 hover:bg-slate-100"
              >
                Về M3 Gốc
              </button>
            </div>

            {/* Config toggles (cơ khí đồng bộ 3D + vật lý) */}
            <div className="mt-1.5 grid grid-cols-3 gap-1 text-[9px]">
              <div className="rounded border border-slate-200 bg-white p-1">
                <div className="text-slate-500">Nêm đáy</div>
                <div className="mt-0.5 flex gap-0.5">
                  {([0.5, 1.0] as const).map((c) => (
                    <button
                      key={c}
                      onClick={() => updateM3ImprovedOpts({ wedgeClearanceMm: c })}
                      className={`flex-1 rounded py-0.5 font-mono font-semibold ${
                        m3ImpOpts.wedgeClearanceMm === c
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {c.toFixed(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-white p-1">
                <div className="text-slate-500">Đai phụ</div>
                <div className="mt-0.5 flex gap-0.5">
                  {(['38_16', '32_16'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => updateM3ImprovedOpts({ secondaryRatio: r })}
                      className={`flex-1 rounded py-0.5 font-mono font-semibold ${
                        m3ImpOpts.secondaryRatio === r
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {r === '38_16' ? '38/16' : '32/16'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-white p-1">
                <div className="text-slate-500">Trục ống</div>
                <div className="mt-0.5 flex gap-0.5">
                  {(['alu', 'steel'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => updateM3ImprovedOpts({ tubeMaterial: m })}
                      className={`flex-1 rounded py-0.5 font-semibold ${
                        m3ImpOpts.tubeMaterial === m
                          ? 'bg-slate-800 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {m === 'alu' ? 'Nhôm' : 'Thép'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* QA4 RPM / Họng phễu / Pha đầu */}
            <div className="mt-1 space-y-1 text-[8.8px]">
              <div className="flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-1">
                <span className="shrink-0 text-slate-500">RPM:</span>
                <div className="flex flex-1 gap-0.5 font-mono">
                  {[90, 95, 100, 105, 110, 120].map((r) => (
                    <button
                      key={r}
                      onClick={() => selectQa4Rpm(r)}
                      className={`flex-1 rounded py-0.5 font-bold ${
                        f1M3Rpm === r
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <div className="flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5">
                  <span className="shrink-0 text-slate-500">Họng:</span>
                  <div className="flex flex-1 gap-0.5 font-mono">
                    {([47, 48, 49] as const).map((tw) => (
                      <button
                        key={tw}
                        onClick={() => updateQa4ThroatWidth(tw)}
                        className={`flex-1 rounded py-0.5 font-semibold ${
                          qa4ThroatWidth === tw
                            ? 'bg-teal-700 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {tw}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5">
                  <span className="shrink-0 text-slate-500">Pha:</span>
                  <div className="flex flex-1 gap-0.5 font-mono">
                    {[0, 30, 60].map((ph) => (
                      <button
                        key={ph}
                        onClick={() => {
                          setQa4PhaseMm(ph);
                          f1SimRef.current.qa4PhaseMm = ph;
                        }}
                        className={`flex-1 rounded py-0.5 font-semibold ${
                          qa4PhaseMm === ph
                            ? 'bg-indigo-700 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        +{ph}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Primary CTAs: keep QA3 9-ball control + prominent QA4 12-ball */}
            <div className="mt-1.5 grid grid-cols-2 gap-1">
              <button
                onClick={handleStartReal9BallTest}
                className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[10px] font-bold ${
                  full9Active && qa4BallCount === 9
                    ? 'border-emerald-800 bg-emerald-700 text-white'
                    : 'border-emerald-600 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                <Play size={11} />
                <span>9 bóng (QA3)</span>
              </button>
              <button
                onClick={handleStartReal12BallTest}
                className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[10.5px] font-bold ${
                  full9Active && qa4BallCount === 12
                    ? 'border-sky-900 bg-sky-700 text-white'
                    : 'border-sky-700 bg-sky-600 text-white hover:bg-sky-700'
                }`}
              >
                <Play size={11} />
                <span>Thử 12 bóng</span>
              </button>
            </div>

            {/* Inspection pause resume button */}
            {full9Snap?.awaitingDischargeResume && (
              <button
                onClick={handleResumeQa4Discharge}
                className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-md bg-amber-600 px-2.5 py-1.5 text-[10.5px] font-bold text-white hover:bg-amber-700"
              >
                <Play size={12} />
                <span>Tiếp tục xả S3 (9 quả trong U)</span>
              </button>
            )}

            {/* Real 9/12-ball live playback, scrub & honest metrics */}
            {full9Active && full9Snap && (
              <div className="mt-1.5 space-y-1.5 border-t border-slate-200 pt-1.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        if (full9Finished && full9ScrubIdx === null) {
                          resetFull9Sim(f1M3Rpm, m3ImpOpts, true);
                          return;
                        }
                        if (full9ScrubIdx !== null) {
                          setFull9ScrubIdx(null);
                          full9CtrlRef.current.scrubIdx = null;
                        }
                        setFull9Playing((p) => !p);
                      }}
                      className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[9.5px] font-semibold hover:bg-slate-100"
                    >
                      {full9Playing ? <Pause size={10} /> : <Play size={10} />}
                      <span>{full9Playing ? 'Dừng' : 'Chạy'}</span>
                    </button>
                    <button
                      onClick={() => resetFull9Sim(f1M3Rpm, m3ImpOpts, false)}
                      className="rounded border border-slate-300 bg-white p-0.5 hover:bg-slate-100"
                      title="Đặt lại t=0"
                    >
                      <RotateCcw size={11} />
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5 font-mono text-[8.5px]">
                    {[0.1, 0.25, 0.5, 1, 2].map((sp) => (
                      <button
                        key={sp}
                        onClick={() => setFull9Speed(sp)}
                        className={`rounded border px-1 py-0.5 ${
                          full9Speed === sp
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {sp}×
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scrub slider over real recorded snapshots */}
                {full9HistoryLen > 1 && (
                  <div>
                    <div className="flex justify-between font-mono text-[8.5px] text-slate-600">
                      <span>Tua lịch sử ({full9ScrubIdx !== null ? 'đang tua' : 'trực tiếp'})</span>
                      <span>
                        t={full9Snap.t.toFixed(2)}s · S3 {full9Snap.s3AngleDeg.toFixed(0)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={full9HistoryLen - 1}
                      value={full9ScrubIdx !== null ? full9ScrubIdx : full9HistoryLen - 1}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        setFull9Playing(false);
                        full9CtrlRef.current.playing = false;
                        setFull9ScrubIdx(idx);
                        full9CtrlRef.current.scrubIdx = idx;
                        const hSnap = full9Ref.current?.history[idx];
                        if (hSnap) setFull9Snap(hSnap);
                        requestRenderRef.current();
                      }}
                      className="w-full accent-emerald-700"
                    />
                  </div>
                )}

                {/* Real ball counts — tách riêng Sân/Thu và Thang, chỉ đếm Ra khay khi thực sự vào khay */}
                <div className="grid grid-cols-5 gap-1 text-center text-[8.5px]">
                  <div className="rounded bg-slate-100 py-0.5">
                    <div className="text-slate-600">Sân/Thu</div>
                    <div className="font-mono text-[11px] font-bold text-slate-900">{full9Snap.inFieldCount}</div>
                  </div>
                  <div className="rounded bg-sky-50 py-0.5">
                    <div className="text-sky-700">Thang</div>
                    <div className="font-mono text-[11px] font-bold text-sky-900">{full9Snap.inElevatorCount}</div>
                  </div>
                  <div className="rounded bg-indigo-50 py-0.5">
                    <div className="text-indigo-700">Máng U</div>
                    <div className="font-mono text-[11px] font-bold text-indigo-900">{full9Snap.inUCount}</div>
                  </div>
                  <div className="rounded bg-amber-50 py-0.5">
                    <div className="text-amber-700">Máng S1</div>
                    <div className="font-mono text-[11px] font-bold text-amber-900">{full9Snap.inChuteOrFallCount}</div>
                  </div>
                  <div className={`rounded py-0.5 ${isTrueDone ? 'bg-emerald-100' : 'bg-emerald-50'}`}>
                    <div className="text-emerald-700">Khay</div>
                    <div className="font-mono text-[11px] font-bold text-emerald-900">{full9Snap.settledInTrayCount}/9</div>
                  </div>
                </div>

                {/* QA3 trace counters: qua S3, rời S1, nằm phẳng, chồng tầng 2 */}
                <div className="grid grid-cols-4 gap-1 text-center font-mono text-[8.2px]">
                  <div className="rounded bg-indigo-50 py-0.5 text-indigo-900">
                    S3: {full9Snap.passedS3Count}/9
                  </div>
                  <div className="rounded bg-amber-50 py-0.5 text-amber-900">
                    Rời S1: {full9Snap.leftS1Count}/9
                  </div>
                  <div className={`rounded py-0.5 ${isTrueDone ? 'bg-emerald-100 font-bold text-emerald-900' : 'bg-emerald-50 text-emerald-800'}`}>
                    Phẳng: {full9Snap.flatInTrayCount}/9
                  </div>
                  <div className={`rounded py-0.5 ${full9Snap.stackedInTrayCount > 0 ? 'bg-amber-200 font-bold text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                    Chồng: {full9Snap.stackedInTrayCount}
                  </div>
                </div>

                {/* QA4 12-ball honest counters: nhận / đang lên / thoát hẳn / ở cửa / văng xa / ID 3 quả dư */}
                {is12Run && (
                  <div className="space-y-1">
                    <div className="grid grid-cols-5 gap-1 text-center font-mono text-[7.9px]">
                      <div className="rounded bg-sky-50 py-0.5 text-sky-900">
                        Nhận: <b>{full9Snap.acceptedTotalCount}/9</b>
                      </div>
                      <div className="rounded bg-cyan-50 py-0.5 text-cyan-900">
                        Lên: <b>{full9Snap.inAcceptedElevCount}</b>
                      </div>
                      <div className={`rounded py-0.5 ${full9Snap.exitedClearCount === 3 && full9Snap.flungFarCount === 0 ? 'bg-emerald-100 text-emerald-900' : 'bg-emerald-50 text-emerald-900'}`}>
                        Thoát: <b>{full9Snap.exitedClearCount}/3</b>
                      </div>
                      <div className={`rounded py-0.5 ${full9Snap.atGateExcessCount > 0 ? 'bg-amber-100 text-amber-900 font-bold' : 'bg-slate-100 text-slate-600'}`}>
                        Cửa: {full9Snap.atGateExcessCount}
                      </div>
                      <div className={`rounded py-0.5 ${full9Snap.flungFarCount > 0 ? 'bg-red-200 text-red-950 font-bold' : 'bg-slate-100 text-slate-600'}`}>
                        Văng: {full9Snap.flungFarCount}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 rounded bg-white px-1.5 py-0.5 font-mono text-[7.9px] border border-slate-200">
                      <span>Cửa trượt: <b>{full9Snap.gateExtMm.toFixed(0)}/{full9Snap.gateMaxExtMm}mm</b> ({full9Snap.gateLatchTripped ? 'ĐÓNG' : 'THU'})</span>
                      <span>Dư: <b>{full9Snap.excessBallIds.length > 0 ? full9Snap.excessBallIds.map((id) => `#${id}`).join(', ') : '—'}</b></span>
                      <span>Má: <b>{full9Snap.maxThroatFlexMm.toFixed(2)}mm</b></span>
                    </div>
                    <div className="flex flex-wrap gap-0.5 font-mono text-[7.6px]">
                      {full9Snap.balls.map((b) => {
                        const cls = b.flungFar || b.reSucked
                          ? 'bg-red-200 text-red-950 font-bold'
                          : b.stage === 'in_u'
                            ? 'bg-indigo-100 text-indigo-900'
                            : b.stage === 'in_tray'
                              ? 'bg-emerald-100 text-emerald-900'
                              : b.exitedClear
                                ? 'bg-amber-100 text-amber-900'
                                : b.stage === 'excess_outside'
                                  ? 'bg-amber-200 text-amber-950'
                                  : 'bg-slate-100 text-slate-700';
                        const tag = b.flungFar
                          ? '!'
                          : b.reSucked
                            ? 'H'
                            : b.stage === 'in_u'
                              ? 'U'
                              : b.stage === 'in_tray'
                                ? 'K'
                                : b.exitedClear
                                  ? 'T'
                                  : b.stage === 'excess_outside'
                                    ? 'C'
                                    : b.stage === 'elevator'
                                      ? '↑'
                                      : b.stage === 'chute_fall'
                                        ? '↓'
                                        : '·';
                        return (
                          <span key={b.id} className={`rounded px-1 py-0.5 ${cls}`} title={`#${b.id}: ${b.stage} (${b.x.toFixed(0)},${b.z.toFixed(0)})`}>
                            {b.id}{tag}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Error counters */}
                <div className="grid grid-cols-5 gap-1 text-center font-mono text-[8px]">
                  <div className="rounded bg-slate-100 py-0.5 text-slate-700">
                    Vào:{full9Snap.enteredCount}
                  </div>
                  <div className={`rounded py-0.5 ${full9Snap.reSuckedCount > 0 ? 'bg-red-100 font-bold text-red-900' : 'bg-slate-100 text-slate-600'}`}>
                    Hút lại:{full9Snap.reSuckedCount}
                  </div>
                  <div className={`rounded py-0.5 ${full9Snap.jammedCount > 0 ? 'bg-red-100 font-bold text-red-900' : 'bg-slate-100 text-slate-600'}`}>
                    Kẹt:{full9Snap.jammedCount}
                  </div>
                  <div className={`rounded py-0.5 ${full9Snap.rolledBackCount > 0 ? 'bg-amber-100 font-bold text-amber-900' : 'bg-slate-100 text-slate-600'}`}>
                    Lăn:{full9Snap.rolledBackCount}
                  </div>
                  <div className={`rounded py-0.5 ${full9Snap.droppedCount > 0 ? 'bg-red-100 font-bold text-red-900' : 'bg-slate-100 text-slate-600'}`}>
                    Rơi:{full9Snap.droppedCount}
                  </div>
                </div>

                {/* Honest status & contact metrics */}
                <div className={`rounded border p-1.5 font-mono text-[8.3px] leading-snug ${
                  isTrueDone
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    : hasAnyIssue
                      ? 'border-amber-300 bg-amber-50 text-amber-950'
                      : 'border-slate-200 bg-white text-slate-700'
                }`}>
                  <div className="font-sans font-semibold text-slate-900">
                    {S3_LABEL[full9Snap.s3Phase]} · S1 ray +{full9Snap.s1RailYawDeg}°
                    {full9Snap.allNineInUTime !== null && ` (đủ 9U @ ${full9Snap.allNineInUTime.toFixed(2)}s)`}
                  </div>
                  {full9FinishReason && (
                    <div className={`mt-0.5 font-sans font-medium ${isTrueDone ? 'text-emerald-900' : 'text-red-800'}`}>
                      {full9FinishReason}
                    </div>
                  )}
                  {hasStoppedIncomplete && !full9FinishReason && (
                    <div className="mt-0.5 font-sans font-medium text-red-800">
                      Dừng chưa đủ 9/9 vào khay — kiểm tra kẹt/chồng/rơi.
                    </div>
                  )}
                  <div className="mt-1 grid grid-cols-2 gap-x-2">
                    <span>
                      Xuyên cứng:{' '}
                      <b className={full9Snap.maxRigidPenMm > 1 ? 'text-red-700' : ''}>
                        {full9Snap.maxRigidPenMm.toFixed(2)}mm
                      </b>
                    </span>
                    <span>
                      Chốt S3:{' '}
                      <b className={full9Snap.maxPinPenMm > 0.8 ? 'text-red-700' : ''}>
                        {full9Snap.maxPinPenMm.toFixed(2)}mm
                      </b>
                    </span>
                    <span>PET: <b>{full9Snap.maxPetPenMm.toFixed(2)}mm</b></span>
                    <span>
                      Bóng–bóng:{' '}
                      <b className={full9Snap.maxBallBallPenMm > 1.2 ? 'text-amber-800' : ''}>
                        {full9Snap.maxBallBallPenMm.toFixed(2)}mm
                      </b>
                    </span>
                    <span>
                      Nhảy chuyển:{' '}
                      <b className={full9Snap.maxTransitionJumpMm > 2.5 ? 'text-amber-800' : ''}>
                        {full9Snap.maxTransitionJumpMm.toFixed(2)}mm
                      </b>
                    </span>
                    <span>Đai sai: <b>{full9Snap.secondaryBeltPose.lengthErrorMm.toFixed(2)}mm</b></span>
                  </div>
                  <div className="mt-0.5 truncate" title={full9Snap.maxRigidPenSource}>
                    Nguồn cứng: <span className="text-slate-600">{full9Snap.maxRigidPenSource || '—'}</span>
                  </div>
                  <div className="mt-0.5 truncate" title={full9Snap.maxTransitionJumpPair}>
                    Cặp nhảy max: <span className="text-slate-600">{full9Snap.maxTransitionJumpPair || '—'}</span>
                  </div>
                  <div className="mt-0.5 truncate" title={full9Snap.minGapPair}>
                    Khe min:{' '}
                    <b className={full9Snap.minGapMm < 0 ? 'text-amber-800' : 'text-emerald-800'}>
                      {full9Snap.minGapMm.toFixed(2)}mm
                    </b>{' '}
                    ({full9Snap.minGapPair})
                  </div>
                  <div className="mt-0.5">
                    PET góc: <b>{((full9Snap.petAngleRad * 180) / Math.PI).toFixed(1)}°</b> · Tăng đai Y=<b>{full9Snap.secondaryBeltPose.idlerY.toFixed(1)}</b>
                    {full9Snap.firstInUTime !== null && ` · t1U=${full9Snap.firstInUTime.toFixed(2)}s`}
                    {!full9Snap.secondaryBeltPose.valid && (
                      <span className="ml-1 font-sans font-bold text-red-700">(!)</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Real browser RPM sweep table (90..120 rpm on QA4 solver) */}
            <div className="mt-1.5 border-t border-slate-200 pt-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-slate-800">Quét RPM 90–120 (12 bóng)</span>
                <button
                  onClick={runQa4RpmSweep}
                  disabled={qa4Sweeping}
                  className="rounded border border-sky-600 bg-sky-50 px-1.5 py-0.5 text-[8.8px] font-bold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
                >
                  {qa4Sweeping ? 'Đang quét…' : 'Quét thật'}
                </button>
              </div>
              {qa4SweepRows.length > 0 && (
                <div className="mt-1 overflow-x-auto rounded border border-slate-200 bg-white">
                  <table className="w-full text-center font-mono text-[7.8px]">
                    <thead className="bg-slate-100 text-slate-600">
                      <tr>
                        <th className="py-0.5">RPM</th>
                        <th>t1U</th>
                        <th>t9U</th>
                        <th>U</th>
                        <th>Dư</th>
                        <th>Văng</th>
                        <th>Hút</th>
                        <th>Xuyên</th>
                      </tr>
                    </thead>
                    <tbody>
                      {qa4SweepRows.map((r) => (
                        <tr key={r.rpm} className="border-t border-slate-100">
                          <td className="py-0.5 font-bold">{r.rpm}</td>
                          <td>{r.t1U ?? '—'}</td>
                          <td>{r.t9U ?? '—'}</td>
                          <td className={r.inU === 9 ? 'text-emerald-800 font-bold' : 'text-red-700'}>{r.inU}</td>
                          <td className={r.clr === 3 && r.flung === 0 ? 'text-emerald-800 font-bold' : 'text-amber-700'}>{r.clr}/3</td>
                          <td className={r.flung > 0 ? 'text-red-700 font-bold' : ''}>{r.flung}</td>
                          <td className={r.reS > 0 ? 'text-red-700 font-bold' : ''}>{r.reS}</td>
                          <td>{r.rPen.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Always-visible compact collision scan summary */}
            <div className="mt-1.5 border-t border-slate-200 pt-1">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  <span className="font-semibold text-slate-800">
                    Quét ({auditReport?.totalDynamicSamples ?? 0} mẫu)
                  </span>
                  {auditReport && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[8.5px] font-bold ${
                        auditReport.overallStatus === 'CLASH'
                          ? 'bg-red-100 text-red-800'
                          : auditReport.overallStatus === 'TIGHT'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {auditReport.overallStatus === 'CLASH'
                        ? 'VA CHẠM'
                        : auditReport.overallStatus === 'TIGHT'
                          ? 'KHÍT'
                          : 'THOÁNG'}
                    </span>
                  )}
                </div>
                <button
                  onClick={rerunAudit}
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[8.5px] font-medium hover:bg-slate-100"
                >
                  Quét lại
                </button>
              </div>
              {auditReport && (
                <div className="mt-1 rounded border border-slate-200 bg-white px-1.5 py-1 font-mono text-[8.1px] leading-snug text-slate-700">
                  {auditReport.worstStatic && (
                    <div className="flex justify-between gap-1.5">
                      <span className="truncate">Tĩnh: {auditReport.worstStatic.pair}</span>
                      <b className={auditReport.worstStatic.severity === 'clash' ? 'shrink-0 text-red-700' : 'shrink-0'}>
                        {auditReport.worstStatic.minGapMm >= 0 ? '+' : ''}{auditReport.worstStatic.minGapMm}mm
                      </b>
                    </div>
                  )}
                  {auditReport.worstBallObstacle && (
                    <div className="flex justify-between gap-1.5">
                      <span className="truncate">Bóng–cản: {auditReport.worstBallObstacle.pair}</span>
                      <b className={auditReport.worstBallObstacle.severity === 'clash' ? 'shrink-0 text-red-700' : 'shrink-0'}>
                        {auditReport.worstBallObstacle.minGapMm >= 0 ? '+' : ''}{auditReport.worstBallObstacle.minGapMm}mm
                      </b>
                    </div>
                  )}
                  {auditReport.worstBallPair && (
                    <div className="flex justify-between gap-1.5">
                      <span className="truncate">Bóng–bóng: {auditReport.worstBallPair.pair}</span>
                      <b className={auditReport.worstBallPair.severity === 'clash' ? 'shrink-0 text-red-700' : auditReport.worstBallPair.severity === 'tight' ? 'shrink-0 text-amber-700' : 'shrink-0'}>
                        {auditReport.worstBallPair.minGapMm >= 0 ? '+' : ''}{auditReport.worstBallPair.minGapMm}mm
                      </b>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Expandable mechanical & audit summary */}
            <div className="mt-1 border-t border-slate-200 pt-1">
              <button
                onClick={() => setShowM3ImpDetails((v) => !v)}
                className="font-semibold text-slate-800 hover:text-[#1D4ED8]"
              >
                Cơ khí, cân bằng nối tiếp &amp; đai {showM3ImpDetails ? '▾' : '▸'}
              </button>
              {showM3ImpDetails && (
                <div className="mt-1.5 space-y-1.5 text-[8.8px] leading-snug text-slate-700">
                  {/* Hollow tubes */}
                  <div className="rounded border border-slate-200 bg-white p-1.5">
                    <div className="font-semibold text-slate-900">Trục ống đầu đặc ({m3ImpOpts.tubeMaterial === 'alu' ? 'Nhôm' : 'Thép'})</div>
                    <div className="mt-0.5 font-mono">
                      Ø6/4 trước: {frontMass.totalMovingMassG}g ({frontMass.weightN.toFixed(3)}N, -{frontMass.massSavedPct}% trục)
                      <br />
                      Ø5/3 phụ: {assistMass.totalMovingMassG}g ({assistMass.weightN.toFixed(3)}N, -{assistMass.massSavedPct}% trục)
                    </div>
                    {full9Snap && (
                      <div className="mt-1 border-t border-slate-100 pt-1 font-mono text-[8.2px]">
                        <div>
                          <b>Cân bằng nối tiếp (KHÔNG cộng):</b>
                        </div>
                        <div>
                          F: W={full9Snap.frontRoller.gravityN.toFixed(2)} đai↓={full9Snap.frontRoller.beltDownN.toFixed(2)} lx={full9Snap.frontRoller.springN.toFixed(2)} ⇒ mút={full9Snap.frontRoller.foamN.toFixed(2)}N (|Δ|={full9Snap.frontRoller.balanceErrorN.toFixed(4)})
                        </div>
                        <div>
                          A: W={full9Snap.assistRoller.gravityN.toFixed(2)} đai↓={full9Snap.assistRoller.beltDownN.toFixed(2)} lx={full9Snap.assistRoller.springN.toFixed(2)} ⇒ mút={full9Snap.assistRoller.foamN.toFixed(2)}N (|Δ|={full9Snap.assistRoller.balanceErrorN.toFixed(4)})
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Ratio comparison table */}
                  <div className="rounded border border-slate-200 bg-white p-1.5">
                    <div className="font-semibold text-slate-900">So sánh đai phụ 38T/16T vs 32T/16T</div>
                    <div className="mt-0.5 space-y-1 font-mono text-[8.2px]">
                      {cmpRatios.map((r) => (
                        <div key={r.ratioId} className={`rounded p-1 ${r.allPosesValidOnTarget ? 'bg-emerald-50 text-emerald-950' : 'bg-amber-50 text-amber-950'}`}>
                          <b>{r.label}</b> · {r.beltCode} · v<sub>A</sub>/v<sub>F</sub>={r.speedRatioVsFront}× · khe trên={r.minIdlerUpperGapMm}mm · ôm={r.minWrapAssistDeg}°
                          {!r.allPosesValidOnTarget && r.worstIssue && (
                            <div className="font-sans text-red-800">{r.worstIssue}</div>
                          )}
                          {r.ratioId === '32_16' && (
                            <div className="font-sans text-slate-700">Trên GT2-156 dư chùng +{r.gt2156SlackRestMm}..+{r.gt2156SlackMaxLiftMm}mm.</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* PET 0.15 & M3 Improved audit */}
                  <div className="rounded border border-slate-200 bg-white p-1.5">
                    <div className="font-semibold text-slate-900">PET 0.15mm (Y14→Y38, Z64) &amp; Khe rãnh</div>
                    <div className="mt-0.5 font-mono text-[8.2px]">
                      Khe máng min: {petAudit.minGapToScoopMm}mm · Rulo phụ: {petAudit.minGapToAssistRollerMm}mm
                      <br />
                      Sai số dài uốn: {petAudit.curveLengthErrorMm}mm · Strain max: {petAudit.maxStrainPct}%
                      <br />
                      Lực kẹp cứng @10mm: {petProps.clampedForceAt10mmN.toFixed(3)}N ({petProps.ratioToBallWeight.toFixed(2)}× bóng)
                      {m3Audit && (
                        <>
                          <br />
                          Nêm minY={m3Audit.wedgeMinY}mm · Rãnh: {m3Audit.slotFrontTolMm}, {m3Audit.slotAssistTolMm}
                          <br />
                          Mặt phẳng đai X=+{M3_IMP_CONST.secondaryBeltPlaneX} cách GT2-290: {m3Audit.beltPlaneGapToGt2290Mm}mm
                        </>
                      )}
                    </div>
                  </div>

                  {/* Honest QA4 latch assumption, stowed vs deployed envelope & unverified parts */}
                  <div className="rounded border border-sky-200 bg-sky-50 p-1.5 text-[8.1px] text-sky-950">
                    <b>Chốt cơ 0 servo (QA4):</b> {M3_QA4_CONST.latchAssumption}
                    {m3Audit && (
                      <div className="mt-0.5 font-mono">
                        Mui↔cánh: {m3Audit.qa4HoodPaddleGapMm}mm · Cửa↔miệng: {m3Audit.qa4BladeToMouthMinGapMm}mm · ↔nêm: {m3Audit.qa4BladeToWedgeMinGapMm}mm · ↔gối: {m3Audit.qa4BladeToRollerArmMinGapMm}mm · ↔ruloY: {m3Audit.qa4BladeToRollerBotMinGapMm}mm · ↔bóng#9: {m3Audit.qa4Ball9LatchGapMm}mm · Hộp↔V22: {m3Audit.qa4HousingToV22MinGapMm}mm · ↔bánh: {m3Audit.qa4HousingToWheelMinGapMm}mm · Chặn↔hộp: {m3Audit.qa4FenderToHousingMinGapMm}mm · Thu maxZ={m3Audit.qa4GateStowedMaxZMm}mm (≤146) · Đóng vươn X≤+{m3Audit.qa4GateDeployedMaxXMm}mm, Z≤{m3Audit.qa4GateDeployedMaxZMm}mm. {m3Audit.qa4ExitLaneNote}
                      </div>
                    )}
                  </div>

                  {/* Honest 3D/2D/1D & physical limitations */}
                  <div className="rounded border border-amber-200 bg-amber-50 p-1.5 text-[8.1px] text-amber-950">
                    <b>Giới hạn &amp; phần chưa kiểm:</b> S1, ray +10°, khay gốc (141×175 mm), cửa chuyển hướng, vách thoát −X và bóng dư ngoài cửa dùng OBB 3D thật; sàn Y=0 liên tục. Thu/thang còn giải 2D (Z,Y)+biên X; máng U là 1D uS+uLat (±2 mm). Chưa kiểm va chạm CAD/STL đầy đủ, mài mòn lẫy đếm cơ 9 nấc, nảy bóng thật ngoài sân và độ bám mặt sân ngoài đời.
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {/* Top-right live F1 counters & COLLAPSED-by-default real collision audit card */}
      {mode === 'f1full' && f1M3Variant === 'original' && (
        <div className="absolute top-2.5 right-2.5 z-10 w-[262px] max-h-[60vh] overflow-y-auto rounded-lg border border-slate-300/90 bg-[#F8FAFC]/96 px-2.5 py-2 text-[10px] text-[#0F172A] shadow-sm tabular-nums">
          <div className="flex items-center justify-between font-semibold">
            <span>Chu trình 9 bóng</span>
            <span className="font-mono text-[#EA580C]">
              {f1Hud.time.toFixed(1)}s · S3 MG90S {f1Hud.s3RockerAngleDeg.toFixed(0)}°
            </span>
          </div>
          <div className="mt-1 grid grid-cols-4 gap-1 text-center text-[9.5px]">
            <div className="rounded bg-slate-100 py-0.5">
              <div className="text-slate-500">Chứa</div>
              <div className="font-bold text-slate-900 text-[11px]">{f1Hud.counts.inU}</div>
            </div>
            <div className="rounded bg-emerald-50 py-0.5">
              <div className="text-emerald-700">Đã xả</div>
              <div className="font-bold text-emerald-800 text-[11px]">{f1Hud.counts.discharged}</div>
            </div>
            <div className="rounded bg-amber-50 py-0.5">
              <div className="text-amber-700">Còn</div>
              <div className="font-bold text-amber-800 text-[11px]">{f1Hud.counts.remaining}</div>
            </div>
            <div className="rounded bg-slate-100 py-0.5">
              <div className="text-slate-500">Chờ</div>
              <div className="font-bold text-slate-800 text-[11px]">{f1Hud.counts.waiting}</div>
            </div>
          </div>
          <div className="mt-0.5 truncate text-[9.5px] text-slate-600">{f1Hud.phaseLabel}</div>

          {/* Real collision audit report (collapsed by default so canvas stays clean at 900×680) */}
          <div className="mt-1.5 border-t border-slate-200 pt-1">
            <div className="flex items-center justify-between gap-1">
              <button
                onClick={() => setShowAuditDetails((v) => !v)}
                className="font-semibold text-slate-800 hover:text-[#1D4ED8] whitespace-nowrap"
              >
                Va chạm ({auditReport?.totalDynamicSamples ?? 0} mẫu) {showAuditDetails ? '▾' : '▸'}
              </button>
              <div className="flex items-center gap-1">
                {auditReport && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      auditReport.overallStatus === 'CLASH'
                        ? 'bg-red-100 text-red-800'
                        : auditReport.overallStatus === 'TIGHT'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {auditReport.overallStatus === 'CLASH'
                      ? 'VA CHẠM'
                      : auditReport.overallStatus === 'TIGHT'
                        ? 'KHÍT'
                        : 'THOÁNG'}
                  </span>
                )}
                <button
                  onClick={rerunAudit}
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[9px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Quét lại
                </button>
              </div>
            </div>
            {showAuditDetails && auditReport && (
              <div className="mt-1.5 space-y-1 text-[9.5px] text-slate-700">
                <div className="flex justify-between gap-2">
                  <span>Cấu hình đai:</span>
                  <b className="font-mono text-[#1D4ED8]">{auditReport.beltCode}</b>
                </div>
                <div className="flex justify-between">
                  <span>Mẫu đều + mốc pha:</span>
                  <b className="font-mono">
                    {auditReport.uniformSampleCount}+{auditReport.transitionSampleCount} ({auditReport.totalDynamicSamples})
                  </b>
                </div>
                <div className="text-[8.5px] text-slate-600 leading-snug">
                  {auditReport.paddleSyncNote}
                </div>
                <div className="flex justify-between">
                  <span>Bao thu gọn (≤295×500×295):</span>
                  <b className={auditReport.stowedBbox.withinTarget ? 'font-mono text-emerald-700' : 'font-mono text-red-700'}>
                    {auditReport.stowedBbox.widthX}×{auditReport.stowedBbox.heightY}×{auditReport.stowedBbox.depthZ}
                  </b>
                </div>
                {auditReport.worstStatic && (
                  <div className="flex justify-between gap-2">
                    <span className="truncate">{auditReport.worstStatic.pair}</span>
                    <b className={auditReport.worstStatic.severity === 'clash' ? 'text-red-700 font-mono shrink-0' : 'font-mono shrink-0'}>
                      {auditReport.worstStatic.minGapMm >= 0 ? '+' : ''}{auditReport.worstStatic.minGapMm} mm
                    </b>
                  </div>
                )}
                {auditReport.worstBallPair && (
                  <div className="flex justify-between gap-2">
                    <span className="truncate">{auditReport.worstBallPair.pair}</span>
                    <b className={auditReport.worstBallPair.severity === 'clash' ? 'text-red-700 font-mono shrink-0' : auditReport.worstBallPair.severity === 'tight' ? 'text-amber-700 font-mono shrink-0' : 'font-mono shrink-0'}>
                      {auditReport.worstBallPair.minGapMm >= 0 ? '+' : ''}{auditReport.worstBallPair.minGapMm} mm
                    </b>
                  </div>
                )}
                {auditReport.worstBallObstacle && (
                  <div className="flex justify-between gap-2">
                    <span className="truncate">{auditReport.worstBallObstacle.pair}</span>
                    <b className={auditReport.worstBallObstacle.severity === 'clash' ? 'text-red-700 font-mono shrink-0' : 'font-mono shrink-0'}>
                      {auditReport.worstBallObstacle.minGapMm >= 0 ? '+' : ''}{auditReport.worstBallObstacle.minGapMm} mm
                    </b>
                  </div>
                )}
                {auditReport.worstMovingPart && (
                  <div className="flex justify-between gap-2">
                    <span className="truncate">{auditReport.worstMovingPart.pair}</span>
                    <b className={auditReport.worstMovingPart.severity === 'clash' ? 'text-red-700 font-mono shrink-0' : auditReport.worstMovingPart.severity === 'tight' ? 'text-amber-700 font-mono shrink-0' : 'font-mono shrink-0'}>
                      {auditReport.worstMovingPart.minGapMm >= 0 ? '+' : ''}{auditReport.worstMovingPart.minGapMm} mm
                    </b>
                  </div>
                )}
                <div className="border-t border-slate-200 pt-1 text-[9px] text-slate-600 leading-snug">
                  Con lăn phụ Ø22 (Z={auditReport.assistRollerSummary.axisZ}): trượt{' '}
                  <b>{auditReport.assistRollerSummary.slideTravelMm} mm</b> (dùng{' '}
                  <b>{auditReport.assistRollerSummary.maxUsedLiftMm} mm</b>), khe bóng{' '}
                  <b className={auditReport.assistRollerSummary.minGapToBallMm < -0.5 ? 'text-red-700' : ''}>
                    {auditReport.assistRollerSummary.minGapToBallMm >= 0 ? '+' : ''}
                    {auditReport.assistRollerSummary.minGapToBallMm} mm
                  </b>
                  , khe rulo trước <b>+{auditReport.assistRollerSummary.minGapToFrontRollerMm} mm</b>.
                </div>
                <div className="text-[9px] text-slate-600 leading-snug">
                  S3 MG90S chốt trước: <b>{auditReport.s3Summary.minFrontPinGapMm >= 0 ? '+' : ''}{auditReport.s3Summary.minFrontPinGapMm} mm</b>
                  {' · '}chốt sau: <b>{auditReport.s3Summary.minRearPinGapMm >= 0 ? '+' : ''}{auditReport.s3Summary.minRearPinGapMm} mm</b>.
                </div>
                <div className="text-[8.5px] text-slate-500 leading-snug">
                  Tĩnh xung đột: {auditReport.staticClashes.length} · Động xung đột: {auditReport.dynamicClashes.length} · Cảnh báo khít: {auditReport.tightWarnings.length}.{' '}
                  {auditReport.scopeNote}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top-right live ball system & conservation status card (V22 Pure-U) */}
      {mode === 'v22clean' && (
        <div className="pointer-events-none absolute top-4 right-4 z-10 w-64 rounded-lg border border-slate-300/90 bg-[#F8FAFC]/95 p-2.5 text-[11px] text-[#0F172A] shadow-sm tabular-nums">
          <div className="flex items-center justify-between font-semibold">
            <span>Khoang Pure-U (FIFO)</span>
            <span className="font-mono text-[#1D4ED8]">{hudStats.stored} / 8</span>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10.5px] text-slate-600">
            <span>Nhận: <b className="text-slate-900">{hudStats.accepted}</b></span>
            <span>Ra máng: <b className="text-slate-900">{hudStats.discharged}</b></span>
            <span>Trả lại: <b className="text-slate-900">{hudStats.returned}</b></span>
            <span>Từ chối 9+: <b className="text-slate-900">{hudStats.rejected}</b></span>
            <span>Máng S1: <b className="text-slate-900">{Math.round(chuteAngle)}°</b></span>
            <span>Cửa S3: <b className="text-slate-900">{hudStats.rearClosed ? 'Đ' : 'M'}/{hudStats.frontClosed ? 'Đ' : 'M'}</b></span>
          </div>
          <div className="mt-1 flex items-center justify-between border-t border-slate-200 pt-1 text-[10px]">
            <span className="truncate font-mono text-slate-500">S3: {hudStats.s3Step}</span>
            <span className={hudStats.balanced ? 'font-semibold text-emerald-700' : 'font-semibold text-red-600'}>
              {hudStats.balanced ? 'Bảo toàn OK' : 'LỆCH SỐ'}
            </span>
          </div>
          {showSpaceAudit && (
            <div className="mt-2 grid grid-cols-2 gap-1 border-t border-slate-200 pt-1.5 text-[10px]">
              <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-slate-700" />Đã chiếm</span>
              <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-emerald-600" />Sàn/Máng</span>
              <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-amber-500" />Vùng quét</span>
              <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-red-600" />Vùng cấm</span>
            </div>
          )}
        </div>
      )}

      {/* Selected Part Inspector (only appears when user clicks a part) */}
      {mode === 'partial16' && selectedPart && (
        <div className="absolute top-4 right-4 z-10 w-72 rounded-lg border border-slate-300 bg-[#F8FAFC]/96 p-3.5 text-xs text-[#0F172A] shadow-md">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-2">
            <div>
              <div className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
                {selectedPart.id}
              </div>
              <div className="font-semibold leading-snug">{selectedPart.name}</div>
            </div>
            <button
              onClick={() => {
                setSelectedPart(null);
                partial16Ref.current?.highlightPart(null);
                requestRenderRef.current();
              }}
              aria-label="Đóng thông số"
              className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
            >
              <X size={13} />
            </button>
          </div>
          <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px] tabular-nums">
            <dt className="text-slate-500">Nhóm</dt>
            <dd className="font-medium">{selectedPart.group}</dd>
            <dt className="text-slate-500">Vật liệu</dt>
            <dd className="font-medium">{selectedPart.material}</dd>
            <dt className="text-slate-500">Kích thước</dt>
            <dd className="font-mono">{selectedPart.size.join(' × ')} mm</dd>
            <dt className="text-slate-500">Tâm XYZ</dt>
            <dd className="font-mono">{selectedPart.center.join(', ')}</dd>
            <dt className="text-slate-500">Khối lượng</dt>
            <dd className="font-mono">{selectedPart.mass_g} g</dd>
            <dt className="text-slate-500">Trạng thái</dt>
            <dd className={selectedPart.provisional ? 'text-amber-700 font-medium' : 'text-emerald-700 font-medium'}>
              {selectedPart.provisional ? 'Provisional (chưa đo thật)' : 'Data khóa (partial-16)'}
            </dd>
          </dl>
          {selectedPart.note && (
            <p className="mt-2 border-t border-slate-200 pt-2 text-[10.5px] leading-relaxed text-slate-600">
              {selectedPart.note}
            </p>
          )}
        </div>
      )}

      {repoLoading && mode === 'partial16' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#E6EBF0]/70">
          <div className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 shadow-sm">
            Đang nạp 345 chi tiết từ model.json gốc…
          </div>
        </div>
      )}

      {repoError && mode === 'partial16' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-100/95">
          <div className="rounded-lg border border-red-300 bg-white px-5 py-4 text-xs text-red-700 shadow-sm">
            Lỗi nạp mô hình gốc: {repoError}
          </div>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-100/95">
          <div className="rounded-lg border border-slate-300 bg-white px-5 py-4 text-sm text-slate-800 shadow-sm">
            Ngữ cảnh WebGL tạm ngưng. Vui lòng tải lại hoặc chờ khôi phục tự động.
          </div>
        </div>
      )}

      {/* Unified collapsible bottom control dock */}
      <div className="absolute bottom-2.5 left-1/2 z-10 -translate-x-1/2 max-w-[min(960px,97vw)] flex flex-col items-center">
        <div className="mb-1 flex items-center gap-1.5">
          {dockOpen && (mode === 'v22clean' || mode === 'partial16') && (
            <button
              onClick={() => setShowMechanisms((v) => !v)}
              className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-[#F8FAFC]/95 px-3 py-1 text-[11px] font-medium text-slate-700 shadow-sm hover:bg-white whitespace-nowrap"
            >
              <SlidersHorizontal size={12} />
              {showMechanisms ? 'Ẩn thanh cơ cấu' : 'Điều khiển cơ cấu'}
            </button>
          )}
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-[#F8FAFC]/95 px-3 py-1 text-[11px] font-medium text-slate-700 shadow-sm hover:bg-white whitespace-nowrap"
          >
            {dockOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            {dockOpen ? 'Ẩn điều khiển 3D' : 'Mở điều khiển 3D'}
          </button>
        </div>

        {/* Mechanism sliders drawer attached right above main dock */}
        {dockOpen && (mode === 'v22clean' || mode === 'partial16') && showMechanisms && (
          <div className="mb-2 grid w-full grid-cols-2 md:grid-cols-5 gap-3 rounded-xl border border-slate-300 bg-[#F8FAFC]/96 px-4 py-2.5 text-[11px] shadow-md">
            <label className="space-y-1">
              <div className="flex justify-between font-medium text-slate-700">
                <span>Tách lớp</span>
                <span className="font-mono tabular-nums">{explode}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={explode}
                onChange={(e) => setExplode(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between font-medium text-slate-700">
                <span>Cột leo {mode === 'v22clean' ? '(KHÓA)' : ''}</span>
                <span className="font-mono tabular-nums">{mast}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={mast}
                onChange={(e) => setMast(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between font-medium text-slate-700">
                <span>Máng xả (S1){mode === 'v22clean' && s1Locked ? ' · KHÓA' : ''}</span>
                <span className="font-mono tabular-nums">{chuteAngle}°</span>
              </div>
              <input
                type="range"
                min={mode === 'v22clean' ? -58 : -12}
                max={82}
                value={chuteAngle}
                disabled={mode === 'v22clean' && s1Locked}
                onChange={(e) => {
                  if (mode === 'v22clean' && ballSysRef.current?.isS1AngleLocked()) return;
                  setChuteAngle(Number(e.target.value));
                }}
                className="w-full disabled:opacity-45"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between font-medium text-slate-700">
                <span>Tay cờ (S4)</span>
                <span className="font-mono tabular-nums">{flagArm}°</span>
              </div>
              <input
                type="range"
                min={mode === 'v22clean' ? 0 : -90}
                max={mode === 'v22clean' ? 95 : 0}
                value={flagArm}
                onChange={(e) => setFlagArm(Number(e.target.value))}
                className="w-full"
              />
            </label>
            {mode === 'v22clean' && (
              <label className="space-y-1">
                <div className="flex justify-between font-medium text-slate-700">
                  <span>Xoay caster</span>
                  <span className="font-mono tabular-nums">{casterYaw}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={casterYaw}
                  onChange={(e) => setCasterYaw(Number(e.target.value))}
                  className="w-full"
                />
              </label>
            )}
          </div>
        )}

        {dockOpen && (
          <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-300 bg-[#F8FAFC]/96 px-2.5 py-1.5 shadow-md">
            {/* Row 1: Mode Switch + (for F1 toàn xe) Góc nhìn & Gá M1–S5 menu triggers */}
            <div className="flex flex-wrap items-center justify-center gap-1">
              <div className="flex items-center rounded-lg bg-slate-200/80 p-0.5">
                <button
                  onClick={() => {
                    setMode('f1full');
                    setActiveMount(null);
                    setOpenMenu('none');
                    goToPreset('f1Overview');
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    mode === 'f1full'
                      ? 'bg-[#EA580C] text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  F1 toàn xe
                </button>
                <button
                  onClick={() => {
                    setMode('v22clean');
                    setOpenMenu('none');
                    setFlagArm(0);
                    goToPreset('repoIso');
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    mode === 'v22clean'
                      ? 'bg-white text-[#1D4ED8] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  V22 cũ (8 bóng)
                </button>
                <button
                  onClick={() => {
                    setMode('partial16');
                    setOpenMenu('none');
                    setFlagArm(-90);
                    goToPreset('repoIso');
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    mode === 'partial16'
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Repo cũ (345)
                </button>
                <button
                  onClick={() => {
                    setMode('coupon');
                    setOpenMenu('none');
                    goToPreset('couponIso');
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    mode === 'coupon'
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Coupon P17-E
                </button>
                <button
                  onClick={() => {
                    setMode('envelope');
                    setOpenMenu('none');
                    goToPreset('envelopeIso');
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    mode === 'envelope'
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bao P17-D
                </button>
              </div>

              {mode === 'f1full' && (
                <>
                  <div className="h-4 w-px bg-slate-300" />
                  <button
                    onClick={() => setOpenMenu((m) => (m === 'views' ? 'none' : 'views'))}
                    className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                      openMenu === 'views'
                        ? 'border-[#1D4ED8] bg-blue-50 text-blue-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Góc nhìn {openMenu === 'views' ? '▴' : '▾'}
                  </button>
                  <button
                    onClick={() => setOpenMenu((m) => (m === 'mounts' ? 'none' : 'mounts'))}
                    className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                      openMenu === 'mounts' || activeMount
                        ? 'border-[#1D4ED8] bg-blue-50 text-blue-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {activeMount ? `Gá ${activeMount}` : 'Gá M1–S5'} {openMenu === 'mounts' ? '▴' : '▾'}
                  </button>
                </>
              )}

              {mode !== 'f1full' && <div className="h-5 w-px bg-slate-300" />}

              {mode === 'f1full' ? null : mode === 'v22clean' || mode === 'partial16' ? (
                <>
                  <button
                    onClick={() => setPlaying((v) => !v)}
                    className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    {playing ? <Pause size={12} /> : <Play size={12} />}
                    {playing ? 'Dừng' : 'Chạy'}
                  </button>
                {mode === 'v22clean' && (
                  <>
                    <button
                      onClick={() => {
                        setShowSpaceAudit((v) => !v);
                        requestRenderRef.current();
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        showSpaceAudit
                          ? 'border-indigo-400 bg-indigo-50 text-indigo-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Space Audit
                    </button>
                    <button
                      onClick={() => setXRayMode((v) => !v)}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        xRayMode
                          ? 'border-sky-400 bg-sky-50 text-sky-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Xuyên thân
                    </button>
                    <button
                      onClick={() => setShowTrajectory((v) => !v)}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        showTrajectory
                          ? 'border-sky-400 bg-sky-50 text-sky-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Quỹ đạo
                    </button>
                    <button
                      onClick={() => setShowCollisions((v) => !v)}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        showCollisions
                          ? 'border-red-400 bg-red-50 text-red-700'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Va chạm
                    </button>
                    <button
                      onClick={() => {
                        const next: CutawayMode =
                          cutaway === 'longitudinal' ? 'none' : 'longitudinal';
                        setCutaway(next);
                        goToPreset(next === 'longitudinal' ? 'cutLong' : 'repoIso');
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        cutaway === 'longitudinal'
                          ? 'border-orange-400 bg-orange-50 text-orange-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Cắt dọc
                    </button>
                    <button
                      onClick={() => {
                        const next: CutawayMode =
                          cutaway === 'transverse' ? 'none' : 'transverse';
                        setCutaway(next);
                        goToPreset(next === 'transverse' ? 'cutCross' : 'repoIso');
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        cutaway === 'transverse'
                          ? 'border-orange-400 bg-orange-50 text-orange-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Cắt ngang
                    </button>
                    <button
                      onClick={() => {
                        const sys = ballSysRef.current;
                        if (!sys) return;
                        setPlaying(false);
                        animStateRef.current.playing = false;
                        if (!sys.s3.powerLost) {
                          animStateRef.current.beltS =
                            (animStateRef.current.beltS + 0.02 * 220) % P02_CONVEYOR_SPEC.beltLengthMm;
                        }
                        sys.step(0.02, 0, 0, animStateRef.current.beltS);
                        syncHudFromSystem(sys);
                        requestRenderRef.current();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      +1 bước
                    </button>
                    <button
                      onClick={() => {
                        spawnQueueRef.current += 3;
                        spawnTimerRef.current = 0;
                        setBallTest('eight');
                        setPlaying(true);
                        requestRenderRef.current();
                      }}
                      className="rounded-md border border-teal-500 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-900 hover:bg-teal-100 whitespace-nowrap"
                    >
                      Nạp thử 3
                    </button>
                    <button
                      onClick={() => {
                        spawnQueueRef.current += 1;
                        spawnTimerRef.current = 0;
                        setBallTest('single');
                        setPlaying(true);
                        requestRenderRef.current();
                      }}
                      className="rounded-md border border-amber-500 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                    >
                      Nạp 1
                    </button>
                    <button
                      onClick={() => {
                        spawnQueueRef.current += 8;
                        spawnTimerRef.current = 0;
                        setBallTest('eight');
                        setPlaying(true);
                        requestRenderRef.current();
                      }}
                      className="rounded-md border border-amber-500 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                    >
                      Nạp 8
                    </button>
                    <button
                      onClick={() => {
                        const sys = ballSysRef.current;
                        if (!sys || sys.s3.powerLost || sys.getStoredCount() === 0) return;
                        if (chuteAngle > -2 && !sys.isS1AngleLocked()) setChuteAngle(-19);
                        setDischargeTick((t) => t + 1);
                      }}
                      disabled={powerLost || hudStats.stored === 0}
                      className="rounded-md border border-emerald-400 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-45 whitespace-nowrap"
                    >
                      Xả 1 (S3)
                    </button>
                    <button
                      onClick={() => {
                        const next = !powerLost;
                        setPowerLost(next);
                        if (ballSysRef.current) {
                          ballSysRef.current.setPowerLoss(next);
                          syncHudFromSystem(ballSysRef.current);
                        }
                        requestRenderRef.current();
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        powerLost
                          ? 'border-red-500 bg-red-100 text-red-900'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {powerLost ? 'Có điện lại' : 'Mất điện'}
                    </button>
                    <button
                      onClick={() => {
                        ballSysRef.current?.reset();
                        setPowerLost(false);
                        setS1Locked(false);
                        pendingDischargeRef.current = false;
                        spawnQueueRef.current = 0;
                        spawnTimerRef.current = 0;
                        simAccumRef.current = 0;
                        setHudStats({
                          accepted: 0,
                          stored: 0,
                          returned: 0,
                          balanced: true,
                          rejected: 0,
                          s3Step: 'SAFE_IDLE',
                          rearClosed: true,
                          frontClosed: true,
                          discharged: 0,
                        });
                        requestRenderRef.current();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Xóa bóng
                    </button>
                    <button
                      onClick={() => setShowKeepout((v) => !v)}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        showKeepout
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                          : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Ø56
                    </button>
                  </>
                )}
                <button
                  onClick={() => setShowShell((v) => !v)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    showShell
                      ? 'border-slate-300 bg-white text-slate-800'
                      : 'border-slate-300 bg-slate-200/70 text-slate-500'
                  }`}
                >
                  Vỏ
                </button>
                <button
                  onClick={() => setShowRepoEnv((v) => !v)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    showRepoEnv
                      ? 'border-red-300 bg-red-50 text-red-700'
                      : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bao 300×500
                </button>
                <button
                  onClick={() => setShowField((v) => !v)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    showField
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                      : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sân
                </button>
                <div className="h-5 w-px bg-slate-300" />
                <button
                  onClick={() => goToPreset('repoFront')}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Trước
                </button>
                <button
                  onClick={() => goToPreset('repoSide')}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Bên
                </button>
                <button
                  onClick={() => goToPreset('repoTop')}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Trên
                </button>
                <button
                  onClick={() => goToPreset('repoBottom')}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Đáy
                </button>
                <button
                  onClick={() => goToPreset('topArrows')}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Trên 1→8
                </button>
                <button
                  onClick={() => goToPreset('repoIso')}
                  className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw size={12} /> ISO
                </button>
              </>
            ) : mode === 'coupon' ? (
              <>
                <div className="flex items-center rounded-lg bg-slate-200/80 p-0.5">
                  {([1, 2, 3] as PlateId[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPlate(p)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        plate === p
                          ? 'bg-white text-[#1D4ED8] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Mặt {p}
                    </button>
                  ))}
                </div>
                {plate === 1 && (
                  <button
                    onClick={() => setShowDefects((v) => !v)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      showDefects
                        ? 'border-red-300 bg-red-50 text-red-700'
                        : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {showDefects ? 'Đang bật lỗi 0,30 mm' : 'Hiện lỗi 0,30 mm'}
                  </button>
                )}
                <button
                  onClick={() => goToPreset('couponTop')}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Trên
                </button>
                <button
                  onClick={() => goToPreset('couponIso')}
                  className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw size={12} /> ISO
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setShowOpenBudget((v) => !v)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    showOpenBudget
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {showOpenBudget ? 'Đang hiện bao mở 498' : 'Hiện bao mở 498'}
                </button>
                <button
                  onClick={() => goToPreset('envelopeSide')}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Bên
                </button>
                <button
                  onClick={() => goToPreset('envelopeIso')}
                  className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw size={12} /> ISO
                </button>
              </>
              )}
            </div>

            {/* Row 2 (for F1 toàn xe): Compact single-line playback & tools */}
            {mode === 'f1full' && (
              <div className="flex flex-wrap items-center justify-center gap-1">
                <button
                  onClick={handleF1Restart}
                  className="flex items-center gap-1 rounded-md border border-orange-500 bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-900 hover:bg-orange-100 whitespace-nowrap"
                >
                  <RotateCcw size={11} /> Chạy lại
                </button>
                <button
                  onClick={() => setPlaying((v) => !v)}
                  className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  {playing ? <Pause size={11} /> : <Play size={11} />}
                  {playing ? 'Dừng' : 'Tiếp tục'}
                </button>
                <button
                  onClick={handleF1LoadHold}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    f1Mode === 'load_hold'
                      ? 'border-blue-500 bg-blue-50 text-blue-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Nạp 9 chờ
                </button>
                <button
                  onClick={handleF1DischargeOne}
                  disabled={f1Hud.counts.discharged >= 9}
                  className="rounded-md border border-emerald-500 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100 disabled:opacity-40 whitespace-nowrap"
                >
                  Xả 1
                </button>
                <div className="flex items-center rounded-md border border-slate-300 bg-white overflow-hidden">
                  {[0.5, 1, 2].map((sp) => (
                    <button
                      key={sp}
                      onClick={() => setF1Speed(sp)}
                      className={`px-1.5 py-0.5 text-[10.5px] font-medium ${
                        f1Speed === sp ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-0.5 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[10.5px] text-slate-600" title="RPM có tải M3 (riêng biệt tốc độ phát)">
                  <span>M3</span>
                  <select
                    value={f1M3Rpm}
                    onChange={(e) => switchF1M3Rpm(Number(e.target.value) as F1M3Rpm)}
                    className="bg-transparent font-mono font-semibold text-slate-900 outline-none"
                  >
                    {F1_M3_RPM_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center rounded-md border border-slate-300 bg-white overflow-hidden" title="Chọn đai nâng GT2 (610×6 mặc định · 672 đối chứng)">
                  {(
                    [
                      ['610', '610×6'],
                      ['672', '672'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => switchF1Belt(val)}
                      className={`px-1.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap ${
                        f1Belt === val
                          ? 'bg-[#1D4ED8] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setShowLoadPanel((v) => !v)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    showLoadPanel
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Lắp ráp &amp; tải
                </button>
                <button
                  onClick={() => setShowMassM4Panel((v) => !v)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    showMassM4Panel
                      ? 'border-teal-600 bg-teal-50 text-teal-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Khối lượng &amp; M4
                </button>
                <button
                  onClick={() => {
                    setShowM3Lab((v) => {
                      const next = !v;
                      if (next) {
                        setIsolateWinch(false);
                        setActiveMount(null);
                        goToPreset('f1M3Side');
                      }
                      return next;
                    });
                  }}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                    showM3Lab
                      ? 'border-orange-600 bg-orange-600 text-white'
                      : 'border-orange-400 bg-orange-50 text-orange-900 hover:bg-orange-100'
                  }`}
                >
                  Thử M3
                </button>
                <button
                  onClick={handleStartReal9BallTest}
                  title="Bản đối chứng QA3: 9 bóng thật từ sân tới khay S1"
                  className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                    f1M3Variant === 'improved' && full9Active && qa4BallCount === 9
                      ? 'border-emerald-800 bg-emerald-700 text-white shadow-sm'
                      : 'border-emerald-600 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  }`}
                >
                  <Play size={10} /> Thử thực 9 bóng
                </button>
                <button
                  onClick={handleStartReal12BallTest}
                  title="QA4: Nạp 12 bóng, khóa cơ sau 9 quả, 3 bóng dư trượt qua cửa chuyển hướng ra sân thấp"
                  className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                    f1M3Variant === 'improved' && full9Active && qa4BallCount === 12
                      ? 'border-sky-900 bg-sky-700 text-white shadow-sm'
                      : 'border-sky-700 bg-sky-600 text-white hover:bg-sky-700'
                  }`}
                >
                  <Play size={10} /> Thử 12 bóng
                </button>
                <button
                  onClick={handleOpenQa5}
                  title="QA5: Mô phỏng đu xà toàn robot, móc tự khép, cắt điện ngẫu nhiên, tụt 60s, đối chứng tắt cóc rơi tự do"
                  className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                    qa5Active
                      ? 'border-rose-900 bg-rose-700 text-white shadow-sm'
                      : 'border-rose-700 bg-rose-600 text-white hover:bg-rose-700'
                  }`}
                >
                  <Play size={10} /> QA5 Đu xà
                </button>
                <div
                  className="flex items-center rounded-md border border-slate-300 bg-white overflow-hidden"
                  title="Cấu hình bánh răng tời M4 8:1 (B mặc định: 16→48×18→48 | A đối chứng: 18→54×18→48)"
                >
                  {(['B', 'A'] as const).map((cfg) => (
                    <button
                      key={cfg}
                      onClick={() => switchF1M4Config(cfg)}
                      className={`px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                        f1M4Config === cfg
                          ? 'bg-[#0F766E] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      M4-{cfg}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    setActiveMount(null);
                    setIsolateWinch((prev) => {
                      const next = !prev;
                      if (next) goToPreset('f1Winch');
                      else goToPreset('f1Overview');
                      return next;
                    });
                  }}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    isolateWinch
                      ? 'border-amber-600 bg-amber-100 text-amber-950'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isolateWinch ? 'Hiện lại xe' : 'Soi tời M4'}
                </button>
                <button
                  onClick={() => setXRayMode((v) => !v)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    xRayMode ? 'border-sky-400 bg-sky-50 text-sky-800' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Xem xuyên
                </button>
                <button
                  onClick={() => setF1Stowed((v) => !v)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                    f1Stowed ? 'border-amber-500 bg-amber-50 text-amber-900' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {f1Stowed ? 'Mở S1' : 'Gập S1'}
                </button>
              </div>
            )}

            {/* Compact popover menus for Góc nhìn & Gá M1–S5 (leaves front wheels & intake mouth clear!) */}
            {mode === 'f1full' && openMenu === 'views' && (
              <div className="flex flex-wrap items-center justify-center gap-1 border-t border-slate-200 pt-1.5">
                {(
                  [
                    ['f1Overview', 'Tổng thể'],
                    ['f1Top', 'Đỉnh'],
                    ['f1Side', 'Ngang'],
                    ['f1Intake', 'Cửa thu'],
                    ['f1Handover', 'Bàn giao'],
                    ['f1Exit', 'Cửa xả'],
                    ['f1Chassis', 'Khung nhẹ'],
                    ['f1Winch', 'Tời M4'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => {
                      setActiveMount(null);
                      setIsolateWinch(key === 'f1Winch');
                      goToPreset(key);
                      setOpenMenu('none');
                    }}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {mode === 'f1full' && openMenu === 'mounts' && (
              <div className="flex flex-wrap items-center justify-center gap-1 border-t border-slate-200 pt-1.5">
                {F1_MOUNT_ORDER.map((id) => (
                  <button
                    key={id}
                    onClick={() => {
                      focusMount(id);
                      setOpenMenu('none');
                    }}
                    className={`rounded border px-2 py-0.5 text-[11px] font-mono font-semibold whitespace-nowrap ${
                      activeMount === id
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-white'
                    }`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
