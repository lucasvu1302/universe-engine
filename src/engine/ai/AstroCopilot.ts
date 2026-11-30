/**
 * AstroCopilot.ts
 * 100% Native Browser Web Speech API + Offline Bilingual VI/EN NLP Physics Evaluator & Command Router (TARS Personality).
 * Zero external libraries, zero API keys, 100% free and offline-capable.
 */

import { CELESTIAL_BODIES } from '@/data/celestialData';
import { useI18nStore } from '@/i18n';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionEvent {
  results: {
    [index: number]: {
      [index: number]: SpeechRecognitionResultItem;
    };
  };
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface IWindowWithSpeech extends Window {
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  SpeechRecognition?: new () => BrowserSpeechRecognition;
}

export interface CopilotState {
  isListening: boolean;
  isSpeaking: boolean;
  transcript: string;
  response: string;
  honesty: number;
  humor: number;
}

export interface CopilotCommand {
  type: string;
  payload?: string;
}

export type CopilotIntent =
  | 'navigate'
  | 'travel_time'
  | 'weight'
  | 'compare'
  | 'launch_lab'
  | 'launch_surface'
  | 'launch_game'
  | 'explain_physics'
  | 'cinema'
  | 'music'
  | 'galaxy'
  | 'pulsar'
  | 'almanac'
  | 'passport'
  | 'webxr'
  | 'night_vision'
  | 'help'
  | 'chat';

export type CopilotGuidanceType =
  | 'focus_body'
  | 'open_lab'
  | 'enter_surface'
  | 'compare'
  | 'explain_physics';

export interface CopilotGuidance {
  type: CopilotGuidanceType;
  targetId?: string;
  labId?: string;
  subMode?: string;
  surfaceId?: string;
  topic?: string;
}

export interface CopilotChatResponse {
  reply: string;
  intent: CopilotIntent;
  action?: CopilotCommand;
  guidance?: CopilotGuidance;
  data?: Record<string, string | number>;
}

type CommandCallback = (command: CopilotCommand) => void;

const AU_KM = 149_597_870.7;
const SPEED_OF_LIGHT_KM_S = 299_792.458;
const EARTH_GRAVITY_MS2 = 9.81;

const BOND_ALBEDOS: Record<string, number> = {
  mercury: 0.088,
  venus: 0.77,
  earth: 0.306,
  moon: 0.11,
  mars: 0.25,
  jupiter: 0.503,
  saturn: 0.342,
  uranus: 0.3,
  neptune: 0.29,
  europa: 0.64,
  enceladus: 0.81,
  titan: 0.22,
  io: 0.52,
  triton: 0.76,
  dwarf_pluto: 0.58,
  dwarf_ceres: 0.09,
  dwarf_eris: 0.96,
  comet_67p: 0.06,
};

interface BodyAliasEntry {
  id: string;
  aliases: string[];
  labelEn: string;
  labelVi: string;
  overrideAU?: number;
}

const BODY_ALIASES: BodyAliasEntry[] = [
  { id: 'sun', aliases: ['sun', 'sol', 'mat troi'], labelEn: 'Sun', labelVi: 'Mặt Trời', overrideAU: 1.0 },
  { id: 'mercury', aliases: ['mercury', 'sao thuy', 'thuy tinh'], labelEn: 'Mercury', labelVi: 'Sao Thủy' },
  { id: 'venus', aliases: ['venus', 'sao kim', 'kim tinh'], labelEn: 'Venus', labelVi: 'Sao Kim' },
  { id: 'earth', aliases: ['earth', 'terra', 'trai dat', 'dia cau'], labelEn: 'Earth', labelVi: 'Trái Đất' },
  { id: 'moon', aliases: ['moon', 'luna', 'mat trang'], labelEn: 'Moon', labelVi: 'Mặt Trăng', overrideAU: 0.00257 },
  { id: 'mars', aliases: ['mars', 'sao hoa', 'hoa tinh'], labelEn: 'Mars', labelVi: 'Sao Hỏa' },
  { id: 'jupiter', aliases: ['jupiter', 'sao moc', 'moc tinh'], labelEn: 'Jupiter', labelVi: 'Sao Mộc' },
  { id: 'saturn', aliases: ['saturn', 'sao tho', 'tho tinh'], labelEn: 'Saturn', labelVi: 'Sao Thổ' },
  { id: 'uranus', aliases: ['uranus', 'sao thien vuong', 'thien vuong'], labelEn: 'Uranus', labelVi: 'Sao Thiên Vương' },
  { id: 'neptune', aliases: ['neptune', 'sao hai vuong', 'hai vuong'], labelEn: 'Neptune', labelVi: 'Sao Hải Vương' },
  { id: 'dwarf_pluto', aliases: ['pluto', 'diem vuong', 'sao diem vuong'], labelEn: 'Pluto', labelVi: 'Sao Diêm Vương', overrideAU: 39.48 },
  { id: 'dwarf_ceres', aliases: ['ceres'], labelEn: 'Ceres', labelVi: 'Ceres', overrideAU: 2.77 },
  { id: 'dwarf_haumea', aliases: ['haumea'], labelEn: 'Haumea', labelVi: 'Haumea', overrideAU: 43.2 },
  { id: 'dwarf_makemake', aliases: ['makemake'], labelEn: 'Makemake', labelVi: 'Makemake', overrideAU: 45.8 },
  { id: 'dwarf_eris', aliases: ['eris'], labelEn: 'Eris', labelVi: 'Eris', overrideAU: 67.8 },
  { id: 'dwarf_quaoar', aliases: ['quaoar'], labelEn: 'Quaoar', labelVi: 'Quaoar', overrideAU: 43.7 },
  { id: 'dwarf_sedna', aliases: ['sedna'], labelEn: '90377 Sedna', labelVi: 'Sedna', overrideAU: 506.0 },
  { id: 'comet_67p', aliases: ['comet 67p', '67p', 'churyumov', 'gerasimenko', 'sao choi 67p'], labelEn: 'Comet 67P', labelVi: 'Sao Chổi 67P', overrideAU: 3.46 },
  { id: 'comet_halley', aliases: ['halley', 'sao choi halley', '1p/halley'], labelEn: 'Comet Halley', labelVi: 'Sao Chổi Halley', overrideAU: 17.83 },
  { id: 'comet_halebopp', aliases: ['hale-bopp', 'hale bopp'], labelEn: 'Comet Hale-Bopp', labelVi: 'Sao Chổi Hale-Bopp', overrideAU: 186.0 },
  { id: 'comet_neowise', aliases: ['neowise'], labelEn: 'Comet NEOWISE', labelVi: 'Sao Chổi NEOWISE', overrideAU: 358.0 },
  { id: 'vesta', aliases: ['vesta', '4 vesta'], labelEn: '4 Vesta', labelVi: 'Tiểu hành tinh 4 Vesta', overrideAU: 2.36 },
  { id: 'pallas', aliases: ['pallas', '2 pallas'], labelEn: '2 Pallas', labelVi: 'Tiểu hành tinh 2 Pallas', overrideAU: 2.77 },
  { id: 'psyche', aliases: ['psyche', '16 psyche'], labelEn: '16 Psyche', labelVi: 'Tiểu hành tinh 16 Psyche', overrideAU: 2.92 },
  { id: 'bennu', aliases: ['bennu', '101955 bennu'], labelEn: '101955 Bennu', labelVi: 'Tiểu hành tinh Bennu', overrideAU: 1.126 },
  { id: 'iss', aliases: ['iss', 'international space station', 'tram vu tru quoc te', 'tram khong gian'], labelEn: 'ISS', labelVi: 'Trạm Vũ Trụ Quốc Tế (ISS)', overrideAU: 1.0 },
  { id: 'jwst', aliases: ['jwst', 'james webb', 'kinh webb', 'kinh vien vong webb'], labelEn: 'James Webb (JWST)', labelVi: 'Kính Viễn Vọng James Webb (JWST)', overrideAU: 1.01 },
  { id: 'voyager1', aliases: ['voyager 1', 'voyager1'], labelEn: 'Voyager 1', labelVi: 'Tàu Voyager 1', overrideAU: 163.0 },
  { id: 'voyager2', aliases: ['voyager 2', 'voyager2'], labelEn: 'Voyager 2', labelVi: 'Tàu Voyager 2', overrideAU: 136.0 },
  { id: 'phobos', aliases: ['phobos'], labelEn: 'Phobos', labelVi: 'Phobos', overrideAU: 1.524 },
  { id: 'deimos', aliases: ['deimos'], labelEn: 'Deimos', labelVi: 'Deimos', overrideAU: 1.524 },
  { id: 'io', aliases: ['io'], labelEn: 'Io', labelVi: 'Io', overrideAU: 5.2 },
  { id: 'europa', aliases: ['europa'], labelEn: 'Europa', labelVi: 'Europa', overrideAU: 5.2 },
  { id: 'ganymede', aliases: ['ganymede'], labelEn: 'Ganymede', labelVi: 'Ganymede', overrideAU: 5.2 },
  { id: 'callisto', aliases: ['callisto'], labelEn: 'Callisto', labelVi: 'Callisto', overrideAU: 5.2 },
  { id: 'titan', aliases: ['titan'], labelEn: 'Titan', labelVi: 'Titan', overrideAU: 9.58 },
  { id: 'enceladus', aliases: ['enceladus'], labelEn: 'Enceladus', labelVi: 'Enceladus', overrideAU: 9.58 },
  { id: 'mimas', aliases: ['mimas'], labelEn: 'Mimas', labelVi: 'Mimas', overrideAU: 9.58 },
  { id: 'iapetus', aliases: ['iapetus'], labelEn: 'Iapetus', labelVi: 'Iapetus', overrideAU: 9.58 },
  { id: 'hyperion', aliases: ['hyperion'], labelEn: 'Hyperion', labelVi: 'Hyperion', overrideAU: 9.58 },
  { id: 'miranda', aliases: ['miranda'], labelEn: 'Miranda', labelVi: 'Miranda', overrideAU: 19.2 },
  { id: 'triton', aliases: ['triton'], labelEn: 'Triton', labelVi: 'Triton', overrideAU: 30.07 },
  { id: 'blackhole', aliases: ['black hole', 'gargantua', 'ho den'], labelEn: 'Gargantua', labelVi: 'Hố Đen Gargantua', overrideAU: 63241 * 26000 },
  { id: 'pulsar', aliases: ['pulsar', 'neutron star', 'sao neutron'], labelEn: 'PSR Pulsar', labelVi: 'Sao Neutron Pulsar', overrideAU: 63241 * 1200 },
];

interface LabAliasEntry {
  id: string;
  keywords: string[];
  labelEn: string;
  labelVi: string;
  subMode?: string;
}

const LAB_ALIASES: LabAliasEntry[] = [
  // Waves 52..63 new Cosmic Labs (ordered before generic bodies/surfaces)
  {
    id: 'spacecraft_interiors',
    keywords: [
      'spacecraft_interiors',
      'spacecraft interior',
      'iss cupola',
      'cupola',
      'canadarm2',
      'jwst optical',
      'jwst tma',
      'optical bench',
      'ban quang hoc',
      'khoang cupola',
      'cua so cupola',
      'khoang tau vu tru',
    ],
    labelEn: 'Spacecraft Interiors (ISS Cupola & JWST TMA)',
    labelVi: 'Khoang Tàu Vũ Trụ (ISS Cupola & Bàn Quang Học JWST)',
  },
  {
    id: 'edl_descent',
    keywords: [
      'edl_descent',
      'edl',
      'skycrane',
      'apollo pdi',
      'artemis landing',
      'lunar pdi',
      'huygens chute',
      'do bo khi quyen',
      'cau skycrane',
      'ha canh mat trang apollo',
      'tay ga tu lai',
    ],
    labelEn: 'Lunar PDI & Planetary EDL Descent',
    labelVi: 'Hạ Cánh Mặt Trăng PDI & Đổ Bộ Khí Quyển EDL',
  },
  {
    id: 'subsurface_cryo_ocean',
    keywords: [
      'subsurface_cryo_ocean',
      'cryo_ocean',
      'cryo ocean',
      'hydrobot',
      'cryobot',
      'tau lan',
      'dai duong ngam',
      'dai duong duoi bang',
      'pho khoi',
      'pho truyen qua',
      'biosignature',
      'pho sinh hoc',
    ],
    labelEn: 'Subsurface Cryo-Ocean & Biosignatures',
    labelVi: 'Tàu Lặn Đại Dương Ngầm & Phổ Sinh Học',
  },
  {
    id: 'multi_messenger',
    keywords: [
      'multi_messenger',
      'multi messenger',
      'multi-messenger',
      'da su gia',
      'eht vlbi',
      'vlbi',
      'eht',
      'icecube',
      'neutrino',
      'gw170817',
      'ngc 4993',
      'triangulation',
      'virgo',
      'kagra',
    ],
    labelEn: 'Multi-Messenger Observatory (EHT / LIGO / IceCube)',
    labelVi: 'Đài Đa Sứ Giả (EHT VLBI / LIGO / IceCube)',
  },
  {
    id: 'comet_bolide',
    keywords: [
      'comet_bolide',
      'bolide',
      'chelyabinsk',
      'cau lua',
      'philae',
      'ong bui',
      'meteoroid stream',
      'meteor outburst',
      'nhan sao choi',
      'perseids',
    ],
    labelEn: 'Comet 67P Nucleus & Bolide Airburst',
    labelVi: 'Nhân Sao Chổi 67P & Cầu Lửa Bolide',
  },
  // Waves 18..51 labs
  {
    id: 'next_gen_astrophysics',
    keywords: [
      'next_gen_astrophysics',
      'next gen',
      'next-gen',
      'vat ly thien van',
      'seti',
      'drake',
      'hawking',
      'alcubierre',
      'warp drive',
      'penrose',
      'cepheid',
      'microlensing',
      'starbow',
    ],
    labelEn: 'Next-Gen Astrophysics Suite',
    labelVi: 'Tổ Hợp Vật Lý Thiên Văn Thế Hệ Mới',
  },
  {
    id: 'exoplanet_atlas',
    keywords: [
      'exoplanet_atlas',
      'exoplanet atlas',
      'ban do ngoai hanh tinh',
      'alpha centauri',
      'j1407',
      'wasp-76',
      'wasp 76',
      'kepler-186',
      'kepler 186',
      'psr b1257',
    ],
    labelEn: '3D Exoplanet Atlas',
    labelVi: 'Bản Đồ Ngoại Hành Tinh 3D',
  },
  {
    id: 'earth_observatory',
    keywords: [
      'earth_observatory',
      'earth observatory',
      'dai quan sat trai dat',
      'mauna kea',
      'atacama',
      'svalbard',
      'axial precession',
      'tien sai truc',
    ],
    labelEn: 'Earth Observatory & Precession',
    labelVi: 'Đài Quan Sát Trái Đất & Tiến Sai',
  },
  // Waves 1..17 labs
  { id: 'eclipse', keywords: ['eclipse', 'nhat thuc', 'nguyet thuc'], labelEn: 'Eclipse Lab', labelVi: 'Phòng Nhật/Nguyệt Thực' },
  { id: 'binary_merger', keywords: ['merger', 'ligo', 'sap nhap', 'song hap dan'], labelEn: 'Binary Black Hole Merger', labelVi: 'Sáp Nhập Hố Đen LIGO' },
  { id: 'stellar_lab', keywords: ['stellar lab', 'nebula', 'tinh van', 'tien hoa sao'], labelEn: 'Stellar & Nebula Lab', labelVi: 'Phòng Tiến Hóa Sao' },
  { id: 'planetarium', keywords: ['planetarium', 'nha chieu sao', 'bau troi dem'], labelEn: 'Sky Planetarium', labelVi: 'Nhà Chiếu Sao' },
  { id: 'nbody_sandbox', keywords: ['nbody', 'n-body', 'tam the', 'three body'], labelEn: 'N-Body Sandbox', labelVi: 'Hộp Cát N-Vật Thể' },
  { id: 'mars_terraform', keywords: ['terraform', 'cai tao sao hoa'], labelEn: 'Mars Terraforming', labelVi: 'Cải Tạo Sao Hỏa' },
  { id: 'planetary_cutaway', keywords: ['cutaway', 'cau truc loi', 'mat cat'], labelEn: 'Planetary Cutaway', labelVi: 'Mặt Cắt Hành Tinh' },
  { id: 'planetary_defense', keywords: ['defense', 'dart', 'phong thu hanh tinh'], labelEn: 'Planetary Defense', labelVi: 'Phòng Thủ Hành Tinh' },
  { id: 'trappist_exoplanets', keywords: ['trappist', 'exoplanet', 'ngoai hanh tinh'], labelEn: 'TRAPPIST-1 System', labelVi: 'Hệ Ngoại Hành Tinh TRAPPIST-1' },
  { id: 'dyson_megastructure', keywords: ['dyson', 'oneill', 'sieu cau truc'], labelEn: 'Dyson Megastructure', labelVi: 'Siêu Cấu Trúc Dyson' },
  { id: 'relativity_lab', keywords: ['relativity', 'tuong doi', 'time dilation', 'gian no thoi gian'], labelEn: 'Relativity & Time Dilation', labelVi: 'Phòng Thuyết Tương Đối' },
  { id: 'kessler_leo', keywords: ['kessler', 'rac vu tru', 'low earth orbit'], labelEn: 'Kessler Debris Cascade', labelVi: 'Hiệu Ứng Kessler LEO' },
  { id: 'magnetar_frb', keywords: ['magnetar', 'frb', 'sao tu'], labelEn: 'Magnetar & FRB', labelVi: 'Sao Từ Magnetar & FRB' },
  { id: 'lagrange_trojans', keywords: ['lagrange', 'trojan', 'l4', 'l5'], labelEn: 'Lagrange & Trojans', labelVi: 'Điểm Lagrange & Trojan' },
  { id: 'kirkwood_yarkovsky', keywords: ['kirkwood', 'yarkovsky'], labelEn: 'Kirkwood & Yarkovsky', labelVi: 'Khe Kirkwood & Yarkovsky' },
  { id: 'heliosphere_voyager', keywords: ['heliosphere', 'nhat quyen', 'heliopause'], labelEn: 'Heliosphere & Voyager', labelVi: 'Nhật Quyển & Voyager' },
  { id: 'kilonova_rprocess', keywords: ['kilonova', 'r-process'], labelEn: 'Kilonova r-Process', labelVi: 'Vụ Nổ Kilonova' },
  { id: 'quasar_agn_jet', keywords: ['quasar', 'agn', 'chuan tinh'], labelEn: 'Quasar & AGN Jet', labelVi: 'Chuẩn Tinh Quasar' },
  { id: 'roche_tidal_rings', keywords: ['roche', 'gioi han roche'], labelEn: 'Roche Limit & Rings', labelVi: 'Giới Hạn Roche' },
  { id: 'dark_matter_halo', keywords: ['dark matter', 'vat chat toi'], labelEn: 'Dark Matter Halo', labelVi: 'Quầng Vật Chất Tối' },
  { id: 'laniakea_cosmic_web', keywords: ['laniakea', 'cosmic web', 'cmb', 'mang luoi vu tru'], labelEn: 'Laniakea & CMB', labelVi: 'Siêu Đám Laniakea & CMB' },
  { id: 'stellar_parallax_3d', keywords: ['parallax', 'thi sai'], labelEn: '3D Stellar Parallax', labelVi: 'Thị Sai Sao 3D' },
];

const SURFACE_ALIASES: Array<{ id: string; keywords: string[]; labelEn: string; labelVi: string }> = [
  { id: 'mars', keywords: ['mars', 'sao hoa'], labelEn: 'Mars Jezero Surface', labelVi: 'Bề Mặt Sao Hỏa' },
  { id: 'moon', keywords: ['moon', 'mat trang'], labelEn: 'Moon Apollo Surface', labelVi: 'Bề Mặt Mặt Trăng' },
  { id: 'europa', keywords: ['europa'], labelEn: 'Europa Ice Surface', labelVi: 'Bề Mặt Băng Europa' },
  { id: 'titan', keywords: ['titan'], labelEn: 'Titan Methane Surface', labelVi: 'Bề Mặt Titan' },
  { id: 'venus', keywords: ['venus', 'sao kim'], labelEn: 'Venus Maxwell Montes', labelVi: 'Bề Mặt Sao Kim' },
  { id: 'io', keywords: ['io'], labelEn: 'Io Volcanic Surface', labelVi: 'Bề Mặt Núi Lửa Io' },
  { id: 'enceladus', keywords: ['enceladus'], labelEn: 'Enceladus Geyser Surface', labelVi: 'Bề Mặt Enceladus' },
  { id: 'pluto', keywords: ['pluto', 'diem vuong'], labelEn: 'Pluto Sputnik Surface', labelVi: 'Bề Mặt Sao Diêm Vương' },
  { id: 'mercury', keywords: ['mercury', 'sao thuy'], labelEn: 'Mercury Caloris Basin', labelVi: 'Bề Mặt Sao Thủy' },
  { id: 'triton', keywords: ['triton'], labelEn: 'Triton Nitrogen Geysers', labelVi: 'Bề Mặt Triton' },
];

const GAME_ALIASES: Array<{ id: string; keywords: string[]; labelEn: string; labelVi: string }> = [
  { id: 'astro_survivor', keywords: ['astro survivor', 'survivor', 'chien binh sinh ton'], labelEn: 'Astro Survivor', labelVi: 'Chiến Binh Sinh Tồn' },
  { id: 'jetpack_odyssey', keywords: ['jetpack', 'odyssey'], labelEn: 'Jetpack Odyssey', labelVi: 'Phi Hành Gia Jetpack' },
  { id: 'mech_arena', keywords: ['mech arena', 'mech', 'robot'], labelEn: 'Mech Arena', labelVi: 'Đấu Trường Mech' },
  { id: 'exo_miner', keywords: ['exo miner', 'khai khoang'], labelEn: 'Exo Miner', labelVi: 'Thợ Mỏ Ngoại Hành Tinh' },
  { id: 'zero_g_rescue', keywords: ['zero g rescue', 'cuu ho khong trong luc'], labelEn: 'Zero-G Rescue', labelVi: 'Cứu Hộ Không Trọng Lực' },
  { id: 'starlight_sanctuary', keywords: ['starlight sanctuary', 'sanctuary', 'starlight', 'thien vien'], labelEn: 'Starlight Sanctuary', labelVi: 'Thiền Viện Ánh Sao' },
  { id: 'cosmic_bastion', keywords: ['cosmic bastion', 'bastion', 'tower defense', 'phao dai vu tru'], labelEn: 'Cosmic Bastion', labelVi: 'Pháo Đài Vũ Trụ' },
  { id: 'starship_fleet', keywords: ['starship fleet', 'starship', 'ham doi'], labelEn: 'Starship Fleet', labelVi: 'Hạm Đội Chiến Hạm' },
  { id: 'orbital_racing', keywords: ['orbital racing', 'dua phi thuyen'], labelEn: 'Orbital Racing', labelVi: 'Đua Phi Thuyền Quỹ Đạo' },
  { id: 'mars_colony', keywords: ['mars colony', 'thuoc dia sao hoa', 'xay can cu'], labelEn: 'Mars Colony', labelVi: 'Thuộc Địa Sao Hỏa' },
];

function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(norm: string, kw: string): boolean {
  const clean = kw.trim();
  if (!clean) return false;
  if (clean.length <= 4 || /^[a-z0-9_-]+$/.test(clean)) {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegex(clean)}([^a-z0-9]|$)`);
    return re.test(norm);
  }
  const re = new RegExp(`(^|[^a-z0-9])${escapeRegex(clean)}`);
  return re.test(norm);
}

function findMentionedBodies(norm: string): BodyAliasEntry[] {
  const matches: Array<{ idx: number; entry: BodyAliasEntry }> = [];
  for (const entry of BODY_ALIASES) {
    let bestIdx = Number.POSITIVE_INFINITY;
    for (const alias of entry.aliases) {
      const re = new RegExp(`(^|[^a-z0-9])${escapeRegex(alias)}([^a-z0-9]|$)`);
      const m = re.exec(norm);
      if (m && m.index < bestIdx) {
        bestIdx = m.index;
      }
    }
    if (Number.isFinite(bestIdx)) {
      matches.push({ idx: bestIdx, entry });
    }
  }
  matches.sort((a, b) => a.idx - b.idx);
  return matches.map((m) => m.entry);
}

function formatDurationHuman(seconds: number, isVi: boolean): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '∞';
  if (seconds < 60) return `${seconds.toFixed(1)} ${isVi ? 'giây' : 'sec'}`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} ${isVi ? 'phút' : 'min'}`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(2)} ${isVi ? 'giờ' : 'hours'}`;
  const days = seconds / 86400;
  if (days < 365.25) return `${days.toFixed(1)} ${isVi ? 'ngày' : 'days'}`;
  return `${(days / 365.25).toFixed(2)} ${isVi ? 'năm' : 'years'}`;
}

export function computeBodyEscapeVelocityKmS(bodyId: string): number {
  const body = CELESTIAL_BODIES[bodyId];
  if (!body || body.diameterKm <= 0 || body.gravityMs2 <= 0) return 0;
  const radiusM = (body.diameterKm * 1000) / 2;
  return +(Math.sqrt(2 * body.gravityMs2 * radiusM) / 1000).toFixed(2);
}

export function computeBodyEquilibriumTempK(bodyId: string, overrideAU?: number): number {
  const body = CELESTIAL_BODIES[bodyId];
  const distAU = Math.max(0.05, overrideAU ?? body?.orbitalDistanceAU ?? 1.0);
  const albedo = BOND_ALBEDOS[bodyId] ?? 0.3;
  return +(278.5 * Math.pow(1 - albedo, 0.25) / Math.sqrt(distAU)).toFixed(1);
}

export class AstroCopilot {
  private static instance: AstroCopilot;
  private recognition: BrowserSpeechRecognition | null = null;
  private synth: SpeechSynthesis | null = null;
  private isListening = false;
  public isSpeaking = false;
  private commandListener: CommandCallback | null = null;

  public honesty = 95;
  public humor = 75;

  private constructor() {
    if (typeof window !== 'undefined') {
      const win = window as unknown as IWindowWithSpeech;
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec) {
        this.recognition = new SpeechRec();
        this.recognition.continuous = false;
        this.recognition.interimResults = false;
        this.recognition.lang = useI18nStore.getState().language === 'vi' ? 'vi-VN' : 'en-US';

        this.recognition.onresult = (event: SpeechRecognitionEvent) => {
          const text = event.results[0][0].transcript;
          this.processVoiceInput(text);
        };

        this.recognition.onend = () => {
          this.isListening = false;
        };

        this.recognition.onerror = () => {
          this.isListening = false;
        };
      }

      this.synth = window.speechSynthesis || null;
    }
  }

  public static getInstance(): AstroCopilot {
    if (!AstroCopilot.instance) {
      AstroCopilot.instance = new AstroCopilot();
    }
    return AstroCopilot.instance;
  }

  public setCommandListener(listener: CommandCallback): void {
    this.commandListener = listener;
  }

  public startListening(): boolean {
    if (!this.recognition) return false;
    try {
      this.recognition.lang = useI18nStore.getState().language === 'vi' ? 'vi-VN' : 'en-US';
      this.recognition.start();
      this.isListening = true;
      return true;
    } catch {
      return false;
    }
  }

  public stopListening(): void {
    if (!this.recognition) return;
    try {
      this.recognition.stop();
      this.isListening = false;
    } catch {
      // Ignored
    }
  }

  public toggleListening(): boolean {
    if (this.isListening) {
      this.stopListening();
      return false;
    }
    return this.startListening();
  }

  public speak(text: string): void {
    if (!this.synth) return;
    try {
      this.synth.cancel();

      const isVi = useI18nStore.getState().language === 'vi';
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = isVi ? 1.0 : 0.95;
      utterance.pitch = 0.82;
      utterance.lang = isVi ? 'vi-VN' : 'en-US';

      const voices = this.synth.getVoices();
      if (isVi) {
        const viVoice = voices.find((v) => v.lang.includes('vi') || v.name.toLowerCase().includes('viet'));
        if (viVoice) utterance.voice = viVoice;
      } else {
        const tarsVoice = voices.find(
          (v) => v.name.toLowerCase().includes('david') || v.name.toLowerCase().includes('daniel') || v.lang === 'en-US'
        );
        if (tarsVoice) utterance.voice = tarsVoice;
      }

      utterance.onstart = () => {
        this.isSpeaking = true;
      };
      utterance.onend = () => {
        this.isSpeaking = false;
      };
      this.synth.speak(utterance);
    } catch {
      this.isSpeaking = false;
    }
  }

  /**
   * Offline bilingual VI/EN NLP physics evaluator & command router.
   */
  public evaluateInput(
    input: string,
    options: { speak?: boolean; language?: 'vi' | 'en'; dispatch?: boolean } = {}
  ): CopilotChatResponse {
    const raw = input.trim();
    const norm = stripVietnameseDiacritics(raw);
    const detectedVi =
      /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(raw) ||
      /\b(sao|hanh tinh|bao lau|nang|can nang|so sanh|mo|bay toi|ha canh|toc do|anh sang|tro giup|van toc thoat|nhiet do|giai thich|khoang|dai quan sat)\b/.test(
        norm
      );
    const isVi = (options.language ?? (detectedVi ? 'vi' : useI18nStore.getState().language)) === 'vi';
    const shouldSpeak = options.speak ?? false;
    const shouldDispatch = options.dispatch ?? true;

    const finalize = (res: CopilotChatResponse): CopilotChatResponse => {
      if (res.action && shouldDispatch) {
        this.dispatch(res.action);
      }
      if (shouldSpeak) {
        this.speak(res.reply);
      }
      return res;
    };

    if (!raw) {
      return finalize({
        intent: 'chat',
        reply: isVi
          ? 'Trực ban TARS sẵn sàng. Chỉ huy có thể hỏi thời gian bay, trọng lượng, vận tốc thoát, so sánh hành tinh hoặc mở Lab/Surface/Game.'
          : 'TARS standing by. Ask travel time, planet weight, escape velocity, Strehl/Bolide/DMS physics, or launch any Cosmic Lab/Surface/Game.',
      });
    }

    const bodies = findMentionedBodies(norm);
    const isCompareQuery = /\b(compare|comparison|vs|versus|so sanh|doi chieu)\b/.test(norm);
    const isLaunchVerb = /\b(open|launch|start|enter|go to|fly to|mo|khoi dong|vao|bat|chay)\b/.test(norm);
    const isPhysicsCue =
      /\b(explain|what is|why|how|calculate|compute|formula|yield|strehl|escape velocity|equilibrium|spectrum|ratio|giai thich|tai sao|nhu the nao|cong thuc|tinh|van toc thoat|nhiet do can bang|nang luong|ty so|la gi|bao nhieu)\b/.test(
        norm
      ) || raw.includes('?');

    // 1. Travel time physics query
    const isTravelQuery =
      /\b(travel|how long|flight time|trip|eta|speed|toc do|bao lau|thoi gian bay|bay toi.*voi|mat bao lau)\b/.test(norm) ||
      /\b\d+(?:\.\d+)?\s*(c|km\/s|kms|km\/h|kmh|mph)\b/.test(norm);
    const isBolideContext = /\b(bolide|chelyabinsk|airburst|cau lua|asteroid entry)\b/.test(norm);

    if (isTravelQuery && !isBolideContext && bodies.length >= 1) {
      const origin = bodies.length >= 2 ? bodies[0] : BODY_ALIASES.find((b) => b.id === 'earth')!;
      const dest = bodies.length >= 2 ? bodies[1] : bodies[0];
      const auOrigin = origin.overrideAU ?? CELESTIAL_BODIES[origin.id]?.orbitalDistanceAU ?? 1.0;
      const auDest = dest.overrideAU ?? CELESTIAL_BODIES[dest.id]?.orbitalDistanceAU ?? 1.524;
      const deltaAU = origin.id === dest.id ? auDest : Math.max(0.00257, Math.abs(auDest - auOrigin));
      const distanceKm = deltaAU * AU_KM;

      let speedKmS = 20;
      let speedLabel = '20 km/s';
      const cMatch = /(\d+(?:\.\d+)?)\s*c\b/.exec(norm);
      const kmsMatch = /(\d+(?:\.\d+)?)\s*(?:km\/s|kms)\b/.exec(norm);
      const kmhMatch = /(\d+(?:\.\d+)?)\s*(?:km\/h|kmh)\b/.exec(norm);
      const mphMatch = /(\d+(?:\.\d+)?)\s*mph\b/.exec(norm);

      if (cMatch) {
        const frac = Math.max(1e-6, parseFloat(cMatch[1]));
        speedKmS = frac * SPEED_OF_LIGHT_KM_S;
        speedLabel = `${frac}c`;
      } else if (/\b(light speed|speed of light|toc do anh sang)\b/.test(norm)) {
        speedKmS = SPEED_OF_LIGHT_KM_S;
        speedLabel = '1c';
      } else if (kmsMatch) {
        speedKmS = Math.max(0.01, parseFloat(kmsMatch[1]));
        speedLabel = `${speedKmS} km/s`;
      } else if (kmhMatch) {
        const kmh = Math.max(1, parseFloat(kmhMatch[1]));
        speedKmS = kmh / 3600;
        speedLabel = `${kmh.toLocaleString()} km/h`;
      } else if (mphMatch) {
        const mph = Math.max(1, parseFloat(mphMatch[1]));
        speedKmS = (mph * 1.60934) / 3600;
        speedLabel = `${mph.toLocaleString()} mph`;
      }

      const travelSec = distanceKm / speedKmS;
      const durText = formatDurationHuman(travelSec, isVi);
      const destLabel = isVi ? dest.labelVi : dest.labelEn;
      const origLabel = isVi ? origin.labelVi : origin.labelEn;
      const quip =
        this.humor >= 65
          ? isVi
            ? ' Đừng quên mang theo bình giữ nhiệt.'
            : ' Pack extra snacks.'
          : '';

      return finalize({
        intent: 'travel_time',
        reply: isVi
          ? `Khoảng cách trung bình ${origLabel} → ${destLabel} là ${deltaAU.toFixed(3)} AU (${Math.round(distanceKm).toLocaleString()} km). Ở vận tốc ${speedLabel}, thời gian bay là ${durText}.${quip}`
          : `Mean separation ${origLabel} → ${destLabel} is ${deltaAU.toFixed(3)} AU (${Math.round(distanceKm).toLocaleString()} km). At ${speedLabel}, transit time is ${durText}.${quip}`,
        guidance: { type: 'focus_body', targetId: dest.id },
        data: {
          originId: origin.id,
          destinationId: dest.id,
          distanceAU: +deltaAU.toFixed(4),
          speedKmS: +speedKmS.toFixed(3),
          travelSeconds: +travelSec.toFixed(2),
        },
      });
    }

    // 2. Compare any two bodies (including gravity, escape velocity, equilibrium temperature)
    if (isCompareQuery && bodies.length >= 2) {
      const a = bodies[0];
      const b = bodies[1];
      const dataA = CELESTIAL_BODIES[a.id];
      const dataB = CELESTIAL_BODIES[b.id];
      if (dataA && dataB) {
        const diamRatio = +(dataA.diameterKm / Math.max(0.01, dataB.diameterKm)).toFixed(2);
        const gravRatio = +(dataA.gravityMs2 / Math.max(0.0001, dataB.gravityMs2)).toFixed(2);
        const escA = computeBodyEscapeVelocityKmS(a.id);
        const escB = computeBodyEscapeVelocityKmS(b.id);
        const tEqA = computeBodyEquilibriumTempK(a.id, a.overrideAU);
        const tEqB = computeBodyEquilibriumTempK(b.id, b.overrideAU);
        const nameA = isVi ? a.labelVi : a.labelEn;
        const nameB = isVi ? b.labelVi : b.labelEn;
        return finalize({
          intent: 'compare',
          action: { type: 'COMPARE', payload: `${a.id},${b.id}` },
          guidance: { type: 'compare', targetId: a.id },
          reply: isVi
            ? `So sánh ${nameA} vs ${nameB}: Đường kính ${dataA.diameterKm.toLocaleString()} km vs ${dataB.diameterKm.toLocaleString()} km (${diamRatio}x); Trọng lực ${dataA.gravityMs2} vs ${dataB.gravityMs2} m/s² (${gravRatio}x); Vận tốc thoát ${escA} vs ${escB} km/s; Nhiệt độ cân bằng ${tEqA} K vs ${tEqB} K (TB ${dataA.meanTemperatureC}°C vs ${dataB.meanTemperatureC}°C).`
            : `Comparing ${nameA} vs ${nameB}: Diameter ${dataA.diameterKm.toLocaleString()} vs ${dataB.diameterKm.toLocaleString()} km (${diamRatio}x); Gravity ${dataA.gravityMs2} vs ${dataB.gravityMs2} m/s² (${gravRatio}x); Escape velocity ${escA} vs ${escB} km/s; Equilibrium temp ${tEqA} K vs ${tEqB} K (Mean ${dataA.meanTemperatureC}°C vs ${dataB.meanTemperatureC}°C).`,
          data: {
            bodyA: a.id,
            bodyB: b.id,
            diameterRatio: diamRatio,
            gravityRatio: gravRatio,
            escapeVelAKmS: escA,
            escapeVelBKmS: escB,
            equilibriumTempAK: tEqA,
            equilibriumTempBK: tEqB,
          },
        });
      }
    }

    // 3. Escape velocity or Equilibrium temperature physics QA for a body
    const isEscapeQuery = /\b(escape velocity|escape speed|van toc thoat|toc do thoat|v_esc)\b/.test(norm);
    if (isEscapeQuery && bodies.length >= 1) {
      const target = bodies[0];
      const vEsc = computeBodyEscapeVelocityKmS(target.id);
      const body = CELESTIAL_BODIES[target.id];
      const name = isVi ? target.labelVi : target.labelEn;
      return finalize({
        intent: 'explain_physics',
        guidance: { type: 'explain_physics', topic: 'escape_velocity', targetId: target.id },
        reply: isVi
          ? `Vận tốc thoát bề mặt của ${name} là v_esc = √(2gR) = ${vEsc} km/s (với g = ${body?.gravityMs2 ?? 0} m/s², đường kính ${(body?.diameterKm ?? 0).toLocaleString()} km).`
          : `Surface escape velocity of ${name} is v_esc = √(2gR) = ${vEsc} km/s (g = ${body?.gravityMs2 ?? 0} m/s², diameter ${(body?.diameterKm ?? 0).toLocaleString()} km).`,
        data: {
          bodyId: target.id,
          escapeVelocityKmS: vEsc,
          gravityMs2: body?.gravityMs2 ?? 0,
        },
      });
    }

    const isEquilibriumTempQuery = /\b(equilibrium temp|equilibrium temperature|nhiet do can bang|blackbody temp)\b/.test(norm);
    if (isEquilibriumTempQuery && bodies.length >= 1) {
      const target = bodies[0];
      const tEqK = computeBodyEquilibriumTempK(target.id, target.overrideAU);
      const tEqC = +(tEqK - 273.15).toFixed(1);
      const au = target.overrideAU ?? CELESTIAL_BODIES[target.id]?.orbitalDistanceAU ?? 1.0;
      const name = isVi ? target.labelVi : target.labelEn;
      return finalize({
        intent: 'explain_physics',
        guidance: { type: 'explain_physics', topic: 'equilibrium_temperature', targetId: target.id },
        reply: isVi
          ? `Nhiệt độ cân bằng bức xạ của ${name} ở khoảng cách ${au} AU là T_eq = 278.5·(1−A)^(1/4)/√a ≈ ${tEqK} K (${tEqC}°C).`
          : `Radiative equilibrium temperature of ${name} at ${au} AU is T_eq = 278.5·(1−A)^(1/4)/√a ≈ ${tEqK} K (${tEqC}°C).`,
        data: {
          bodyId: target.id,
          equilibriumTempK: tEqK,
          equilibriumTempC: tEqC,
          orbitalDistanceAU: au,
        },
      });
    }

    // 4. Weight on any world
    const isWeightQuery = /\b(weight|weigh|gravity|mass|heavy|can nang|nang bao nhieu|trong luc|trong luong)\b/.test(norm);
    if (isWeightQuery && !isCompareQuery && bodies.length >= 1) {
      const world = bodies[0];
      const body = CELESTIAL_BODIES[world.id];
      const kgMatch = /(\d+(?:\.\d+)?)\s*(?:kg|kilogram|kilograms|can)\b/.exec(norm);
      const massKg = kgMatch ? Math.max(0.1, parseFloat(kgMatch[1])) : 70;
      const g = body?.gravityMs2 ?? EARTH_GRAVITY_MS2;
      const eqKg = +(massKg * (g / EARTH_GRAVITY_MS2)).toFixed(2);
      const newtons = +(massKg * g).toFixed(1);
      const worldName = isVi ? world.labelVi : world.labelEn;
      const crushNote =
        g > 20 && this.honesty >= 80
          ? isVi
            ? ' Độ trung thực: xương sống của bạn sẽ phản đối kịch liệt.'
            : ' Honesty setting note: your knees will strongly object.'
          : '';

      return finalize({
        intent: 'weight',
        guidance: { type: 'focus_body', targetId: world.id },
        reply: isVi
          ? `Với khối lượng ${massKg} kg trên ${worldName} (g = ${g} m/s²), bạn sẽ nặng tương đương ${eqKg} kg Trái Đất (${newtons} N).${crushNote}`
          : `A ${massKg} kg mass on ${worldName} (g = ${g} m/s²) weighs ${eqKg} kgf (${newtons} N).${crushNote}`,
        data: {
          bodyId: world.id,
          massKg,
          gravityMs2: g,
          equivalentEarthKg: eqKg,
          newtons,
        },
      });
    }

    // 5. Wave 52..63 Deterministic Astrophysics Q&A (Strehl, Chelyabinsk Bolide, DMS Spectrum, EHT/GW/IceCube, EDL)
    if (isPhysicsCue || isBolideContext) {
      if (/\b(strehl|marechal|wavefront|sai so song|wfe|mirror phasing)\b/.test(norm)) {
        const nmMatch = /(\d+(?:\.\d+)?)\s*nm\b/.exec(norm);
        const rmsNm = nmMatch ? Math.max(1, parseFloat(nmMatch[1])) : 500;
        const lambdaNm = 2000; // NIRCam 2.0 um reference
        const phiRad = (2 * Math.PI * rmsNm) / lambdaNm;
        const strehl2um = +Math.exp(-(phiRad * phiRad)).toFixed(3);
        const miriLambdaNm = 7700;
        const phiMiri = (2 * Math.PI * rmsNm) / miriLambdaNm;
        const strehlMiri = +Math.exp(-(phiMiri * phiMiri)).toFixed(3);
        return finalize({
          intent: 'explain_physics',
          guidance: { type: 'explain_physics', topic: 'jwst_strehl', labId: 'spacecraft_interiors' },
          reply: isVi
            ? `Theo xấp xỉ Maréchal S ≈ exp(-(2πσ/λ)²), với sai số mặt sóng σ = ${rmsNm} nm trên 18 gương lục giác JWST TMA: Strehl tại NIRCam 2,0 µm đạt ${strehl2um} (ngưỡng nhiễu xạ ≥ 0,80), và tại MIRI 7,7 µm (làm lạnh 6,7 K sau tấm chắn Kapton 383→40 K) đạt ${strehlMiri}.`
            : `By Maréchal's approximation S ≈ exp(-(2πσ/λ)²), an RMS wavefront error σ = ${rmsNm} nm across JWST's 18 TMA hex segments yields Strehl = ${strehl2um} at NIRCam 2.0 µm (diffraction limit ≥ 0.80) and ${strehlMiri} at MIRI 7.7 µm (cryocooled to 6.7 K behind the 383→40 K Kapton sunshield).`,
          data: { rmsNm, strehl2um, strehlMiri, miriTempK: 6.7 },
        });
      }

      if (/\b(chelyabinsk|airburst|no tren khong|bolide)\b/.test(norm) && !isLaunchVerb) {
        const dMatch = /(\d+(?:\.\d+)?)\s*m\b/.exec(norm);
        const vMatch = /(\d+(?:\.\d+)?)\s*(?:km\/s|kms)\b/.exec(norm);
        const diameterM = dMatch ? Math.max(1, parseFloat(dMatch[1])) : 20;
        const velocityKmS = vMatch ? Math.max(5, parseFloat(vMatch[1])) : 19;
        const radiusM = diameterM / 2;
        const massKg = 3300 * (4 / 3) * Math.PI * radiusM * radiusM * radiusM;
        const vMs = velocityKmS * 1000;
        const energyJ = 0.5 * massKg * vMs * vMs;
        const yieldKt = +(energyJ / 4.184e12).toFixed(1);
        const burstAltitudeKm = 29.7;
        return finalize({
          intent: 'explain_physics',
          guidance: { type: 'explain_physics', topic: 'bolide_airburst', labId: 'comet_bolide' },
          reply: isVi
            ? `Cầu lửa Bolide dạng đá (ρ ≈ 3.300 kg/m³) đường kính ${diameterM} m lao vào khí quyển ở ${velocityKmS} km/s mang động năng ≈ ${yieldKt} kiloton TNT, đạt đỉnh vỡ bùng nổ quanh độ cao ${burstAltitudeKm} km (áp suất động vượt bền kéo) và phát sóng xung kích hạ âm truyền ở ~0,343 km/s.`
            : `A stony chondrite bolide (ρ ≈ 3,300 kg/m³) of diameter ${diameterM} m entering at ${velocityKmS} km/s carries kinetic energy ≈ ${yieldKt} kt TNT, peaking in atmospheric airburst around ${burstAltitudeKm} km altitude with infrasound shockwaves propagating at ~0.343 km/s.`,
          data: { diameterM, velocityKmS, yieldKt, burstAltitudeKm },
        });
      }

      if (/\b(dms|dimethyl sulfide|glycine|75 amu|transmission spectrum|pho truyen qua|pho khoi|biosignature)\b/.test(norm) && !isLaunchVerb) {
        return finalize({
          intent: 'explain_physics',
          guidance: { type: 'explain_physics', topic: 'dms_biosignature', labId: 'subsurface_cryo_ocean' },
          reply: isVi
            ? `Trong phổ truyền qua JWST (0,6–12 µm) của K2-18b và mẫu thủy nhiệt Enceladus/Europa: DMS (C₂H₆S) có vạch hấp thụ đặc trưng tại 3,4 µm và 6,9 µm đi kèm H₂O (1,4; 1,9; 2,7; 6,3 µm), CH₄ (1,66; 2,3; 3,32 µm) và CO₂ (2,0; 4,3 µm); còn phổ khối ghi nhận đỉnh Glycine tại 75 amu và Alanine tại 89 amu quanh miệng phun 350°C.`
            : `In JWST transmission spectroscopy (0.6–12 µm) for Hycean world K2-18b and hydrothermal cryo-ocean sampling: DMS (C₂H₆S) absorbs near 3.4 µm and 6.9 µm alongside H₂O (1.4, 1.9, 2.7, 6.3 µm), CH₄ (1.66, 2.3, 3.32 µm), and CO₂ (2.0, 4.3 µm), while mass spectrometry resolves Glycine at 75 amu near 350°C vents.`,
          data: { dmsBand1Um: 3.4, dmsBand2Um: 6.9, glycineAmu: 75, ventTempC: 350 },
        });
      }

      if (/\b(vlbi|baseline|duong co so|evpa|gw170817|ngc 4993|icecube|5160|5\.160|cherenkov)\b/.test(norm) && !isLaunchVerb) {
        return finalize({
          intent: 'explain_physics',
          guidance: { type: 'explain_physics', topic: 'multi_messenger', labId: 'multi_messenger' },
          reply: isVi
            ? `Giao thoa kế EHT VLBI ở bước sóng 1,3 mm (230 GHz) trên mạng 9 trạm đạt độ phân giải góc θ ≈ λ/B ≈ 20 µas bằng khử nhiễu CLEAN & phân cực EVPA; LIGO–Virgo–KAGRA tam giác đạc sóng hấp dẫn GW170817 tới thiên hà NGC 4993; còn IceCube dùng 5.160 cảm biến quang DOM dưới băng Nam Cực bắt neutrino TeV–PeV qua bức xạ Cherenkov.`
            : `EHT VLBI at 1.3 mm (230 GHz) across 9 stations reaches θ ≈ λ/B ≈ 20 µas resolution with CLEAN deconvolution and EVPA polarization; LIGO–Virgo–KAGRA triangulates GW170817 to NGC 4993; and IceCube's 5,160 Antarctic DOM sensors detect TeV–PeV neutrinos via Cherenkov light.`,
          data: { angularResUas: 20, ehtStations: 9, icecubeDoms: 5160 },
        });
      }

      if (/\b(skycrane|trn|pdi|huygens|edl)\b/.test(norm) && !isLaunchVerb) {
        return finalize({
          intent: 'explain_physics',
          guidance: { type: 'explain_physics', topic: 'edl_physics', labId: 'edl_descent' },
          reply: isVi
            ? `Đổ bộ Sao Hỏa EDL đi từ 125 km ở Mach 25 qua dù siêu thanh, radar địa hình TRN và cẩu bay Skycrane (an toàn khi v_z ≤ 1,2 m/s tại độ cao dây ≤ 1,0 m); hạ cánh Mặt Trăng PDI yêu cầu v_z ≤ 2,0 m/s và v_h ≤ 1,0 m/s; còn Huygens trên Titan dùng dù 3 tầng đạt v_z ≤ 5,5 m/s.`
            : `Mars EDL transitions from 125 km at Mach 25 through supersonic parachute, TRN hazard avoidance, and Skycrane hover (safe touchdown v_z ≤ 1.2 m/s at tether height ≤ 1.0 m); Lunar PDI requires v_z ≤ 2.0 m/s and v_h ≤ 1.0 m/s; Titan Huygens uses a 3-stage chute (safe v_z ≤ 5.5 m/s).`,
          data: { marsSafeVzMs: 1.2, lunarSafeVzMs: 2.0, titanSafeVzMs: 5.5 },
        });
      }
    }

    // 6. Launch Space Game
    const isGameVerb = /\b(game|play|launch|open|start|choi|mo|khoi dong)\b/.test(norm);
    for (const game of GAME_ALIASES) {
      if (game.keywords.some((kw) => matchesKeyword(norm, kw))) {
        return finalize({
          intent: 'launch_game',
          action: { type: 'LAUNCH_GAME', payload: game.id },
          reply: isVi
            ? `Đang khởi chạy trò chơi ${game.labelVi}. Chúc chỉ huy hoàn thành nhiệm vụ!`
            : `Launching ${game.labelEn}. Good hunting, Commander.`,
        });
      }
    }

    // 7. Launch Cosmic Lab (check lab keywords before surface if explicit lab terms appear)
    for (const lab of LAB_ALIASES) {
      if (lab.keywords.some((kw) => matchesKeyword(norm, kw))) {
        return finalize({
          intent: 'launch_lab',
          action: { type: 'LAUNCH_LAB', payload: lab.id },
          guidance: {
            type: 'open_lab',
            labId: lab.id,
            ...(lab.subMode ? { subMode: lab.subMode } : {}),
          },
          reply: isVi
            ? `Đang mở phòng thí nghiệm vật lý thiên văn: ${lab.labelVi}.`
            : `Opening astrophysics laboratory: ${lab.labelEn}.`,
          data: {
            labId: lab.id,
            ...(lab.subMode ? { subMode: lab.subMode } : {}),
          },
        });
      }
    }

    // 8. Solar Observatory & Slingshot special routing
    if (/\b(solar observatory|dai quan sat mat troi|heliophysics|solar storm|bao mat troi)\b/.test(norm)) {
      return finalize({
        intent: 'navigate',
        action: { type: 'NAVIGATE', payload: 'sun' },
        guidance: { type: 'focus_body', targetId: 'sun', topic: 'solar_observatory' },
        reply: isVi
          ? 'Đang mở Đài Quan Sát Mặt Trời & Vật Lý Nhật Quyển quanh Mặt Trời.'
          : 'Focusing the Sun and opening the Solar Observatory & Heliophysics controls.',
        data: { observatory: 'solar_observatory', targetId: 'sun' },
      });
    }
    if (/\b(slingshot|gravity assist|ho tro hap dan|oberth)\b/.test(norm)) {
      return finalize({
        intent: 'navigate',
        action: { type: 'NAVIGATE', payload: 'jupiter' },
        guidance: { type: 'focus_body', targetId: 'jupiter', topic: 'slingshot' },
        reply: isVi
          ? 'Đang định tuyến tới Sao Mộc để mô phỏng Hỗ Trợ Hấp Dẫn Slingshot (Voyager / Cassini / JUICE).'
          : 'Focusing Jupiter for Gravity-Assist Slingshot & Oberth trajectory planning.',
        data: { feature: 'slingshot', targetId: 'jupiter' },
      });
    }

    // 9. Launch Surface Landing (all 10 surfaces)
    const isSurfaceVerb = /\b(land|landing|surface|rover|ha canh|be mat|tham hiem)\b/.test(norm);
    if (isSurfaceVerb) {
      for (const surf of SURFACE_ALIASES) {
        if (surf.keywords.some((kw) => matchesKeyword(norm, kw))) {
          return finalize({
            intent: 'launch_surface',
            action: { type: 'LAUNCH_SURFACE', payload: surf.id },
            guidance: { type: 'enter_surface', surfaceId: surf.id },
            reply: isVi
              ? `Kích hoạt quy trình hạ cánh xuống ${surf.labelVi}. Kiểm tra lực đẩy hãm tốc!`
              : `Initiating descent to ${surf.labelEn}. Retro-thrusters armed.`,
            data: { surfaceId: surf.id },
          });
        }
      }
    }

    // 10. Almanac / Passport / Quiz / WebXR / Night Vision
    if (/\b(almanac|lich thien van|2020|2050|2065|2061|apophis|conjunction|opposition)\b/.test(norm)) {
      return finalize({
        intent: 'almanac',
        action: { type: 'OPEN_PASSPORT', payload: 'almanac' },
        reply: isVi ? 'Đang mở Lịch Thiên Văn Ngoại Tuyến 2020–2065.' : 'Opening 2020–2065 Offline Astronomical Almanac.',
      });
    }
    if (/\b(passport|quiz|badges|ho chieu|cau do|huy hieu)\b/.test(norm)) {
      const tab = /\b(quiz|cau do)\b/.test(norm) ? 'quiz' : 'passport';
      return finalize({
        intent: 'passport',
        action: { type: 'OPEN_PASSPORT', payload: tab },
        reply: isVi ? 'Đang mở Hộ Chiếu Khám Phá, Huy Hiệu & Câu Đố 3D.' : 'Opening Cosmic Explorer Passport, Badges & 3D Astro Quiz.',
      });
    }
    if (/\b(webxr|vr|ar|spatial|kinh thuc te)\b/.test(norm)) {
      return finalize({
        intent: 'webxr',
        action: { type: 'OPEN_WEBXR' },
        reply: isVi ? 'Đang mở bảng điều khiển Không Gian WebXR VR/AR.' : 'Opening WebXR Spatial VR/AR panel.',
      });
    }
    if (/\b(night vision|red mode|che do dem|kinh do)\b/.test(norm)) {
      return finalize({
        intent: 'night_vision',
        action: { type: 'TOGGLE_NIGHT_VISION' },
        reply: isVi ? 'Đang chuyển đổi chế độ Bảo Vệ Thị Lực Đỏ Ban Đêm.' : 'Toggling Red Night-Vision astronomer theme.',
      });
    }

    // 11. Cinema, Music, Galaxy, Pulsar, Navigation
    if (/\b(cinema|imax|phim|rap)\b/.test(norm)) {
      return finalize({
        intent: 'cinema',
        action: { type: 'CINEMA', payload: 'AUTO' },
        reply: isVi
          ? 'Kích hoạt chế độ Rạp Phim IMAX 2.39:1. Xin đừng làm đổ bỏng ngô trong môi trường không trọng lực.'
          : 'Entering Cinema mode. 2.39:1 aspect ratio locked. Try not to spill popcorn in microgravity.',
      });
    }
    if (/\b(music|kepler|nhac|harmonices|am thanh)\b/.test(norm)) {
      return finalize({
        intent: 'music',
        action: { type: 'MUSIC' },
        reply: isVi
          ? 'Đang tổng hợp bản giao hưởng quỹ đạo Kepler Harmonices Mundi. Tần số quỹ đạo đã sẵn sàng.'
          : "Synthesizing Kepler's Music of the Spheres. Harmonizing orbital frequencies.",
      });
    }
    if (/\b(galaxy|ngan ha|thien ha|milky way)\b/.test(norm)) {
      return finalize({
        intent: 'galaxy',
        action: { type: 'GALAXY' },
        reply: isVi
          ? 'Thu phóng toàn cảnh Dải Ngân Hà. Đang hiển thị 40.000 hạt sao lấp lánh.'
          : 'Zooming out to Milky Way galactic overview. 40,000 star particles rendering.',
      });
    }
    if (/\b(pulsar|neutron)\b/.test(norm)) {
      return finalize({
        intent: 'pulsar',
        action: { type: 'PULSAR' },
        reply: isVi
          ? 'Đã khóa mục tiêu Sao Neutron siêu đậm đặc. Cẩn trọng với chùm tia bức xạ tương đối tính.'
          : 'Targeting high-frequency rotating neutron star. Beware of relativistic radio beams.',
      });
    }

    if (bodies.length >= 1) {
      const target = bodies[0];
      const name = isVi ? target.labelVi : target.labelEn;
      let customReply = isVi ? `Đang định tuyến tới ${name}.` : `Setting course for ${name}.`;
      if (target.id === 'blackhole') {
        customReply = isVi
          ? `Độ trung thực ${this.honesty}%: Lực thủy triều của Gargantua sẽ xé phi thuyền thành từng nguyên tử. Dù sao thì vẫn đang bay tới.`
          : `Honesty at ${this.honesty}%: The gravitational tidal forces near Gargantua will shred any spacecraft to atomic dust. Proceeding anyway.`;
      } else if (target.id === 'mars') {
        customReply = isVi
          ? 'Thiết lập hành trình tới Sao Hỏa. Hãy chú ý bước chân quanh núi lửa Olympus Mons.'
          : 'Setting course for Mars. Watch your step around Olympus Mons.';
      } else if (target.id === 'earth') {
        customReply = isVi
          ? 'Đang quay trở lại quỹ đạo Trái Đất. Nồng độ oxy 21 phần trăm, chỉ huy có thể thở bình thường.'
          : 'Returning to Earth orbit. Oxygen levels: 21 percent. You can breathe again.';
      }
      return finalize({
        intent: 'navigate',
        action: { type: 'NAVIGATE', payload: target.id },
        guidance: { type: 'focus_body', targetId: target.id },
        reply: customReply,
        data: { targetId: target.id },
      });
    }

    if (/\b(help|huong dan|lenh|commands)\b/.test(norm) || isGameVerb) {
      return finalize({
        intent: 'help',
        reply: isVi
          ? 'Thử hỏi: "70 kg nặng bao nhiêu trên Sao Mộc?", "Vận tốc thoát của Sao Hỏa", "Giải thích tỷ số Strehl JWST", "Mở ISS Cupola", "Mở Skycrane EDL", "Mở Hydrobot" hoặc "Mở EHT VLBI".'
          : 'Try: "70kg on Jupiter", "Escape velocity of Mars", "Explain JWST Strehl ratio", "Open ISS Cupola", "Launch Mars Skycrane EDL", "Open Hydrobot", or "Launch EHT VLBI".',
      });
    }

    return finalize({
      intent: 'chat',
      reply: isVi
        ? `Đã tiếp nhận chỉ thị: "${raw}". Hệ thống đo xa TARS (Trung thực ${this.honesty}%) sẵn sàng.`
        : `Command received: "${raw}". TARS telemetry (${this.honesty}% honesty) standing by.`,
    });
  }

  public processVoiceInput(input: string): string {
    return this.evaluateInput(input, { speak: true, dispatch: true }).reply;
  }

  private dispatch(cmd: CopilotCommand): void {
    if (this.commandListener) {
      this.commandListener(cmd);
    }
  }

  public getIsListening(): boolean {
    return this.isListening;
  }
}
