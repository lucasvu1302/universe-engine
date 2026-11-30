export type InteriorLayerState = 'solid' | 'liquid' | 'plasma' | 'superionic' | 'gas' | 'ice';

export interface InteriorLayerSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  innerRadiusNorm: number;
  outerRadiusNorm: number;
  depthKm: string;
  tempK: string;
  pressureGPa: string;
  state: InteriorLayerState;
  compositionVi: string;
  compositionEn: string;
  colorHex: string;
  emissiveHex: string;
}

export interface ConvectionPlumeSpec {
  active: boolean;
  plumeCount: number;
  upwellingSpeedCmYr: number;
  taylorColumnCount: number;
  descriptionVi: string;
  descriptionEn: string;
}

export interface CoreDynamoSpec {
  active: boolean;
  strengthMicroTesla: number;
  tiltDeg: number;
  offsetRadii: number;
  mechanismVi: string;
  mechanismEn: string;
}

export interface HeatFluxSpec {
  internalHeatWm2: number;
  solarAbsorbedWm2: number;
  internalToSolarRatio: number;
  noteVi: string;
  noteEn: string;
}

export interface TidalHeatingSpec {
  active: boolean;
  powerGW: number;
  flexAmplitudeNorm: number;
  peakTempBoostK: number;
  noteVi: string;
  noteEn: string;
}

export interface PlanetaryInteriorProfile {
  id: string;
  nameVi: string;
  nameEn: string;
  radiusKm: number;
  layers: InteriorLayerSpec[];
  convectionPlumes: ConvectionPlumeSpec;
  dynamo: CoreDynamoSpec;
  heatFlux: HeatFluxSpec;
  tidalHeating: TidalHeatingSpec;
}

export const REQUIRED_INTERIOR_BODY_IDS = [
  'sun',
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'moon',
  'io',
  'europa',
  'ganymede',
  'callisto',
  'titan',
  'enceladus',
  'mimas',
  'iapetus',
  'triton',
  'dwarf_ceres',
  'dwarf_pluto',
  'dwarf_haumea',
  'dwarf_makemake',
  'dwarf_eris',
  'dwarf_sedna',
] as const;

export type RequiredInteriorBodyId = (typeof REQUIRED_INTERIOR_BODY_IDS)[number];

function l(
  id: string,
  nameVi: string,
  nameEn: string,
  innerRadiusNorm: number,
  outerRadiusNorm: number,
  depthKm: string,
  tempK: string,
  pressureGPa: string,
  state: InteriorLayerState,
  compositionVi: string,
  compositionEn: string,
  colorHex: string,
  emissiveHex: string
): InteriorLayerSpec {
  return {
    id,
    nameVi,
    nameEn,
    innerRadiusNorm,
    outerRadiusNorm,
    depthKm,
    tempK,
    pressureGPa,
    state,
    compositionVi,
    compositionEn,
    colorHex,
    emissiveHex,
  };
}

export const PLANETARY_INTERIORS_DATA: Record<string, PlanetaryInteriorProfile> = {
  sun: {
    id: 'sun',
    nameVi: 'Mặt Trời (Sol)',
    nameEn: 'The Sun (Sol)',
    radiusKm: 696340,
    layers: [
      l('fusion_core', 'Lõi Nhiệt Hạch', 'Thermonuclear Fusion Core', 0, 0.25, '522,000 – 696,340 km', '1.57 × 10⁷ K', '2.5 × 10⁷ GPa', 'plasma', 'Plasma hydro-heli phản ứng tổng hợp hạt nhân p-p', 'Hydrogen-helium thermonuclear plasma core', '#ffffff', '#fde68a'),
      l('radiative_zone', 'Vùng Bức Xạ', 'Radiative Zone', 0.25, 0.7, '209,000 – 522,000 km', '2.0 – 7.0 × 10⁶ K', '10⁵ – 10⁶ GPa', 'plasma', 'Photon khuếch tán qua plasma mật độ cao suốt 170,000 năm', 'Dense ionized plasma diffusing gamma photons outward', '#fb923c', '#f97316'),
      l('convective_zone', 'Vùng Đối Lưu', 'Convective Zone', 0.7, 0.98, '14,000 – 209,000 km', '5,778 – 2.0 × 10⁶ K', '0.01 – 10⁵ GPa', 'plasma', 'Các ô đối lưu plasma sục sôi truyền nhiệt ra quang cầu', 'Boiling plasma convection cells transporting heat upward', '#ea580c', '#dc2626'),
      l('photosphere', 'Quang Cầu', 'Photosphere', 0.98, 1.0, '0 – 14,000 km', '5,772 K', '0.00001 GPa', 'plasma', 'Bề mặt bức xạ hạt sáng & vết đen từ trường', 'Radiating solar granulation surface & magnetic sunspots', '#facc15', '#f59e0b'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 16,
      upwellingSpeedCmYr: 9.5e11,
      taylorColumnCount: 12,
      descriptionVi: 'Siêu hạt đối lưu plasma tốc độ ~1 km/s nổi lên quang cầu',
      descriptionEn: 'Supergranular plasma convection plumes rising at ~1 km/s',
    },
    dynamo: {
      active: true,
      strengthMicroTesla: 150000,
      tiltDeg: 7.25,
      offsetRadii: 0,
      mechanismVi: 'Dynamo vùng tachocline đảo cực chu kỳ 11 năm',
      mechanismEn: 'Tachocline α-Ω solar dynamo flipping every 11 years',
    },
    heatFlux: {
      internalHeatWm2: 6.33e7,
      solarAbsorbedWm2: 1,
      internalToSolarRatio: 6.33e7,
      noteVi: 'Tự phát bức xạ nhiệt hạch 3.828 × 10²⁶ W',
      noteEn: 'Self-luminous fusion star emitting 3.828 × 10²⁶ W',
    },
    tidalHeating: {
      active: false,
      powerGW: 0,
      flexAmplitudeNorm: 0,
      peakTempBoostK: 0,
      noteVi: 'Không chịu nung nóng thủy triều đáng kể',
      noteEn: 'Negligible external tidal heating',
    },
  },

  mercury: {
    id: 'mercury',
    nameVi: 'Sao Thủy',
    nameEn: 'Mercury',
    radiusKm: 2439.7,
    layers: [
      l('inner_core', 'Lõi Trong Sắt Rắn', 'Solid Iron Inner Core', 0, 0.42, '1,415 – 2,440 km', '2,200 K', '40 GPa', 'solid', 'Tinh thể sắt tinh khiết đặc khít (chiếm ~42% bán kính)', 'Dense crystalline solid iron core', '#fef08a', '#f59e0b'),
      l('outer_core', 'Lõi Ngoài Sắt-Lưu Huỳnh Lỏng', 'Liquid Fe-S Outer Core', 0.42, 0.85, '366 – 1,415 km', '1,800 K', '12 – 38 GPa', 'liquid', 'Lõi sắt lỏng khổng lồ chiếm tới ~85% bán kính Sao Thủy', 'Giant molten iron-sulfide outer core (~85% planetary radius)', '#f97316', '#ea580c'),
      l('silicate_mantle', 'Manti Silicat Mỏng', 'Thin Silicate Mantle', 0.85, 0.97, '73 – 366 km', '900 – 1,400 K', '2 – 12 GPa', 'solid', 'Đá silicat nghèo sắt bị nén khi lõi nguội co rút', 'Thin iron-poor silicate mantle compressed by core contraction', '#9a3412', '#431407'),
      l('crust', 'Vỏ Bazan & Vách Đá Co Rút', 'Silicate Crust & Lobate Scarps', 0.97, 1.0, '0 – 73 km', '100 – 700 K', '0 – 2 GPa', 'solid', 'Vỏ đá cổ đầy hố va chạm và vách đứt gãy co rút', 'Heavily cratered crust with thrust-fault lobate scarps', '#78716c', '#292524'),
    ],
    convectionPlumes: {
      active: false,
      plumeCount: 2,
      upwellingSpeedCmYr: 0.2,
      taylorColumnCount: 4,
      descriptionVi: 'Manti quá mỏng nên đối lưu gần như tắt, chỉ còn dòng đối lưu lõi lỏng',
      descriptionEn: 'Thin mantle largely dormant; weak thermal-compositional core convection',
    },
    dynamo: {
      active: true,
      strengthMicroTesla: 0.3,
      tiltDeg: 0.5,
      offsetRadii: 0.2,
      mechanismVi: 'Dynamo yếu (~1% Trái Đất) dịch chuyển về Bắc 480 km',
      mechanismEn: 'Weak iron-snow dynamo offset northward by 0.2 R_M',
    },
    heatFlux: {
      internalHeatWm2: 0.015,
      solarAbsorbedWm2: 1980,
      internalToSolarRatio: 0.0000076,
      noteVi: 'Nhận bức xạ Mặt Trời cực lớn ở khoảng cách 0.387 AU',
      noteEn: 'Dominated by intense solar insolation at 0.387 AU',
    },
    tidalHeating: {
      active: true,
      powerGW: 120,
      flexAmplitudeNorm: 0.003,
      peakTempBoostK: 15,
      noteVi: 'Cộng hưởng quay-quỹ đạo 3:2 gây ứng suất thủy triều nhẹ tại cận nhật',
      noteEn: '3:2 spin-orbit resonance induces periodic perihelion tidal flexure',
    },
  },

  venus: {
    id: 'venus',
    nameVi: 'Sao Kim',
    nameEn: 'Venus',
    radiusKm: 6051.8,
    layers: [
      l('iron_core', 'Lõi Sắt-Niken Lỏng/Rắn', 'Iron-Nickel Core', 0, 0.52, '2,905 – 6,052 km', '5,100 K', '280 GPa', 'liquid', 'Lõi kim loại nóng thiếu đối lưu chênh lệch nhiệt độ để sinh dynamo', 'Molten metallic core lacking strong thermal gradient for dynamo', '#fde047', '#f97316'),
      l('lower_mantle', 'Manti Dưới Đá Silicat', 'Lower Silicate Mantle', 0.52, 0.88, '726 – 2,905 km', '2,200 – 3,800 K', '25 – 130 GPa', 'solid', 'Khoáng chất silicat áp suất cao dẫn nhiệt chậm', 'High-pressure silicate mantle with episodic overturn', '#dc2626', '#991b1b'),
      l('upper_mantle', 'Manti Trên & Chùm Dung Nham', 'Upper Mantle & Magma Plumes', 0.88, 0.985, '90 – 726 km', '1,200 – 2,200 K', '3 – 25 GPa', 'solid', 'Nhiều chùm manti nóng nuôi hàng nghìn núi lửa hình bánh kếp', 'Active mantle plumes feeding widespread volcanic coronas', '#b45309', '#78350f'),
      l('crust', 'Vỏ Bazan Dày Khô Nóng', 'Stagnant Basaltic Lid Crust', 0.985, 1.0, '0 – 90 km', '737 K', '0 – 3 GPa', 'solid', 'Vỏ nắp tĩnh giàu bazan dưới áp suất khí quyển 92 bar', 'Stagnant basaltic lithosphere under 92-bar greenhouse surface', '#d97706', '#78350f'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 10,
      upwellingSpeedCmYr: 2.8,
      taylorColumnCount: 0,
      descriptionVi: 'Chùm nhiệt manti bốc lên tạo các cấu trúc vương miện (Coronae)',
      descriptionEn: 'Vigorous mantle plumes sculpting volcanic coronae under a stagnant lid',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0.002,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Không có từ trường nội sinh do quay chậm (243 ngày) và không kiến tạo mảng',
      mechanismEn: 'No intrinsic dynamo; slow 243-day spin and stagnant-lid cooling',
    },
    heatFlux: {
      internalHeatWm2: 0.065,
      solarAbsorbedWm2: 158,
      internalToSolarRatio: 0.00041,
      noteVi: 'Bề mặt bị nung nóng chủ yếu bởi hiệu ứng nhà kính CO₂ 92 bar',
      noteEn: 'Surface temperature sustained by extreme CO2 greenhouse trapping',
    },
    tidalHeating: {
      active: false,
      powerGW: 8,
      flexAmplitudeNorm: 0.001,
      peakTempBoostK: 1,
      noteVi: 'Thủy triều khí quyển ảnh hưởng quay ngược hơn là nung lõi',
      noteEn: 'Atmospheric thermal tides affect spin rather than core heating',
    },
  },

  earth: {
    id: 'earth',
    nameVi: 'Trái Đất',
    nameEn: 'Earth',
    radiusKm: 6371.0,
    layers: [
      l('inner_core', 'Lõi Trong Sắt Rắn', 'Solid Iron-Nickel Inner Core', 0, 0.19, '5,150 – 6,371 km', '5,700 K', '330 – 360 GPa', 'solid', 'Hợp kim Fe-Ni kết tinh dưới áp suất 3.6 triệu atm', 'Crystalline Fe-Ni alloy at 3.6 million atmospheres', '#fef9c3', '#facc15'),
      l('outer_core', 'Lõi Ngoài Lỏng Sinh Từ Trường', 'Liquid Outer Core (Geodynamo)', 0.19, 0.55, '2,890 – 5,150 km', '4,000 – 5,000 K', '135 – 330 GPa', 'liquid', 'Sắt-niken lỏng đối lưu dạng cột Taylor chặn hoàn toàn sóng ngang S', 'Convecting liquid Fe-Ni blocking S-waves and driving the geodynamo', '#fb923c', '#ea580c'),
      l('mantle', 'Manti Silicat Đối Lưu', 'Convecting Silicate Mantle', 0.55, 0.985, '35 – 2,890 km', '1,300 – 3,700 K', '1 – 135 GPa', 'solid', 'Đá olivin/perovskit chảy dẻo kéo 15 mảng kiến tạo dịch chuyển', 'Viscoplastic silicate rock driving 15 tectonic plates', '#b91c1c', '#7f1d1d'),
      l('crust', 'Thạch Quyển & Đại Dương', 'Oceanic/Continental Crust', 0.985, 1.0, '0 – 35 km', '288 K', '0 – 1 GPa', 'solid', 'Vỏ lục địa granit, vỏ đại dương bazan và thủy quyển bề mặt', 'Granitic continents, basaltic ocean floor, and liquid hydrosphere', '#2563eb', '#1e3a8a'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 12,
      upwellingSpeedCmYr: 5.0,
      taylorColumnCount: 8,
      descriptionVi: 'Đối lưu manti toàn cầu (2–10 cm/năm) và chùm nóng Hawaii/Iceland',
      descriptionEn: 'Whole-mantle convection & deep mantle hotspots (Hawaii, Iceland)',
    },
    dynamo: {
      active: true,
      strengthMicroTesla: 45,
      tiltDeg: 11.5,
      offsetRadii: 0.08,
      mechanismVi: 'Geodynamo đối lưu nhiệt-thành phần trong lõi ngoài lỏng',
      mechanismEn: 'Thermochemical Taylor-column geodynamo in liquid outer core',
    },
    heatFlux: {
      internalHeatWm2: 0.087,
      solarAbsorbedWm2: 240.0,
      internalToSolarRatio: 0.00036,
      noteVi: 'Tổng tỏa nhiệt nội sinh ~47 TW từ phân rã phóng xạ và nhiệt nguyên thủy',
      noteEn: '~47 TW internal radiogenic + primordial heat vs 240 W/m² solar absorbed',
    },
    tidalHeating: {
      active: true,
      powerGW: 3700,
      flexAmplitudeNorm: 0.002,
      peakTempBoostK: 2,
      noteVi: 'Thủy triều Mặt Trăng tiêu tán chủ yếu ở đại dương nông (~3.7 TW)',
      noteEn: 'Lunar tidal dissipation (~3.7 TW) mostly in shallow ocean shelves',
    },
  },

  mars: {
    id: 'mars',
    nameVi: 'Sao Hỏa',
    nameEn: 'Mars',
    radiusKm: 3389.5,
    layers: [
      l('liquid_core', 'Lõi Lỏng Giàu Lưu Huỳnh-Oxy', 'Liquid Fe-S-O Core (InSight)', 0, 0.54, '1,560 – 3,390 km', '2,000 K', '40 GPa', 'liquid', 'Dữ liệu địa chấn InSight xác nhận lõi lỏng bán kính ~1,830 km', 'Seismically measured ~1,830 km liquid Fe-S-O-H alloy core', '#f59e0b', '#d97706'),
      l('basal_silicate', 'Lớp Silicat Nóng Chảy Đáy Manti', 'Basal Molten Silicate Layer', 0.54, 0.59, '1,390 – 1,560 km', '1,800 K', '22 – 40 GPa', 'liquid', 'Lớp dung nham silicat mỏng bao quanh lõi được sóng P/S InSight phát hiện', 'Thin molten silicate blanket detected around core by InSight', '#ea580c', '#9a3412'),
      l('mantle', 'Manti Silicat Cứng Dày', 'Silicate Mantle', 0.59, 0.975, '85 – 1,390 km', '1,000 – 1,700 K', '2 – 22 GPa', 'solid', 'Manti giàu sắt tạo chùm Tharsis và núi lửa Olympus Mons', 'Iron-rich silicate mantle feeding historical Tharsis plume', '#991b1b', '#450a0a'),
      l('crust', 'Vỏ Oxit Sắt & Băng Ngầm', 'Basaltic Crust & Cryosphere', 0.975, 1.0, '0 – 85 km', '210 K', '0 – 2 GPa', 'solid', 'Vỏ Bắc mỏng, vỏ Nam dày cổ đại chứa từ tính hóa thạch', 'Dichotomic crust (thin north, thick magnetized south) + subsurface ice', '#c2410c', '#7c2d12'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 4,
      upwellingSpeedCmYr: 0.8,
      taylorColumnCount: 0,
      descriptionVi: 'Siêu chùm manti vùng Tharsis & Elysium suy yếu dần theo thời gian',
      descriptionEn: 'Residual superplume beneath Tharsis bulge & Elysium rise',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0.05,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Dynamo tắt cách đây ~4.1 tỷ năm, chỉ còn từ trường vỏ cổ đại Nam bán cầu',
      mechanismEn: 'Ancient dynamo shut off ~4.1 Ga; crustal remanent magnetization remains',
    },
    heatFlux: {
      internalHeatWm2: 0.024,
      solarAbsorbedWm2: 111.0,
      internalToSolarRatio: 0.00022,
      noteVi: 'Nguội nhanh hơn Trái Đất do kích thước bằng một nửa',
      noteEn: 'Faster secular cooling than Earth due to smaller volume-to-surface ratio',
    },
    tidalHeating: {
      active: false,
      powerGW: 1,
      flexAmplitudeNorm: 0.0005,
      peakTempBoostK: 0,
      noteVi: 'Phobos và Deimos quá nhỏ để gây nung nóng thủy triều lên Sao Hỏa',
      noteEn: 'Negligible tidal heating from tiny moons Phobos & Deimos',
    },
  },

  jupiter: {
    id: 'jupiter',
    nameVi: 'Sao Mộc',
    nameEn: 'Jupiter',
    radiusKm: 69911,
    layers: [
      l('dilute_core', 'Lõi Đá-Băng Khuếch Tán (Juno)', 'Dilute Rock-Ice Core', 0, 0.22, '54,530 – 69,911 km', '20,000 K', '4,000 GPa', 'solid', 'Lõi đá-băng hòa lẫn vào hydro kim loại theo đo đạc trọng lực Juno', 'Fuzzy rock/ice core partially dissolved into surrounding hydrogen', '#e2e8f0', '#94a3b8'),
      l('metallic_hydrogen', 'Hydro Kim Loại Lỏng Dẫn Điện', 'Liquid Metallic Hydrogen', 0.22, 0.78, '15,380 – 54,530 km', '10,000 K', '200 – 4,000 GPa', 'liquid', 'Proton & electron tự do tạo từ trường mạnh nhất hệ Mặt Trời', 'Pressure-ionized conductive hydrogen fluid driving 14x Earth magnetic field', '#38bdf8', '#0284c7'),
      l('molecular_envelope', 'Hydro-Heli Phân Tử Siêu Tới Hạn', 'Supercritical Molecular H₂/He', 0.78, 0.985, '1,050 – 15,380 km', '1,000 – 6,000 K', '0.1 – 200 GPa', 'liquid', 'Mưa heli chìm sâu giải phóng nhiệt hấp dẫn Kelvin-Helmholtz', 'Supercritical H2/He fluid with helium rain differentiation', '#f59e0b', '#b45309'),
      l('cloud_deck', 'Tầng Mây NH₃ / NH₄SH / H₂O', 'Ammonia & Water Cloud Bands', 0.985, 1.0, '0 – 1,050 km', '165 K', '0 – 0.1 GPa', 'gas', 'Các đai/đới gió xiết, Vết Đỏ Lớn và sét sâu tầng nước', 'Zonal ammonia cloud bands, Great Red Spot & deep water lightning', '#fed7aa', '#ea580c'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 14,
      upwellingSpeedCmYr: 1.5e8,
      taylorColumnCount: 16,
      descriptionVi: 'Cột đối lưu Taylor song song trục quay nuôi dòng tia gió bề mặt',
      descriptionEn: 'Deep rotation-aligned Taylor columns driving alternating zonal jets',
    },
    dynamo: {
      active: true,
      strengthMicroTesla: 420,
      tiltDeg: 9.6,
      offsetRadii: 0.12,
      mechanismVi: 'Dynamo hydro kim loại lỏng khổng lồ gấp ~14 lần từ trường Trái Đất',
      mechanismEn: 'Immense liquid metallic hydrogen dynamo (~420 µT equatorial surface)',
    },
    heatFlux: {
      internalHeatWm2: 5.44,
      solarAbsorbedWm2: 3.26,
      internalToSolarRatio: 1.67,
      noteVi: 'Tỏa nhiệt nội sinh gấp 1.67× năng lượng hấp thụ từ Mặt Trời',
      noteEn: 'Radiates 1.67× absorbed solar energy via Kelvin-Helmholtz contraction',
    },
    tidalHeating: {
      active: false,
      powerGW: 50,
      flexAmplitudeNorm: 0.001,
      peakTempBoostK: 0,
      noteVi: 'Ngược lại Sao Mộc truyền năng lượng thủy triều cực mạnh vào Io & Europa',
      noteEn: 'Jupiter pumps tidal energy outward into the Galilean moons',
    },
  },

  saturn: {
    id: 'saturn',
    nameVi: 'Sao Thổ',
    nameEn: 'Saturn',
    radiusKm: 58232,
    layers: [
      l('rock_ice_core', 'Lõi Đá-Băng Khuếch Tán', 'Diffuse Rock-Ice Core', 0, 0.26, '43,090 – 58,232 km', '11,700 K', '1,500 GPa', 'solid', 'Địa chấn vành đai Cassini cho thấy lõi mở rộng dẻo tới 60% hoặc 26% đậm đặc', 'Ring-seismology constrained diffuse silicate-ice core', '#cbd5e1', '#64748b'),
      l('metallic_hydrogen', 'Hydro Kim Loại & Mưa Heli', 'Liquid Metallic Hydrogen + He Rain', 0.26, 0.62, '22,128 – 43,090 km', '6,000 K', '150 – 1,500 GPa', 'liquid', 'Giọt heli ngưng tụ rơi xuyên hydro kim loại sinh thêm nhiệt nội sinh', 'Helium rain settling through metallic hydrogen releases excess heat', '#60a5fa', '#2563eb'),
      l('molecular_h2', 'Hydro Phân Tử Lỏng', 'Molecular Hydrogen Envelope', 0.62, 0.985, '870 – 22,128 km', '800 – 4,500 K', '0.1 – 150 GPa', 'liquid', 'Lớp vỏ H₂/He quay nhanh tạo độ dẹt J2 kỷ lục 9.8%', 'Rapidly spinning H2/He fluid producing 9.8% oblateness', '#fde68a', '#d97706'),
      l('cloud_deck', 'Mây Amoniac & Lục Giác Cực', 'Ammonia Cloud Deck & Polar Hexagon', 0.985, 1.0, '0 – 870 km', '134 K', '0 – 0.1 GPa', 'gas', 'Khí quyển vàng nhạt với sóng đứng lục giác 30,000 km ở cực Bắc', 'Golden ammonia clouds hosting the 30,000 km North Polar Hexagon', '#fef3c7', '#f59e0b'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 12,
      upwellingSpeedCmYr: 1.0e8,
      taylorColumnCount: 14,
      descriptionVi: 'Đối lưu cột đồng trục làm mượt độ nghiêng trục từ trường < 0.06°',
      descriptionEn: 'Axisymmetric Taylor convection + helium rain layer smoothing dipole tilt',
    },
    dynamo: {
      active: true,
      strengthMicroTesla: 21,
      tiltDeg: 0.05,
      offsetRadii: 0.04,
      mechanismVi: 'Dynamo hydro kim loại đồng trục gần như đối xứng tuyệt đối (<0.06°)',
      mechanismEn: 'Nearly axisymmetric metallic-H2 dynamo masked by stably stratified He-rain shell',
    },
    heatFlux: {
      internalHeatWm2: 2.01,
      solarAbsorbedWm2: 1.13,
      internalToSolarRatio: 1.78,
      noteVi: 'Tỷ lệ nhiệt nội sinh/Mặt Trời 1.78× nhờ mưa heli lắng đọng',
      noteEn: '1.78× internal-to-solar heat ratio powered by helium rain differentiation',
    },
    tidalHeating: {
      active: false,
      powerGW: 15,
      flexAmplitudeNorm: 0.0005,
      peakTempBoostK: 0,
      noteVi: 'Sao Thổ truyền lực thủy triều nuôi hoạt động địa nhiệt của Enceladus',
      noteEn: 'Drives tidal dissipation inside Enceladus and Mimas',
    },
  },

  uranus: {
    id: 'uranus',
    nameVi: 'Sao Thiên Vương',
    nameEn: 'Uranus',
    radiusKm: 25362,
    layers: [
      l('rocky_core', 'Lõi Đá Silicat-Sắt', 'Silicate-Iron Core', 0, 0.2, '20,290 – 25,362 km', '5,000 K', '800 GPa', 'solid', 'Lõi đá đặc khối lượng ~0.55 Trái Đất', 'Compact rocky core (~0.55 Earth masses)', '#94a3b8', '#475569'),
      l('superionic_ice', 'Manti Băng Siêu Ion & Mưa Kim Cương', 'Superionic Water-Ammonia Ice & Diamond Rain', 0.2, 0.78, '5,580 – 20,290 km', '2,500 – 4,800 K', '20 – 600 GPa', 'superionic', 'Băng H₂O-NH₃-CH₄ siêu ion dẫn proton kèm mưa kim cương chìm về lõi', 'Superionic H2O/NH3 ice mantle where methane decomposes into diamond rain', '#06b6d4', '#0891b2'),
      l('h2_he_ch4', 'Lớp Khí Hydro-Heli-Metan', 'H₂ / He / CH₄ Envelope', 0.78, 0.985, '380 – 5,580 km', '200 – 2,000 K', '0.1 – 20 GPa', 'gas', 'Tầng đối lưu bị kìm hãm giữ nhiệt nội sinh thoát ra rất ít', 'Stably stratified boundary inhibiting deep internal heat escape', '#67e8f9', '#0e7490'),
      l('methane_haze', 'Mù Metan Xanh Ngọc (97.8°)', 'Cyan Methane Cloud Deck', 0.985, 1.0, '0 – 380 km', '76 K', '0 – 0.1 GPa', 'gas', 'Metan hấp thụ ánh sáng đỏ tạo sắc xanh lơ đặc trưng', 'Red-absorbing methane upper troposphere with 97.77° axial tilt', '#a5f3fc', '#22d3ee'),
    ],
    convectionPlumes: {
      active: false,
      plumeCount: 3,
      upwellingSpeedCmYr: 1.2e5,
      taylorColumnCount: 4,
      descriptionVi: 'Các lớp ranh giới nhiệt bị khóa cản trở đối lưu truyền nhiệt ra ngoài',
      descriptionEn: 'Compositional layering inhibits vertical convection, trapping interior heat',
    },
    dynamo: {
      active: true,
      strengthMicroTesla: 23,
      tiltDeg: 59.0,
      offsetRadii: 0.33,
      mechanismVi: 'Dynamo băng siêu ion vỏ nông nghiêng 59° và lệch tâm 0.33 R_U',
      mechanismEn: 'Shallow ionic-water shell dynamo tilted 59° and offset 0.33 R_U',
    },
    heatFlux: {
      internalHeatWm2: 0.042,
      solarAbsorbedWm2: 0.0396,
      internalToSolarRatio: 1.06,
      noteVi: 'Thấp bất thường (~1.06×) so với Sao Hải Vương (2.61×) do khóa nhiệt tầng sâu',
      noteEn: 'Anomalously low 1.06× internal-to-solar flux ratio (trapped primordial heat)',
    },
    tidalHeating: {
      active: false,
      powerGW: 2,
      flexAmplitudeNorm: 0.0002,
      peakTempBoostK: 0,
      noteVi: 'Không đáng kể',
      noteEn: 'Negligible tidal heating',
    },
  },

  neptune: {
    id: 'neptune',
    nameVi: 'Sao Hải Vương',
    nameEn: 'Neptune',
    radiusKm: 24622,
    layers: [
      l('rocky_core', 'Lõi Đá Silicat-Niken', 'Silicate-Nickel Core', 0, 0.24, '18,713 – 24,622 km', '5,400 K', '700 GPa', 'solid', 'Lõi đá đặc khoảng 1.2 lần khối lượng Trái Đất', 'Dense rocky-metallic core (~1.2 Earth masses)', '#64748b', '#334155'),
      l('superionic_ice', 'Manti Băng Siêu Ion & Mưa Kim Cương', 'Superionic Ice Mantle & Diamond Rain', 0.24, 0.8, '4,924 – 18,713 km', '2,500 – 5,000 K', '15 – 600 GPa', 'superionic', 'Đối lưu băng nước-amoniac siêu ion mãnh liệt kèm mưa kim cương', 'Actively convecting superionic H2O/NH3 mantle with precipitating diamonds', '#2563eb', '#1d4ed8'),
      l('h2_he_ch4', 'Vỏ Khí Động Lực Hydro-Metan', 'Dynamic H₂ / He / CH₄ Envelope', 0.8, 0.985, '370 – 4,924 km', '250 – 2,200 K', '0.1 – 15 GPa', 'gas', 'Thông lượng nhiệt lớn thúc đẩy gió siêu thanh 2,100 km/h', 'Vigorous thermal transport powering 2,100 km/h supersonic winds', '#3b82f6', '#1e40af'),
      l('cobalt_clouds', 'Mây Metan Coban & Vết Tối Lớn', 'Cobalt Methane Clouds & GDS', 0.985, 1.0, '0 – 370 km', '72 K', '0 – 0.1 GPa', 'gas', 'Tầng mây ti metan trắng Scooter bay trên nền xanh coban đậm', 'Bright methane cirrus Scooter clouds over deep azure troposphere', '#60a5fa', '#3b82f6'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 10,
      upwellingSpeedCmYr: 6.5e7,
      taylorColumnCount: 10,
      descriptionVi: 'Đối lưu mạnh từ manti siêu ion thoát nhiệt nội sinh gấp 2.61× bức xạ Mặt Trời',
      descriptionEn: 'Vigorous superionic mantle plumes venting 2.61× solar absorbed heat',
    },
    dynamo: {
      active: true,
      strengthMicroTesla: 14,
      tiltDeg: 47.0,
      offsetRadii: 0.55,
      mechanismVi: 'Dynamo tứ cực vỏ băng ion hóa nghiêng 47° và lệch tâm 0.55 R_N',
      mechanismEn: 'Off-center 0.55 R_N, 47°-tilted multipolar ionic-ice dynamo',
    },
    heatFlux: {
      internalHeatWm2: 0.433,
      solarAbsorbedWm2: 0.166,
      internalToSolarRatio: 2.61,
      noteVi: 'Tỷ lệ tỏa nhiệt nội sinh cao nhất nhóm hành tinh khổng lồ: 2.61× so với Mặt Trời',
      noteEn: 'Highest giant-planet internal heat ratio: 2.61× absorbed solar energy',
    },
    tidalHeating: {
      active: false,
      powerGW: 5,
      flexAmplitudeNorm: 0.0004,
      peakTempBoostK: 0,
      noteVi: 'Tương tác thủy triều làm quỹ đạo nghịch hành Triton dần co hẹp',
      noteEn: 'Tidal drag slowly decays Triton’s retrograde orbit inward',
    },
  },

  moon: {
    id: 'moon',
    nameVi: 'Mặt Trăng',
    nameEn: 'The Moon',
    radiusKm: 1737.4,
    layers: [
      l('inner_core', 'Lõi Trong Sắt Rắn', 'Solid Iron Inner Core', 0, 0.14, '1,494 – 1,737 km', '1,650 K', '5 GPa', 'solid', 'Lõi sắt bán kính ~240 km phát hiện qua phản xạ địa chấn Apollo', 'Solid ~240 km iron core confirmed by Apollo seismology', '#fde047', '#ca8a04'),
      l('outer_core', 'Lõi Ngoài Lỏng & Lớp Nóng Chảy', 'Liquid Outer Core & Melt Zone', 0.14, 0.28, '1,250 – 1,494 km', '1,550 K', '4.2 GPa', 'liquid', 'Lớp ranh giới lõi-manti nóng chảy một phần làm suy giảm sóng S', 'Molten outer core + partial-melt zone attenuating deep S-waves', '#f97316', '#c2410c'),
      l('mantle', 'Manti Olivin-Pyroxen Khô', 'Anhydrous Silicate Mantle', 0.28, 0.97, '52 – 1,250 km', '600 – 1,350 K', '0.5 – 4.2 GPa', 'solid', 'Manti cứng sinh chấn động mặt trăng sâu tới 1,000 km', 'Rigid silicate mantle hosting deep moonquakes (700–1,100 km)', '#64748b', '#334155'),
      l('crust', 'Vỏ Anorthosit & Biển Bazan', 'Anorthosite Crust & Maria', 0.97, 1.0, '0 – 52 km', '250 K', '0 – 0.5 GPa', 'solid', 'Vỏ Mặt Xa dày (~60 km) hơn Mặt Gần (~35 km) phủ bazan biển tối', 'Asymmetric highlands crust (thicker far side) & near-side basalt maria', '#cbd5e1', '#475569'),
    ],
    convectionPlumes: {
      active: false,
      plumeCount: 1,
      upwellingSpeedCmYr: 0.05,
      taylorColumnCount: 0,
      descriptionVi: 'Đối lưu cổ đại tạo biển bazan Mặt Gần đã nguội tắt hơn 1 tỷ năm',
      descriptionEn: 'Fossil mare volcanism dormant; weak tidal-heated basal melt remains',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0.005,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Dynamo cổ đại mạnh ngang Trái Đất từng tồn tại 3.5–4.2 tỷ năm trước',
      mechanismEn: 'Extinct core dynamo (active 4.2–3.5 Ga); weak crustal anomalies remain',
    },
    heatFlux: {
      internalHeatWm2: 0.018,
      solarAbsorbedWm2: 300,
      internalToSolarRatio: 0.00006,
      noteVi: 'Thông lượng nhiệt đo bởi đầu dò Apollo 15 và 17 (~18 mW/m²)',
      noteEn: 'Apollo 15/17 heat flow probe measurement (~18 mW/m²)',
    },
    tidalHeating: {
      active: true,
      powerGW: 45,
      flexAmplitudeNorm: 0.004,
      peakTempBoostK: 35,
      noteVi: 'Biến dạng thủy triều từ Trái Đất gây chấn động mặt trăng sâu hàng tháng',
      noteEn: 'Monthly Earth tidal stress triggers deep moonquakes along melt zone',
    },
  },

  io: {
    id: 'io',
    nameVi: 'Vệ tinh Io',
    nameEn: 'Io',
    radiusKm: 1821.6,
    layers: [
      l('iron_core', 'Lõi Sắt-Sulfide Nóng Chảy', 'Molten Fe-FeS Core', 0, 0.52, '874 – 1,822 km', '1,800 K', '6 GPa', 'liquid', 'Lõi sắt-lưu huỳnh chiếm hơn nửa bán kính nhưng không có từ trường riêng', 'Large liquid iron-sulfide core without self-sustained dynamo', '#fef08a', '#f59e0b'),
      l('magma_ocean', 'Manti Silicat & Biển Dung Nham Ngầm', 'Asthenospheric Magma Ocean', 0.52, 0.94, '109 – 874 km', '1,400 – 1,700 K', '0.5 – 5 GPa', 'liquid', 'Đại dương magma ngầm 50 km dưới bề mặt do cộng hưởng Laplace 1:2:4', 'Partially molten silicate mantle driven by 1:2:4 Laplace tidal flexing', '#ef4444', '#dc2626'),
      l('crust', 'Vỏ Silicat & Thảm Lưu Huỳnh', 'Silicate Crust & Sulfur Flows', 0.94, 1.0, '0 – 109 km', '110 – 1,600 K', '0 – 0.5 GPa', 'solid', 'Hơn 400 núi lửa hoạt động (Loki Patera, Pele) phun cột SO₂ 300 km', 'Volcanically hyperactive silicate crust coated in SO2 frost & lava lakes', '#facc15', '#ea580c'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 18,
      upwellingSpeedCmYr: 25.0,
      taylorColumnCount: 0,
      descriptionVi: 'Hàng trăm chùm magma bốc thẳng lên các hồ dung nham khổng lồ',
      descriptionEn: 'Extreme tidal-driven magma diapirs feeding 400+ active volcanoes',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0.4,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Tương tác cảm ứng với từ trường Sao Mộc sinh ống thông lượng 5 triệu Ampe',
      mechanismEn: 'No intrinsic dynamo; inductive response drives 5 MA Jovian flux tube',
    },
    heatFlux: {
      internalHeatWm2: 2.24,
      solarAbsorbedWm2: 6.2,
      internalToSolarRatio: 0.36,
      noteVi: 'Tỏa nhiệt địa nhiệt ~10¹⁴ W — thiên thể núi lửa mạnh nhất hệ Mặt Trời',
      noteEn: '~100 TW total internal tidal heat flow across Io’s surface',
    },
    tidalHeating: {
      active: true,
      powerGW: 100000,
      flexAmplitudeNorm: 0.032,
      peakTempBoostK: 420,
      noteVi: 'Vỏ đá dâng hạ tới 100 m mỗi chu kỳ quỹ đạo 1.77 ngày quanh Sao Mộc',
      noteEn: 'Solid surface flexes up to 100 m every 1.77-day eccentric orbit',
    },
  },

  europa: {
    id: 'europa',
    nameVi: 'Vệ tinh Europa',
    nameEn: 'Europa',
    radiusKm: 1560.8,
    layers: [
      l('metallic_core', 'Lõi Sắt-Niken', 'Metallic Fe-Ni Core', 0, 0.38, '968 – 1,561 km', '1,400 K', '4 GPa', 'liquid', 'Lõi kim loại đặc ở trung tâm', 'Dense iron-nickel core', '#fbbf24', '#b45309'),
      l('rocky_mantle', 'Manti Đá Thủy Nhiệt', 'Silicate Mantle & Hydrothermal Vents', 0.38, 0.9, '156 – 968 km', '600 – 1,200 K', '0.3 – 3.5 GPa', 'solid', 'Đáy biển đá có thể tồn tại miệng phun thủy nhiệt nuôi sinh quyển ngầm', 'Rocky seafloor hosting tidal-heated hydrothermal vents', '#78716c', '#44403c'),
      l('subsurface_ocean', 'Đại Dương Nước Mặn Ngầm (~100 km)', 'Global Subsurface Saltwater Ocean', 0.9, 0.985, '23 – 156 km', '273 K', '0.05 – 0.2 GPa', 'liquid', 'Chứa lượng nước lỏng gấp ~2 lần toàn bộ đại dương Trái Đất', 'Conductive saline ocean (~2× Earth ocean volume) detected by Galileo', '#0284c7', '#0369a1'),
      l('ice_shell', 'Vỏ Băng Nứt Gãy Lineae', 'Fractured Water-Ice Shell', 0.985, 1.0, '0 – 23 km', '100 K', '0 – 0.05 GPa', 'ice', 'Lớp vỏ băng 15–25 km đầy vết nứt muối đỏ và vùng Conamara Chaos', 'Dynamic 15–25 km ice crust laced with irradiated salt lineae', '#e0f2fe', '#7dd3fc'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 8,
      upwellingSpeedCmYr: 6.0,
      taylorColumnCount: 0,
      descriptionVi: 'Chùm băng ấm trồi lên trong vỏ băng tạo địa hình hỗn loạn và vòi nước',
      descriptionEn: 'Warm ice diapirs and ocean thermal plumes driving chaos terrain',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0.12,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Từ trường cảm ứng chứng minh tồn tại lớp nước mặn dẫn điện toàn cầu',
      mechanismEn: 'Induced magnetic dipole proving global conductive saltwater ocean',
    },
    heatFlux: {
      internalHeatWm2: 0.045,
      solarAbsorbedWm2: 4.5,
      internalToSolarRatio: 0.01,
      noteVi: 'Nhiệt thủy triều giữ đại dương ngầm ở trạng thái lỏng vĩnh viễn',
      noteEn: 'Tidal dissipation sustains global liquid ocean beneath frozen shell',
    },
    tidalHeating: {
      active: true,
      powerGW: 12000,
      flexAmplitudeNorm: 0.018,
      peakTempBoostK: 95,
      noteVi: 'Vỏ băng dâng hạ ~30 m theo chu kỳ quỹ đạo 3.55 ngày cùng Io & Ganymede',
      noteEn: '30 m daily ice-shell tide flexes warm ice diapirs and ocean floor',
    },
  },

  ganymede: {
    id: 'ganymede',
    nameVi: 'Vệ tinh Ganymede',
    nameEn: 'Ganymede',
    radiusKm: 2634.1,
    layers: [
      l('iron_core', 'Lõi Sắt Lỏng Sinh Từ Trường', 'Convecting Liquid Iron Core', 0, 0.34, '1,738 – 2,634 km', '1,700 K', '6 GPa', 'liquid', 'Mặt trăng duy nhất trong hệ Mặt Trời sở hữu dynamo từ trường riêng', 'Only solar-system moon generating an active intrinsic dipole dynamo', '#fde047', '#eab308'),
      l('silicate_mantle', 'Manti Đá Silicat', 'Silicate Mantle', 0.34, 0.66, '895 – 1,738 km', '900 – 1,500 K', '1.8 – 5 GPa', 'solid', 'Lớp đá silicat nằm dưới lớp băng áp suất cao', 'Silicate rock mantle underlying high-pressure ice polymorphs', '#71717a', '#3f3f46'),
      l('high_p_ice_ocean', 'Đại Dương Ngầm Kẹp Giữa Băng Áp Cao', 'Sandwiched Brine Ocean & Ice VI', 0.66, 0.94, '158 – 895 km', '265 K', '0.2 – 1.8 GPa', 'liquid', 'Các tầng đại dương mặn kẹp giữa pha băng III, V, VI (hoặc tiếp xúc đá)', 'Deep saline ocean layer(s) bounded by high-pressure ice phases', '#0ea5e9', '#0284c7'),
      l('ice_crust', 'Vỏ Băng Cổ Galileo Regio', 'Cratered Ice Crust', 0.94, 1.0, '0 – 158 km', '110 K', '0 – 0.2 GPa', 'ice', 'Vỏ băng sáng tối xen kẽ với hai vành cực quang đung đưa', 'Silicate-dusted ancient ice plates & bright grooved terrain', '#bae6fd', '#38bdf8'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 6,
      upwellingSpeedCmYr: 1.5,
      taylorColumnCount: 6,
      descriptionVi: 'Đối lưu lõi sắt kết hợp kết tủa tuyết sắt tạo cực quang kép',
      descriptionEn: 'Iron-snow core convection sustaining twin auroral ovals',
    },
    dynamo: {
      active: true,
      strengthMicroTesla: 0.72,
      tiltDeg: 176.0,
      offsetRadii: 0.02,
      mechanismVi: 'Dynamo lưỡng cực nội sinh ~0.72 µT nằm lồng trong từ quyển Sao Mộc',
      mechanismEn: 'Active intrinsic dipole dynamo (~720 nT) nested inside Jupiter’s field',
    },
    heatFlux: {
      internalHeatWm2: 0.012,
      solarAbsorbedWm2: 7.2,
      internalToSolarRatio: 0.0017,
      noteVi: 'Nhiệt phóng xạ lõi đá giữ ấm đại dương sâu hàng trăm km',
      noteEn: 'Radiogenic heat from large rocky mantle maintains deep ocean',
    },
    tidalHeating: {
      active: true,
      powerGW: 480,
      flexAmplitudeNorm: 0.006,
      peakTempBoostK: 22,
      noteVi: 'Nằm ở tầng ngoài cộng hưởng Laplace 1:2:4 nên thủy triều dịu hơn Europa',
      noteEn: 'Outer participant in 1:2:4 Laplace resonance with moderate flexing',
    },
  },

  callisto: {
    id: 'callisto',
    nameVi: 'Vệ tinh Callisto',
    nameEn: 'Callisto',
    radiusKm: 2410.3,
    layers: [
      l('mixed_core', 'Lõi Đá-Băng Phân Dị Một Phần', 'Partially Differentiated Rock-Ice Core', 0, 0.55, '1,085 – 2,410 km', '800 K', '3 GPa', 'solid', 'Hỗn hợp đá silicat và băng phân tách chưa hoàn toàn', 'Incompletely differentiated rock-ice interior (higher moment of inertia)', '#78716c', '#44403c'),
      l('brine_ocean', 'Đại Dương Ngầm Giàu Amoniac', 'Deep Ammonia-Brine Ocean', 0.55, 0.91, '217 – 1,085 km', '255 K', '0.2 – 1.2 GPa', 'liquid', 'Lớp nước mặn mỏng (~10–150 km) chống đóng băng nhờ amoniac NH₃', 'Putative salty ocean mixed with NH3 antifreeze detected magnetically', '#0369a1', '#0c4a6e'),
      l('ice_crust', 'Vỏ Băng Cổ Valhalla Đầy Hố', 'Ancient Heavily Cratered Ice Crust', 0.91, 1.0, '0 – 217 km', '120 K', '0 – 0.2 GPa', 'ice', 'Bề mặt cổ nhất hệ Mặt Trời với hệ vòng đồng tâm Valhalla 3,800 km', 'Ancient carbon-darkened ice crust preserving multi-ring Valhalla basin', '#94a3b8', '#475569'),
    ],
    convectionPlumes: {
      active: false,
      plumeCount: 2,
      upwellingSpeedCmYr: 0.2,
      taylorColumnCount: 0,
      descriptionVi: 'Truyền nhiệt chủ yếu bằng dẫn nhiệt tĩnh qua vỏ băng dày ~200 km',
      descriptionEn: 'Mostly conductive stagnant ice lid with sluggish basal thermal creep',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0.03,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Chỉ có từ trường cảm ứng yếu gợi ý tầng nước ngầm dẫn điện',
      mechanismEn: 'Weak magnetic induction signature pointing to subsurface brine layer',
    },
    heatFlux: {
      internalHeatWm2: 0.004,
      solarAbsorbedWm2: 8.1,
      internalToSolarRatio: 0.0005,
      noteVi: 'Ít chịu thủy triều vì nằm ngoài cộng hưởng Laplace của 3 mặt trăng trong',
      noteEn: 'Outside the 1:2:4 Laplace resonance; minimal tidal dissipation',
    },
    tidalHeating: {
      active: false,
      powerGW: 20,
      flexAmplitudeNorm: 0.001,
      peakTempBoostK: 4,
      noteVi: 'Tác động thủy triều rất nhỏ ở quỹ đạo 26.3 bán kính Sao Mộc',
      noteEn: 'Minimal tidal flexing at 26.3 R_J orbital distance',
    },
  },

  titan: {
    id: 'titan',
    nameVi: 'Vệ tinh Titan',
    nameEn: 'Titan',
    radiusKm: 2574.7,
    layers: [
      l('rock_core', 'Lõi Đá Silicat Ngậm Nước', 'Hydrated Silicate Core', 0, 0.72, '721 – 2,575 km', '1,100 K', '3.5 GPa', 'solid', 'Lõi đá chứa khoáng chất ngậm nước và hữu cơ cổ đại', 'Large hydrated silicate core (~2,000 km radius)', '#78716c', '#57534e'),
      l('subsurface_ocean', 'Đại Dương Ngầm Amoniac-Nước', 'Subsurface NH₃-H₂O Ocean', 0.72, 0.955, '116 – 721 km', '260 K', '0.1 – 0.8 GPa', 'liquid', 'Đại dương ngầm giàu amoniac dày ~250 km xác nhận bởi Cassini', 'Deep NH3-enriched liquid ocean inferred from Cassini tidal Love number k2', '#0284c7', '#075985'),
      l('ice_crust', 'Vỏ Băng Đá & Biển Metan Kraken Mare', 'Water-Ice Bedrock & Hydrocarbon Seas', 0.955, 1.0, '0 – 116 km', '94 K', '0 – 0.1 GPa', 'ice', 'Đá gốc bằng băng nước cứng như đá granit, phủ đụn tholin và biển CH₄/C₂H₆', 'Cryogenic water-ice bedrock topped by tholin dunes & liquid methane seas', '#d97706', '#92400e'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 5,
      upwellingSpeedCmYr: 1.0,
      taylorColumnCount: 0,
      descriptionVi: 'Thoát khí metan từ lòng sâu bổ sung liên tục cho bầu khí quyển 1.45 bar',
      descriptionEn: 'Cryovolcanic / convective methane outgassing replenishing 1.45-bar sky',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0.01,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Không có lõi sắt đối lưu tạo dynamo tự thân',
      mechanismEn: 'No intrinsic dynamo; wrapped in Saturn’s magnetospheric plasma',
    },
    heatFlux: {
      internalHeatWm2: 0.008,
      solarAbsorbedWm2: 1.5,
      internalToSolarRatio: 0.0053,
      noteVi: 'Nhiệt phóng xạ đá + thủy triều nhẹ duy trì đại dương ngầm dưới 100 km băng',
      noteEn: 'Radiogenic heat + orbital eccentricity keep NH3-water ocean liquid',
    },
    tidalHeating: {
      active: true,
      powerGW: 320,
      flexAmplitudeNorm: 0.007,
      peakTempBoostK: 18,
      noteVi: 'Lực thủy triều Cassini đo được biến dạng vỏ ~10 m mỗi quỹ đạo 15.9 ngày',
      noteEn: '~10 m orbital tidal bulge measured by Cassini gravity passes',
    },
  },

  enceladus: {
    id: 'enceladus',
    nameVi: 'Vệ tinh Enceladus',
    nameEn: 'Enceladus',
    radiusKm: 252.1,
    layers: [
      l('porous_core', 'Lõi Đá Xốp Nóng Thủy Nhiệt', 'Porous Hydrothermal Rocky Core', 0, 0.74, '66 – 252 km', '400 – 900 K', '0.03 GPa', 'solid', 'Lõi silicat xốp thấm nước biển ấm tạo khí H₂ phân tử (Cassini)', 'Porous chondritic core percolated by heated ocean water producing H2', '#a8a29e', '#57534e'),
      l('global_ocean', 'Đại Dương Toàn Cầu Giàu Muối & H₂', 'Global Saline Hydrothermal Ocean', 0.74, 0.92, '20 – 66 km', '273 – 363 K', '0.005 – 0.03 GPa', 'liquid', 'Đại dương ấm vùng đáy biển cực Nam nuôi nguồn sống hóa tổng hợp', 'Global liquid ocean heated to ~90°C vents at the South Polar seafloor', '#0ea5e9', '#0369a1'),
      l('ice_shell', 'Vỏ Băng Mỏng & 4 Vết Nứt Vằn Hổ', 'Thin Ice Shell & Tiger Stripes', 0.92, 1.0, '0 – 20 km', '75 K', '0 – 0.005 GPa', 'ice', 'Vỏ mỏng chỉ ~5 km ở Nam cực phun vòi băng nước lên vành đai E Sao Thổ', 'Ice shell thinning to <5 km at South Pole feeding Saturn’s E-ring plumes', '#f0f9ff', '#bae6fd'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 7,
      upwellingSpeedCmYr: 14.0,
      taylorColumnCount: 0,
      descriptionVi: 'Chùm nước nóng đáy đại dương dâng thẳng tới 4 khe Tiger Stripes cực Nam',
      descriptionEn: 'Hydrothermal plumes rising from porous core to South Polar Tiger Stripes',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0.01,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Tạo dòng điện cảm ứng dọc đường sức nối từ trường Sao Thổ',
      mechanismEn: 'Plume-plasma currents link Enceladus directly to Saturn’s aurora',
    },
    heatFlux: {
      internalHeatWm2: 0.02,
      solarAbsorbedWm2: 0.4,
      internalToSolarRatio: 0.05,
      noteVi: 'Tỏa ~15.8 GW tập trung ở địa hào Nam cực (Cassini CIRS)',
      noteEn: '~15.8 GW localized South Polar heat anomaly measured by Cassini',
    },
    tidalHeating: {
      active: true,
      powerGW: 15.8,
      flexAmplitudeNorm: 0.024,
      peakTempBoostK: 140,
      noteVi: 'Cộng hưởng 2:1 với Dione nhào nặn lõi đá xốp giữ nhiệt cho vòi phun băng',
      noteEn: '2:1 resonance with Dione flexes porous core & South Polar ice faults',
    },
  },

  mimas: {
    id: 'mimas',
    nameVi: 'Vệ tinh Mimas',
    nameEn: 'Mimas',
    radiusKm: 198.2,
    layers: [
      l('silicate_core', 'Lõi Đá Silicat Hình Elip', 'Ellipsoidal Silicate Core', 0, 0.56, '87 – 198 km', '240 K', '0.015 GPa', 'solid', 'Lõi đá hình bầu dục hoặc vỏ rung lắc mạnh (libration)', 'Rocky core inferred from Cassini orbital libration measurements', '#78716c', '#44403c'),
      l('young_ocean', 'Đại Dương Ngầm Trẻ (20–30 km)', 'Young Subsurface Ocean', 0.56, 0.88, '24 – 87 km', '270 K', '0.004 – 0.015 GPa', 'liquid', 'Nghiên cứu 2024 chỉ ra đại dương mới hình thành dưới lớp băng 24 km', 'Recently formed global ocean ~24 km below the cratered crust', '#38bdf8', '#0284c7'),
      l('ice_crust', 'Vỏ Băng Hố Khổng Lồ Herschel', 'Cratered Ice Crust (Herschel)', 0.88, 1.0, '0 – 24 km', '70 K', '0 – 0.004 GPa', 'ice', 'Hố va chạm Herschel 130 km và bản đồ nhiệt hình Pac-Man', 'Ancient icy surface scarred by 130 km Herschel Crater & thermal Pac-Man', '#e2e8f0', '#94a3b8'),
    ],
    convectionPlumes: {
      active: false,
      plumeCount: 1,
      upwellingSpeedCmYr: 0.4,
      taylorColumnCount: 0,
      descriptionVi: 'Không phun trào bề mặt dù có nguồn nhiệt thủy triều mới khởi phát',
      descriptionEn: 'Stealth ocean world without surface cryo-plumes yet',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Không có dynamo từ trường nội sinh',
      mechanismEn: 'No intrinsic dynamo',
    },
    heatFlux: {
      internalHeatWm2: 0.005,
      solarAbsorbedWm2: 0.9,
      internalToSolarRatio: 0.0055,
      noteVi: 'Thủy triều hiện tại duy trì đại dương trẻ dù hố Herschel vẫn nguyên vẹn',
      noteEn: 'Orbital precession & tidal heating sustain young hidden ocean',
    },
    tidalHeating: {
      active: true,
      powerGW: 4.2,
      flexAmplitudeNorm: 0.012,
      peakTempBoostK: 45,
      noteVi: 'Độ lệch tâm 0.0196 tạo nhào nặn thủy triều gần Sao Thổ',
      noteEn: 'Eccentricity 0.0196 near Saturn generates significant tidal flexing',
    },
  },

  iapetus: {
    id: 'iapetus',
    nameVi: 'Vệ tinh Iapetus',
    nameEn: 'Iapetus',
    radiusKm: 734.5,
    layers: [
      l('silicate_core', 'Lõi Đá Silicat Nhỏ', 'Small Silicate Core', 0, 0.38, '455 – 735 km', '320 K', '0.18 GPa', 'solid', 'Mật độ trung bình thấp 1.088 g/cm³ (~80% băng nước, ~20% đá)', 'Low-density 1.088 g/cm³ body (~20% rock core, ~80% ice)', '#94a3b8', '#475569'),
      l('ice_mantle', 'Manti Băng Nước Đông Cứng Cổ Đại', 'Frozen Fossil-Bulge Ice Mantle', 0.38, 0.94, '44 – 455 km', '150 – 250 K', '0.02 – 0.18 GPa', 'ice', 'Giữ nguyên khối phình hóa thạch thời quay nhanh 16 giờ/vòng', 'Rigid ice mantle preserving a fossil 16-hour spin oblate bulge', '#cbd5e1', '#64748b'),
      l('yin_yang_crust', 'Vỏ Băng Âm-Dương & Sống Núi 20 km', 'Two-Tone Crust & Equatorial Ridge', 0.94, 1.0, '0 – 44 km', '110 K', '0 – 0.02 GPa', 'ice', 'Nửa trước tối đen bụi Phoebe, nửa sau tuyết trắng kèm sống núi xích đạo 20 km', 'Cassini Regio dark leading hemisphere & 20 km tall equatorial wall', '#a1a1aa', '#27272a'),
    ],
    convectionPlumes: {
      active: false,
      plumeCount: 0,
      upwellingSpeedCmYr: 0,
      taylorColumnCount: 0,
      descriptionVi: 'Đóng băng hoàn toàn sớm sau khi hình thành, bảo tồn hình dạng hóa thạch',
      descriptionEn: 'Early conductive freeze-out preserved fossil triaxial bulge & ridge',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Không có dynamo',
      mechanismEn: 'No magnetic dynamo',
    },
    heatFlux: {
      internalHeatWm2: 0.0005,
      solarAbsorbedWm2: 1.4,
      internalToSolarRatio: 0.00035,
      noteVi: 'Bán cầu tối Cassini Regio hấp thụ nhiệt Mặt Trời gấp 10× vùng băng trắng',
      noteEn: 'Dark leading hemisphere drives thermal segregation of water ice',
    },
    tidalHeating: {
      active: false,
      powerGW: 0.05,
      flexAmplitudeNorm: 0.0001,
      peakTempBoostK: 0,
      noteVi: 'Quỹ đạo rất xa (3.56 triệu km) nên thủy triều gần như bằng 0',
      noteEn: 'Distant 3.56M km orbit experiences negligible modern tidal heating',
    },
  },

  triton: {
    id: 'triton',
    nameVi: 'Vệ tinh Triton',
    nameEn: 'Triton',
    radiusKm: 1353.4,
    layers: [
      l('rock_metal_core', 'Lõi Đá-Kim Loại Lớn (~65%)', 'Large Rock-Metal Core', 0, 0.68, '433 – 1,353 km', '900 K', '2.2 GPa', 'solid', 'Vật thể vành đai Kuiper bị bắt giữ mang lõi đá lớn khác thường', 'Captured KBO with large rocky-metallic core accounting for ~2/3 of mass', '#78716c', '#44403c'),
      l('subsurface_ocean', 'Đại Dương Ngầm Amoniac-Nước', 'Ammonia-Water Subsurface Ocean', 0.68, 0.91, '122 – 433 km', '250 K', '0.15 – 0.6 GPa', 'liquid', 'Nhiệt thủy triều độ nghiêng lớn giữ tầng nước ngầm chưa đóng băng hết', 'Obliquity-tide maintained liquid ocean layer above the rocky core', '#0ea5e9', '#0369a1'),
      l('cantaloupe_crust', 'Vỏ Băng Nitơ & Dưa Lưới Cantaloupe', 'Nitrogen/Water-Ice Cantaloupe Crust', 0.91, 1.0, '0 – 122 km', '38 K', '0 – 0.15 GPa', 'ice', 'Các vòi nitơ đen phun cao 8 km và địa hình dưa lưới tái tạo trẻ', 'Cryogenic 38 K N2/CH4 frost crust hosting 8 km dark nitrogen geysers', '#fbcfe8', '#9d174d'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 5,
      upwellingSpeedCmYr: 2.2,
      taylorColumnCount: 0,
      descriptionVi: 'Diapir băng ấm nhào nặn địa hình vỏ dưa lưới và geyser nitơ',
      descriptionEn: 'Ice diapirism sculpting cantaloupe terrain & volatile resurfacing',
    },
    dynamo: {
      active: false,
      strengthMicroTesla: 0,
      tiltDeg: 0,
      offsetRadii: 0,
      mechanismVi: 'Tương tác từ trường nghiêng 47° của Sao Hải Vương',
      mechanismEn: 'No intrinsic dynamo; interacts with Neptune’s offset magnetosphere',
    },
    heatFlux: {
      internalHeatWm2: 0.009,
      solarAbsorbedWm2: 0.42,
      internalToSolarRatio: 0.021,
      noteVi: 'Tỏa nhiệt từ thủy triều nghịch hành cộng phóng xạ lõi đá',
      noteEn: 'Retrograde obliquity tides + rocky core radiogenic decay',
    },
    tidalHeating: {
      active: true,
      powerGW: 180,
      flexAmplitudeNorm: 0.011,
      peakTempBoostK: 38,
      noteVi: 'Độ nghiêng quỹ đạo nghịch hành 156.8° gây ứng suất thủy triều duy trì đại dương',
      noteEn: 'High-obliquity retrograde orbit maintains subsurface ocean warmth',
    },
  },

  dwarf_ceres: {
    id: 'dwarf_ceres',
    nameVi: 'Hành tinh lùn Ceres',
    nameEn: 'Dwarf Planet Ceres',
    radiusKm: 469.7,
    layers: [
      l('muddy_mantle', 'Lõi Bùn Silicat Ngậm Nước', 'Hydrated Muddy Silicate Core', 0, 0.78, '103 – 470 km', '260 – 450 K', '0.12 GPa', 'solid', 'Khoáng vật sét ngậm nước bão hòa muối (Dawn)', 'Phyllosilicate muddy rock core saturated with residual brines', '#78716c', '#44403c'),
      l('brine_reservoir', 'Túi Nước Muối Ngầm Occator', 'Deep Crustal Brine Reservoir', 0.78, 0.92, '38 – 103 km', '245 K', '0.02 – 0.08 GPa', 'liquid', 'Bể nước muối sâu nuôi vòm muối natri cacbonat và núi lửa băng Ahuna Mons', 'Subsurface carbonate brine reservoir feeding Occator Faculae & Ahuna Mons', '#06b6d4', '#0e7490'),
      l('ice_rock_crust', 'Vỏ Băng-Đá Giàu Clathrat', 'Clathrate-Rich Ice-Rock Crust', 0.92, 1.0, '0 – 38 km', '168 K', '0 – 0.02 GPa', 'ice', 'Vỏ cứng chứa muối, băng và clathrat khí ngăn miệng hố lún sụp', 'Strong clathrate hydrate & salt-rich crust preserving sharp crater rims', '#9ca3af', '#4b5563'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 3,
      upwellingSpeedCmYr: 0.5,
      taylorColumnCount: 0,
      descriptionVi: 'Khối nước muối đậm đặc trồi lên tạo núi lửa băng Ahuna Mons cao 4 km',
      descriptionEn: 'Cryomagma brine diapirism extruding Ahuna Mons dome',
    },
    dynamo: { active: false, strengthMicroTesla: 0, tiltDeg: 0, offsetRadii: 0, mechanismVi: 'Không có dynamo', mechanismEn: 'No intrinsic dynamo' },
    heatFlux: { internalHeatWm2: 0.002, solarAbsorbedWm2: 145, internalToSolarRatio: 0.000014, noteVi: 'Bể muối duy trì nhờ muối hạ điểm đóng băng + lớp vỏ cách nhiệt clathrat', noteEn: 'Brine pockets survive via freezing-point depression & clathrate insulation' },
    tidalHeating: { active: false, powerGW: 0.1, flexAmplitudeNorm: 0.0002, peakTempBoostK: 1, noteVi: 'Đơn độc ở vành đai chính, không có mặt trăng lớn', noteEn: 'Isolated in main belt without major tidal companion' },
  },

  dwarf_pluto: {
    id: 'dwarf_pluto',
    nameVi: 'Hành tinh lùn Pluto',
    nameEn: 'Dwarf Planet Pluto',
    radiusKm: 1188.3,
    layers: [
      l('rock_core', 'Lõi Đá Silicat Lớn (~70% đường kính)', 'Large Silicate Core', 0, 0.7, '356 – 1,188 km', '750 K', '1.4 GPa', 'solid', 'Lõi đá đường kính ~1,700 km sinh nhiệt phóng xạ đều đặn', 'Large ~1,700 km silicate rock core supplying radiogenic heat', '#78716c', '#57534e'),
      l('ocean', 'Đại Dương Ngầm dưới Sputnik Planitia', 'Subsurface Water-Ammonia Ocean', 0.7, 0.87, '154 – 356 km', '265 K', '0.1 – 0.3 GPa', 'liquid', 'Lớp nước ngầm ~100 km khiến vỏ đóng băng nứt giãn (không co rút)', 'Subsurface ocean inferred from extensional faults & Sputnik Planitia alignment', '#0ea5e9', '#0369a1'),
      l('water_ice_shell', 'Vỏ Băng Nước Cứng & Clathrat', 'Clathrate-Insulated Water-Ice Shell', 0.87, 0.985, '18 – 154 km', '100 – 250 K', '0.01 – 0.1 GPa', 'ice', 'Nền núi Tenzing Montes cao 3.5 km bằng băng nước cứng như đá', 'Rigid cryogenic water-ice bedrock supporting 3.5 km Tenzing Montes', '#cbd5e1', '#64748b'),
      l('nitrogen_glacier', 'Băng Trái Tim Nitơ Đối Lưu', 'Convecting N₂/CO/CH₄ Glacier Layer', 0.985, 1.0, '0 – 18 km', '44 K', '0 – 0.01 GPa', 'ice', 'Các ô đối lưu đa giác băng nitơ tại bồn địa Sputnik Planitia', 'Slowly convecting polygonal nitrogen-ice glaciers in Sputnik Planitia', '#fde68a', '#b45309'),
    ],
    convectionPlumes: {
      active: true,
      plumeCount: 6,
      upwellingSpeedCmYr: 2.0,
      taylorColumnCount: 0,
      descriptionVi: 'Đối lưu băng nitơ rắn bề mặt (chu kỳ ~500,000 năm/lần lật)',
      descriptionEn: 'Solid-state nitrogen glacier convection cells inside Sputnik Planitia',
    },
    dynamo: { active: false, strengthMicroTesla: 0, tiltDeg: 0, offsetRadii: 0, mechanismVi: 'Không có dynamo', mechanismEn: 'No magnetic dynamo' },
    heatFlux: { internalHeatWm2: 0.004, solarAbsorbedWm2: 0.65, internalToSolarRatio: 0.006, noteVi: 'Lớp khí clathrat cách nhiệt giúp đại dương ngầm tồn tại tới ngày nay', noteEn: 'Gas-hydrate clathrate cap insulates subsurface ocean over 4.5 Gyr' },
    tidalHeating: { active: true, powerGW: 2, flexAmplitudeNorm: 0.002, peakTempBoostK: 6, noteVi: 'Đã khóa thủy triều đôi vĩnh viễn với vệ tinh Charon', noteEn: 'Mutually tidally locked binary system with Charon' },
  },

  dwarf_haumea: {
    id: 'dwarf_haumea',
    nameVi: 'Hành tinh lùn Haumea',
    nameEn: 'Dwarf Planet Haumea',
    radiusKm: 780,
    layers: [
      l('rock_core', 'Lõi Đá Đặc Phân Dị', 'Dense Differentiated Rock Core', 0, 0.72, '218 – 780 km', '320 K', '0.5 GPa', 'solid', 'Lõi đá đặc khối lượng lớn giữ tỷ trọng trung bình ~2.0 g/cm³', 'Dense silicate core yielding ~2.0 g/cm3 bulk density', '#71717a', '#3f3f46'),
      l('crystalline_ice', 'Lớp Băng Tinh Thể Tinh Khiết', 'Crystalline Water-Ice Mantle & Crust', 0.72, 0.96, '31 – 218 km', '60 – 180 K', '0.01 – 0.2 GPa', 'ice', 'Va chạm cổ tách lớp vỏ băng dày để lại đốm đỏ sẫm và vành bụi', 'Crystalline H2O ice mantle fractured by giant impact forming ring & moons', '#e0f2fe', '#7dd3fc'),
      l('surface_frost', 'Bề Mặt Ellipsoid Quay 3.9h & Đốm Đỏ', '3.9h Ellipsoid Frost & Red Spot', 0.96, 1.0, '0 – 31 km', '32 K', '0 – 0.01 GPa', 'ice', 'Quay 3.9 giờ/vòng kéo dẹt thành khối bầu dục kèm vết tholin đỏ', 'Rapid 3.9-hour triaxial spin crust with organic red impact patch', '#f8fafc', '#cbd5e1'),
    ],
    convectionPlumes: { active: false, plumeCount: 0, upwellingSpeedCmYr: 0, taylorColumnCount: 0, descriptionVi: 'Mất lớp phủ nhẹ sau va chạm lớn tạo họ tiểu hành tinh Haumea', descriptionEn: 'Post-impact cooled triaxial body', },
    dynamo: { active: false, strengthMicroTesla: 0, tiltDeg: 0, offsetRadii: 0, mechanismVi: 'Không có dynamo', mechanismEn: 'No intrinsic dynamo' },
    heatFlux: { internalHeatWm2: 0.001, solarAbsorbedWm2: 0.25, internalToSolarRatio: 0.004, noteVi: 'Băng nước tinh thể bề mặt được làm mới nhẹ bởi bức xạ & va chạm', noteEn: 'Radiogenic cooling preserves crystalline ice signature' },
    tidalHeating: { active: false, powerGW: 0.2, flexAmplitudeNorm: 0.0005, peakTempBoostK: 1, noteVi: 'Biến dạng ly tâm quay nhanh chi phối hình học hơn thủy triều', noteEn: 'Centrifugal triaxial elongation dominates over tidal flexing' },
  },

  dwarf_makemake: {
    id: 'dwarf_makemake',
    nameVi: 'Hành tinh lùn Makemake',
    nameEn: 'Dwarf Planet Makemake',
    radiusKm: 715,
    layers: [
      l('rock_core', 'Lõi Đá Silicat', 'Silicate Rock Core', 0, 0.65, '250 – 715 km', '420 K', '0.4 GPa', 'solid', 'Lõi đá đặc chiếm ~65% bán kính', 'Silicate core (~65% radius)', '#78716c', '#44403c'),
      l('ice_mantle', 'Manti Băng Nước & D/H Nguyên Thủy', 'Water-Ice Mantle (JWST)', 0.65, 0.95, '36 – 250 km', '140 K', '0.01 – 0.15 GPa', 'ice', 'Băng nước nền bền vững dưới lớp metan bề mặt', 'Water-ice mantle beneath radiatively altered surface', '#94a3b8', '#475569'),
      l('methane_tholin', 'Vỏ Tuyết Metan & Tholin Đỏ', 'Methane Pellets & Tholin Crust', 0.95, 1.0, '0 – 36 km', '35 K', '0 – 0.01 GPa', 'ice', 'Hạt metan kích thước cm rải trên tholin đỏ cam (tương tự JWST)', 'Centimeter-scale CH4 frost & reddish tholin crust', '#fdba74', '#c2410c'),
    ],
    convectionPlumes: { active: false, plumeCount: 1, upwellingSpeedCmYr: 0.1, taylorColumnCount: 0, descriptionVi: 'Báo hiệu hoạt động địa nhiệt nhẹ hoặc khí thoát qua vết nứt băng (JWST)', descriptionEn: 'JWST hints at localized geothermal methane replenishment', },
    dynamo: { active: false, strengthMicroTesla: 0, tiltDeg: 0, offsetRadii: 0, mechanismVi: 'Không có dynamo', mechanismEn: 'No intrinsic dynamo' },
    heatFlux: { internalHeatWm2: 0.001, solarAbsorbedWm2: 0.18, internalToSolarRatio: 0.0055, noteVi: 'Không có khí quyển bền vững do thoát hơi nhanh hơn Pluto', noteEn: 'Lacks permanent global N2 atmosphere' },
    tidalHeating: { active: false, powerGW: 0.05, flexAmplitudeNorm: 0.0001, peakTempBoostK: 0, noteVi: 'Vệ tinh MK 2 quá nhỏ để gây thủy triều', noteEn: 'Small moon MK 2 imparts negligible tides' },
  },

  dwarf_eris: {
    id: 'dwarf_eris',
    nameVi: 'Hành tinh lùn Eris',
    nameEn: 'Dwarf Planet Eris',
    radiusKm: 1163,
    layers: [
      l('rock_core', 'Lõi Đá Silicat Khổng Lồ (~85% khối lượng)', 'Massive Silicate Core', 0, 0.78, '256 – 1,163 km', '650 K', '1.8 GPa', 'solid', 'Tỷ trọng cao 2.43 g/cm³ cho thấy lõi đá lớn nhất nhóm hành tinh lùn lớn', 'High 2.43 g/cm³ density implies huge differentiated rocky core', '#64748b', '#334155'),
      l('convective_ice', 'Lớp Băng Nước Đối Lưu Ấm (JWST)', 'Convecting Water-Ice Mantle', 0.78, 0.96, '47 – 256 km', '180 K', '0.02 – 0.25 GPa', 'ice', 'Phổ D/H JWST chứng tỏ lớp băng tuần hoàn và giải phóng CH₄ từ lõi', 'JWST D/H ratio shows active ice mantle convection & CH4 renewal', '#cbd5e1', '#64748b'),
      l('methane_snow', 'Vỏ Tuyết Metan Siêu Sáng (Albedo 0.96)', 'Bright Condensed Methane Crust (0.96 Albedo)', 0.96, 1.0, '0 – 47 km', '30 K', '0 – 0.02 GPa', 'ice', 'Khí quyển đóng băng hoàn toàn thành tuyết metan trắng xóa ở viễn nhật 97 AU', 'Frozen methane/nitrogen frost yielding 0.96 albedo near aphelion', '#f8fafc', '#e2e8f0'),
    ],
    convectionPlumes: { active: true, plumeCount: 3, upwellingSpeedCmYr: 0.4, taylorColumnCount: 0, descriptionVi: 'Đối lưu băng chậm giúp duy trì nguồn cung metan từ lòng đá ra bề mặt', descriptionEn: 'Sluggish ice convection cycling interior methane to surface', },
    dynamo: { active: false, strengthMicroTesla: 0, tiltDeg: 0, offsetRadii: 0, mechanismVi: 'Không có dynamo', mechanismEn: 'No intrinsic dynamo' },
    heatFlux: { internalHeatWm2: 0.004, solarAbsorbedWm2: 0.05, internalToSolarRatio: 0.08, noteVi: 'Ở khoảng cách 68 AU nhiệt phóng xạ lõi chiếm tỷ lệ đáng kể so với nắng yếu', noteEn: 'At 68–97 AU, radiogenic core flux is ~8% of faint solar input' },
    tidalHeating: { active: true, powerGW: 1.2, flexAmplitudeNorm: 0.001, peakTempBoostK: 4, noteVi: 'Khóa thủy triều với vệ tinh Dysnomia giúp chậm lại chu kỳ quay', noteEn: 'Mutually synchronized with Dysnomia via ancient tidal torque' },
  },

  dwarf_sedna: {
    id: 'dwarf_sedna',
    nameVi: 'Hành tinh lùn Sedna',
    nameEn: 'Dwarf Planet Sedna',
    radiusKm: 497,
    layers: [
      l('rock_core', 'Lõi Đá Cổ Đám Mây Oort Trong', 'Primordial Inner-Oort Rock Core', 0, 0.58, '209 – 497 km', '280 K', '0.16 GPa', 'solid', 'Hỗn hợp silicat và chất hữu cơ nguyên thủy từ thuở sơ khai Hệ Mặt Trời', 'Primordial silicate-chondritic core', '#78716c', '#44403c'),
      l('ice_mantle', 'Manti Băng Nước Đông Lạnh Sâu', 'Deep Cryogenic Water-Ice Mantle', 0.58, 0.94, '30 – 209 km', '70 – 180 K', '0.01 – 0.1 GPa', 'ice', 'Có thể từng chứa lớp nước ngầm mỏng thời kỳ sơ khai trước khi đóng băng', 'Frozen water-ice mantle (possible extinct early brine ocean)', '#94a3b8', '#475569'),
      l('tholin_crust', 'Vỏ Băng Tholin Đỏ Thẫm', 'Dark Red Tholin & Methane Crust', 0.94, 1.0, '0 – 30 km', '12 – 33 K', '0 – 0.01 GPa', 'ice', 'Một trong những bề mặt đỏ nhất Hệ Mặt Trời ở quỹ đạo cực dẹt 76..937 AU', 'Ultra-red irradiated tholin crust at 76–937 AU', '#b91c1c', '#7f1d1d'),
    ],
    convectionPlumes: { active: false, plumeCount: 0, upwellingSpeedCmYr: 0, taylorColumnCount: 0, descriptionVi: 'Đóng băng tĩnh lặng sâu trong vùng ngoài cùng Hệ Mặt Trời', descriptionEn: 'Conductively frozen inner-Oort relic' },
    dynamo: { active: false, strengthMicroTesla: 0, tiltDeg: 0, offsetRadii: 0, mechanismVi: 'Không có dynamo', mechanismEn: 'No intrinsic dynamo' },
    heatFlux: { internalHeatWm2: 0.0004, solarAbsorbedWm2: 0.002, internalToSolarRatio: 0.2, noteVi: 'Bức xạ Mặt Trời ở 76–937 AU cực yếu nên nhiệt phóng xạ còn sót lại khá đáng kể', noteEn: 'Faint insolation at 76–937 AU leaves radiogenic heat non-trivial' },
    tidalHeating: { active: false, powerGW: 0, flexAmplitudeNorm: 0, peakTempBoostK: 0, noteVi: 'Không có mặt trăng lớn', noteEn: 'No tidal heating' },
  },

  dwarf_quaoar: {
    id: 'dwarf_quaoar',
    nameVi: 'Hành tinh lùn Quaoar',
    nameEn: 'Dwarf Planet Quaoar',
    radiusKm: 555,
    layers: [
      l('rock_core', 'Lõi Đá Silicat Tỷ Trọng Cao', 'Dense Silicate Core', 0, 0.64, '200 – 555 km', '350 K', '0.24 GPa', 'solid', 'Lõi đá đặc chiếm ~64% bán kính giải thích mật độ 1.99 g/cm³', 'Dense rocky core matching 1.99 g/cm³ bulk density', '#78716c', '#44403c'),
      l('cryo_ice', 'Manti Băng Nước Tinh Thể', 'Crystalline Water-Ice Mantle', 0.64, 0.94, '33 – 200 km', '120 K', '0.01 – 0.12 GPa', 'ice', 'Phổ băng nước tinh thể 1.65 µm chứng tỏ có núi lửa băng tái tạo trong quá khứ', 'Crystalline water-ice mantle refreshed by past cryovolcanism', '#cbd5e1', '#64748b'),
      l('ethane_crust', 'Vỏ Etan-Metan Đỏ & Vành Ngoài Roche', 'Red Ethane-Methane Crust', 0.94, 1.0, '0 – 33 km', '41 K', '0 – 0.01 GPa', 'ice', 'Sở hữu cặp vành đai kép Q1R/Q2R nằm vượt ra ngoài giới hạn Roche', 'Reddish ethane/methane crust orbited by double rings beyond Roche limit', '#dc2626', '#7f1d1d'),
    ],
    convectionPlumes: { active: false, plumeCount: 1, upwellingSpeedCmYr: 0.1, taylorColumnCount: 0, descriptionVi: 'Bằng chứng băng nước tinh thể cho thấy từng có hoạt động tái tạo bề mặt', descriptionEn: 'Residual crystalline ice implies episodic cryovolcanic resurfacing' },
    dynamo: { active: false, strengthMicroTesla: 0, tiltDeg: 0, offsetRadii: 0, mechanismVi: 'Không có dynamo', mechanismEn: 'No intrinsic dynamo' },
    heatFlux: { internalHeatWm2: 0.0009, solarAbsorbedWm2: 0.21, internalToSolarRatio: 0.0043, noteVi: 'Giữ vành đai xa 7.4 bán kính nhờ va chạm đàn hồi lạnh hoặc cộng hưởng Weywot', noteEn: 'Maintains rings beyond classical Roche limit via cold elastic collisions' },
    tidalHeating: { active: false, powerGW: 0.05, flexAmplitudeNorm: 0.0002, peakTempBoostK: 0, noteVi: 'Vệ tinh Weywot cộng hưởng quỹ đạo với cặp vành ngoài Roche', noteEn: 'Weywot resonates with outer rings without strong internal heating' },
  },
};

export function getPlanetaryInteriorProfile(bodyId: string): PlanetaryInteriorProfile {
  return PLANETARY_INTERIORS_DATA[bodyId] ?? PLANETARY_INTERIORS_DATA.earth;
}

export function getHeatFluxComparison(bodyId: string): HeatFluxSpec & { bodyId: string } {
  const profile = getPlanetaryInteriorProfile(bodyId);
  return {
    bodyId: profile.id,
    ...profile.heatFlux,
  };
}
