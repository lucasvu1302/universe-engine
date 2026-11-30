import React from 'react';
import { AlertTriangle, Activity } from 'lucide-react';
import { CELESTIAL_BODIES, getLocalizedBodyData } from '@/data/celestialData';
import { useTranslation } from '@/i18n';

const EXTRA_BODY_SPECS: Record<string, { gravityMs2: number; diameterKm: number; nameEn: string; nameVi: string }> = {
  dwarf_quaoar: { gravityMs2: 0.48, diameterKm: 1110, nameEn: 'Quaoar', nameVi: 'Hành tinh lùn Quaoar' },
};

const SURVIVAL_SECONDS: Record<string, number> = {
  earth: 2_592_000,
  mars: 90,
  moon: 15,
  mercury: 2,
  venus: 1,
  jupiter: 1,
  saturn: 1,
  uranus: 1,
  neptune: 1,
  titan: 3,
  europa: 10,
  enceladus: 10,
  phobos: 15,
  deimos: 15,
};

export interface BiomechanicsSurvivalMetrics {
  bodyId: string;
  gravityMs2: number;
  escapeVelKmS: number;
  jumpHeightM: number;
  throwRangeM: number;
  exceedsEscapeVelocity: boolean;
  survivalSec: number;
  survivalLabelEn: string;
  survivalLabelVi: string;
}

/**
 * Computes astronaut jump height (v0 = 3.2 m/s), parabolic baseball throw range (v0 = 25 m/s),
 * surface escape velocity v_esc = sqrt(2 * g * R), and unprotected survival duration (P82).
 */
export function computeBiomechanicsAndSurvival(bodyId: string): BiomechanicsSurvivalMetrics {
  const body = CELESTIAL_BODIES[bodyId];
  const extra = EXTRA_BODY_SPECS[bodyId];

  const g = Math.max(0.001, body?.gravityMs2 ?? extra?.gravityMs2 ?? 9.81);
  const diameterKm = Math.max(1, body?.diameterKm ?? extra?.diameterKm ?? 12742);
  const radiusM = (diameterKm * 1000) * 0.5;

  const escapeVelMs = Math.sqrt(2 * g * radiusM);
  const escapeVelKmS = Number((escapeVelMs / 1000).toFixed(4));

  const vJumpMs = 3.2;
  const vThrowMs = 25.0;

  const jumpHeightM = Number(((vJumpMs * vJumpMs) / (2 * g)).toFixed(2));
  const throwRangeM = Number(((vThrowMs * vThrowMs) / g).toFixed(2));

  // On tiny irregular moons/asteroids (Phobos, Deimos, Bennu), a strong jump reaches sub-Mars/L1 escape
  // or throw/jump exceeds local gravitational escape threshold.
  const exceedsEscapeVelocity =
    vThrowMs >= escapeVelMs || jumpHeightM >= radiusM * 0.05;

  const survivalSec =
    SURVIVAL_SECONDS[bodyId] ?? (bodyId === 'sun' ? 0.01 : 12);

  const survivalLabelEn =
    bodyId === 'earth'
      ? 'Indefinite (habitable)'
      : survivalSec < 5
        ? `< ${Math.max(1, Math.round(survivalSec))} s (extreme)`
        : `~${Math.round(survivalSec)} s (unsuited)`;

  const survivalLabelVi =
    bodyId === 'earth'
      ? 'Vô hạn (có sự sống)'
      : survivalSec < 5
        ? `< ${Math.max(1, Math.round(survivalSec))} giây (cực hạn)`
        : `~${Math.round(survivalSec)} giây (không đồ bảo hộ)`;

  return {
    bodyId,
    gravityMs2: g,
    escapeVelKmS,
    jumpHeightM,
    throwRangeM,
    exceedsEscapeVelocity,
    survivalSec,
    survivalLabelEn,
    survivalLabelVi,
  };
}

export interface PlanetarySurvivalMatrixProps {
  bodyIds: string[];
}

export const PlanetarySurvivalMatrix: React.FC<PlanetarySurvivalMatrixProps> = ({ bodyIds }) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';
  const ids = bodyIds.length > 0 ? bodyIds : ['earth', 'moon', 'mars', 'phobos', 'jupiter'];

  return (
    <div
      data-testid="planetary-survival-matrix"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs"
    >
      {ids.map((id) => {
        const m = computeBiomechanicsAndSurvival(id);
        const label =
          CELESTIAL_BODIES[id]
            ? getLocalizedBodyData(id).displayName
            : isVi
              ? EXTRA_BODY_SPECS[id]?.nameVi ?? id
              : EXTRA_BODY_SPECS[id]?.nameEn ?? id;

        return (
          <div
            key={id}
            className="bg-white/5 border border-white/10 rounded-xl p-2.5 space-y-1.5 font-mono"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans font-bold text-sky-300">{label}</span>
              <span className="text-[10px] text-slate-400">{m.gravityMs2} m/s²</span>
            </div>

            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">{isVi ? 'Nhảy cao:' : 'Jump:'}</span>
              <span className="text-white">{m.jumpHeightM.toLocaleString()} m</span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">{isVi ? 'Ném xa:' : 'Throw:'}</span>
              <span className="text-white">{m.throwRangeM.toLocaleString()} m</span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">{isVi ? 'Vận tốc thoát:' : 'Escape vel:'}</span>
              <span className="text-amber-300">{m.escapeVelKmS} km/s</span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400 flex items-center gap-1">
                <Activity className="w-3 h-3 text-rose-400" />
                {isVi ? 'Sinh tồn:' : 'Survival:'}
              </span>
              <span className="text-rose-200">{isVi ? m.survivalLabelVi : m.survivalLabelEn}</span>
            </div>

            {m.exceedsEscapeVelocity && (
              <div className="mt-1 px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>
                  {isVi
                    ? 'Cảnh báo: Cú nhảy/ném vượt vận tốc thoát!'
                    : 'Warning: Jump/throw exceeds escape velocity!'}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
