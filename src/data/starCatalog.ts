export interface NamedStarSpec {
  ra: number;
  dec: number;
  color: string;
  distancePc?: number;
}

export interface StarCalloutSpec {
  ra: number;
  dec: number;
  dRa: number;
  dDec: number;
  labelVi: string;
  labelEn: string;
  accent: string;
}

export type ConstellationGroup = 'zodiac' | 'north_south';

export interface ConstellationSpec {
  id: string;
  constellationGroup: ConstellationGroup;
  labelVi: string;
  labelEn: string;
  raHours: number;
  decDeg: number;
  pairs: ReadonlyArray<readonly [[number, number], [number, number]]>;
  featuredStars: ReadonlyArray<NamedStarSpec>;
  callouts: ReadonlyArray<StarCalloutSpec>;
}

export interface BrightNavStar {
  id: string;
  nameVi: string;
  nameEn: string;
  raHours: number;
  decDeg: number;
  mag: number;
  color: string;
}

export const CONSTELLATION_SPECS: ReadonlyArray<ConstellationSpec> = [
  {
    id: 'constellation_orion',
    constellationGroup: 'north_south',
    labelVi: '✦ LẠP HỘ · ORION',
    labelEn: '✦ ORION · THE HUNTER',
    raHours: 5.58,
    decDeg: -1.2,
    pairs: [
      [[5.92, 7.41], [5.59, 9.93]],
      [[5.59, 9.93], [5.42, 6.35]],
      [[5.92, 7.41], [5.68, -1.94]],
      [[5.42, 6.35], [5.53, -0.3]],
      [[5.53, -0.3], [5.6, -1.2]],
      [[5.6, -1.2], [5.68, -1.94]],
      [[5.68, -1.94], [5.8, -9.67]],
      [[5.53, -0.3], [5.24, -8.2]],
      [[5.8, -9.67], [5.24, -8.2]],
      [[5.6, -1.2], [5.59, -5.39]],
    ],
    featuredStars: [
      { ra: 5.92, dec: 7.41, color: '#ff5722', distancePc: 168.0 }, // Betelgeuse (~548 ly)
      { ra: 5.24, dec: -8.2, color: '#38bdf8', distancePc: 264.0 }, // Rigel (~860 ly)
      { ra: 5.42, dec: 6.35, color: '#7dd3fc', distancePc: 77.0 },  // Bellatrix (~250 ly)
      { ra: 5.59, dec: 9.93, color: '#e0f2fe', distancePc: 340.0 }, // Meissa (~1100 ly)
      { ra: 5.68, dec: -1.94, color: '#60a5fa', distancePc: 387.0 }, // Alnitak (~1260 ly)
      { ra: 5.6, dec: -1.2, color: '#93c5fd', distancePc: 610.0 },  // Alnilam (~2000 ly)
      { ra: 5.53, dec: -0.3, color: '#60a5fa', distancePc: 368.0 }, // Mintaka (~1200 ly)
      { ra: 5.8, dec: -9.67, color: '#93c5fd', distancePc: 198.0 }, // Saiph (~650 ly)
      { ra: 5.59, dec: -5.39, color: '#e879f9', distancePc: 412.0 }, // M42 Trapezium (~1344 ly)
    ],
    callouts: [
      { ra: 5.92, dec: 7.41, dRa: 0.36, dDec: 1.5, labelVi: 'Betelgeuse (α Ori)', labelEn: 'Betelgeuse (α Ori)', accent: '#fb923c' },
      { ra: 5.24, dec: -8.2, dRa: -0.36, dDec: -1.6, labelVi: 'Rigel (β Ori)', labelEn: 'Rigel (β Ori)', accent: '#38bdf8' },
      { ra: 5.59, dec: -5.39, dRa: -0.38, dDec: 0.0, labelVi: 'Tinh vân M42', labelEn: 'M42 Nebula', accent: '#e879f9' },
    ],
  },
  {
    id: 'constellation_ursa_major',
    constellationGroup: 'north_south',
    labelVi: '✦ ĐẠI HÙNG · BẮC ĐẨU',
    labelEn: '✦ URSA MAJOR · BIG DIPPER',
    raHours: 12.1,
    decDeg: 56.5,
    pairs: [
      [[11.06, 61.75], [11.03, 56.38]],
      [[11.03, 56.38], [11.9, 53.69]],
      [[11.9, 53.69], [12.26, 57.03]],
      [[12.26, 57.03], [11.06, 61.75]],
      [[12.26, 57.03], [12.9, 55.96]],
      [[12.9, 55.96], [13.4, 54.93]],
      [[13.4, 54.93], [13.79, 49.31]],
    ],
    featuredStars: [
      { ra: 11.06, dec: 61.75, color: '#fb923c', distancePc: 37.7 }, // Dubhe
      { ra: 11.03, dec: 56.38, color: '#bae6fd', distancePc: 24.4 }, // Merak
      { ra: 11.9, dec: 53.69, color: '#e0f2fe', distancePc: 25.5 },  // Phecda
      { ra: 12.26, dec: 57.03, color: '#f1f5f9', distancePc: 24.7 }, // Megrez
      { ra: 12.9, dec: 55.96, color: '#7dd3fc', distancePc: 25.3 },  // Alioth
      { ra: 13.4, dec: 54.93, color: '#bae6fd', distancePc: 25.4 },  // Mizar & Alcor
      { ra: 13.79, dec: 49.31, color: '#38bdf8', distancePc: 31.9 }, // Alkaid
    ],
    callouts: [
      { ra: 11.06, dec: 61.75, dRa: -0.45, dDec: 1.8, labelVi: 'Dubhe (α UMa)', labelEn: 'Dubhe (α UMa)', accent: '#fbbf24' },
      { ra: 12.9, dec: 55.96, dRa: 0.0, dDec: 2.2, labelVi: 'Alioth (ε UMa)', labelEn: 'Alioth (ε UMa)', accent: '#7dd3fc' },
      { ra: 13.79, dec: 49.31, dRa: 0.45, dDec: -1.6, labelVi: 'Alkaid (η UMa)', labelEn: 'Alkaid (η UMa)', accent: '#38bdf8' },
    ],
  },
  {
    id: 'constellation_cassiopeia',
    constellationGroup: 'north_south',
    labelVi: '✦ THIÊN HẬU · CASSIOPEIA',
    labelEn: '✦ CASSIOPEIA · QUEEN',
    raHours: 1.05,
    decDeg: 60.2,
    pairs: [
      [[0.15, 59.15], [0.68, 56.54]],
      [[0.68, 56.54], [0.95, 60.72]],
      [[0.95, 60.72], [1.43, 60.24]],
      [[1.43, 60.24], [1.91, 63.67]],
    ],
    featuredStars: [
      { ra: 0.15, dec: 59.15, color: '#fde68a', distancePc: 16.8 },  // Caph
      { ra: 0.68, dec: 56.54, color: '#fb923c', distancePc: 70.0 },  // Schedar
      { ra: 0.95, dec: 60.72, color: '#38bdf8', distancePc: 168.0 }, // Gamma Cas
      { ra: 1.43, dec: 60.24, color: '#e0f2fe', distancePc: 30.5 },  // Ruchbah
      { ra: 1.91, dec: 63.67, color: '#7dd3fc', distancePc: 126.0 }, // Segin
    ],
    callouts: [
      { ra: 0.68, dec: 56.54, dRa: -0.35, dDec: -2.0, labelVi: 'Schedar (α Cas)', labelEn: 'Schedar (α Cas)', accent: '#fb923c' },
      { ra: 0.95, dec: 60.72, dRa: 0.0, dDec: 2.2, labelVi: 'Gamma Cas (γ)', labelEn: 'Gamma Cas (γ)', accent: '#38bdf8' },
    ],
  },
  {
    id: 'constellation_cygnus',
    constellationGroup: 'north_south',
    labelVi: '✦ THIÊN NGA · CYGNUS',
    labelEn: '✦ CYGNUS · NORTHERN CROSS',
    raHours: 20.37,
    decDeg: 40.3,
    pairs: [
      [[20.69, 45.28], [20.37, 40.26]],
      [[20.37, 40.26], [19.51, 27.96]],
      [[19.75, 45.13], [20.37, 40.26]],
      [[20.37, 40.26], [20.77, 33.97]],
    ],
    featuredStars: [
      { ra: 20.69, dec: 45.28, color: '#60a5fa', distancePc: 802.0 }, // Deneb (~2615 ly)
      { ra: 20.37, dec: 40.26, color: '#fde047', distancePc: 560.0 }, // Sadr
      { ra: 19.51, dec: 27.96, color: '#f59e0b', distancePc: 133.0 }, // Albireo
      { ra: 19.75, dec: 45.13, color: '#e0f2fe', distancePc: 50.6 },  // Fawaris
      { ra: 20.77, dec: 33.97, color: '#fb923c', distancePc: 22.3 },  // Aljanah
    ],
    callouts: [
      { ra: 20.69, dec: 45.28, dRa: 0.35, dDec: 2.0, labelVi: 'Deneb (α Cyg)', labelEn: 'Deneb (α Cyg)', accent: '#60a5fa' },
      { ra: 19.51, dec: 27.96, dRa: -0.35, dDec: -1.8, labelVi: 'Albireo (β Cyg)', labelEn: 'Albireo (β Cyg)', accent: '#fbbf24' },
    ],
  },
  {
    id: 'constellation_scorpius',
    constellationGroup: 'zodiac',
    labelVi: '✦ THIÊN YẾT · SCORPIUS',
    labelEn: '✦ SCORPIUS · SCORPION',
    raHours: 16.65,
    decDeg: -28.5,
    pairs: [
      [[16.09, -19.8], [16.49, -26.43]],
      [[16.0, -22.62], [16.49, -26.43]],
      [[15.98, -26.11], [16.49, -26.43]],
      [[16.49, -26.43], [16.84, -34.29]],
      [[16.84, -34.29], [17.2, -43.24]],
      [[17.2, -43.24], [17.62, -43.0]],
      [[17.62, -43.0], [17.56, -37.1]],
    ],
    featuredStars: [
      { ra: 16.49, dec: -26.43, color: '#ff4520', distancePc: 169.0 }, // Antares
      { ra: 16.09, dec: -19.8, color: '#60a5fa', distancePc: 124.0 },  // Acrab
      { ra: 16.0, dec: -22.62, color: '#38bdf8', distancePc: 136.0 },  // Dschubba
      { ra: 15.98, dec: -26.11, color: '#93c5fd', distancePc: 145.0 }, // Fang
      { ra: 16.84, dec: -34.29, color: '#fb923c', distancePc: 19.5 },  // Larawag
      { ra: 17.2, dec: -43.24, color: '#fde047', distancePc: 83.0 },   // Sargas
      { ra: 17.62, dec: -43.0, color: '#93c5fd', distancePc: 148.0 },  // Girtab
      { ra: 17.56, dec: -37.1, color: '#38bdf8', distancePc: 175.0 },  // Shaula
    ],
    callouts: [
      { ra: 16.49, dec: -26.43, dRa: 0.36, dDec: 1.8, labelVi: 'Antares (α Sco)', labelEn: 'Antares (α Sco)', accent: '#fb7185' },
      { ra: 17.56, dec: -37.1, dRa: 0.36, dDec: 1.5, labelVi: 'Shaula (λ Sco)', labelEn: 'Shaula (λ Sco)', accent: '#38bdf8' },
    ],
  },
  {
    id: 'constellation_crux',
    constellationGroup: 'north_south',
    labelVi: '✦ NAM THẬP TỰ · CRUX',
    labelEn: '✦ CRUX · SOUTHERN CROSS',
    raHours: 12.48,
    decDeg: -59.8,
    pairs: [
      [[12.44, -63.1], [12.52, -57.11]],
      [[12.25, -58.75], [12.8, -59.69]],
    ],
    featuredStars: [
      { ra: 12.44, dec: -63.1, color: '#38bdf8', distancePc: 99.0 },  // Acrux
      { ra: 12.8, dec: -59.69, color: '#60a5fa', distancePc: 85.0 },  // Mimosa
      { ra: 12.52, dec: -57.11, color: '#ff6b2b', distancePc: 27.2 }, // Gacrux
      { ra: 12.25, dec: -58.75, color: '#e0f2fe', distancePc: 112.0 }, // Imai
    ],
    callouts: [
      { ra: 12.44, dec: -63.1, dRa: -0.45, dDec: -1.4, labelVi: 'Acrux (α Cru)', labelEn: 'Acrux (α Cru)', accent: '#38bdf8' },
      { ra: 12.52, dec: -57.11, dRa: 0.45, dDec: 1.6, labelVi: 'Gacrux (γ Cru)', labelEn: 'Gacrux (γ Cru)', accent: '#fb923c' },
    ],
  },
  {
    id: 'constellation_leo',
    constellationGroup: 'zodiac',
    labelVi: '✦ SƯ TỬ · LEO',
    labelEn: '✦ LEO · THE LION',
    raHours: 10.9,
    decDeg: 16.5,
    pairs: [
      [[10.14, 11.97], [10.12, 16.76]],
      [[10.12, 16.76], [10.33, 19.84]],
      [[10.33, 19.84], [10.28, 23.42]],
      [[10.28, 23.42], [9.88, 26.01]],
      [[9.88, 26.01], [9.76, 23.77]],
      [[10.33, 19.84], [11.24, 20.52]],
      [[11.24, 20.52], [11.82, 14.57]],
      [[11.82, 14.57], [11.24, 15.43]],
      [[11.24, 15.43], [10.14, 11.97]],
    ],
    featuredStars: [
      { ra: 10.14, dec: 11.97, color: '#38bdf8', distancePc: 24.3 }, // Regulus
      { ra: 10.12, dec: 16.76, color: '#bae6fd', distancePc: 390.0 }, // Eta Leonis
      { ra: 10.33, dec: 19.84, color: '#fbbf24', distancePc: 39.9 }, // Algieba
      { ra: 10.28, dec: 23.42, color: '#f8fafc', distancePc: 84.0 }, // Adhafera
      { ra: 9.88, dec: 26.01, color: '#fb923c', distancePc: 40.7 },  // Rasalas
      { ra: 9.76, dec: 23.77, color: '#fde047', distancePc: 75.5 },  // Algenubi
      { ra: 11.24, dec: 20.52, color: '#e0f2fe', distancePc: 17.9 }, // Zosma
      { ra: 11.24, dec: 15.43, color: '#f1f5f9', distancePc: 54.0 }, // Chertan
      { ra: 11.82, dec: 14.57, color: '#7dd3fc', distancePc: 11.0 }, // Denebola
    ],
    callouts: [
      { ra: 10.14, dec: 11.97, dRa: -0.34, dDec: -1.6, labelVi: 'Regulus (α Leo)', labelEn: 'Regulus (α Leo)', accent: '#38bdf8' },
      { ra: 10.33, dec: 19.84, dRa: -0.36, dDec: 0.8, labelVi: 'Algieba (γ Leo)', labelEn: 'Algieba (γ Leo)', accent: '#fbbf24' },
      { ra: 11.82, dec: 14.57, dRa: 0.34, dDec: -1.4, labelVi: 'Denebola (β Leo)', labelEn: 'Denebola (β Leo)', accent: '#7dd3fc' },
    ],
  },
  {
    id: 'constellation_taurus',
    constellationGroup: 'zodiac',
    labelVi: '✦ KIM NGƯU · TAURUS',
    labelEn: '✦ TAURUS · PLEIADES',
    raHours: 4.55,
    decDeg: 18.8,
    pairs: [
      [[4.6, 16.51], [4.48, 15.87]],
      [[4.48, 15.87], [4.33, 15.63]],
      [[4.33, 15.63], [4.48, 19.18]],
      [[4.6, 16.51], [5.63, 21.14]],
      [[4.48, 19.18], [5.44, 28.61]],
      [[4.33, 15.63], [3.79, 24.11]],
    ],
    featuredStars: [
      { ra: 4.6, dec: 16.51, color: '#ff6b20', distancePc: 20.0 },  // Aldebaran
      { ra: 4.48, dec: 15.87, color: '#fde047', distancePc: 47.0 }, // Theta Tauri
      { ra: 4.33, dec: 15.63, color: '#fdba74', distancePc: 47.5 }, // Hyadum I
      { ra: 4.48, dec: 19.18, color: '#fef08a', distancePc: 45.0 }, // Ain
      { ra: 5.44, dec: 28.61, color: '#38bdf8', distancePc: 41.0 }, // Elnath
      { ra: 5.63, dec: 21.14, color: '#7dd3fc', distancePc: 136.0 }, // Tianguan
      { ra: 3.79, dec: 24.11, color: '#3b82f6', distancePc: 136.2 }, // Pleiades M45
    ],
    callouts: [
      { ra: 4.6, dec: 16.51, dRa: 0.32, dDec: -1.6, labelVi: 'Aldebaran (α Tau)', labelEn: 'Aldebaran (α Tau)', accent: '#fb923c' },
      { ra: 3.79, dec: 24.11, dRa: -0.34, dDec: 1.6, labelVi: 'Tua Rua M45', labelEn: 'Pleiades (M45)', accent: '#60a5fa' },
    ],
  },
  // --- Remaining 9 Zodiac Constellations ---
  {
    id: 'constellation_aries',
    constellationGroup: 'zodiac',
    labelVi: '✦ BẠCH DƯƠNG · ARIES',
    labelEn: '✦ ARIES · THE RAM',
    raHours: 2.12,
    decDeg: 22.8,
    pairs: [
      [[1.89, 19.29], [1.91, 20.81]],
      [[1.91, 20.81], [2.12, 23.46]],
      [[2.12, 23.46], [2.83, 27.26]],
    ],
    featuredStars: [
      { ra: 2.12, dec: 23.46, color: '#fb923c', distancePc: 20.2 }, // Hamal
      { ra: 1.91, dec: 20.81, color: '#e0f2fe', distancePc: 18.0 }, // Sheratan
      { ra: 1.89, dec: 19.29, color: '#bae6fd', distancePc: 50.0 }, // Mesarthim
      { ra: 2.83, dec: 27.26, color: '#7dd3fc', distancePc: 51.0 }, // 41 Ari
    ],
    callouts: [
      { ra: 2.12, dec: 23.46, dRa: 0.3, dDec: 1.4, labelVi: 'Hamal (α Ari)', labelEn: 'Hamal (α Ari)', accent: '#fb923c' },
      { ra: 1.91, dec: 20.81, dRa: -0.32, dDec: -1.4, labelVi: 'Sheratan (β Ari)', labelEn: 'Sheratan (β Ari)', accent: '#7dd3fc' },
    ],
  },
  {
    id: 'constellation_gemini',
    constellationGroup: 'zodiac',
    labelVi: '✦ SONG TỬ · GEMINI',
    labelEn: '✦ GEMINI · THE TWINS',
    raHours: 7.15,
    decDeg: 22.5,
    pairs: [
      [[7.58, 31.89], [7.76, 28.03]],
      [[7.58, 31.89], [6.73, 25.13]],
      [[6.73, 25.13], [6.38, 22.51]],
      [[7.76, 28.03], [7.34, 21.98]],
      [[7.34, 21.98], [6.63, 16.4]],
    ],
    featuredStars: [
      { ra: 7.58, dec: 31.89, color: '#e0f2fe', distancePc: 15.6 }, // Castor
      { ra: 7.76, dec: 28.03, color: '#fbbf24', distancePc: 10.3 }, // Pollux
      { ra: 6.63, dec: 16.4, color: '#f8fafc', distancePc: 33.0 },  // Alhena
      { ra: 7.34, dec: 21.98, color: '#fef3c7', distancePc: 18.5 }, // Wasat
      { ra: 6.73, dec: 25.13, color: '#fde047', distancePc: 260.0 }, // Mebsuta
      { ra: 6.38, dec: 22.51, color: '#fb7185', distancePc: 71.0 }, // Tejat
    ],
    callouts: [
      { ra: 7.58, dec: 31.89, dRa: -0.32, dDec: 1.6, labelVi: 'Castor (α Gem)', labelEn: 'Castor (α Gem)', accent: '#bae6fd' },
      { ra: 7.76, dec: 28.03, dRa: 0.32, dDec: -1.4, labelVi: 'Pollux (β Gem)', labelEn: 'Pollux (β Gem)', accent: '#fbbf24' },
    ],
  },
  {
    id: 'constellation_cancer',
    constellationGroup: 'zodiac',
    labelVi: '✦ CỰ GIẢI · CANCER',
    labelEn: '✦ CANCER · THE CRAB',
    raHours: 8.67,
    decDeg: 19.5,
    pairs: [
      [[8.78, 28.76], [8.72, 21.47]],
      [[8.72, 21.47], [8.74, 18.15]],
      [[8.74, 18.15], [8.97, 11.86]],
      [[8.74, 18.15], [8.28, 9.19]],
    ],
    featuredStars: [
      { ra: 8.97, dec: 11.86, color: '#e0f2fe', distancePc: 53.0 }, // Acubens
      { ra: 8.28, dec: 9.19, color: '#fb923c', distancePc: 90.0 },  // Tarf
      { ra: 8.72, dec: 21.47, color: '#f8fafc', distancePc: 56.0 }, // Asellus Borealis
      { ra: 8.74, dec: 18.15, color: '#fde047', distancePc: 40.0 }, // Asellus Australis
      { ra: 8.78, dec: 28.76, color: '#fde68a', distancePc: 91.0 }, // Iota Cnc
      { ra: 8.67, dec: 19.67, color: '#93c5fd', distancePc: 177.0 }, // Praesepe M44
    ],
    callouts: [
      { ra: 8.67, dec: 19.67, dRa: -0.34, dDec: 1.4, labelVi: 'Tổ Ong M44', labelEn: 'Beehive (M44)', accent: '#93c5fd' },
      { ra: 8.28, dec: 9.19, dRa: -0.3, dDec: -1.4, labelVi: 'Tarf (β Cnc)', labelEn: 'Tarf (β Cnc)', accent: '#fb923c' },
    ],
  },
  {
    id: 'constellation_virgo',
    constellationGroup: 'zodiac',
    labelVi: '✦ XỬ NỮ · VIRGO',
    labelEn: '✦ VIRGO · THE MAIDEN',
    raHours: 13.2,
    decDeg: -2.5,
    pairs: [
      [[11.84, 1.76], [12.69, -1.45]],
      [[12.69, -1.45], [12.93, 3.4]],
      [[12.93, 3.4], [13.04, 10.96]],
      [[12.69, -1.45], [13.58, -0.6]],
      [[13.58, -0.6], [13.42, -11.16]],
      [[12.69, -1.45], [13.42, -11.16]],
    ],
    featuredStars: [
      { ra: 13.42, dec: -11.16, color: '#38bdf8', distancePc: 77.0 }, // Spica
      { ra: 11.84, dec: 1.76, color: '#fef3c7', distancePc: 10.9 },  // Zavijava
      { ra: 12.69, dec: -1.45, color: '#f8fafc', distancePc: 11.7 }, // Porrima
      { ra: 12.93, dec: 3.4, color: '#fb7185', distancePc: 61.0 },   // Auva
      { ra: 13.04, dec: 10.96, color: '#fde047', distancePc: 33.6 }, // Vindemiatrix
      { ra: 13.58, dec: -0.6, color: '#e0f2fe', distancePc: 22.7 },  // Heze
    ],
    callouts: [
      { ra: 13.42, dec: -11.16, dRa: 0.34, dDec: -1.5, labelVi: 'Spica (α Vir)', labelEn: 'Spica (α Vir)', accent: '#38bdf8' },
      { ra: 13.04, dec: 10.96, dRa: 0.3, dDec: 1.4, labelVi: 'Vindemiatrix (ε Vir)', labelEn: 'Vindemiatrix (ε Vir)', accent: '#fde047' },
    ],
  },
  {
    id: 'constellation_libra',
    constellationGroup: 'zodiac',
    labelVi: '✦ THIÊN BÌNH · LIBRA',
    labelEn: '✦ LIBRA · THE SCALES',
    raHours: 15.1,
    decDeg: -15.5,
    pairs: [
      [[14.85, -16.04], [15.28, -9.38]],
      [[15.28, -9.38], [15.59, -14.79]],
      [[14.85, -16.04], [15.59, -14.79]],
      [[14.85, -16.04], [15.07, -25.28]],
    ],
    featuredStars: [
      { ra: 14.85, dec: -16.04, color: '#e0f2fe', distancePc: 23.2 }, // Zubenelgenubi
      { ra: 15.28, dec: -9.38, color: '#7dd3fc', distancePc: 57.0 },  // Zubeneschamali
      { ra: 15.59, dec: -14.79, color: '#fde047', distancePc: 50.0 }, // Zubenelhakrabi
      { ra: 15.07, dec: -25.28, color: '#fb7185', distancePc: 90.0 }, // Brachium
    ],
    callouts: [
      { ra: 14.85, dec: -16.04, dRa: -0.35, dDec: 1.4, labelVi: 'Zubenelgenubi (α Lib)', labelEn: 'Zubenelgenubi (α Lib)', accent: '#bae6fd' },
      { ra: 15.28, dec: -9.38, dRa: 0.3, dDec: 1.4, labelVi: 'Zubeneschamali (β Lib)', labelEn: 'Zubeneschamali (β Lib)', accent: '#7dd3fc' },
    ],
  },
  {
    id: 'constellation_sagittarius',
    constellationGroup: 'zodiac',
    labelVi: '✦ NHÂN MÃ · SAGITTARIUS',
    labelEn: '✦ SAGITTARIUS · ARCHER',
    raHours: 18.85,
    decDeg: -27.5,
    pairs: [
      [[18.1, -30.42], [18.35, -29.83]],
      [[18.35, -29.83], [18.4, -34.38]],
      [[18.4, -34.38], [19.04, -29.88]],
      [[19.04, -29.88], [19.12, -27.67]],
      [[19.12, -27.67], [18.92, -26.3]],
      [[18.92, -26.3], [18.76, -26.99]],
      [[18.76, -26.99], [18.47, -25.42]],
      [[18.47, -25.42], [18.35, -29.83]],
      [[18.35, -29.83], [18.76, -26.99]],
    ],
    featuredStars: [
      { ra: 18.4, dec: -34.38, color: '#60a5fa', distancePc: 43.9 },  // Kaus Australis
      { ra: 18.92, dec: -26.3, color: '#38bdf8', distancePc: 69.8 },  // Nunki
      { ra: 19.04, dec: -29.88, color: '#e0f2fe', distancePc: 27.0 }, // Ascella
      { ra: 18.35, dec: -29.83, color: '#fb923c', distancePc: 107.0 }, // Kaus Media
      { ra: 18.47, dec: -25.42, color: '#fde047', distancePc: 24.0 }, // Kaus Borealis
      { ra: 18.1, dec: -30.42, color: '#fbbf24', distancePc: 29.7 },  // Alnasl
      { ra: 18.76, dec: -26.99, color: '#bae6fd', distancePc: 73.0 }, // Phi Sgr
      { ra: 19.12, dec: -27.67, color: '#fdba74', distancePc: 37.0 }, // Tau Sgr
    ],
    callouts: [
      { ra: 18.4, dec: -34.38, dRa: -0.34, dDec: -1.5, labelVi: 'Kaus Australis (ε Sgr)', labelEn: 'Kaus Australis (ε Sgr)', accent: '#60a5fa' },
      { ra: 18.92, dec: -26.3, dRa: 0.34, dDec: 1.5, labelVi: 'Nunki (σ Sgr)', labelEn: 'Nunki (σ Sgr)', accent: '#38bdf8' },
    ],
  },
  {
    id: 'constellation_capricornus',
    constellationGroup: 'zodiac',
    labelVi: '✦ MA KẾT · CAPRICORNUS',
    labelEn: '✦ CAPRICORNUS · SEA GOAT',
    raHours: 21.0,
    decDeg: -18.5,
    pairs: [
      [[20.3, -12.54], [20.35, -14.78]],
      [[20.35, -14.78], [20.86, -26.92]],
      [[20.86, -26.92], [21.67, -16.66]],
      [[21.67, -16.66], [21.78, -16.13]],
      [[21.78, -16.13], [20.3, -12.54]],
    ],
    featuredStars: [
      { ra: 20.3, dec: -12.54, color: '#fde047', distancePc: 33.4 },  // Algedi
      { ra: 20.35, dec: -14.78, color: '#fbbf24', distancePc: 100.0 }, // Dabih
      { ra: 21.67, dec: -16.66, color: '#f8fafc', distancePc: 43.0 }, // Nashira
      { ra: 21.78, dec: -16.13, color: '#e0f2fe', distancePc: 11.9 }, // Deneb Algedi
      { ra: 20.86, dec: -26.92, color: '#fb7185', distancePc: 190.0 }, // Omega Cap
    ],
    callouts: [
      { ra: 21.78, dec: -16.13, dRa: 0.32, dDec: 1.4, labelVi: 'Deneb Algedi (δ Cap)', labelEn: 'Deneb Algedi (δ Cap)', accent: '#e0f2fe' },
      { ra: 20.35, dec: -14.78, dRa: -0.34, dDec: -1.4, labelVi: 'Dabih (β Cap)', labelEn: 'Dabih (β Cap)', accent: '#fbbf24' },
    ],
  },
  {
    id: 'constellation_aquarius',
    constellationGroup: 'zodiac',
    labelVi: '✦ BẢO BÌNH · AQUARIUS',
    labelEn: '✦ AQUARIUS · WATER BEARER',
    raHours: 22.15,
    decDeg: -8.5,
    pairs: [
      [[20.79, -9.5], [21.53, -5.57]],
      [[21.53, -5.57], [22.1, -0.32]],
      [[22.1, -0.32], [22.36, -1.39]],
      [[22.1, -0.32], [22.28, -7.78]],
      [[22.28, -7.78], [22.91, -15.82]],
    ],
    featuredStars: [
      { ra: 22.1, dec: -0.32, color: '#fde047', distancePc: 160.0 },  // Sadalmelik
      { ra: 21.53, dec: -5.57, color: '#fef08a', distancePc: 165.0 }, // Sadalsuud
      { ra: 22.36, dec: -1.39, color: '#e0f2fe', distancePc: 50.0 },  // Sadachbia
      { ra: 22.91, dec: -15.82, color: '#bae6fd', distancePc: 49.0 }, // Skat
      { ra: 20.79, dec: -9.5, color: '#f8fafc', distancePc: 65.0 },   // Albali
      { ra: 22.28, dec: -7.78, color: '#fde68a', distancePc: 58.0 },  // Ancha
    ],
    callouts: [
      { ra: 22.1, dec: -0.32, dRa: 0.3, dDec: 1.5, labelVi: 'Sadalmelik (α Aqr)', labelEn: 'Sadalmelik (α Aqr)', accent: '#fde047' },
      { ra: 21.53, dec: -5.57, dRa: -0.34, dDec: 1.4, labelVi: 'Sadalsuud (β Aqr)', labelEn: 'Sadalsuud (β Aqr)', accent: '#fef08a' },
    ],
  },
  {
    id: 'constellation_pisces',
    constellationGroup: 'zodiac',
    labelVi: '✦ SONG NGƯ · PISCES',
    labelEn: '✦ PISCES · THE FISHES',
    raHours: 0.65,
    decDeg: 12.5,
    pairs: [
      [[23.06, 3.82], [23.29, 3.28]],
      [[23.29, 3.28], [23.99, 6.86]],
      [[23.99, 6.86], [2.03, 2.76]],
      [[2.03, 2.76], [1.76, 9.16]],
      [[1.76, 9.16], [1.52, 15.35]],
    ],
    featuredStars: [
      { ra: 2.03, dec: 2.76, color: '#e0f2fe', distancePc: 46.0 },   // Alrescha
      { ra: 23.06, dec: 3.82, color: '#7dd3fc', distancePc: 125.0 }, // Fumalsamakah
      { ra: 1.76, dec: 9.16, color: '#fde047', distancePc: 79.0 },   // Torcular
      { ra: 1.52, dec: 15.35, color: '#fbbf24', distancePc: 107.0 }, // Eta Psc
      { ra: 23.29, dec: 3.28, color: '#fef08a', distancePc: 42.0 },  // Gamma Psc
      { ra: 23.99, dec: 6.86, color: '#fef3c7', distancePc: 32.0 },  // Omega Psc
    ],
    callouts: [
      { ra: 2.03, dec: 2.76, dRa: 0.3, dDec: -1.4, labelVi: 'Alrescha (α Psc)', labelEn: 'Alrescha (α Psc)', accent: '#bae6fd' },
      { ra: 1.52, dec: 15.35, dRa: -0.32, dDec: 1.4, labelVi: 'Eta Piscium', labelEn: 'Eta Piscium', accent: '#fbbf24' },
    ],
  },
  // --- Remaining 7 North & South Constellations ---
  {
    id: 'constellation_ursa_minor',
    constellationGroup: 'north_south',
    labelVi: '✦ TIỂU HÙNG · URSA MINOR',
    labelEn: '✦ URSA MINOR · LITTLE DIPPER',
    raHours: 15.2,
    decDeg: 78.5,
    pairs: [
      [[2.53, 89.26], [17.54, 86.59]],
      [[17.54, 86.59], [16.77, 82.04]],
      [[16.77, 82.04], [15.73, 77.79]],
      [[15.73, 77.79], [16.29, 75.76]],
      [[16.29, 75.76], [15.35, 71.83]],
      [[15.35, 71.83], [14.85, 74.16]],
      [[14.85, 74.16], [15.73, 77.79]],
    ],
    featuredStars: [
      { ra: 2.53, dec: 89.26, color: '#fef3c7', distancePc: 133.0 }, // Polaris
      { ra: 14.85, dec: 74.16, color: '#fb923c', distancePc: 40.1 }, // Kochab
      { ra: 15.35, dec: 71.83, color: '#e0f2fe', distancePc: 149.0 }, // Pherkad
      { ra: 17.54, dec: 86.59, color: '#f8fafc', distancePc: 53.0 }, // Yildun
      { ra: 16.77, dec: 82.04, color: '#fde047', distancePc: 93.0 }, // Urodelus
      { ra: 15.73, dec: 77.79, color: '#e0f2fe', distancePc: 113.0 }, // Zeta UMi
      { ra: 16.29, dec: 75.76, color: '#fef3c7', distancePc: 30.0 }, // Eta UMi
    ],
    callouts: [
      { ra: 2.53, dec: 89.26, dRa: 0.4, dDec: -2.0, labelVi: 'Polaris (α UMi)', labelEn: 'Polaris (α UMi)', accent: '#fef08a' },
      { ra: 14.85, dec: 74.16, dRa: -0.45, dDec: -1.6, labelVi: 'Kochab (β UMi)', labelEn: 'Kochab (β UMi)', accent: '#fb923c' },
    ],
  },
  {
    id: 'constellation_draco',
    constellationGroup: 'north_south',
    labelVi: '✦ THIÊN LONG · DRACO',
    labelEn: '✦ DRACO · THE DRAGON',
    raHours: 16.5,
    decDeg: 62.0,
    pairs: [
      [[11.52, 69.33], [14.07, 64.38]],
      [[14.07, 64.38], [15.42, 58.97]],
      [[15.42, 58.97], [19.21, 67.66]],
      [[19.21, 67.66], [17.51, 52.3]],
      [[17.51, 52.3], [17.94, 51.49]],
    ],
    featuredStars: [
      { ra: 14.07, dec: 64.38, color: '#e0f2fe', distancePc: 93.0 }, // Thuban
      { ra: 17.51, dec: 52.3, color: '#fde047', distancePc: 117.0 }, // Rastaban
      { ra: 17.94, dec: 51.49, color: '#fb923c', distancePc: 47.3 }, // Eltanin
      { ra: 19.21, dec: 67.66, color: '#fde68a', distancePc: 29.9 }, // Altais
      { ra: 15.42, dec: 58.97, color: '#fdba74', distancePc: 31.0 }, // Edasich
      { ra: 11.52, dec: 69.33, color: '#fb7185', distancePc: 102.0 }, // Giausar
    ],
    callouts: [
      { ra: 14.07, dec: 64.38, dRa: -0.4, dDec: 1.8, labelVi: 'Thuban (α Dra)', labelEn: 'Thuban (α Dra)', accent: '#bae6fd' },
      { ra: 17.94, dec: 51.49, dRa: 0.35, dDec: -1.6, labelVi: 'Eltanin (γ Dra)', labelEn: 'Eltanin (γ Dra)', accent: '#fb923c' },
    ],
  },
  {
    id: 'constellation_lyra',
    constellationGroup: 'north_south',
    labelVi: '✦ THIÊN CẦM · LYRA',
    labelEn: '✦ LYRA · THE HARP',
    raHours: 18.8,
    decDeg: 36.5,
    pairs: [
      [[18.62, 38.78], [18.74, 39.67]],
      [[18.62, 38.78], [18.91, 36.9]],
      [[18.91, 36.9], [18.98, 32.69]],
      [[18.98, 32.69], [18.83, 33.36]],
      [[18.83, 33.36], [18.91, 36.9]],
    ],
    featuredStars: [
      { ra: 18.62, dec: 38.78, color: '#bae6fd', distancePc: 7.68 },  // Vega
      { ra: 18.83, dec: 33.36, color: '#7dd3fc', distancePc: 295.0 }, // Sheliak
      { ra: 18.98, dec: 32.69, color: '#e0f2fe', distancePc: 190.0 }, // Sulafat
      { ra: 18.91, dec: 36.9, color: '#fb7185', distancePc: 275.0 },  // Delta2 Lyr
      { ra: 18.74, dec: 39.67, color: '#f8fafc', distancePc: 49.0 },  // Epsilon Lyr
    ],
    callouts: [
      { ra: 18.62, dec: 38.78, dRa: -0.35, dDec: 1.5, labelVi: 'Chức Nữ (Vega)', labelEn: 'Vega (α Lyr)', accent: '#60a5fa' },
      { ra: 18.98, dec: 32.69, dRa: 0.34, dDec: -1.4, labelVi: 'Sulafat (γ Lyr)', labelEn: 'Sulafat (γ Lyr)', accent: '#7dd3fc' },
    ],
  },
  {
    id: 'constellation_aquila',
    constellationGroup: 'north_south',
    labelVi: '✦ THIÊN ƯNG · AQUILA',
    labelEn: '✦ AQUILA · THE EAGLE',
    raHours: 19.65,
    decDeg: 6.5,
    pairs: [
      [[19.77, 10.61], [19.85, 8.87]],
      [[19.85, 8.87], [19.92, 6.41]],
      [[19.85, 8.87], [19.09, 13.86]],
      [[19.92, 6.41], [20.19, -0.82]],
    ],
    featuredStars: [
      { ra: 19.85, dec: 8.87, color: '#e0f2fe', distancePc: 5.13 },  // Altair
      { ra: 19.92, dec: 6.41, color: '#fde68a', distancePc: 13.7 },  // Alshain
      { ra: 19.77, dec: 10.61, color: '#fb923c', distancePc: 121.0 }, // Tarazed
      { ra: 19.09, dec: 13.86, color: '#bae6fd', distancePc: 25.5 }, // Okab
      { ra: 20.19, dec: -0.82, color: '#93c5fd', distancePc: 88.0 }, // Theta Aql
    ],
    callouts: [
      { ra: 19.85, dec: 8.87, dRa: 0.32, dDec: 1.4, labelVi: 'Ngưu Lang (Altair)', labelEn: 'Altair (α Aql)', accent: '#e0f2fe' },
      { ra: 19.77, dec: 10.61, dRa: -0.34, dDec: 1.5, labelVi: 'Tarazed (γ Aql)', labelEn: 'Tarazed (γ Aql)', accent: '#fb923c' },
    ],
  },
  {
    id: 'constellation_perseus',
    constellationGroup: 'north_south',
    labelVi: '✦ ANH TIÊN · PERSEUS',
    labelEn: '✦ PERSEUS · THE HERO',
    raHours: 3.45,
    decDeg: 45.0,
    pairs: [
      [[3.08, 53.51], [3.41, 49.86]],
      [[3.41, 49.86], [3.14, 40.96]],
      [[3.41, 49.86], [3.96, 40.01]],
      [[3.96, 40.01], [3.9, 31.88]],
    ],
    featuredStars: [
      { ra: 3.41, dec: 49.86, color: '#fef3c7', distancePc: 155.0 }, // Mirfak
      { ra: 3.14, dec: 40.96, color: '#93c5fd', distancePc: 27.6 },  // Algol
      { ra: 3.08, dec: 53.51, color: '#fde68a', distancePc: 74.0 },  // Gamma Per
      { ra: 3.9, dec: 31.88, color: '#60a5fa', distancePc: 230.0 },  // Zeta Per
      { ra: 3.96, dec: 40.01, color: '#38bdf8', distancePc: 196.0 }, // Epsilon Per
    ],
    callouts: [
      { ra: 3.41, dec: 49.86, dRa: 0.36, dDec: 1.5, labelVi: 'Mirfak (α Per)', labelEn: 'Mirfak (α Per)', accent: '#fef3c7' },
      { ra: 3.14, dec: 40.96, dRa: -0.34, dDec: -1.5, labelVi: 'Algol (β Per)', labelEn: 'Algol (β Per)', accent: '#93c5fd' },
    ],
  },
  {
    id: 'constellation_andromeda',
    constellationGroup: 'north_south',
    labelVi: '✦ TIÊN NỮ · ANDROMEDA',
    labelEn: '✦ ANDROMEDA · PRINCESS',
    raHours: 1.0,
    decDeg: 38.0,
    pairs: [
      [[0.14, 29.09], [0.66, 30.86]],
      [[0.66, 30.86], [1.16, 35.62]],
      [[1.16, 35.62], [2.07, 42.33]],
      [[1.16, 35.62], [0.95, 38.5]],
    ],
    featuredStars: [
      { ra: 0.14, dec: 29.09, color: '#bae6fd', distancePc: 29.7 },  // Alpheratz
      { ra: 1.16, dec: 35.62, color: '#fb7185', distancePc: 60.5 },  // Mirach
      { ra: 2.07, dec: 42.33, color: '#fbbf24', distancePc: 107.0 }, // Almach
      { ra: 0.66, dec: 30.86, color: '#fdba74', distancePc: 32.3 },  // Delta And
      { ra: 0.95, dec: 38.5, color: '#f8fafc', distancePc: 40.0 },   // Mu And
    ],
    callouts: [
      { ra: 0.14, dec: 29.09, dRa: -0.34, dDec: -1.4, labelVi: 'Alpheratz (α And)', labelEn: 'Alpheratz (α And)', accent: '#bae6fd' },
      { ra: 1.16, dec: 35.62, dRa: 0.34, dDec: -1.5, labelVi: 'Mirach (β And)', labelEn: 'Mirach (β And)', accent: '#fb7185' },
    ],
  },
  {
    id: 'constellation_canis_major',
    constellationGroup: 'north_south',
    labelVi: '✦ ĐẠI KHUYỂN · CANIS MAJOR',
    labelEn: '✦ CANIS MAJOR · GREAT DOG',
    raHours: 6.78,
    decDeg: -22.5,
    pairs: [
      [[6.38, -17.96], [6.75, -16.72]],
      [[6.75, -16.72], [7.14, -26.39]],
      [[7.14, -26.39], [6.98, -28.97]],
      [[7.14, -26.39], [7.4, -29.3]],
    ],
    featuredStars: [
      { ra: 6.75, dec: -16.72, color: '#e0f2fe', distancePc: 2.64 },  // Sirius
      { ra: 6.38, dec: -17.96, color: '#60a5fa', distancePc: 151.0 }, // Mirzam
      { ra: 7.14, dec: -26.39, color: '#fef3c7', distancePc: 490.0 }, // Wezen
      { ra: 6.98, dec: -28.97, color: '#38bdf8', distancePc: 124.0 }, // Adhara
      { ra: 7.4, dec: -29.3, color: '#7dd3fc', distancePc: 610.0 },   // Aludra
    ],
    callouts: [
      { ra: 6.75, dec: -16.72, dRa: 0.32, dDec: 1.5, labelVi: 'Thiên Lang (Sirius)', labelEn: 'Sirius (α CMa)', accent: '#e0f2fe' },
      { ra: 6.98, dec: -28.97, dRa: -0.34, dDec: -1.4, labelVi: 'Adhara (ε CMa)', labelEn: 'Adhara (ε CMa)', accent: '#38bdf8' },
    ],
  },
];

export const ZODIAC_CONSTELLATION_IDS: ReadonlyArray<string> = CONSTELLATION_SPECS
  .filter((c) => c.constellationGroup === 'zodiac')
  .map((c) => c.id);

export const NORTH_SOUTH_CONSTELLATION_IDS: ReadonlyArray<string> = CONSTELLATION_SPECS
  .filter((c) => c.constellationGroup === 'north_south')
  .map((c) => c.id);

export const BRIGHT_NAV_STARS: ReadonlyArray<BrightNavStar> = [
  { id: 'polaris', nameVi: 'Sao Bắc Cực (Polaris)', nameEn: 'Polaris (North Star)', raHours: 2.53, decDeg: 89.26, mag: 1.98, color: '#fef3c7' },
  { id: 'sirius', nameVi: 'Thiên Lang (Sirius)', nameEn: 'Sirius (α CMa)', raHours: 6.752, decDeg: -16.716, mag: -1.46, color: '#e0f2fe' },
  { id: 'canopus', nameVi: 'Lão Nhân (Canopus)', nameEn: 'Canopus (α Car)', raHours: 6.399, decDeg: -52.696, mag: -0.74, color: '#fef9c3' },
  { id: 'arcturus', nameVi: 'Đại Giác (Arcturus)', nameEn: 'Arcturus (α Boo)', raHours: 14.261, decDeg: 19.182, mag: -0.05, color: '#fdba74' },
  { id: 'vega', nameVi: 'Chức Nữ (Vega)', nameEn: 'Vega (α Lyr)', raHours: 18.616, decDeg: 38.784, mag: 0.03, color: '#bae6fd' },
  { id: 'capella', nameVi: 'Ngũ Xa (Capella)', nameEn: 'Capella (α Aur)', raHours: 5.278, decDeg: 45.998, mag: 0.08, color: '#fde68a' },
  { id: 'rigel', nameVi: 'Sâm Túc Thất (Rigel)', nameEn: 'Rigel (β Ori)', raHours: 5.242, decDeg: -8.202, mag: 0.13, color: '#38bdf8' },
  { id: 'procyon', nameVi: 'Nam Hà Tam (Procyon)', nameEn: 'Procyon (α CMi)', raHours: 7.655, decDeg: 5.225, mag: 0.34, color: '#fef3c7' },
  { id: 'betelgeuse', nameVi: 'Sâm Túc Tứ (Betelgeuse)', nameEn: 'Betelgeuse (α Ori)', raHours: 5.919, decDeg: 7.407, mag: 0.42, color: '#fb923c' },
  { id: 'achernar', nameVi: 'Thủy Ủy Nhất (Achernar)', nameEn: 'Achernar (α Eri)', raHours: 1.629, decDeg: -57.237, mag: 0.46, color: '#7dd3fc' },
  { id: 'altair', nameVi: 'Ngưu Lang (Altair)', nameEn: 'Altair (α Aql)', raHours: 19.846, decDeg: 8.868, mag: 0.76, color: '#e0f2fe' },
  { id: 'acrux', nameVi: 'Nam Thập Tự α (Acrux)', nameEn: 'Acrux (α Cru)', raHours: 12.443, decDeg: -63.099, mag: 0.77, color: '#38bdf8' },
  { id: 'aldebaran', nameVi: 'Tất Túc Ngũ (Aldebaran)', nameEn: 'Aldebaran (α Tau)', raHours: 4.599, decDeg: 16.509, mag: 0.86, color: '#fb923c' },
  { id: 'antares', nameVi: 'Tâm Túc Nhị (Antares)', nameEn: 'Antares (α Sco)', raHours: 16.49, decDeg: -26.432, mag: 0.96, color: '#fb7185' },
  { id: 'spica', nameVi: 'Giác Túc Nhất (Spica)', nameEn: 'Spica (α Vir)', raHours: 13.42, decDeg: -11.161, mag: 0.97, color: '#60a5fa' },
  { id: 'pollux', nameVi: 'Bắc Hà Tam (Pollux)', nameEn: 'Pollux (β Gem)', raHours: 7.755, decDeg: 28.026, mag: 1.14, color: '#fdba74' },
  { id: 'fomalhaut', nameVi: 'Bắc Lạc Sư Môn (Fomalhaut)', nameEn: 'Fomalhaut (α PsA)', raHours: 22.961, decDeg: -29.622, mag: 1.16, color: '#e0f2fe' },
  { id: 'deneb', nameVi: 'Thiên Tân Tứ (Deneb)', nameEn: 'Deneb (α Cyg)', raHours: 20.691, decDeg: 45.28, mag: 1.25, color: '#60a5fa' },
  { id: 'regulus', nameVi: 'Hiên Viên Thập Tứ (Regulus)', nameEn: 'Regulus (α Leo)', raHours: 10.139, decDeg: 11.967, mag: 1.35, color: '#38bdf8' },
  { id: 'dubhe', nameVi: 'Thiên Xu (Dubhe)', nameEn: 'Dubhe (α UMa)', raHours: 11.062, decDeg: 61.751, mag: 1.79, color: '#fbbf24' },
];

export function raDecToCartesian(
  raHours: number,
  decDeg: number,
  radius: number
): [number, number, number] {
  const raRad = raHours * 15.0 * (Math.PI / 180);
  const decRad = decDeg * (Math.PI / 180);
  const cosDec = Math.cos(decRad);
  return [
    radius * cosDec * Math.cos(raRad),
    radius * Math.sin(decRad),
    radius * cosDec * Math.sin(raRad),
  ];
}
