import React from 'react';
import type { ActiveSpaceGame } from '@/stores/useAppStore';

export type ActiveSpaceGameId = Exclude<ActiveSpaceGame, 'none'>;

export interface SpaceGameEntry {
  id: ActiveSpaceGameId;
  titleKey?: string;
  subKey?: string;
  titleVi: string;
  titleEn: string;
  subVi: string;
  subEn: string;
  genreVi: string;
  genreEn: string;
  accentBorder: string;
  badgeBg: string;
  iconBg: string;
  SceneComponent: React.LazyExoticComponent<React.ComponentType>;
  HudComponent: React.LazyExoticComponent<React.ComponentType>;
  prefetch: () => void;
}

function makeSpaceGameEntry(
  config: Omit<SpaceGameEntry, 'SceneComponent' | 'HudComponent' | 'prefetch'> & {
    loadScene: () => Promise<{ default: React.ComponentType }>;
    loadHud: () => Promise<{ default: React.ComponentType }>;
  }
): SpaceGameEntry {
  return {
    id: config.id,
    titleKey: config.titleKey,
    subKey: config.subKey,
    titleVi: config.titleVi,
    titleEn: config.titleEn,
    subVi: config.subVi,
    subEn: config.subEn,
    genreVi: config.genreVi,
    genreEn: config.genreEn,
    accentBorder: config.accentBorder,
    badgeBg: config.badgeBg,
    iconBg: config.iconBg,
    SceneComponent: React.lazy(config.loadScene),
    HudComponent: React.lazy(config.loadHud),
    prefetch: () => {
      void config.loadScene();
      void config.loadHud();
    },
  };
}

export const SPACE_GAME_REGISTRY: Record<ActiveSpaceGameId, SpaceGameEntry> = {
  starlight_sanctuary: makeSpaceGameEntry({
    id: 'starlight_sanctuary',
    titleKey: 'games.sanctuaryTitle',
    subKey: 'games.sanctuarySub',
    titleVi: 'Chùa Ánh Sao 3D',
    titleEn: 'Starlight Sanctuary 3D',
    subVi: 'Dạo bước chùa vũ trụ 3D, thỉnh chuông, thả hoa đăng nước & Tiệm Hoa Sen.',
    subEn: 'Explore a tranquil 3D astral sanctuary courtyard with floating pond lanterns & Lotus Shop.',
    genreVi: 'Chùa 3D · Thế Giới Mở',
    genreEn: '3D Sanctuary · Open Courtyard',
    accentBorder: 'border-amber-400/45 hover:border-amber-300/85',
    badgeBg: 'bg-amber-500/20 text-amber-200',
    iconBg: 'bg-amber-500/20 text-amber-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/StarlightSanctuaryScene').then((m) => ({
        default: m.StarlightSanctuaryScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/StarlightSanctuaryHUD').then((m) => ({
        default: m.StarlightSanctuaryHUD,
      })),
  }),
  astro_survivor: makeSpaceGameEntry({
    id: 'astro_survivor',
    titleKey: 'games.survivorTitle',
    subKey: 'games.survivorSub',
    titleVi: 'Astro Survivor 3D',
    titleEn: 'Astro Survivor 3D',
    subVi: 'Roguelike sinh tồn cùng tiến hóa vũ khí kép & Siêu Trùm Đợt 10.',
    subEn: 'Combat roguelike with dual-skill weapon evolutions & Wave-10 Mega-Bosses.',
    genreVi: 'Hành Động · Roguelike',
    genreEn: 'Action · Roguelike',
    accentBorder: 'border-sky-400/35 hover:border-sky-400/75',
    badgeBg: 'bg-sky-500/20 text-sky-300',
    iconBg: 'bg-sky-500/20 text-sky-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/AstroSurvivorScene').then((m) => ({
        default: m.AstroSurvivorScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/AstroSurvivorHUD').then((m) => ({
        default: m.AstroSurvivorHUD,
      })),
  }),
  jetpack_odyssey: makeSpaceGameEntry({
    id: 'jetpack_odyssey',
    titleKey: 'games.odysseyTitle',
    subKey: 'games.odysseySub',
    titleVi: 'Astro Jetpack Odyssey',
    titleEn: 'Astro Jetpack Odyssey',
    subVi: 'Parkour 6 thế giới (Enceladus, Mars, Venus, Moon, Titan, Io) với trọng lực thực.',
    subEn: '3D jetpack parkour across 6 real-gravity worlds including Moon, Titan & Io geysers.',
    genreVi: 'Parkour · 6 Thế Giới',
    genreEn: 'Parkour · 6 Gravity Worlds',
    accentBorder: 'border-amber-400/35 hover:border-amber-400/75',
    badgeBg: 'bg-amber-500/20 text-amber-300',
    iconBg: 'bg-amber-500/20 text-amber-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/JetpackOdysseyScene').then((m) => ({
        default: m.JetpackOdysseyScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/JetpackOdysseyHUD').then((m) => ({
        default: m.JetpackOdysseyHUD,
      })),
  }),
  mech_arena: makeSpaceGameEntry({
    id: 'mech_arena',
    titleKey: 'games.mechTitle',
    subKey: 'games.mechSub',
    titleVi: 'Đấu Trường Mech 3D',
    titleEn: 'Orbital Mech Arena 3D',
    subVi: 'Điều khiển chiến giáp 8m, tiến hóa vũ khí kép & đại chiến Omega Titan.',
    subEn: 'Pilot an 8m Mech with dual-skill evolutions & Omega Mega-Boss battles.',
    genreVi: 'Chiến Giáp 8m · Boss Titan',
    genreEn: '8m Mech · Mega-Boss',
    accentBorder: 'border-blue-400/35 hover:border-blue-400/75',
    badgeBg: 'bg-blue-500/20 text-blue-300',
    iconBg: 'bg-blue-500/20 text-blue-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/MechArenaScene').then((m) => ({
        default: m.MechArenaScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/MechArenaHUD').then((m) => ({
        default: m.MechArenaHUD,
      })),
  }),
  exo_miner: makeSpaceGameEntry({
    id: 'exo_miner',
    titleKey: 'games.minerTitle',
    subKey: 'games.minerSub',
    titleVi: 'Exo-Miner Sinh Tồn 3D',
    titleEn: 'Exo-Miner Survival 3D',
    subVi: 'Khai khoáng tinh thể, quản lý O₂/Pin & nâng cấp tháp pháo vô hạn.',
    subEn: 'Laser-mine exotic crystals, manage O2 & deploy overclocked base turrets.',
    genreVi: 'Khai Khoáng · Căn Cứ Sinh Tồn',
    genreEn: 'Mining · Base Survival',
    accentBorder: 'border-emerald-400/35 hover:border-emerald-400/75',
    badgeBg: 'bg-emerald-500/20 text-emerald-300',
    iconBg: 'bg-emerald-500/20 text-emerald-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/ExoMinerScene').then((m) => ({
        default: m.ExoMinerScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/ExoMinerHUD').then((m) => ({
        default: m.ExoMinerHUD,
      })),
  }),
  zero_g_rescue: makeSpaceGameEntry({
    id: 'zero_g_rescue',
    titleKey: 'games.rescueTitle',
    subKey: 'games.rescueSub',
    titleVi: 'Giải Cứu Zero-G 3D',
    titleEn: 'Zero-G Space Rescue',
    subVi: 'Sửa lõi phản ứng ngoài trạm ISS, né lỗ thủng chân không & tia Pulsar.',
    subEn: 'Zero-G station repair through vacuum breaches, mag bulkheads & pulsar sweeps.',
    genreVi: 'Không Trọng Lực · Giải Cứu',
    genreEn: 'Zero-G · Station Rescue',
    accentBorder: 'border-violet-400/35 hover:border-violet-400/75',
    badgeBg: 'bg-violet-500/20 text-violet-300',
    iconBg: 'bg-violet-500/20 text-violet-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/ZeroGRescueScene').then((m) => ({
        default: m.ZeroGRescueScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/ZeroGRescueHUD').then((m) => ({
        default: m.ZeroGRescueHUD,
      })),
  }),
  cosmic_bastion: makeSpaceGameEntry({
    id: 'cosmic_bastion',
    titleKey: 'games.bastionTitle',
    subKey: 'games.bastionSub',
    titleVi: 'Pháo Đài Vũ Trụ 3D',
    titleEn: 'Cosmic Bastion Defense 3D',
    subVi: 'Thủ tháp 4 quần xã + Tiến hóa tháp + Công sự G1-G4 + Phi đội Drone.',
    subEn: 'Tower Defense + Hero Shooter with 4 biomes, Evolutions, Forts & AI Drones.',
    genreVi: 'Phòng Thủ Tháp · Bắn Quái',
    genreEn: 'Tower Defense · Hero Shooter',
    accentBorder: 'border-cyan-400/45 hover:border-cyan-300/85',
    badgeBg: 'bg-cyan-500/20 text-cyan-200',
    iconBg: 'bg-cyan-500/20 text-cyan-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/CosmicBastionScene').then((m) => ({
        default: m.CosmicBastionScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/CosmicBastionHUD').then((m) => ({
        default: m.CosmicBastionHUD,
      })),
  }),
  starship_fleet: makeSpaceGameEntry({
    id: 'starship_fleet',
    titleVi: 'Chỉ Huy Hạm Đội 3D',
    titleEn: 'Starship Fleet Command',
    subVi: 'Lái Hàng Không Mẫu Hạm, triển khai phi đội tiêm kích AI, xoay khiên 4 hướng & bắn ngư lôi.',
    subEn: 'Helm a capital carrier, launch AI fighter squadrons, trim directional shields & fire torpedoes.',
    genreVi: 'Chiến Hạm · Không Chiến',
    genreEn: 'Fleet Tactics · Carrier',
    accentBorder: 'border-indigo-400/45 hover:border-indigo-300/85',
    badgeBg: 'bg-indigo-500/20 text-indigo-200',
    iconBg: 'bg-indigo-500/20 text-indigo-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/StarshipFleetScene').then((m) => ({
        default: m.StarshipFleetScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/StarshipFleetHUD').then((m) => ({
        default: m.StarshipFleetHUD,
      })),
  }),
  orbital_racing: makeSpaceGameEntry({
    id: 'orbital_racing',
    titleVi: 'Đua Phi Thuyền Phản Trọng Lực',
    titleEn: 'Orbital Anti-Grav Racing',
    subVi: 'Lướt cổng tốc độ Valles Marineris & Vành Đai Sao Thổ với Drift tích Boost & kỷ lục vòng đua.',
    subEn: 'High-speed anti-grav racing through Mars Valles Marineris & Saturn Ring speed gates.',
    genreVi: 'Đua Tốc Độ · Drift 3D',
    genreEn: 'Anti-Grav · Time Trial',
    accentBorder: 'border-orange-400/45 hover:border-orange-300/85',
    badgeBg: 'bg-orange-500/20 text-orange-200',
    iconBg: 'bg-orange-500/20 text-orange-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/OrbitalRacingScene').then((m) => ({
        default: m.OrbitalRacingScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/OrbitalRacingHUD').then((m) => ({
        default: m.OrbitalRacingHUD,
      })),
  }),
  mars_colony: makeSpaceGameEntry({
    id: 'mars_colony',
    titleVi: 'Xây Dựng Thuộc Địa Sao Hỏa',
    titleEn: 'Mars Colony Dome Builder',
    subVi: 'Xây Vòm Sinh Quyển, Pin Mặt Trời, Lò Nhiệt Hạch, điều xe Rover & sống sót qua bão bụi toàn cầu.',
    subEn: 'Build Bio-Domes, Solar Arrays & Fusion Reactors with logistics rovers and dust storm survival.',
    genreVi: 'Xây Dựng · Sinh Tồn Sao Hỏa',
    genreEn: 'Colony Builder · Survival',
    accentBorder: 'border-rose-400/45 hover:border-rose-300/85',
    badgeBg: 'bg-rose-500/20 text-rose-200',
    iconBg: 'bg-rose-500/20 text-rose-300',
    loadScene: () =>
      import('@/scenes/SpaceGames/MarsColonyScene').then((m) => ({
        default: m.MarsColonyScene,
      })),
    loadHud: () =>
      import('@/ui/SpaceGames/MarsColonyHUD').then((m) => ({
        default: m.MarsColonyHUD,
      })),
  }),
};

export const SPACE_GAME_LIST: readonly SpaceGameEntry[] = Object.values(SPACE_GAME_REGISTRY);

export function getSpaceGameEntry(game: ActiveSpaceGame | string): SpaceGameEntry | null {
  if (!game || game === 'none') return null;
  return (SPACE_GAME_REGISTRY as Record<string, SpaceGameEntry | undefined>)[game] ?? null;
}

export function prefetchSpaceGameChunks(game: ActiveSpaceGame | string): boolean {
  const entry = getSpaceGameEntry(game);
  if (!entry) return false;
  entry.prefetch();
  return true;
}
