import React, { useEffect, useRef, useState } from "react";
import {
  Rocket,
  Play,
  Pause,
  Camera,
  X,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Flame,
  Crosshair,
  UserCheck,
  Activity,
  Compass
} from "lucide-react";
import { SimulationEventBus } from '@/simulation/core/SimulationEventBus';
import { CameraDirector } from '@/simulation/camera/CameraDirector';
import { SimulationManager } from '@/simulation/core/SimulationManager';
import { type LaunchTrajectoryState, LaunchController } from '@/simulation/launch/LaunchController';
import type { SimulationCameraMode } from '@/simulation/core/types';
import { LAUNCH_PHASE_LABELS, LAUNCH_STEPS } from '@/data/launchProfileData';
import {
  LAUNCH_VEHICLE_IDS,
  LAUNCH_VEHICLE_SPECS,
  type LaunchFlightMode,
  type LaunchVehicleId,
} from '@/simulation/launch/LaunchVehiclesAndDocking';
import { setDockingHudInput, setEvaHudInput } from '@/scenes/Scenarios/Launch/DockingAndEvaLayer';
import { useTranslation } from "@/i18n";

const GRAPH_W = 248;
const GRAPH_H = 82;

function drawTelemetryCanvas(
  canvas: HTMLCanvasElement | null,
  currentTimeSec: number,
  vehicleId: LaunchVehicleId,
  isVi: boolean
): void {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, GRAPH_W, GRAPH_H);
  ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
  ctx.fillRect(0, 0, GRAPH_W, GRAPH_H);

  // Grid lines
  ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  ctx.lineWidth = 1;
  for (let y = 20; y < GRAPH_H; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(GRAPH_W, y);
    ctx.stroke();
  }

  const maxQFactor = LAUNCH_VEHICLE_SPECS[vehicleId].maxQFactor;

  // Deterministic Ascent Curves over MET 0..360s: Altitude (cyan), Velocity (emerald), Max-Q (amber)
  const samples = 48;
  const plotCurve = (
    color: string,
    evalY: (tSec: number) => number
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const frac = i / samples;
      const tSec = frac * 360;
      const px = frac * (GRAPH_W - 8) + 4;
      const py = GRAPH_H - 8 - Math.min(1, Math.max(0, evalY(tSec))) * (GRAPH_H - 18);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  // Altitude curve (0..400 km)
  plotCurve("#38bdf8", (tSec) => {
    const p = Math.min(1, tSec / 360);
    return Math.pow(p, 1.35);
  });

  // Velocity curve (0..7.8 km/s)
  plotCurve("#34d399", (tSec) => {
    if (tSec < 10) return 0;
    return Math.min(1, (tSec - 10) / 270);
  });

  // Max-Q Dynamic Pressure bell peaking around T+70s
  plotCurve("#f59e0b", (tSec) => {
    const alt = Math.pow(Math.min(1, tSec / 360), 1.35) * 400;
    const vel = tSec < 10 ? 0 : Math.min(1, (tSec - 10) / 270) * 7.8;
    const rho = Math.exp(-alt / 8.5);
    const qKpa = 0.5 * 1.225 * rho * vel * vel * 1000 * maxQFactor;
    return Math.min(1, qKpa / 45);
  });

  // Live MET cursor line
  const curFrac = Math.min(1, Math.max(0, currentTimeSec / 360));
  const cx = curFrac * (GRAPH_W - 8) + 4;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx, 4);
  ctx.lineTo(cx, GRAPH_H - 4);
  ctx.stroke();

  // Legend
  ctx.font = "9px monospace";
  ctx.fillStyle = "#38bdf8";
  ctx.fillText(isVi ? "Cao" : "Alt", 6, 11);
  ctx.fillStyle = "#34d399";
  ctx.fillText(isVi ? "Vận tốc" : "Vel", 38, 11);
  ctx.fillStyle = "#f59e0b";
  ctx.fillText("Max-Q", 86, 11);
}

export const CockpitHUD: React.FC = () => {
  const { isVietnamese: isVi } = useTranslation();

  const eventBus = SimulationEventBus.getInstance();
  const cameraDirector = CameraDirector.getInstance();
  const simulationManager = SimulationManager.getInstance();
  const timeline = simulationManager.getTimelineEngine();
  const launchController = LaunchController.getInstance();

  const [trajectory, setTrajectory] = useState<LaunchTrajectoryState>(
    launchController.getTrajectoryState()
  );
  const [isPlaying, setIsPlaying] = useState(timeline.getIsPlaying());
  const [speed, setSpeed] = useState(timeline.getSpeed());
  const [activeCamera, setActiveCamera] = useState<SimulationCameraMode>(
    cameraDirector.getMode()
  );
  const [dismissedStepId, setDismissedStepId] = useState<string | null>(null);
  const [showGraph, setShowGraph] = useState<boolean>(true);
  const [tickPoll, setTickPoll] = useState(0);

  const graphCanvasRef = useRef<HTMLCanvasElement>(null);
  const lastHudUpdateMsRef = useRef<number>(0);
  const lastStepIdRef = useRef<string>(trajectory.currentStep.id);
  const lastRenderedTimeRef = useRef<number>(trajectory.timeSeconds);

  useEffect(() => {
    const unsubTime = eventBus.on("timeline:time_update", () => {
      const nextTraj = launchController.getTrajectoryState();
      const now = performance.now();
      const stepChanged = nextTraj.currentStep.id !== lastStepIdRef.current;
      const hitNewBoundary =
        (lastRenderedTimeRef.current > 0 && nextTraj.timeSeconds <= 0) ||
        (lastRenderedTimeRef.current < 360 && nextTraj.timeSeconds >= 360);

      if (stepChanged || hitNewBoundary || now - lastHudUpdateMsRef.current >= 67) {
        lastHudUpdateMsRef.current = now;
        lastStepIdRef.current = nextTraj.currentStep.id;
        lastRenderedTimeRef.current = nextTraj.timeSeconds;
        setTrajectory({ ...nextTraj });
      }
    });

    const unsubPlay = eventBus.on("timeline:play_state_change", (playing) => {
      setIsPlaying(playing);
    });

    const unsubSpeed = eventBus.on("timeline:speed_change", (spd) => {
      setSpeed(spd);
    });

    const unsubCam = eventBus.on("camera:mode_change", (mode) => {
      setActiveCamera(mode);
    });

    const unsubExitKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        simulationManager.exitScenario();
      }
    };
    window.addEventListener("keydown", unsubExitKey);

    return () => {
      unsubTime();
      unsubPlay();
      unsubSpeed();
      unsubCam();
      window.removeEventListener("keydown", unsubExitKey);
    };
  }, [eventBus, launchController, simulationManager]);

  // Lightweight 8 Hz poll for Docking/EVA live telemetry while in training modes
  useEffect(() => {
    if (trajectory.flightMode === "ascent") return;
    const id = window.setInterval(() => setTickPoll((t) => (t + 1) % 1000), 125);
    return () => window.clearInterval(id);
  }, [trajectory.flightMode]);

  useEffect(() => {
    if (showGraph) {
      drawTelemetryCanvas(
        graphCanvasRef.current,
        trajectory.timeSeconds,
        trajectory.vehicleId,
        isVi
      );
    }
  }, [showGraph, trajectory.timeSeconds, trajectory.vehicleId, isVi]);

  const formatMET = (timeSec: number) => {
    const m = Math.floor(timeSec / 60);
    const s = Math.floor(timeSec % 60);
    return `T+${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleCameraSelect = (mode: SimulationCameraMode) => {
    cameraDirector.setMode(mode);
  };

  const handleSpeedChange = (newSpeed: number) => {
    timeline.setSpeed(newSpeed);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = parseFloat(e.target.value);
    timeline.seek(target);
  };

  const handleVehicleChange = (vId: LaunchVehicleId) => {
    launchController.setVehicleId(vId);
    setTrajectory({ ...launchController.getTrajectoryState() });
  };

  const handleFlightModeChange = (mode: LaunchFlightMode) => {
    launchController.setFlightMode(mode);
    if (mode !== "ascent" && activeCamera === "COCKPIT") {
      cameraDirector.setMode("FOLLOW");
    }
    setTrajectory({ ...launchController.getTrajectoryState() });
  };

  const handleToggleBoosterLanding = () => {
    launchController.setBoosterLandingMode(!trajectory.boosterLandingMode);
    setTrajectory({ ...launchController.getTrajectoryState() });
  };

  const handlePitchNudge = (delta: number) => {
    launchController.nudgeManualPitch(delta);
    launchController.evaluateAtTime(timeline.getCurrentTime());
    setTrajectory({ ...launchController.getTrajectoryState() });
  };

  const handleResetManualPitch = () => {
    launchController.setManualSteeringEnabled(false);
    launchController.evaluateAtTime(timeline.getCurrentTime());
    setTrajectory({ ...launchController.getTrajectoryState() });
  };

  const gColor =
    trajectory.accelerationG > 3.0
      ? "text-rose-400"
      : trajectory.accelerationG > 2.0
      ? "text-amber-400"
      : "text-emerald-400";

  const heatColor =
    trajectory.aerocaptureStatus === "CRITICAL"
      ? "text-rose-400 border-rose-500/40 bg-rose-500/15"
      : trajectory.aerocaptureStatus === "ELEVATED"
      ? "text-amber-300 border-amber-500/40 bg-amber-500/15"
      : "text-emerald-300 border-emerald-500/30 bg-emerald-500/10";

  const activeStep = trajectory.currentStep;
  const phaseBadge = isVi
    ? LAUNCH_PHASE_LABELS[activeStep.phase]?.vi || activeStep.phase
    : LAUNCH_PHASE_LABELS[activeStep.phase]?.en || activeStep.phase;
  const activeNarration =
    dismissedStepId === activeStep.id
      ? null
      : isVi
      ? activeStep.narration || null
      : activeStep.narrationEn || activeStep.narration || null;

  const cameraButtons = [
    { mode: "COCKPIT", labelVi: "Khoang Lái", labelEn: "Cockpit" },
    { mode: "WINDOW", labelVi: "Cửa Sổ Nhìn Đất", labelEn: "Window" },
    { mode: "FOLLOW", labelVi: "Theo Dõi Tàu", labelEn: "Follow" },
    { mode: "CINEMATIC", labelVi: "Điện Ảnh", labelEn: "Cinematic" }
  ] as const;

  void tickPoll;
  const dockingState = launchController.getDockingState();
  const evaState = launchController.getEvaState();

  return (
    <div className="fixed inset-0 pointer-events-none z-30 flex flex-col justify-between p-2.5 sm:p-4 md:p-6 select-none font-mono">
      {/* 1. TOP ROW: HEADER · FLIGHT GAUGES · EXIT (shrink-0 -> never collides with Row 2!) */}
      <div className="shrink-0 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 sm:gap-3">
        {/* Left: Mission Logo & Status */}
        <div
          data-testid="launch-header-badge"
          className="glass-panel px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl flex items-center space-x-2.5 pointer-events-auto border border-cyan-500/30 bg-slate-950/80 backdrop-blur-md"
        >
          <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
            <Rocket className="w-4 h-4 sm:w-5 sm:h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-1.5">
              <span className="text-[11px] sm:text-xs text-cyan-400 font-semibold tracking-wider uppercase">
                {LAUNCH_VEHICLE_SPECS[trajectory.vehicleId].name}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] bg-cyan-500/20 text-cyan-300 font-bold">
                {phaseBadge}
              </span>
            </div>
            <div className="text-base sm:text-lg font-bold text-white tracking-widest">
              {formatMET(trajectory.timeSeconds)}
            </div>
          </div>
        </div>

        {/* Right on mobile / far-right on desktop: Exit Button */}
        <div className="pointer-events-auto md:order-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowGraph((v) => !v)}
            className={`glass-panel px-2.5 py-2 rounded-xl flex items-center space-x-1 text-xs border transition-all cursor-pointer bg-slate-950/80 backdrop-blur-md ${
              showGraph ? "border-cyan-400/50 text-cyan-300" : "border-white/10 text-slate-400"
            }`}
            title={isVi ? "Đồ thị độ cao/Max-Q" : "Toggle Telemetry Graph"}
          >
            <Activity className="w-4 h-4" />
            <span className="hidden sm:inline">Max-Q</span>
          </button>
          <button
            data-testid="launch-exit-btn"
            onClick={() => simulationManager.exitScenario()}
            className="glass-panel px-3 py-2 rounded-xl flex items-center space-x-1.5 text-rose-300 hover:text-rose-200 hover:bg-rose-500/20 border border-rose-500/30 transition-all cursor-pointer bg-slate-950/80 backdrop-blur-md"
            title={isVi ? "Thoát mô phỏng" : "Exit Simulation"}
          >
            <X className="w-4 h-4" />
            <span className="text-xs font-semibold">
              {isVi ? "Thoát" : "Exit"}
            </span>
          </button>
        </div>

        {/* Center: Flight Gauges */}
        <div className="w-full md:w-auto md:order-2 glass-panel px-3 sm:px-5 py-2 rounded-xl pointer-events-auto flex flex-wrap items-center justify-center gap-x-3.5 sm:gap-x-5 gap-y-1.5 border border-white/10 bg-slate-950/80 backdrop-blur-md">
          <div className="text-center">
            <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase tracking-wider">
              {isVi ? "Độ cao" : "Altitude"}
            </div>
            <div className="text-xs sm:text-sm md:text-base font-bold text-cyan-300">
              {trajectory.altitudeKm.toFixed(1)}{" "}
              <span className="text-[10px] font-normal text-slate-400">km</span>
            </div>
          </div>

          <div className="hidden sm:block w-[1px] h-6 bg-white/10" />

          <div className="text-center">
            <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase tracking-wider">
              {isVi ? "Vận tốc" : "Speed"}
            </div>
            <div className="text-xs sm:text-sm md:text-base font-bold text-emerald-400">
              {(trajectory.velocityKms * 3600).toLocaleString(undefined, {
                maximumFractionDigits: 0
              })}{" "}
              <span className="text-[10px] font-normal text-slate-400">km/h</span>
            </div>
          </div>

          <div className="hidden sm:block w-[1px] h-6 bg-white/10" />

          <div className="text-center">
            <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase tracking-wider">
              Mach
            </div>
            <div className="text-xs sm:text-sm md:text-base font-bold text-indigo-300">
              M {trajectory.machNumber.toFixed(1)}
            </div>
          </div>

          <div className="hidden sm:block w-[1px] h-6 bg-white/10" />

          <div className="text-center">
            <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase tracking-wider">
              G-Force
            </div>
            <div className={`text-xs sm:text-sm md:text-base font-bold ${gColor}`}>
              {trajectory.accelerationG.toFixed(1)} G
            </div>
          </div>

          <div className="hidden sm:block w-[1px] h-6 bg-white/10" />

          <div className="text-center">
            <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase tracking-wider">
              {isVi ? "Góc Nghiêng" : "Pitch"}
            </div>
            <div className="text-xs sm:text-sm md:text-base font-bold text-amber-300">
              {trajectory.pitchDeg.toFixed(0)}°
            </div>
          </div>

          <div className="hidden sm:block w-[1px] h-6 bg-white/10" />

          <div className="text-center">
            <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase tracking-wider">
              Max-Q
            </div>
            <div className="text-xs sm:text-sm font-bold text-amber-300">
              {trajectory.dynamicPressureKpa.toFixed(1)} <span className="text-[9px] text-slate-400">kPa</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. MIDDLE ROW: IN-FLOW NARRATION / GRAPH (LEFT) & CAMERA / MODE DOCK (RIGHT) */}
      <div className="flex-1 min-h-0 flex items-stretch justify-between gap-2.5 sm:gap-3 mt-2.5 sm:mt-3 mb-2.5">
        <div className="flex flex-col justify-end md:justify-start gap-2 min-w-0 max-w-[265px] sm:max-w-[300px]">
          {showGraph && (
            <div
              data-testid="launch-telemetry-graph"
              className="pointer-events-auto glass-panel p-2 rounded-xl border border-cyan-500/20 bg-slate-950/85 backdrop-blur-lg shadow-xl hidden sm:block"
            >
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="text-cyan-300 font-bold uppercase">
                  {isVi ? "Đồ Thị Quỹ Đạo & Max-Q" : "Ascent & Max-Q Curve"}
                </span>
                <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${heatColor}`}>
                  <Flame className="w-2.5 h-2.5 inline mr-0.5" />
                  {Math.round(trajectory.aerothermalHeatC)}°C {trajectory.aerocaptureStatus}
                </span>
              </div>
              <canvas
                ref={graphCanvasRef}
                width={GRAPH_W}
                height={GRAPH_H}
                className="w-full h-[82px] rounded-lg border border-white/10"
              />
            </div>
          )}

          {trajectory.flightMode === "docking" && (
            <div
              data-testid="launch-docking-panel"
              className="pointer-events-auto glass-panel p-2.5 rounded-xl border border-cyan-400/30 bg-slate-950/90 backdrop-blur-lg space-y-2 text-[11px]"
            >
              <div className="flex items-center justify-between">
                <span className="text-cyan-300 font-bold flex items-center gap-1">
                  <Crosshair className="w-3.5 h-3.5" />
                  {isVi ? "Ghép Nối ISS (6-DOF CW)" : "6-DOF ISS Docking"}
                </span>
                <button
                  type="button"
                  onClick={() => launchController.resetDocking()}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-300">
                <div>Range: <strong className="text-white">{dockingState.rangeM.toFixed(1)}m</strong></div>
                <div>Rate: <strong className="text-emerald-300">{dockingState.relSpeedMs.toFixed(2)}m/s</strong></div>
                <div>Fuel: <strong className="text-amber-300">{Math.round(dockingState.propellantPct)}%</strong></div>
              </div>
              {dockingState.docked ? (
                <div className="p-1.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-bold text-center">
                  {isVi ? "KHỚP NỐI ISS THÀNH CÔNG!" : "HARD CAPTURE CONFIRMED!"}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1 text-[10px]">
                  <button
                    type="button"
                    onPointerDown={() => setDockingHudInput({ tx: -1 })}
                    onPointerUp={() => setDockingHudInput({ tx: 0 })}
                    onPointerLeave={() => setDockingHudInput({ tx: 0 })}
                    className="py-1 rounded bg-slate-800 active:bg-cyan-500 text-white cursor-pointer"
                  >
                    RCS -X
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setDockingHudInput({ tz: 1 })}
                    onPointerUp={() => setDockingHudInput({ tz: 0 })}
                    onPointerLeave={() => setDockingHudInput({ tz: 0 })}
                    className="py-1 rounded bg-cyan-500/25 border border-cyan-400/40 active:bg-cyan-500 text-cyan-200 cursor-pointer font-bold"
                  >
                    FWD +Z
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setDockingHudInput({ tx: 1 })}
                    onPointerUp={() => setDockingHudInput({ tx: 0 })}
                    onPointerLeave={() => setDockingHudInput({ tx: 0 })}
                    className="py-1 rounded bg-slate-800 active:bg-cyan-500 text-white cursor-pointer"
                  >
                    RCS +X
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setDockingHudInput({ ty: 1 })}
                    onPointerUp={() => setDockingHudInput({ ty: 0 })}
                    onPointerLeave={() => setDockingHudInput({ ty: 0 })}
                    className="py-1 rounded bg-slate-800 active:bg-cyan-500 text-white cursor-pointer"
                  >
                    UP +Y
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setDockingHudInput({ tz: -1 })}
                    onPointerUp={() => setDockingHudInput({ tz: 0 })}
                    onPointerLeave={() => setDockingHudInput({ tz: 0 })}
                    className="py-1 rounded bg-slate-800 active:bg-cyan-500 text-white cursor-pointer"
                  >
                    AFT -Z
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setDockingHudInput({ ty: -1 })}
                    onPointerUp={() => setDockingHudInput({ ty: 0 })}
                    onPointerLeave={() => setDockingHudInput({ ty: 0 })}
                    className="py-1 rounded bg-slate-800 active:bg-cyan-500 text-white cursor-pointer"
                  >
                    DN -Y
                  </button>
                </div>
              )}
            </div>
          )}

          {trajectory.flightMode === "eva" && (
            <div
              data-testid="launch-eva-panel"
              className="pointer-events-auto glass-panel p-2.5 rounded-xl border border-amber-400/30 bg-slate-950/90 backdrop-blur-lg space-y-2 text-[11px]"
            >
              <div className="flex items-center justify-between">
                <span className="text-amber-300 font-bold flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5" />
                  {isVi ? "Đi Bộ Không Gian EVA" : "EVA Spacewalk Tether"}
                </span>
                <button
                  type="button"
                  onClick={() => launchController.resetEva()}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-300">
                <div>Dist: <strong className="text-white">{evaState.distanceM.toFixed(1)}/{evaState.tetherLengthMaxM.toFixed(0)}m</strong></div>
                <div>Tension: <strong className="text-amber-300">{Math.round(evaState.tetherTensionN)} N</strong></div>
                <div>O₂: <strong className="text-cyan-300">{Math.round(evaState.oxygenPct)}%</strong></div>
                <div>SAFER: <strong className="text-emerald-300">{Math.round(evaState.jetpackFuelPct)}%</strong></div>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <button
                  type="button"
                  onPointerDown={() => setEvaHudInput({ forward: 1 })}
                  onPointerUp={() => setEvaHudInput({ forward: 0 })}
                  onPointerLeave={() => setEvaHudInput({ forward: 0 })}
                  className="py-1 rounded bg-amber-500/25 border border-amber-400/40 text-amber-200 cursor-pointer"
                >
                  Jet +Z
                </button>
                <button
                  type="button"
                  onPointerDown={() => setEvaHudInput({ reelDelta: -1 })}
                  onPointerUp={() => setEvaHudInput({ reelDelta: 0 })}
                  onPointerLeave={() => setEvaHudInput({ reelDelta: 0 })}
                  className="py-1 rounded bg-slate-800 text-white cursor-pointer"
                >
                  {isVi ? "Thu Dây (F)" : "Reel In (F)"}
                </button>
              </div>
            </div>
          )}

          {activeNarration && (
            <div
              data-testid="launch-narration-card"
              className="pointer-events-auto glass-panel p-2.5 sm:p-3 rounded-xl border border-cyan-500/20 bg-slate-950/85 backdrop-blur-lg shadow-2xl animate-fade-in"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                  <h4 className="text-xs sm:text-sm font-bold text-white tracking-wide">
                    {activeNarration.title}
                  </h4>
                </div>
                <button
                  type="button"
                  aria-label={isVi ? "Ẩn thẻ thuyết minh" : "Dismiss narration"}
                  onClick={() => setDismissedStepId(activeStep.id)}
                  className="text-slate-400 hover:text-white p-1 cursor-pointer shrink-0"
                  title={isVi ? "Ẩn thẻ thuyết minh" : "Dismiss narration"}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {activeNarration.subtitle && (
                <p className="text-[11px] sm:text-xs text-cyan-400 font-medium mt-0.5 ml-6">
                  {activeNarration.subtitle}
                </p>
              )}

              <p className="text-[11px] sm:text-xs text-slate-300 mt-1.5 ml-6 leading-relaxed font-sans">
                {activeNarration.body}
              </p>

              {activeNarration.scientificFact && (
                <div
                  className={`mt-2 ml-6 p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/20 text-[11px] text-cyan-200 font-sans items-start space-x-2 ${
                    activeCamera === "COCKPIT" ? "hidden 2xl:flex" : "hidden md:flex"
                  }`}
                >
                  <span className="font-bold text-cyan-400 uppercase text-[10px] shrink-0">
                    {isVi ? "Khoa học:" : "Fact:"}
                  </span>
                  <span>{activeNarration.scientificFact}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Dock: Camera View + Vehicle Selector + Mode & Manual Pitch */}
        <div className="flex flex-col justify-center md:justify-start gap-2 shrink-0 ml-auto">
          <div
            data-testid="launch-camera-dock"
            className="pointer-events-auto glass-panel p-1.5 sm:p-2 rounded-xl border border-white/10 bg-slate-950/80 backdrop-blur-md flex flex-col space-y-1 min-w-[144px] sm:min-w-[168px]"
          >
            <div className="flex items-center space-x-1.5 px-2 py-0.5 text-[10px] text-slate-400 uppercase font-semibold">
              <Camera className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isVi ? "Góc Nhìn" : "Camera View"}</span>
            </div>

            {cameraButtons.map(({ mode, labelVi, labelEn }) => (
              <button
                key={mode}
                onClick={() => handleCameraSelect(mode)}
                className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  activeCamera === mode
                    ? "bg-cyan-500/30 text-cyan-300 font-bold border border-cyan-400/40"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span>{isVi ? labelVi : labelEn}</span>
                {activeCamera === mode && <ChevronRight className="w-3.5 h-3.5 text-cyan-400" />}
              </button>
            ))}

            {/* 4 Launch Vehicles */}
            <div className="border-t border-white/10 pt-1.5 mt-1">
              <div className="px-2 pb-1 text-[9px] text-slate-400 uppercase font-bold">
                {isVi ? "Tên Lửa Phóng" : "Launch Vehicle"}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {LAUNCH_VEHICLE_IDS.map((vId) => (
                  <button
                    key={vId}
                    type="button"
                    data-testid={`launch-vehicle-${vId}`}
                    onClick={() => handleVehicleChange(vId)}
                    className={`px-1.5 py-1 rounded text-[10px] font-bold truncate cursor-pointer transition-colors ${
                      trajectory.vehicleId === vId
                        ? "bg-cyan-500 text-slate-950"
                        : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {vId === "falcon_9"
                      ? "Falcon 9"
                      : vId === "saturn_v"
                      ? "Saturn V"
                      : vId === "space_shuttle"
                      ? "Shuttle"
                      : "Starship"}
                  </button>
                ))}
              </div>
            </div>

            {/* Flight Modes: Ascent / 6-DOF Docking / EVA Tether */}
            <div className="border-t border-white/10 pt-1.5 mt-1">
              <div className="px-2 pb-1 text-[9px] text-slate-400 uppercase font-bold">
                {isVi ? "Chế Độ Bay" : "Mission Mode"}
              </div>
              <div className="flex flex-col gap-1">
                {(
                  [
                    { id: "ascent", labelVi: "Phóng Quỹ Đạo", labelEn: "Ascent" },
                    { id: "docking", labelVi: "Ghép Nối ISS 6-DOF", labelEn: "ISS 6-DOF Dock" },
                    { id: "eva", labelVi: "Đi Bộ Không Gian", labelEn: "EVA Spacewalk" }
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`launch-mode-${m.id}`}
                    onClick={() => handleFlightModeChange(m.id)}
                    className={`px-2 py-1 rounded text-[10px] text-left font-bold cursor-pointer transition-colors ${
                      trajectory.flightMode === m.id
                        ? "bg-amber-400 text-slate-950"
                        : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {isVi ? m.labelVi : m.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Manual Gravity-Turn Steering & Booster Landing */}
            <div className="border-t border-white/10 pt-1.5 mt-1 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handlePitchNudge(-3)}
                  className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-300 font-bold cursor-pointer"
                  title="Pitch Down"
                >
                  Pitch -
                </button>
                <button
                  type="button"
                  onClick={() => handlePitchNudge(3)}
                  className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-300 font-bold cursor-pointer"
                  title="Pitch Up"
                >
                  Pitch +
                </button>
              </div>
              {trajectory.manualSteeringEnabled && (
                <button
                  type="button"
                  onClick={handleResetManualPitch}
                  className="w-full py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold cursor-pointer flex items-center justify-center gap-1"
                >
                  <Compass className="w-3 h-3" />
                  {isVi ? "Lái Tự Động" : "Auto Gravity-Turn"}
                </button>
              )}
              <button
                type="button"
                data-testid="launch-booster-landing-toggle"
                onClick={handleToggleBoosterLanding}
                className={`w-full py-1 px-2 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                  trajectory.boosterLandingMode
                    ? "bg-emerald-500/25 text-emerald-300 border border-emerald-400/40"
                    : "bg-slate-900 text-slate-400"
                }`}
              >
                {isVi ? "Hạ Cánh Tầng 1:" : "Booster Land:"}{" "}
                {trajectory.boosterLandingMode ? "ON" : "OFF"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. BOTTOM: TIMELINE CONTROLS */}
      <div className="shrink-0 flex flex-col space-y-2.5 pointer-events-auto">
        <div className="glass-panel px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl border border-white/10 bg-slate-950/85 backdrop-blur-lg flex flex-col md:flex-row items-center justify-between gap-2.5 sm:gap-3 shadow-2xl">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              aria-label={isPlaying ? (isVi ? "Tạm dừng" : "Pause") : isVi ? "Phát" : "Play"}
              onClick={() => timeline.togglePlay()}
              className="p-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold cursor-pointer transition-all hover:scale-105 shadow-md shadow-cyan-500/20"
              title={isPlaying ? (isVi ? "Tạm dừng" : "Pause") : isVi ? "Phát" : "Play"}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              aria-label={isVi ? "Phóng Lại Từ Đầu" : "Restart Launch"}
              onClick={() => timeline.seek(0)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer transition-all"
              title={isVi ? "Phóng Lại Từ Đầu" : "Restart Launch"}
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <div className="flex items-center bg-slate-900 rounded-lg p-0.5 border border-white/5 ml-1">
              {[0.5, 1.0, 2.0, 5.0].map((s) => (
                <button
                  key={s}
                  onClick={() => handleSpeedChange(s)}
                  className={`px-2 py-1 rounded text-xs transition-all cursor-pointer ${
                    speed === s
                      ? "bg-cyan-500/30 text-cyan-300 font-bold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 w-full flex items-center space-x-3">
            <span className="text-[11px] text-slate-400 font-mono">0s</span>
            <div className="relative flex-1 flex items-center">
              <input
                type="range"
                min={0}
                max={360}
                step={0.5}
                value={trajectory.timeSeconds}
                onChange={handleSeek}
                aria-label={isVi ? "Thanh thời gian phóng tàu" : "Launch timeline scrubber"}
                className="w-full accent-cyan-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer appearance-none"
              />
              {LAUNCH_STEPS.map((step) => (
                <div
                  key={step.id}
                  style={{ left: `${(step.startTime / 360) * 100}%` }}
                  className="absolute top-1/2 -translate-y-1/2 w-1 h-2 bg-cyan-400/40 pointer-events-none rounded-full"
                  title={isVi ? LAUNCH_PHASE_LABELS[step.phase]?.vi : LAUNCH_PHASE_LABELS[step.phase]?.en}
                />
              ))}
            </div>
            <span className="text-[11px] text-slate-400 font-mono">360s</span>
          </div>
        </div>
      </div>
    </div>
  );
};
