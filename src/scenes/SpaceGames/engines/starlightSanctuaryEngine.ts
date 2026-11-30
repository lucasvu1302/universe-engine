import { createGameChannel } from '@/scenes/SpaceGames/shared/gameRuntimeBus';
import type { CosmicTalentBonuses } from '@/scenes/SpaceGames/shared/cosmicPrestigeEngine';
import type {
  SanctuaryHairId,
  SanctuaryHumanPose,
  SanctuaryOutfitId,
  SanctuaryPetId,
} from '@/scenes/SpaceGames/shared/CharacterModels';

export type SanctuaryZoneId =
  | 'gate_tam_quan'
  | 'lotus_pond'
  | 'grand_altar'
  | 'bell_pavilion'
  | 'bodhi_nebula_tree'
  | 'oracle_pavilion';

export type SanctuaryActionId =
  | 'offer_incense'
  | 'ring_bell'
  | 'toggle_meditate'
  | 'bow_salute'
  | 'draw_oracle'
  | 'release_lantern';

export interface SanctuaryZoneSpec {
  id: SanctuaryZoneId;
  x: number;
  z: number;
  interactRadius: number;
  primaryAction: SanctuaryActionId;
  nameVi: string;
  nameEn: string;
  actionLabelVi: string;
  actionLabelEn: string;
}

export const SANCTUARY_ZONES: SanctuaryZoneSpec[] = [
  {
    id: 'gate_tam_quan',
    x: 0,
    z: 18,
    interactRadius: 5.5,
    primaryAction: 'bow_salute',
    nameVi: 'Cổng Tam Quan Tinh Tú',
    nameEn: 'Starlight Tam Quan Gate',
    actionLabelVi: 'Chắp Tay Đảnh Lễ',
    actionLabelEn: 'Bow & Greet Gate',
  },
  {
    id: 'lotus_pond',
    x: -14,
    z: 4,
    interactRadius: 5.5,
    primaryAction: 'toggle_meditate',
    nameVi: 'Hồ Sen Ánh Sao',
    nameEn: 'Starlight Lotus Pond',
    actionLabelVi: 'Ngồi Thiền Bên Hồ',
    actionLabelEn: 'Meditate by Lotus',
  },
  {
    id: 'grand_altar',
    x: 0,
    z: -18,
    interactRadius: 5.8,
    primaryAction: 'offer_incense',
    nameVi: 'Chính Điện Hư Không',
    nameEn: 'Celestial Grand Sanctum',
    actionLabelVi: 'Dâng Hương Tam Bảo',
    actionLabelEn: 'Offer Celestial Incense',
  },
  {
    id: 'bell_pavilion',
    x: 16,
    z: -6,
    interactRadius: 5.2,
    primaryAction: 'ring_bell',
    nameVi: 'Lầu Chuông Cộng Hưởng',
    nameEn: 'Cosmic Bell Pavilion',
    actionLabelVi: 'Thỉnh Chuông Đại Hồng',
    actionLabelEn: 'Strike Resonance Bell',
  },
  {
    id: 'bodhi_nebula_tree',
    x: -16,
    z: -12,
    interactRadius: 5.5,
    primaryAction: 'toggle_meditate',
    nameVi: 'Cây Bồ Đề Tinh Vân',
    nameEn: 'Nebula Bodhi Tree',
    actionLabelVi: 'Tọa Thiền Dưới Cội Cây',
    actionLabelEn: 'Meditate Under Bodhi',
  },
  {
    id: 'oracle_pavilion',
    x: 14,
    z: 10,
    interactRadius: 5.4,
    primaryAction: 'draw_oracle',
    nameVi: 'Đình Xin Xăm & Thả Đăng',
    nameEn: 'Oracle & Sky Lantern Pavilion',
    actionLabelVi: 'Gieo Quẻ Xăm Vũ Trụ',
    actionLabelEn: 'Draw Cosmic Oracle Slip',
  },
];

export interface SanctuaryTitleSpec {
  idx: number;
  titleVi: string;
  titleEn: string;
  minMerit: number;
}

export const SANCTUARY_TITLES: SanctuaryTitleSpec[] = [
  { idx: 0, titleVi: 'Hành Giả Ánh Sao', titleEn: 'Star Pilgrim', minMerit: 0 },
  { idx: 1, titleVi: 'Thiền Sinh Tinh Vân', titleEn: 'Nebula Contemplative', minMerit: 60 },
  { idx: 2, titleVi: 'Hộ Pháp Ngân Hà', titleEn: 'Galactic Steward', minMerit: 180 },
  { idx: 3, titleVi: 'Vô Lượng Quang Minh', titleEn: 'Boundless Light', minMerit: 400 },
];

export interface OracleSlip {
  id: number;
  fortuneVi: string;
  fortuneEn: string;
  verseVi: string;
  verseEn: string;
  adviceVi: string;
  adviceEn: string;
}

export const ORACLE_SLIPS: OracleSlip[] = [
  {
    id: 1,
    fortuneVi: 'Thượng Cát — Tâm An Vạn Sự Hưng',
    fortuneEn: 'Auspicious — Still Mind, Thriving Path',
    verseVi: 'Trăng thanh chiếu sáng giữa ngân hà, tâm lặng sóng êm thấy ngọc ngà.',
    verseEn: 'Pure moonlight spans the quiet galaxy; a calm mind discovers hidden clarity.',
    adviceVi: 'Giữ nhịp thở chậm trước quyết định lớn hôm nay; duyên lành đang đến gần.',
    adviceEn: 'Pace your breath before major choices today; favorable alignment is close.',
  },
  {
    id: 2,
    fortuneVi: 'Đại Cát — Hoa Sen Nở Giữa Hư Không',
    fortuneEn: 'Great Fortune — Lotus Blooms in Empty Space',
    verseVi: 'Dù qua vạn dặm bụi sao mờ, ý chí kiên trung chẳng đổi dời.',
    verseEn: 'Across a myriad leagues of stardust, steady resolve brings quiet blossoming.',
    adviceVi: 'Dự án đang ấp ủ sẽ sớm kết trái nếu kiên trì thêm một bước nữa.',
    adviceEn: 'Patient persistence on your current craft yields enduring fruit soon.',
  },
  {
    id: 3,
    fortuneVi: 'Trung Cát — Gió Lành Thuận Buồm',
    fortuneEn: 'Harmonic — Fair Solar Winds',
    verseVi: 'Chuông ngân một tiếng tan mây xám, bước nhẹ thong dong khắp bốn phương.',
    verseEn: 'One bronze bell chime clears gathering mist; step lightly toward wide horizons.',
    adviceVi: 'Hãy sẻ chia niềm vui hoặc tri thức với người xung quanh, phúc báu tự nhân đôi.',
    adviceEn: 'Share kindness or insight freely today; goodwill multiplies along your path.',
  },
  {
    id: 4,
    fortuneVi: 'Bình An — Tĩnh Lặng Như Hồ Thu',
    fortuneEn: 'Serene — Tranquil Autumn Waters',
    verseVi: 'Mặt hồ phẳng lặng in sao sáng, buông bớt âu lo nhẹ gánh lòng.',
    verseEn: 'Still waters mirror crisp constellations; release needless weight from within.',
    adviceVi: 'Nghỉ ngơi đúng lúc không phải chậm lại, mà là nạp ánh sáng cho chặng dài.',
    adviceEn: 'True rest is not delay; it gathers light for the longer voyage ahead.',
  },
  {
    id: 5,
    fortuneVi: 'Thượng Cát — Ánh Sáng Dẫn Đường',
    fortuneEn: 'Fortunate — Guiding Starlight',
    verseVi: 'Ngọn đăng thắp sáng giữa đêm sâu, thiện niệm dẫn đường tới bến châu.',
    verseEn: 'A single sky lantern illuminates the deep night, guiding sincere steps.',
    adviceVi: 'Tin vào trực giác trong sáng và bắt tay vào việc bạn đã trì hoãn.',
    adviceEn: 'Trust steady intuition and begin the meaningful task you postponed.',
  },
  {
    id: 6,
    fortuneVi: 'Cát Tường — Nhân Duyên Hội Ngộ',
    fortuneEn: 'Favorable — Graceful Encounter',
    verseVi: 'Ngàn năm tinh tú quay quanh trục, gặp gỡ tri âm giữa cõi trần.',
    verseEn: 'Through turning epochs of stars, kindred spirits cross paths in harmony.',
    adviceVi: 'Lắng nghe nhiều hơn khi trò chuyện hôm nay sẽ mở ra cơ hội bất ngờ.',
    adviceEn: 'Deep listening during today’s conversations uncovers an unexpected door.',
  },
  {
    id: 7,
    fortuneVi: 'Minh Triết — Vượt Qua Sương Mù',
    fortuneEn: 'Insightful — Clearing Nebula Fog',
    verseVi: 'Bão từ rồi sẽ lặng theo giờ, trí tuệ soi đường qua khúc quanh.',
    verseEn: 'Even solar storms settle in time; clear insight illuminates every turn.',
    adviceVi: 'Khúc mắc hiện tại chỉ là tạm thời, bình tĩnh rà soát từng chi tiết sẽ thông.',
    adviceEn: 'Current friction is temporary; methodical calm resolves the tangle cleanly.',
  },
  {
    id: 8,
    fortuneVi: 'Viên Mãn — Phúc Huệ Song Tu',
    fortuneEn: 'Abundant — Wisdom & Merit Unified',
    verseVi: 'Hương trầm quyện với sắc mây cao, phúc đức dày thêm tựa biển sao.',
    verseEn: 'Warm incense meets the high star clouds; patient merit deepens like an ocean.',
    adviceVi: 'Tiếp tục duy trì thói quen tốt hằng ngày — kết quả lớn đến từ những bước nhỏ.',
    adviceEn: 'Sustain your daily rhythm—lasting mastery grows from steady, unhurried steps.',
  },
];

export interface DailyQuestSpec {
  id: 'incense' | 'bell' | 'meditate' | 'lantern_or_oracle';
  labelVi: string;
  labelEn: string;
  rewardMerit: number;
}

export const DAILY_PRACTICE_QUESTS: DailyQuestSpec[] = [
  { id: 'incense', labelVi: 'Thắp 1 nén hương Chính Điện', labelEn: 'Offer incense at Grand Sanctum', rewardMerit: 25 },
  { id: 'bell', labelVi: 'Thỉnh Chuông Đại Hồng 1 lần', labelEn: 'Strike Resonance Bell once', rewardMerit: 25 },
  { id: 'meditate', labelVi: 'Ngồi thiền tĩnh tâm 3 giây', labelEn: 'Meditate peacefully for 3s', rewardMerit: 30 },
  { id: 'lantern_or_oracle', labelVi: 'Xin 1 quẻ xăm hoặc thả hoa đăng', labelEn: 'Draw oracle slip or release lantern', rewardMerit: 25 },
];

export interface SanctuaryNpcVisitor {
  id: string;
  name: string;
  outfit: SanctuaryOutfitId;
  hair: SanctuaryHairId;
  x: number;
  z: number;
  facingYaw: number;
  targetZoneIdx: number;
  pauseRemaining: number;
  pose: SanctuaryHumanPose;
  speedNorm: number;
}

export interface SanctuarySkyLantern {
  active: boolean;
  x: number;
  y: number;
  z: number;
  life: number;
}

export interface SanctuaryLotusShopItem {
  id: string;
  costLotus: number;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
}

export const SANCTUARY_LOTUS_SHOP: SanctuaryLotusShopItem[] = [
  {
    id: 'lotus_lantern_aura',
    costLotus: 3,
    nameVi: 'Hoa Đăng Thủy Liên',
    nameEn: 'Illuminated Water Lanterns',
    descVi: 'Thắp sáng 6 đèn hoa đăng nổi rực rỡ trên Hồ Sen (+25% Công đức gần hồ)',
    descEn: 'Illuminates 6 floating pond lanterns (+25% Merit near Lotus Pond)',
  },
  {
    id: 'golden_bodhi_blessing',
    costLotus: 4,
    nameVi: 'Phước Lành Bồ Đề Kim Quang',
    nameEn: 'Golden Bodhi Blessing',
    descVi: 'Tăng +20% Công đức cho mọi nghi lễ dâng hương & thỉnh chuông',
    descEn: 'Grants +20% Merit across all incense, bell, and oracle rituals',
  },
  {
    id: 'celestial_incense_pack',
    costLotus: 3,
    nameVi: 'Trầm Hương Tinh Tú',
    nameEn: 'Astral Sandalwood Incense',
    descVi: 'Nhận thêm +1 Hoa Sen mỗi khi dâng hương Chính Điện',
    descEn: 'Awards +1 bonus Lotus every time incense is offered',
  },
  {
    id: 'starlight_koi_blessing',
    costLotus: 5,
    nameVi: 'Tĩnh Tâm Thủy Nguyệt',
    nameEn: 'Lunar Pond Serenity',
    descVi: 'Tăng tốc thiền định và cộng +2 Công đức mỗi 3 giây tọa thiền',
    descEn: 'Deepens pond calm, granting +2 Merit every 3s while meditating',
  },
];

export interface SanctuaryWaterLantern {
  id: number;
  baseX: number;
  baseZ: number;
  phase: number;
  radius: number;
}

export interface StarlightSanctuaryState {
  elapsed: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  playerSpeedNorm: number;
  playerPose: SanctuaryHumanPose;
  poseTimer: number;
  isMeditating: boolean;
  meditateSeconds: number;
  meditateTickTimer: number;
  nearestZoneId: SanctuaryZoneId | null;
  merit: number;
  lotusCount: number;
  incenseLitCount: number;
  bellChimes: number;
  bellPulse: number;
  lastOracle: OracleSlip | null;
  unlockedItems: string[];
  questProgress: {
    incense: boolean;
    bell: boolean;
    meditate: boolean;
    lantern_or_oracle: boolean;
  };
  toastVi: string;
  toastEn: string;
  toastTimer: number;
  lanterns: SanctuarySkyLantern[];
  waterLanterns: SanctuaryWaterLantern[];
  npcVisitors: SanctuaryNpcVisitor[];
}

export interface StarlightSanctuaryInput {
  moveX: number;
  moveY: number;
  interactPressed: boolean;
}

export interface StarlightSanctuaryHudSnapshot {
  merit: number;
  lotusCount: number;
  incenseLitCount: number;
  bellChimes: number;
  isMeditating: boolean;
  meditateSeconds: number;
  nearestZoneId: SanctuaryZoneId | null;
  playerPose: SanctuaryHumanPose;
  lastOracle: OracleSlip | null;
  unlockedItems: string[];
  questProgress: {
    incense: boolean;
    bell: boolean;
    meditate: boolean;
    lantern_or_oracle: boolean;
  };
  toastVi: string;
  toastEn: string;
  activeLanternCount: number;
}

export type StarlightSanctuaryCommand =
  | { type: 'station_action'; action: SanctuaryActionId }
  | { type: 'set_outfit'; outfit: SanctuaryOutfitId }
  | { type: 'set_hair'; hair: SanctuaryHairId }
  | { type: 'set_pet'; pet: SanctuaryPetId }
  | { type: 'unlock_lotus_item'; itemId: string }
  | { type: 'clear_oracle' };

export interface ActionOutcome {
  ok: boolean;
  bellStruck?: boolean;
  meritGained: number;
  messageVi: string;
  messageEn: string;
}

const MAX_LANTERNS = 16;

const DEFAULT_WATER_LANTERNS: SanctuaryWaterLantern[] = [
  { id: 0, baseX: -16.2, baseZ: 2.2, phase: 0.0, radius: 0.45 },
  { id: 1, baseX: -12.1, baseZ: 1.9, phase: 1.1, radius: 0.5 },
  { id: 2, baseX: -15.8, baseZ: 5.8, phase: 2.2, radius: 0.42 },
  { id: 3, baseX: -11.9, baseZ: 5.6, phase: 3.3, radius: 0.48 },
  { id: 4, baseX: -14.2, baseZ: 1.2, phase: 4.4, radius: 0.38 },
  { id: 5, baseX: -14.0, baseZ: 6.9, phase: 5.5, radius: 0.46 },
];

export function createStarlightSanctuaryState(
  initialMerit = 0,
  initialLotus = 3,
  initialUnlockedItems: string[] = []
): StarlightSanctuaryState {
  const npcDefs: Array<{ id: string; name: string; outfit: SanctuaryOutfitId; hair: SanctuaryHairId; target: number }> = [
    { id: 'npc_1', name: 'Minh An', outfit: 'astral_robe', hair: 'topknot_zen', target: 2 },
    { id: 'npc_2', name: 'Tịnh Tâm', outfit: 'lotus_tunic', hair: 'long_flowing', target: 1 },
    { id: 'npc_3', name: 'Vân Du', outfit: 'commander_coat', hair: 'short_sleek', target: 3 },
    { id: 'npc_4', name: 'Thiện Duyên', outfit: 'lotus_tunic', hair: 'topknot_zen', target: 4 },
    { id: 'npc_5', name: 'Quang Minh', outfit: 'eva_suit', hair: 'short_sleek', target: 5 },
    { id: 'npc_6', name: 'Liên Hoa', outfit: 'astral_robe', hair: 'long_flowing', target: 0 },
  ];

  const npcVisitors: SanctuaryNpcVisitor[] = npcDefs.map((n, idx) => {
    const z = SANCTUARY_ZONES[idx % SANCTUARY_ZONES.length];
    return {
      id: n.id,
      name: n.name,
      outfit: n.outfit,
      hair: n.hair,
      x: z.x + (idx % 2 === 0 ? -2.2 : 2.2),
      z: z.z + 2.5,
      facingYaw: 0,
      targetZoneIdx: n.target,
      pauseRemaining: 2 + idx * 0.7,
      pose: idx % 2 === 0 ? 'bow' : 'meditate',
      speedNorm: 0,
    };
  });

  const lanterns: SanctuarySkyLantern[] = Array.from({ length: MAX_LANTERNS }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    life: 0,
  }));

  const waterLanterns = DEFAULT_WATER_LANTERNS.map((w) => ({ ...w }));

  return {
    elapsed: 0,
    playerX: 0,
    playerZ: 12,
    playerYaw: Math.PI,
    playerSpeedNorm: 0,
    playerPose: 'idle',
    poseTimer: 0,
    isMeditating: false,
    meditateSeconds: 0,
    meditateTickTimer: 0,
    nearestZoneId: null,
    merit: Math.max(0, Math.floor(initialMerit)),
    lotusCount: Math.max(0, Math.floor(initialLotus)),
    incenseLitCount: 0,
    bellChimes: 0,
    bellPulse: 0,
    lastOracle: null,
    unlockedItems: [...initialUnlockedItems],
    questProgress: {
      incense: false,
      bell: false,
      meditate: false,
      lantern_or_oracle: false,
    },
    toastVi: 'Chào mừng đến Chùa Ánh Sao 3D — dạo bước khám phá 6 khu vực linh thiêng',
    toastEn: 'Welcome to Starlight Sanctuary 3D — explore 6 serene cosmic shrines',
    toastTimer: 4.5,
    lanterns,
    waterLanterns,
    npcVisitors,
  };
}

export function unlockSanctuaryLotusItem(
  state: StarlightSanctuaryState,
  itemId: string
): boolean {
  const item = SANCTUARY_LOTUS_SHOP.find((i) => i.id === itemId);
  if (!item) return false;
  if (state.unlockedItems.includes(itemId)) return false;
  if (state.lotusCount < item.costLotus) return false;
  state.lotusCount -= item.costLotus;
  state.unlockedItems.push(itemId);
  state.toastVi = `Đã mở khóa ${item.nameVi}`;
  state.toastEn = `Unlocked ${item.nameEn}`;
  state.toastTimer = 3.2;
  return true;
}

function awardQuest(
  state: StarlightSanctuaryState,
  key: keyof StarlightSanctuaryState['questProgress']
): number {
  if (state.questProgress[key]) return 0;
  state.questProgress[key] = true;
  const q = DAILY_PRACTICE_QUESTS.find((d) => d.id === key);
  return q?.rewardMerit ?? 25;
}

/**
 * Triggers a Sanctuary station ritual action if valid and within station proximity.
 */
export function triggerSanctuaryStationAction(
  state: StarlightSanctuaryState,
  action: SanctuaryActionId | string,
  bonuses?: CosmicTalentBonuses
): ActionOutcome {
  const bodhiMult = state.unlockedItems.includes('golden_bodhi_blessing') ? 1.2 : 1.0;
  const pondMult =
    state.nearestZoneId === 'lotus_pond' && state.unlockedItems.includes('lotus_lantern_aura')
      ? 1.25
      : 1.0;
  const econMult = (bonuses?.econMult ?? 1) * bodhiMult * pondMult;
  if (action === 'toggle_meditate') {
    state.isMeditating = !state.isMeditating;
    state.playerPose = state.isMeditating ? 'meditate' : 'idle';
    const messageVi = state.isMeditating ? 'Đang nhập định tọa thiền...' : 'Đã xả thiền nhẹ nhàng';
    const messageEn = state.isMeditating ? 'Entered mindful meditation...' : 'Calmly concluded meditation';
    state.toastVi = messageVi;
    state.toastEn = messageEn;
    state.toastTimer = 2.8;
    return { ok: true, meritGained: 0, messageVi, messageEn };
  }

  if (action === 'bow_salute') {
    state.isMeditating = false;
    state.playerPose = 'bow';
    state.poseTimer = 1.45;
    const messageVi = 'Chắp tay đảnh lễ trang nghiêm';
    const messageEn = 'Offered a mindful namaste bow';
    state.toastVi = messageVi;
    state.toastEn = messageEn;
    state.toastTimer = 2.4;
    return { ok: true, meritGained: 0, messageVi, messageEn };
  }

  if (action === 'offer_incense') {
    if (state.nearestZoneId !== 'grand_altar') {
      return {
        ok: false,
        meritGained: 0,
        messageVi: 'Hãy tiến lại gần Chính Điện để dâng hương',
        messageEn: 'Move closer to the Grand Sanctum altar to offer incense',
      };
    }
    state.isMeditating = false;
    state.playerPose = 'bow';
    state.poseTimer = 1.6;
    state.incenseLitCount += 1;
    const bonus = awardQuest(state, 'incense');
    const gain = Math.round((15 + bonus) * econMult);
    state.merit += gain;
    state.lotusCount += state.unlockedItems.includes('celestial_incense_pack') ? 2 : 1;
    state.toastVi = `Đã dâng hương Chính Điện (+${gain} Công đức)`;
    state.toastEn = `Offered Celestial Incense (+${gain} Merit)`;
    state.toastTimer = 3.2;
    return { ok: true, meritGained: gain, messageVi: state.toastVi, messageEn: state.toastEn };
  }

  if (action === 'ring_bell') {
    if (state.nearestZoneId !== 'bell_pavilion') {
      return {
        ok: false,
        meritGained: 0,
        messageVi: 'Hãy đến Lầu Chuông Cộng Hưởng để thỉnh chuông',
        messageEn: 'Approach the Resonance Bell Pavilion to strike the bell',
      };
    }
    state.isMeditating = false;
    state.playerPose = 'ring_bell';
    state.poseTimer = 1.25;
    state.bellChimes += 1;
    state.bellPulse = 1.0;
    const bonus = awardQuest(state, 'bell');
    const gain = Math.round((12 + bonus) * econMult);
    state.merit += gain;
    state.toastVi = `Tiếng chuông ngân vang tinh cầu (+${gain} Công đức)`;
    state.toastEn = `Cosmic bell resonates across orbit (+${gain} Merit)`;
    state.toastTimer = 3.2;
    return { ok: true, bellStruck: true, meritGained: gain, messageVi: state.toastVi, messageEn: state.toastEn };
  }

  if (action === 'draw_oracle') {
    if (state.nearestZoneId !== 'oracle_pavilion' && state.nearestZoneId !== 'grand_altar') {
      return {
        ok: false,
        meritGained: 0,
        messageVi: 'Hãy đến Đình Xin Xăm hoặc Chính Điện để gieo quẻ',
        messageEn: 'Visit the Oracle Pavilion or Grand Sanctum to draw a slip',
      };
    }
    state.isMeditating = false;
    state.playerPose = 'bow';
    state.poseTimer = 1.1;
    const idx = Math.floor(Math.abs(Math.sin(state.elapsed * 13.7 + state.merit + 1)) * ORACLE_SLIPS.length) % ORACLE_SLIPS.length;
    state.lastOracle = ORACLE_SLIPS[idx];
    const bonus = awardQuest(state, 'lantern_or_oracle');
    const gain = Math.round((10 + bonus) * econMult);
    state.merit += gain;
    state.toastVi = `Đã gieo quẻ xăm #${state.lastOracle.id} (+${gain} Công đức)`;
    state.toastEn = `Drew Oracle Slip #${state.lastOracle.id} (+${gain} Merit)`;
    state.toastTimer = 3.5;
    return { ok: true, meritGained: gain, messageVi: state.toastVi, messageEn: state.toastEn };
  }

  if (action === 'release_lantern') {
    if (state.nearestZoneId !== 'lotus_pond' && state.nearestZoneId !== 'oracle_pavilion') {
      return {
        ok: false,
        meritGained: 0,
        messageVi: 'Hãy đứng cạnh Hồ Sen hoặc Đình Hoa Đăng để thả đèn trời',
        messageEn: 'Stand near Lotus Pond or Oracle Pavilion to release a sky lantern',
      };
    }
    const slot = state.lanterns.find((l) => !l.active) ?? state.lanterns[0];
    slot.active = true;
    slot.x = state.playerX + Math.sin(state.playerYaw) * 1.1;
    slot.y = 1.3;
    slot.z = state.playerZ + Math.cos(state.playerYaw) * 1.1;
    slot.life = 14.0;
    const bonus = awardQuest(state, 'lantern_or_oracle');
    const gain = Math.round((14 + bonus) * econMult);
    state.merit += gain;
    state.lotusCount += 1;
    state.toastVi = `Đã thả Hoa Đăng bay lên Ngân Hà (+${gain} Công đức)`;
    state.toastEn = `Released Starlight Sky Lantern (+${gain} Merit)`;
    state.toastTimer = 3.2;
    return { ok: true, meritGained: gain, messageVi: state.toastVi, messageEn: state.toastEn };
  }

  return {
    ok: false,
    meritGained: 0,
    messageVi: 'Hành động chưa đến trạm tương tác',
    messageEn: 'Not at a valid sanctuary station for this action',
  };
}

/**
 * Advances Sanctuary world state: camera-relative 3rd-person human locomotion, meditation timer,
 * 6 autonomous NPC pilgrims, and floating sky-lantern physics.
 */
export function stepStarlightSanctuary(
  state: StarlightSanctuaryState,
  input: StarlightSanctuaryInput,
  dtRaw: number,
  cameraYawRad: number,
  bonuses?: CosmicTalentBonuses
): ActionOutcome | null {
  const econMult = bonuses?.econMult ?? 1;
  const chronoMult = bonuses?.chronoMult ?? 1;
  const dt = Math.min(0.05, Math.max(0.001, Number.isFinite(dtRaw) ? dtRaw : 0.016));
  state.elapsed += dt;
  state.bellPulse = Math.max(0, state.bellPulse - dt * 0.75);
  state.toastTimer = Math.max(0, state.toastTimer - dt);

  const mag = Math.hypot(input.moveX, input.moveY);
  if (mag > 0.08) {
    state.isMeditating = false;
    const nx = input.moveX / Math.max(1, mag);
    const ny = input.moveY / Math.max(1, mag);

    // Camera-relative planar basis: camera forward on XZ is (-sin(yaw), -cos(yaw)) when camera sits at (+sin(yaw), +cos(yaw))
    const fwdX = -Math.sin(cameraYawRad);
    const fwdZ = -Math.cos(cameraYawRad);
    const rightX = Math.cos(cameraYawRad);
    const rightZ = -Math.sin(cameraYawRad);

    const worldDx = rightX * nx - fwdX * ny;
    const worldDz = rightZ * nx - fwdZ * ny;
    const moveSpeed = 7.4 * chronoMult;

    state.playerX = Math.max(-25.5, Math.min(25.5, state.playerX + worldDx * moveSpeed * dt));
    state.playerZ = Math.max(-25.5, Math.min(25.5, state.playerZ + worldDz * moveSpeed * dt));
    state.playerYaw = Math.atan2(worldDx, worldDz);
    state.playerSpeedNorm = Math.min(1, mag);
    state.playerPose = 'walk';
    state.poseTimer = 0;
  } else {
    state.playerSpeedNorm = 0;
    if (state.isMeditating) {
      state.playerPose = 'meditate';
      state.meditateSeconds += dt;
      if (state.unlockedItems.includes('starlight_koi_blessing')) {
        state.meditateTickTimer += dt;
        if (state.meditateTickTimer >= 3.0) {
          state.meditateTickTimer -= 3.0;
          state.merit += Math.max(1, Math.round(2 * econMult));
        }
      }
      if (state.meditateSeconds >= 3.0) {
        const bonus = awardQuest(state, 'meditate');
        if (bonus > 0) {
          const gain = Math.round(bonus * econMult);
          state.merit += gain;
          state.lotusCount += 1;
          state.toastVi = `Hoàn thành Thiền Định tĩnh tâm (+${gain} Công đức)`;
          state.toastEn = `Mindful Meditation complete (+${gain} Merit)`;
          state.toastTimer = 3.2;
        }
      }
    } else if (state.poseTimer > 0) {
      state.poseTimer = Math.max(0, state.poseTimer - dt);
      if (state.poseTimer === 0) {
        state.playerPose = 'idle';
      }
    } else {
      state.playerPose = 'idle';
    }
  }

  // Nearest zone proximity check
  let bestZone: SanctuaryZoneSpec | null = null;
  let bestDist = Infinity;
  for (const z of SANCTUARY_ZONES) {
    const d = Math.hypot(state.playerX - z.x, state.playerZ - z.z);
    if (d <= z.interactRadius && d < bestDist) {
      bestDist = d;
      bestZone = z;
    }
  }
  state.nearestZoneId = bestZone ? bestZone.id : null;

  let interactOutcome: ActionOutcome | null = null;
  if (input.interactPressed && bestZone) {
    interactOutcome = triggerSanctuaryStationAction(state, bestZone.primaryAction, bonuses);
  }

  // Update 6 autonomous 3D human NPC pilgrims
  for (let i = 0; i < state.npcVisitors.length; i++) {
    const npc = state.npcVisitors[i];
    const destZone = SANCTUARY_ZONES[npc.targetZoneIdx % SANCTUARY_ZONES.length];
    const tx = destZone.x + ((i % 3) - 1) * 1.9;
    const tz = destZone.z + (i < 3 ? 2.4 : 1.6);
    const dx = tx - npc.x;
    const dz = tz - npc.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.6) {
      const npcSpeed = 2.1;
      npc.x += (dx / dist) * npcSpeed * dt;
      npc.z += (dz / dist) * npcSpeed * dt;
      npc.facingYaw = Math.atan2(dx, dz);
      npc.speedNorm = 0.72;
      npc.pose = 'walk';
    } else {
      npc.speedNorm = 0;
      npc.pose = destZone.id === 'lotus_pond' || destZone.id === 'bodhi_nebula_tree' ? 'meditate' : 'bow';
      npc.facingYaw = Math.atan2(destZone.x - npc.x, destZone.z - npc.z);
      npc.pauseRemaining -= dt;
      if (npc.pauseRemaining <= 0) {
        npc.targetZoneIdx = (npc.targetZoneIdx + 1) % SANCTUARY_ZONES.length;
        npc.pauseRemaining = 5.0 + (i % 4) * 1.8;
      }
    }
  }

  // Update floating sky lanterns
  for (const lantern of state.lanterns) {
    if (!lantern.active) continue;
    lantern.life -= dt;
    if (lantern.life <= 0) {
      lantern.active = false;
      continue;
    }
    lantern.y += 1.45 * dt;
    lantern.x += Math.sin(state.elapsed * 0.9 + lantern.z) * 0.25 * dt;
  }

  return interactOutcome;
}

export function snapshotStarlightSanctuary(state: StarlightSanctuaryState): StarlightSanctuaryHudSnapshot {
  return {
    merit: state.merit,
    lotusCount: state.lotusCount,
    incenseLitCount: state.incenseLitCount,
    bellChimes: state.bellChimes,
    isMeditating: state.isMeditating,
    meditateSeconds: Math.floor(state.meditateSeconds),
    nearestZoneId: state.nearestZoneId,
    playerPose: state.playerPose,
    lastOracle: state.lastOracle,
    unlockedItems: [...state.unlockedItems],
    questProgress: { ...state.questProgress },
    toastVi: state.toastTimer > 0 ? state.toastVi : '',
    toastEn: state.toastTimer > 0 ? state.toastEn : '',
    activeLanternCount: state.lanterns.filter((l) => l.active).length,
  };
}

export const starlightSanctuaryChannel = createGameChannel<
  StarlightSanctuaryHudSnapshot,
  StarlightSanctuaryCommand
>(snapshotStarlightSanctuary(createStarlightSanctuaryState()));
