import type { CutawayBodyId } from '@/stores/useAppStore';

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export interface CutawayLayer {
  id: string;
  nameVi: string;
  nameEn: string;
  outerRadiusNorm: number;
  depthKm: string;
  tempK: string;
  pressureGPa: string;
  compositionVi: string;
  compositionEn: string;
  colorHex: string;
  emissiveHex: string;
}

export interface CutawayBodyProfile {
  id: CutawayBodyId;
  nameVi: string;
  nameEn: string;
  radiusKm: number;
  layers: CutawayLayer[];
}

const CUTAWAY_PROFILES: Record<CutawayBodyId, CutawayBodyProfile> = {
  earth: {
    id: 'earth',
    nameVi: 'Trái Đất',
    nameEn: 'Earth',
    radiusKm: 6371,
    layers: [
      {
        id: 'crust',
        nameVi: 'Vỏ Lục Địa & Đại Dương',
        nameEn: 'Silicate Crust',
        outerRadiusNorm: 1.0,
        depthKm: '0 – 70 km',
        tempK: '288 – 1.100 K',
        pressureGPa: '0.0001 – 2 GPa',
        compositionVi: 'Đá silicat, granit, bazan và nước biển',
        compositionEn: 'Granite, basalt silicates & liquid oceans',
        colorHex: '#1e3a5f',
        emissiveHex: '#0b192c',
      },
      {
        id: 'mantle',
        nameVi: 'Lớp Phủ Magma Silicat',
        nameEn: 'Convecting Silicate Mantle',
        outerRadiusNorm: 0.965,
        depthKm: '70 – 2.890 km',
        tempK: '1.300 – 4.000 K',
        pressureGPa: '2 – 136 GPa',
        compositionVi: 'Peridotit giàu Mg-Fe nóng chảy dẻo đối lưu',
        compositionEn: 'Plastic Mg-Fe silicate mantle driving plate tectonics',
        colorHex: '#c2410c',
        emissiveHex: '#7c2d12',
      },
      {
        id: 'outer_core',
        nameVi: 'Lõi Ngoài Sắt-Niken Lỏng',
        nameEn: 'Liquid Fe-Ni Outer Core',
        outerRadiusNorm: 0.55,
        depthKm: '2.890 – 5.150 km',
        tempK: '4.400 – 5.500 K',
        pressureGPa: '136 – 330 GPa',
        compositionVi: 'Hợp kim Fe-Ni lỏng tạo hiệu ứng dynamo từ trường',
        compositionEn: 'Convecting liquid Fe-Ni generating Earth’s geodynamo',
        colorHex: '#f59e0b',
        emissiveHex: '#d97706',
      },
      {
        id: 'inner_core',
        nameVi: 'Lõi Trong Tinh Thể Sắt Rắn',
        nameEn: 'Solid Crystalline Inner Core',
        outerRadiusNorm: 0.24,
        depthKm: '5.150 – 6.371 km',
        tempK: '5.700 – 6.000 K',
        pressureGPa: '330 – 364 GPa',
        compositionVi: 'Tinh thể sắt lục phương đặc siêu nén nóng bằng bề mặt Mặt Trời',
        compositionEn: 'Super-compressed HCP iron crystal hotter than solar photosphere',
        colorHex: '#fef08a',
        emissiveHex: '#fde047',
      },
    ],
  },
  sun: {
    id: 'sun',
    nameVi: 'Mặt Trời',
    nameEn: 'The Sun',
    radiusKm: 696340,
    layers: [
      {
        id: 'photosphere',
        nameVi: 'Quang Cầu & Vùng Đối Lưu',
        nameEn: 'Photosphere & Convective Zone',
        outerRadiusNorm: 1.0,
        depthKm: '0 – 200.000 km',
        tempK: '5.778 – 2.000.000 K',
        pressureGPa: '0.00001 – 50.000 GPa',
        compositionVi: 'Plasma Hydro-Heli sôi sục thành các tế bào hạt đối lưu',
        compositionEn: 'Boiling H-He plasma rising in turbulent granulation cells',
        colorHex: '#f97316',
        emissiveHex: '#ea580c',
      },
      {
        id: 'tachocline',
        nameVi: 'Lớp Chuyển Tiếp Tachocline',
        nameEn: 'Magnetic Tachocline',
        outerRadiusNorm: 0.72,
        depthKm: '200.000 – 230.000 km',
        tempK: '2.200.000 K',
        pressureGPa: '120.000 GPa',
        compositionVi: 'Vùng xoắn từ trường cực mạnh sinh ra vết đen và bão Mặt Trời',
        compositionEn: 'High-shear magnetic dynamo layer spawning sunspots & flares',
        colorHex: '#f59e0b',
        emissiveHex: '#f59e0b',
      },
      {
        id: 'radiative',
        nameVi: 'Vùng Bức Xạ Photon',
        nameEn: 'Radiative Zone',
        outerRadiusNorm: 0.65,
        depthKm: '230.000 – 520.000 km',
        tempK: '2.5M – 7.0M K',
        pressureGPa: '5.000.000 GPa',
        compositionVi: 'Plasma siêu đặc, photon mất ~170.000 năm để khuếch tán qua',
        compositionEn: 'Ultra-dense plasma requiring ~170,000 years for photons to escape',
        colorHex: '#fde047',
        emissiveHex: '#facc15',
      },
      {
        id: 'fusion_core',
        nameVi: 'Lõi Nhiệt Hạch Proton-Proton',
        nameEn: 'Thermonuclear Fusion Core',
        outerRadiusNorm: 0.27,
        depthKm: '520.000 – 696.340 km',
        tempK: '15.700.000 K',
        pressureGPa: '26.500.000 GPa',
        compositionVi: 'Tổng hợp 600 triệu tấn Hydro thành Heli mỗi giây',
        compositionEn: 'Fusing 600 million tons of Hydrogen into Helium every second',
        colorHex: '#ffffff',
        emissiveHex: '#e0f2fe',
      },
    ],
  },
  jupiter: {
    id: 'jupiter',
    nameVi: 'Sao Mộc',
    nameEn: 'Jupiter',
    radiusKm: 69911,
    layers: [
      {
        id: 'clouds',
        nameVi: 'Khí Quyển Hydro & Mây Amoniac',
        nameEn: 'Molecular H₂ & Ammonia Clouds',
        outerRadiusNorm: 1.0,
        depthKm: '0 – 1.000 km',
        tempK: '165 – 1.200 K',
        pressureGPa: '0.0001 – 1 GPa',
        compositionVi: 'Dải bão khí Hydro, Heli, tinh thể băng NH₃ và Vết Đỏ Lớn',
        compositionEn: 'Banded H₂/He storms, NH₃ ice decks & Great Red Spot',
        colorHex: '#d97706',
        emissiveHex: '#451a03',
      },
      {
        id: 'liquid_h2',
        nameVi: 'Đại Dương Hydro Phân Tử Lỏng',
        nameEn: 'Liquid Molecular Hydrogen',
        outerRadiusNorm: 0.9,
        depthKm: '1.000 – 15.000 km',
        tempK: '1.200 – 10.000 K',
        pressureGPa: '1 – 200 GPa',
        compositionVi: 'Chất lỏng siêu tới hạn Hydro và Heli nóng rực dưới áp suất cao',
        compositionEn: 'Supercritical fluid H₂/He transitioning smoothly under pressure',
        colorHex: '#b45309',
        emissiveHex: '#78350f',
      },
      {
        id: 'metallic_h',
        nameVi: 'Hydro Kim Loại Lỏng Dẫn Điện',
        nameEn: 'Liquid Metallic Hydrogen',
        outerRadiusNorm: 0.72,
        depthKm: '15.000 – 55.000 km',
        tempK: '10.000 – 20.000 K',
        pressureGPa: '200 – 3.000 GPa',
        compositionVi: 'Electron tách tự do tạo từ trường mạnh gấp 20.000 lần Trái Đất',
        compositionEn: 'Degenerate conducting H generating Jupiter’s vast magnetosphere',
        colorHex: '#38bdf8',
        emissiveHex: '#0284c7',
      },
      {
        id: 'dilute_core',
        nameVi: 'Lõi Đá-Băng Khuếch Tán (Juno)',
        nameEn: 'Fuzzy Heavy-Element Core',
        outerRadiusNorm: 0.28,
        depthKm: '55.000 – 69.911 km',
        tempK: '24.000 K',
        pressureGPa: '4.500 GPa',
        compositionVi: 'Đá silicat và băng siêu nén khối lượng ~15 lần Trái Đất',
        compositionEn: 'Diffuse ~15 Earth-mass silicate/ice core discovered by Juno',
        colorHex: '#fef3c7',
        emissiveHex: '#fbbf24',
      },
    ],
  },
  europa: {
    id: 'europa',
    nameVi: 'Vệ Tinh Băng Europa',
    nameEn: 'Europa (Jovian Moon)',
    radiusKm: 1561,
    layers: [
      {
        id: 'ice_shell',
        nameVi: 'Vỏ Băng Nước Nứt Gãy',
        nameEn: 'Fractured Water-Ice Shell',
        outerRadiusNorm: 1.0,
        depthKm: '0 – 25 km',
        tempK: '102 – 260 K',
        pressureGPa: '0 – 0.03 GPa',
        compositionVi: 'Băng H₂O tinh khiết pha muối sunfat đỏ nâu dọc vết nứt linea',
        compositionEn: 'Cryogenic water ice laced with hydrated salts along chaos lineae',
        colorHex: '#bae6fd',
        emissiveHex: '#0c4a6e',
      },
      {
        id: 'subsurface_ocean',
        nameVi: 'Đại Dương Ngầm Nước Mặn Lỏng',
        nameEn: 'Global Subsurface Liquid Ocean',
        outerRadiusNorm: 0.91,
        depthKm: '25 – 125 km',
        tempK: '270 – 278 K',
        pressureGPa: '0.03 – 0.16 GPa',
        compositionVi: 'Đại dương mặn sâu 100 km, trữ lượng nước gấp đôi Trái Đất, có miệng thủy nhiệt',
        compositionEn: '100 km-deep salty ocean (~2× Earth’s water) warmed by tidal flexing',
        colorHex: '#0ea5e9',
        emissiveHex: '#0369a1',
      },
      {
        id: 'rocky_mantle',
        nameVi: 'Lớp Phủ Đá Silicat',
        nameEn: 'Silicate Rocky Mantle',
        outerRadiusNorm: 0.72,
        depthKm: '125 – 1.050 km',
        tempK: '900 – 1.500 K',
        pressureGPa: '0.16 – 3.2 GPa',
        compositionVi: 'Đá silicat bị nung nóng bởi lực thủy triều khổng lồ của Sao Mộc',
        compositionEn: 'Tidally heated rocky seafloor feeding hydrothermal vents',
        colorHex: '#78716c',
        emissiveHex: '#44403c',
      },
      {
        id: 'metallic_core',
        nameVi: 'Lõi Sắt-Sulfua',
        nameEn: 'Metallic Fe-FeS Core',
        outerRadiusNorm: 0.34,
        depthKm: '1.050 – 1.561 km',
        tempK: '1.800 K',
        pressureGPa: '3.2 – 5.4 GPa',
        compositionVi: 'Lõi kim loại sắt và sắt-sulfua đặc chắc ở tâm vệ tinh',
        compositionEn: 'Dense iron-iron sulfide metallic core at center',
        colorHex: '#f59e0b',
        emissiveHex: '#b45309',
      },
    ],
  },
  neutron_star: {
    id: 'neutron_star',
    nameVi: 'Sao Neutron',
    nameEn: 'Neutron Star',
    radiusKm: 12,
    layers: [
      {
        id: 'outer_crust',
        nameVi: 'Vỏ Tinh Thể Sắt Siêu Cứng',
        nameEn: 'Crystalline Iron Outer Crust',
        outerRadiusNorm: 1.0,
        depthKm: '0 – 0.5 km',
        tempK: '600.000 K',
        pressureGPa: '10¹⁸ GPa',
        compositionVi: 'Mạng tinh thể hạt nhân sắt ngập trong biển electron suy biến',
        compositionEn: 'Iron ion lattice immersed in a relativistic electron sea',
        colorHex: '#38bdf8',
        emissiveHex: '#0284c7',
      },
      {
        id: 'nuclear_pasta',
        nameVi: 'Vỏ Trong "Mì Ống Hạt Nhân"',
        nameEn: 'Nuclear Pasta Inner Crust',
        outerRadiusNorm: 0.88,
        depthKm: '0.5 – 1.5 km',
        tempK: '10⁸ K',
        pressureGPa: '10²² GPa',
        compositionVi: 'Vật chất cứng nhất vũ trụ: hạt nhân ép thành tấm và sợi siêu đặc',
        compositionEn: 'Strongest material in the cosmos: gnocchi/spaghetti nuclear phases',
        colorHex: '#818cf8',
        emissiveHex: '#4f46e5',
      },
      {
        id: 'superfluid_outer',
        nameVi: 'Lõi Ngoài Siêu Lỏng Neutron',
        nameEn: 'Superfluid Neutron Outer Core',
        outerRadiusNorm: 0.72,
        depthKm: '1.5 – 8.0 km',
        tempK: '5 × 10⁸ K',
        pressureGPa: '10²⁴ GPa',
        compositionVi: 'Siêu lỏng neutron không ma sát pha proton siêu dẫn',
        compositionEn: 'Frictionless neutron superfluid & superconducting protons',
        colorHex: '#c084fc',
        emissiveHex: '#9333ea',
      },
      {
        id: 'quark_core',
        nameVi: 'Lõi Trong Vật Chất Quark Lạ',
        nameEn: 'Exotic Quark-Gluon Inner Core',
        outerRadiusNorm: 0.32,
        depthKm: '8.0 – 12.0 km',
        tempK: '10⁹ K',
        pressureGPa: '10²⁵ GPa',
        compositionVi: 'Mật độ 10¹⁵ g/cm³ — một thìa cà phê nặng hơn cả đỉnh Everest',
        compositionEn: 'Supra-nuclear quark-gluon plasma (~10¹⁵ g/cm³)',
        colorHex: '#f0f9ff',
        emissiveHex: '#67e8f9',
      },
    ],
  },
};

export function getCutawayBodyProfile(bodyId: string): CutawayBodyProfile {
  if (bodyId in CUTAWAY_PROFILES) {
    return CUTAWAY_PROFILES[bodyId as CutawayBodyId];
  }
  return CUTAWAY_PROFILES.earth;
}

export function clampCutawayAngle(deg: number): number {
  return clamp(deg, 0, 180, 95);
}
