export type SanctuaryOutfitId = 'astral_robe' | 'lotus_tunic' | 'commander_coat' | 'eva_suit';
export type SanctuaryHairId = 'short_sleek' | 'topknot_zen' | 'long_flowing';
export type SanctuaryPetId = 'none' | 'lotus_spirit' | 'nebula_crane' | 'mini_tars';

export type CosmicTalentKey = 'starfirePower' | 'aegisHull' | 'quantumEconomy' | 'chronoDrive';

export type CosmicTalents = Record<CosmicTalentKey, number>;

export interface CosmicTalentBonuses {
  damageMult: number;
  hullMult: number;
  econMult: number;
  chronoMult: number;
  startingGoldBonus: number;
}

export interface CosmicPrestigeProgressInput {
  survivorBestWave: number;
  mechBestWave: number;
  bastionBestWave: number;
  minerBestScore: number;
  rescueBestScore: number;
  sanctuaryMerit: number;
  odysseyBestRank: Record<string, string | null>;
  mechCredits: number;
  mechUpgrades: { armor: number; weapon: number; booster: number };
  minerCredits: number;
  minerUpgrades: { o2: number; laser: number; jetpack: number; turrets: number };
  claimedLifetimeShards: number;
}

export const COSMIC_PRESTIGE_MIN_SHARDS = 5;

export const COSMIC_TALENT_KEYS: CosmicTalentKey[] = [
  'starfirePower',
  'aegisHull',
  'quantumEconomy',
  'chronoDrive',
];

export const DEFAULT_COSMIC_TALENTS: CosmicTalents = {
  starfirePower: 0,
  aegisHull: 0,
  quantumEconomy: 0,
  chronoDrive: 0,
};

export const DEFAULT_COSMIC_TALENT_BONUSES: CosmicTalentBonuses = {
  damageMult: 1,
  hullMult: 1,
  econMult: 1,
  chronoMult: 1,
  startingGoldBonus: 0,
};

export interface CosmicTalentMeta {
  key: CosmicTalentKey;
  titleKey: string;
  descKey: string;
  accentClass: string;
}

export const COSMIC_TALENT_META: CosmicTalentMeta[] = [
  {
    key: 'starfirePower',
    titleKey: 'games.talentStarfirePower',
    descKey: 'games.talentStarfirePowerDesc',
    accentClass: 'border-rose-400/40 bg-rose-500/10 text-rose-200 hover:border-rose-300/80',
  },
  {
    key: 'aegisHull',
    titleKey: 'games.talentAegisHull',
    descKey: 'games.talentAegisHullDesc',
    accentClass: 'border-sky-400/40 bg-sky-500/10 text-sky-200 hover:border-sky-300/80',
  },
  {
    key: 'quantumEconomy',
    titleKey: 'games.talentQuantumEconomy',
    descKey: 'games.talentQuantumEconomyDesc',
    accentClass: 'border-amber-400/40 bg-amber-500/10 text-amber-200 hover:border-amber-300/80',
  },
  {
    key: 'chronoDrive',
    titleKey: 'games.talentChronoDrive',
    descKey: 'games.talentChronoDriveDesc',
    accentClass: 'border-violet-400/40 bg-violet-500/10 text-violet-200 hover:border-violet-300/80',
  },
];

export function getCosmicTalentCost(currentLevel: number): number {
  const safeLv = Math.max(0, Math.floor(Number.isFinite(currentLevel) ? currentLevel : 0));
  return 3 + safeLv * 2;
}

export function computeCosmicTalentBonuses(
  talents?: Partial<CosmicTalents> | null
): CosmicTalentBonuses {
  if (!talents) return { ...DEFAULT_COSMIC_TALENT_BONUSES };
  const starfirePower = Math.max(0, Math.floor(talents.starfirePower ?? 0));
  const aegisHull = Math.max(0, Math.floor(talents.aegisHull ?? 0));
  const quantumEconomy = Math.max(0, Math.floor(talents.quantumEconomy ?? 0));
  const chronoDrive = Math.max(0, Math.floor(talents.chronoDrive ?? 0));
  return {
    damageMult: 1 + 0.12 * starfirePower,
    hullMult: 1 + 0.15 * aegisHull,
    econMult: 1 + 0.2 * quantumEconomy,
    chronoMult: 1 + 0.08 * chronoDrive,
    startingGoldBonus: 25 * quantumEconomy,
  };
}

export function calculateMilestoneShards(progress: CosmicPrestigeProgressInput): number {
  let odysseyRankShards = 0;
  for (const rank of Object.values(progress.odysseyBestRank ?? {})) {
    if (rank === 'S') odysseyRankShards += 2;
    else if (rank === 'A') odysseyRankShards += 1;
  }

  return (
    Math.floor((progress.survivorBestWave ?? 0) / 2) +
    Math.floor((progress.mechBestWave ?? 0) / 2) +
    Math.floor((progress.bastionBestWave ?? 0) / 2) +
    Math.floor((progress.minerBestScore ?? 0) / 250) +
    Math.floor((progress.rescueBestScore ?? 0) / 400) +
    Math.floor((progress.sanctuaryMerit ?? 0) / 100) +
    odysseyRankShards
  );
}

export function calculateSacrificeShards(progress: CosmicPrestigeProgressInput): number {
  const mechUp = progress.mechUpgrades ?? { armor: 1, weapon: 1, booster: 1 };
  const minerUp = progress.minerUpgrades ?? { o2: 1, laser: 1, jetpack: 1, turrets: 0 };
  const mechLevels = Math.max(0, mechUp.armor + mechUp.weapon + mechUp.booster - 3);
  const minerLevels = Math.max(
    0,
    minerUp.o2 + minerUp.laser + minerUp.jetpack - 3 + minerUp.turrets
  );
  const creditShards = Math.floor(((progress.mechCredits ?? 0) + (progress.minerCredits ?? 0)) / 500);
  return mechLevels + minerLevels + creditShards;
}

export function calculateClaimableShards(progress: CosmicPrestigeProgressInput): number {
  const milestoneDelta = Math.max(
    0,
    calculateMilestoneShards(progress) - (progress.claimedLifetimeShards ?? 0)
  );
  return milestoneDelta + calculateSacrificeShards(progress);
}

// ============================================================================
// Persistent Workshop Upgrades across AstroSurvivor, CosmicBastion, JetpackOdyssey, ZeroGRescue
// ============================================================================

export type WorkshopGameKey = 'survivor' | 'bastion' | 'odyssey' | 'rescue';

export interface WorkshopUpgradeMeta {
  key: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
}

export const WORKSHOP_UPGRADE_SPECS: Record<WorkshopGameKey, WorkshopUpgradeMeta[]> = {
  survivor: [
    { key: 'hull', titleVi: 'Giáp Nano', titleEn: 'Nano Hull', descVi: '+12% Máu tối đa / cấp', descEn: '+12% Max HP / lv' },
    { key: 'plasma', titleVi: 'Lõi Plasma', titleEn: 'Plasma Core', descVi: '+12% Sát thương / cấp', descEn: '+12% Damage / lv' },
    { key: 'magnet', titleVi: 'Nam Châm XP', titleEn: 'XP Magnet', descVi: '+15% XP & Điểm / cấp', descEn: '+15% XP & Score / lv' },
  ],
  bastion: [
    { key: 'core', titleVi: 'Lõi Thành Lũy', titleEn: 'Citadel Core', descVi: '+12% Máu Thành Lũy / cấp', descEn: '+12% Citadel HP / lv' },
    { key: 'firepower', titleVi: 'Hỏa Lực Pháo Đài', titleEn: 'Bastion Firepower', descVi: '+12% Sát thương Tháp & Anh hùng', descEn: '+12% Tower & Hero Dmg' },
    { key: 'treasury', titleVi: 'Ngân Khố Lượng Tử', titleEn: 'Quantum Treasury', descVi: '+15% Vàng & +15 Vàng đầu trận', descEn: '+15% Gold & +15 Start Gold' },
  ],
  odyssey: [
    { key: 'thruster', titleVi: 'Động Cơ Phản Lực', titleEn: 'Ion Thruster', descVi: '+8% Tốc độ bay / cấp', descEn: '+8% Speed / lv' },
    { key: 'tank', titleVi: 'Bình Nhiên Liệu', titleEn: 'Fuel Cell', descVi: '+15% Hồi nhiên liệu / cấp', descEn: '+15% Fuel Regen / lv' },
    { key: 'stabilizer', titleVi: 'Cân Bằng Trọng Lực', titleEn: 'Gravity Stabilizer', descVi: 'Giảm phạt thời gian rơi', descEn: 'Reduces fall time penalty' },
  ],
  rescue: [
    { key: 'suit', titleVi: 'Giáp EVA Gia Cường', titleEn: 'Reinforced EVA', descVi: '+12% Giáp bộ đồ / cấp', descEn: '+12% Suit Armor / lv' },
    { key: 'rifle', titleVi: 'Súng Xung EVA', titleEn: 'EVA Pulse Rifle', descVi: '+12% Sát thương súng / cấp', descEn: '+12% Rifle Damage / lv' },
    { key: 'repairTool', titleVi: 'Máy Hàn Lượng Tử', titleEn: 'Quantum Welder', descVi: '+14% Tốc độ & Điểm sửa lõi', descEn: '+14% Repair & Score / lv' },
  ],
};

export function getWorkshopUpgradeCost(currentLevel: number): number {
  const lv = Math.max(1, Math.floor(Number.isFinite(currentLevel) ? currentLevel : 1));
  return Math.round(80 * Math.pow(1.32, lv - 1));
}

export function mergeWorkshopWithPrestigeBonuses(
  base: CosmicTalentBonuses | undefined,
  workshop: {
    damageLv?: number;
    hullLv?: number;
    econLv?: number;
    chronoLv?: number;
    startGoldLv?: number;
  }
): CosmicTalentBonuses {
  const b = base ?? DEFAULT_COSMIC_TALENT_BONUSES;
  const dmgSteps = Math.max(0, (workshop.damageLv ?? 1) - 1);
  const hullSteps = Math.max(0, (workshop.hullLv ?? 1) - 1);
  const econSteps = Math.max(0, (workshop.econLv ?? 1) - 1);
  const chronoSteps = Math.max(0, (workshop.chronoLv ?? 1) - 1);
  const startGoldSteps = Math.max(0, (workshop.startGoldLv ?? 1) - 1);
  return {
    damageMult: b.damageMult * (1 + dmgSteps * 0.12),
    hullMult: b.hullMult * (1 + hullSteps * 0.12),
    econMult: b.econMult * (1 + econSteps * 0.15),
    chronoMult: b.chronoMult * (1 + chronoSteps * 0.08),
    startingGoldBonus: b.startingGoldBonus + startGoldSteps * 15,
  };
}

// ============================================================================
// Repeatable Cosmic Shards Rewards Across Arcade Runs
// ============================================================================

export function calculateRunShardReward(
  game: string,
  metrics: {
    wave?: number;
    score?: number;
    rank?: string | null;
    sector?: number;
    bossKills?: number;
    sol?: number;
  }
): number {
  const wave = Math.max(0, Math.floor(metrics.wave ?? 0));
  const sector = Math.max(1, Math.floor(metrics.sector ?? 1));
  const sol = Math.max(0, Math.floor(metrics.sol ?? 0));
  const bossKills = Math.max(0, Math.floor(metrics.bossKills ?? 0));

  switch (game) {
    case 'astro_survivor':
      return Math.floor(wave / 3) + bossKills;
    case 'cosmic_bastion':
      return Math.floor(wave / 3);
    case 'jetpack_odyssey':
      return (metrics.rank === 'S' ? 2 : metrics.rank === 'A' ? 1 : 0) + Math.max(0, sector - 1);
    case 'zero_g_rescue':
      return (metrics.rank === 'S' ? 2 : metrics.rank === 'A' ? 1 : 0) + Math.max(0, sector - 1);
    case 'mech_arena':
      return Math.floor(wave / 3);
    case 'exo_miner':
      return Math.floor((metrics.score ?? 0) / 500);
    case 'starship_fleet':
      return Math.floor(wave / 2);
    case 'orbital_racing':
      return metrics.rank === 'S' ? 2 : metrics.rank === 'A' ? 1 : 0;
    case 'mars_colony':
      return Math.floor(sol / 3);
    default:
      return 0;
  }
}

// ============================================================================
// 50-Achievement Cosmic Tracker
// ============================================================================

export type SpaceAchievementCategory = 'all' | 'combat' | 'exploration' | 'colony' | 'mastery';

export interface SpaceAchievementProgressInput extends CosmicPrestigeProgressInput {
  survivorBestScore: number;
  bastionBestScore: number;
  bastionTotalKills: number;
  rescueBestRank: string | null;
  rescueBestSector?: number;
  sanctuaryLotus: number;
  sanctuaryUnlockedItems?: string[];
  odysseyBestTime: Record<string, number | null>;
  cosmicShards: number;
  prestigeCount: number;
  fleetBestWave?: number;
  fleetBestScore?: number;
  racingBestLap?: Record<string, number | null>;
  racingBestRank?: Record<string, string | null>;
  colonyBestSol?: number;
  colonyBestPopulation?: number;
}

export interface SpaceAchievementDef {
  id: string;
  category: Exclude<SpaceAchievementCategory, 'all'>;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  target: number;
  value: (p: SpaceAchievementProgressInput) => number;
}

export interface SpaceAchievementStatus extends SpaceAchievementDef {
  current: number;
  unlocked: boolean;
}

function rankScore(r: string | null | undefined): number {
  if (r === 'S') return 4;
  if (r === 'A') return 3;
  if (r === 'B') return 2;
  if (r === 'C') return 1;
  return 0;
}

export const SPACE_ACHIEVEMENTS: SpaceAchievementDef[] = [
  // 1-5: Astro Survivor
  { id: 'surv_w3', category: 'combat', titleVi: 'Sát Thủ Boss Hành Tinh', titleEn: 'Planetary Boss Slayer', descVi: 'Đạt Đợt 3 Astro Survivor', descEn: 'Reach Wave 3 in Astro Survivor', target: 3, value: (p) => p.survivorBestWave },
  { id: 'surv_w6', category: 'combat', titleVi: 'Chiến Binh Tinh Vân', titleEn: 'Nebula Survivor', descVi: 'Đạt Đợt 6 Astro Survivor', descEn: 'Reach Wave 6 in Astro Survivor', target: 6, value: (p) => p.survivorBestWave },
  { id: 'surv_w10', category: 'combat', titleVi: 'Hạ Gục Leviathan Đợt 10', titleEn: 'Leviathan Slayer (W10)', descVi: 'Đạt Đợt 10 Astro Survivor', descEn: 'Reach Wave 10 in Astro Survivor', target: 10, value: (p) => p.survivorBestWave },
  { id: 'surv_s500', category: 'combat', titleVi: 'Thợ Săn Tinh Thể', titleEn: 'Crystal Hunter', descVi: 'Đạt 500 điểm Astro Survivor', descEn: 'Score 500 in Astro Survivor', target: 500, value: (p) => p.survivorBestScore },
  { id: 'surv_s2000', category: 'combat', titleVi: 'Huyền Thoại Sinh Tồn', titleEn: 'Survivor Legend', descVi: 'Đạt 2,000 điểm Astro Survivor', descEn: 'Score 2,000 in Astro Survivor', target: 2000, value: (p) => p.survivorBestScore },

  // 6-10: Jetpack Odyssey
  { id: 'ody_first', category: 'exploration', titleVi: 'Cú Nhảy Đầu Tiên', titleEn: 'First Orbital Leap', descVi: 'Hoàn thành 1 đường đua Jetpack', descEn: 'Finish any Jetpack Odyssey course', target: 1, value: (p) => Object.values(p.odysseyBestTime ?? {}).filter((t) => t !== null).length },
  { id: 'ody_rank_a', category: 'exploration', titleVi: 'Phi Công Hạng A', titleEn: 'Ace Jetpack Pilot', descVi: 'Đạt Hạng A+ Jetpack Odyssey', descEn: 'Earn Rank A+ in Jetpack Odyssey', target: 3, value: (p) => Math.max(0, ...Object.values(p.odysseyBestRank ?? {}).map(rankScore)) },
  { id: 'ody_rank_s', category: 'exploration', titleVi: 'Tia Chớp Vũ Trụ (S)', titleEn: 'Cosmic Speedrunner (S)', descVi: 'Đạt Hạng S Jetpack Odyssey', descEn: 'Earn Rank S in Jetpack Odyssey', target: 4, value: (p) => Math.max(0, ...Object.values(p.odysseyBestRank ?? {}).map(rankScore)) },
  { id: 'ody_worlds3', category: 'exploration', titleVi: 'Chinh Phục 3 Hành Tinh', titleEn: '3-World Conqueror', descVi: 'Về đích trên 3 thế giới Jetpack', descEn: 'Clear 3 Jetpack Odyssey worlds', target: 3, value: (p) => Object.values(p.odysseyBestTime ?? {}).filter((t) => t !== null).length },
  { id: 'ody_worlds6', category: 'exploration', titleVi: 'Bá Chủ 6 Thế Giới', titleEn: '6-World Gravity Master', descVi: 'Về đích trên cả 6 thế giới Jetpack', descEn: 'Clear all 6 Jetpack Odyssey worlds', target: 6, value: (p) => Object.values(p.odysseyBestTime ?? {}).filter((t) => t !== null).length },

  // 11-15: Mech Arena
  { id: 'mech_w3', category: 'combat', titleVi: 'Đấu Sĩ Titan', titleEn: 'Titan Challenger', descVi: 'Đạt Đợt 3 Mech Arena', descEn: 'Reach Wave 3 in Mech Arena', target: 3, value: (p) => p.mechBestWave },
  { id: 'mech_w6', category: 'combat', titleVi: 'Chiến Giáp Vô Hạn', titleEn: 'Endless Mech Ace', descVi: 'Đạt Đợt 6 Mech Arena', descEn: 'Reach Wave 6 in Mech Arena', target: 6, value: (p) => p.mechBestWave },
  { id: 'mech_w10', category: 'combat', titleVi: 'Diệt Omega Mega-Boss', titleEn: 'Omega Mega-Boss Slayer', descVi: 'Đạt Đợt 10 Mech Arena', descEn: 'Reach Wave 10 in Mech Arena', target: 10, value: (p) => p.mechBestWave },
  { id: 'mech_upg', category: 'combat', titleVi: 'Lò Rèn Chiến Giáp', titleEn: 'Heavy Hangar Rig', descVi: 'Nâng tổng cấp Xưởng Mech lên 6', descEn: 'Reach total Mech Upgrade level 6', target: 6, value: (p) => p.mechUpgrades.armor + p.mechUpgrades.weapon + p.mechUpgrades.booster },
  { id: 'mech_cr', category: 'combat', titleVi: 'Triệu Phú Đấu Trường', titleEn: 'Arena Financier', descVi: 'Tích lũy 500 Mech Credits', descEn: 'Hold 500 Mech Credits', target: 500, value: (p) => p.mechCredits },

  // 16-20: Exo Miner
  { id: 'mine_s300', category: 'colony', titleVi: 'Thợ Mỏ Tân Binh', titleEn: 'Rookie Prospector', descVi: 'Đạt 300 điểm Exo-Miner', descEn: 'Score 300 in Exo-Miner', target: 300, value: (p) => p.minerBestScore },
  { id: 'mine_s1000', category: 'colony', titleVi: 'Bậc Thầy Khai Khoáng', titleEn: 'Master Prospector', descVi: 'Đạt 1,000 điểm Exo-Miner', descEn: 'Score 1,000 in Exo-Miner', target: 1000, value: (p) => p.minerBestScore },
  { id: 'mine_s2500', category: 'colony', titleVi: 'Ông Trùm Quặng Hiếm', titleEn: 'Helium-3 Tycoon', descVi: 'Đạt 2,500 điểm Exo-Miner', descEn: 'Score 2,500 in Exo-Miner', target: 2500, value: (p) => p.minerBestScore },
  { id: 'mine_t2', category: 'colony', titleVi: 'Phòng Tuyến Tự Động', titleEn: 'Automated Perimeter', descVi: 'Mở 2 Tháp Pháo Exo-Miner', descEn: 'Deploy 2 Exo-Miner Turrets', target: 2, value: (p) => p.minerUpgrades.turrets },
  { id: 'mine_t3', category: 'colony', titleVi: 'Pháo Đài Khai Mỏ', titleEn: 'Mining Fortress', descVi: 'Mở 3 Tháp Pháo Exo-Miner', descEn: 'Deploy 3 Exo-Miner Turrets', target: 3, value: (p) => p.minerUpgrades.turrets },

  // 21-25: Zero-G Rescue
  { id: 'res_s400', category: 'exploration', titleVi: 'Kỹ Sư Không Trọng Lực', titleEn: 'Zero-G Technician', descVi: 'Đạt 400 điểm Zero-G Rescue', descEn: 'Score 400 in Zero-G Rescue', target: 400, value: (p) => p.rescueBestScore },
  { id: 'res_s1500', category: 'exploration', titleVi: 'Anh Hùng Giải Cứu', titleEn: 'Orbital Savior', descVi: 'Đạt 1,500 điểm Zero-G Rescue', descEn: 'Score 1,500 in Zero-G Rescue', target: 1500, value: (p) => p.rescueBestScore },
  { id: 'res_rank_a', category: 'exploration', titleVi: 'Ứng Cứu Khẩn Cấp (A)', titleEn: 'Rapid Responder (A)', descVi: 'Đạt Hạng A+ Zero-G Rescue', descEn: 'Earn Rank A+ in Zero-G Rescue', target: 3, value: (p) => rankScore(p.rescueBestRank) },
  { id: 'res_sec2', category: 'exploration', titleVi: 'Vượt Khu Vực Hiểm Nguy', titleEn: 'Hazard Sector Clear', descVi: 'Đạt Khu Vực 2+ Zero-G Rescue', descEn: 'Reach Sector 2+ in Zero-G Rescue', target: 2, value: (p) => p.rescueBestSector ?? 1 },
  { id: 'res_sec4', category: 'exploration', titleVi: 'Thợ Hàn Liên Hành Tinh', titleEn: 'Deep Station Veteran', descVi: 'Đạt Khu Vực 4+ Zero-G Rescue', descEn: 'Reach Sector 4+ in Zero-G Rescue', target: 4, value: (p) => p.rescueBestSector ?? 1 },

  // 26-30: Starlight Sanctuary
  { id: 'sanc_m60', category: 'exploration', titleVi: 'Thiền Sinh Tinh Vân', titleEn: 'Nebula Contemplative', descVi: 'Đạt 60 Công Đức Chùa Ánh Sao', descEn: 'Reach 60 Merit in Starlight Sanctuary', target: 60, value: (p) => p.sanctuaryMerit },
  { id: 'sanc_m180', category: 'exploration', titleVi: 'Hộ Pháp Ngân Hà', titleEn: 'Galactic Steward', descVi: 'Đạt 180 Công Đức', descEn: 'Reach 180 Merit in Starlight Sanctuary', target: 180, value: (p) => p.sanctuaryMerit },
  { id: 'sanc_m400', category: 'exploration', titleVi: 'Vô Lượng Quang Minh', titleEn: 'Boundless Light', descVi: 'Đạt 400 Công Đức', descEn: 'Reach 400 Merit in Starlight Sanctuary', target: 400, value: (p) => p.sanctuaryMerit },
  { id: 'sanc_lotus', category: 'exploration', titleVi: 'Vườn Sen Ánh Sao', titleEn: 'Blooming Lotus Pond', descVi: 'Sở hữu 8 Hoa Sen', descEn: 'Collect 8 Sacred Lotus', target: 8, value: (p) => p.sanctuaryLotus },
  { id: 'sanc_shop', category: 'exploration', titleVi: 'Phước Lành Hoa Đăng', titleEn: 'Lotus Shop Blessing', descVi: 'Mở 1 vật phẩm Tiệm Hoa Sen', descEn: 'Unlock 1 Lotus Shop blessing', target: 1, value: (p) => (p.sanctuaryUnlockedItems ?? []).length },

  // 31-35: Cosmic Bastion
  { id: 'bas_w5', category: 'combat', titleVi: 'Pháo Đài Bất Khuất', titleEn: 'Bastion Defender', descVi: 'Đạt Đợt 5 Cosmic Bastion', descEn: 'Reach Wave 5 in Cosmic Bastion', target: 5, value: (p) => p.bastionBestWave },
  { id: 'bas_w10', category: 'combat', titleVi: 'Chỉ Huy Tiến Hóa Tháp', titleEn: 'Evolution Commander', descVi: 'Đạt Đợt 10 Cosmic Bastion', descEn: 'Reach Wave 10 in Cosmic Bastion', target: 10, value: (p) => p.bastionBestWave },
  { id: 'bas_w15', category: 'combat', titleVi: 'Bức Tường Thiên Hà', titleEn: 'Galactic Bulwark', descVi: 'Đạt Đợt 15 Cosmic Bastion', descEn: 'Reach Wave 15 in Cosmic Bastion', target: 15, value: (p) => p.bastionBestWave },
  { id: 'bas_k100', category: 'combat', titleVi: 'Đẩy Lùi Bầy Quái', titleEn: 'Swarm Breaker', descVi: 'Tiêu diệt 100 quái ở Bastion', descEn: 'Eliminate 100 enemies in Bastion', target: 100, value: (p) => p.bastionTotalKills },
  { id: 'bas_k500', category: 'combat', titleVi: 'Ác Mộng Bầy Alien', titleEn: 'Xeno Annihilator', descVi: 'Tiêu diệt 500 quái ở Bastion', descEn: 'Eliminate 500 enemies in Bastion', target: 500, value: (p) => p.bastionTotalKills },

  // 36-40: Starship Fleet Command
  { id: 'flt_w2', category: 'combat', titleVi: 'Đô Đốc Tập Sự', titleEn: 'Fleet Ensign', descVi: 'Đạt Đợt 2 Starship Fleet', descEn: 'Reach Wave 2 in Starship Fleet', target: 2, value: (p) => p.fleetBestWave ?? 0 },
  { id: 'flt_w4', category: 'combat', titleVi: 'Tư Lệnh Hàng Không Mẫu Hạm', titleEn: 'Carrier Commander', descVi: 'Đạt Đợt 4 Starship Fleet', descEn: 'Reach Wave 4 in Starship Fleet', target: 4, value: (p) => p.fleetBestWave ?? 0 },
  { id: 'flt_w6', category: 'combat', titleVi: 'Hạm Đội Vô Địch', titleEn: 'Armada Supreme', descVi: 'Đạt Đợt 6 Starship Fleet', descEn: 'Reach Wave 6 in Starship Fleet', target: 6, value: (p) => p.fleetBestWave ?? 0 },
  { id: 'flt_s500', category: 'combat', titleVi: 'Ngư Lôi Chính Xác', titleEn: 'Photon Tactician', descVi: 'Đạt 500 điểm Starship Fleet', descEn: 'Score 500 in Starship Fleet', target: 500, value: (p) => p.fleetBestScore ?? 0 },
  { id: 'flt_s1500', category: 'combat', titleVi: 'Bá Chủ Ngân Hà', titleEn: 'Fleet Grand Admiral', descVi: 'Đạt 1,500 điểm Starship Fleet', descEn: 'Score 1,500 in Starship Fleet', target: 1500, value: (p) => p.fleetBestScore ?? 0 },

  // 41-45: Orbital Racing
  { id: 'rac_mars', category: 'exploration', titleVi: 'Tay Đua Valles Marineris', titleEn: 'Mars Canyon Racer', descVi: 'Hoàn thành vòng đua Sao Hỏa', descEn: 'Finish a lap on Mars Valles', target: 1, value: (p) => (p.racingBestLap?.mars_valles ?? null) !== null ? 1 : 0 },
  { id: 'rac_saturn', category: 'exploration', titleVi: 'Lướt Vành Đai Sao Thổ', titleEn: 'Saturn Ring Drifter', descVi: 'Hoàn thành vòng đua Vành Đai', descEn: 'Finish a lap on Saturn Rings', target: 1, value: (p) => (p.racingBestLap?.saturn_rings ?? null) !== null ? 1 : 0 },
  { id: 'rac_rank_a', category: 'exploration', titleVi: 'Tay Lái Lụa (A)', titleEn: 'Apex Anti-Grav (A)', descVi: 'Đạt Hạng A+ Orbital Racing', descEn: 'Earn Rank A+ in Orbital Racing', target: 3, value: (p) => Math.max(0, ...Object.values(p.racingBestRank ?? {}).map(rankScore)) },
  { id: 'rac_rank_s', category: 'exploration', titleVi: 'Vô Địch Tốc Độ (S)', titleEn: 'Mach Legend (S)', descVi: 'Đạt Hạng S Orbital Racing', descEn: 'Earn Rank S in Orbital Racing', target: 4, value: (p) => Math.max(0, ...Object.values(p.racingBestRank ?? {}).map(rankScore)) },
  { id: 'rac_sub22', category: 'exploration', titleVi: 'Vòng Đua Siêu Thanh', titleEn: 'Supersonic Lap', descVi: 'Hoàn thành 1 vòng dưới 25 giây', descEn: 'Record a sub-25s best lap', target: 1, value: (p) => Object.values(p.racingBestLap ?? {}).some((t) => t !== null && t <= 25) ? 1 : 0 },

  // 46-50: Mars Colony & Cosmic Prestige Mastery
  { id: 'col_sol3', category: 'colony', titleVi: 'Vượt Bão Bụi Đầu Tiên', titleEn: 'First Dust Storm Survivor', descVi: 'Sống sót qua Sol 3 Mars Colony', descEn: 'Survive to Sol 3 in Mars Colony', target: 3, value: (p) => p.colonyBestSol ?? 0 },
  { id: 'col_sol6', category: 'colony', titleVi: 'Thủ Phủ Sao Hỏa', titleEn: 'Martian Metropolis', descVi: 'Đạt Sol 6 Mars Colony', descEn: 'Survive to Sol 6 in Mars Colony', target: 6, value: (p) => p.colonyBestSol ?? 0 },
  { id: 'col_pop30', category: 'colony', titleVi: 'Cộng Đồng 30 Cư Dân', titleEn: '30 Martian Colonists', descVi: 'Đạt 30 cư dân trong Mars Colony', descEn: 'Reach 30 colonists in Mars Colony', target: 30, value: (p) => p.colonyBestPopulation ?? 0 },
  { id: 'mas_prestige1', category: 'mastery', titleVi: 'Chuyển Sinh Vũ Trụ', titleEn: 'Cosmic Ascension', descVi: 'Thực hiện Prestige Reset 1 lần', descEn: 'Perform 1 Cosmic Prestige Reset', target: 1, value: (p) => p.prestigeCount },
  { id: 'mas_shards10', category: 'mastery', titleVi: 'Kho Báu Mảnh Vũ Trụ', titleEn: 'Cosmic Shard Collector', descVi: 'Sở hữu 10+ Cosmic Shards', descEn: 'Accumulate 10+ Cosmic Shards', target: 10, value: (p) => p.cosmicShards + p.claimedLifetimeShards },
];

export function evaluateSpaceAchievements(progress: SpaceAchievementProgressInput): {
  total: number;
  unlockedCount: number;
  items: SpaceAchievementStatus[];
} {
  let unlockedCount = 0;
  const items: SpaceAchievementStatus[] = SPACE_ACHIEVEMENTS.map((def) => {
    const raw = Math.max(0, Math.floor(def.value(progress)));
    const unlocked = raw >= def.target;
    if (unlocked) unlockedCount += 1;
    return {
      ...def,
      current: Math.min(def.target, raw),
      unlocked,
    };
  });
  return {
    total: SPACE_ACHIEVEMENTS.length,
    unlockedCount,
    items,
  };
}
