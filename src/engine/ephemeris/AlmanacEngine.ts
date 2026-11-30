/**
 * AlmanacEngine.ts
 * 100% Offline 2020–2065 Astronomical Almanac, Explorer Passport Persistence & Expedition Badges,
 * Interactive 3D Astro Quiz Bank (>= 28 questions), and Red Night-Vision CSS Theme Helper.
 * Zero external APIs, zero API keys.
 */

import { astronomicalDateToSimTime } from '@/engine/ephemeris/AlignmentScanner';
import { SimulationClock } from '@/engine/simulation/SimulationClock';

export type AlmanacEventCategory =
  | 'solar_eclipse'
  | 'lunar_eclipse'
  | 'mars_opposition'
  | 'jupiter_saturn_conjunction'
  | 'venus_transit_event'
  | 'asteroid_flyby'
  | 'comet_perihelion'
  | 'meteor_outburst';

export interface AlmanacEvent {
  id: string;
  dateIso: string;
  year: number;
  category: AlmanacEventCategory;
  titleEn: string;
  titleVi: string;
  summaryEn: string;
  summaryVi: string;
  visibilityEn: string;
  visibilityVi: string;
  primaryBodyId: string;
  secondaryBodyId?: string;
  magnitudeOrSeparation: string;
}

export const ALMANAC_EVENTS_2020_2050: AlmanacEvent[] = [
  {
    id: 'mars_opp_2020',
    dateIso: '2020-10-13',
    year: 2020,
    category: 'mars_opposition',
    titleEn: 'Mars Close Opposition (0.415 AU)',
    titleVi: 'Sao Hỏa Xung Đối Cận Điểm (0.415 AU)',
    summaryEn: 'Mars reaches opposition at -2.6 mag with 22.6" apparent diameter, its closest approach until 2035.',
    summaryVi: 'Sao Hỏa đạt xung đối ở độ sáng -2.6 mag với đường kính biểu kiến 22.6", lần tiếp cận gần nhất đến 2035.',
    visibilityEn: 'Global night sky (peak midnight)',
    visibilityVi: 'Toàn cầu vào ban đêm (đỉnh lúc nửa đêm)',
    primaryBodyId: 'mars',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '-2.6 mag / 0.415 AU',
  },
  {
    id: 'great_conjunction_2020',
    dateIso: '2020-12-21',
    year: 2020,
    category: 'jupiter_saturn_conjunction',
    titleEn: 'Great Conjunction of Jupiter & Saturn',
    titleVi: 'Đại Giao Hội Sao Mộc & Sao Thổ',
    summaryEn: 'Closest Jupiter-Saturn conjunction since 1623: separated by just 6.1 arcminutes (0.10°).',
    summaryVi: 'Lần giao hội Mộc-Thổ gần nhất từ năm 1623: chỉ cách nhau 6.1 phút cung (0.10°).',
    visibilityEn: 'SW twilight horizon worldwide',
    visibilityVi: 'Chân trời Tây Nam lúc chạng vạng toàn cầu',
    primaryBodyId: 'jupiter',
    secondaryBodyId: 'saturn',
    magnitudeOrSeparation: '0.10° (6.1\')',
  },
  {
    id: 'lunar_eclipse_2022_11',
    dateIso: '2022-11-08',
    year: 2022,
    category: 'lunar_eclipse',
    titleEn: 'Total Lunar Eclipse (Blood Moon)',
    titleVi: 'Nguyệt Thực Toàn Phần (Trăng Máu)',
    summaryEn: '85 minutes of totality as the Moon passes deep through Earth\'s umbra with copper-red Rayleigh glow.',
    summaryVi: '85 phút toàn phần khi Mặt Trăng đi sâu qua vùng bóng tối Trái Đất với ánh đỏ đồng Rayleigh.',
    visibilityEn: 'Asia, Pacific, Americas',
    visibilityVi: 'Châu Á, Thái Bình Dương, Châu Mỹ',
    primaryBodyId: 'moon',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: 'Umbral mag 1.359',
  },
  {
    id: 'mars_opp_2022',
    dateIso: '2022-12-08',
    year: 2022,
    category: 'mars_opposition',
    titleEn: 'Mars Opposition & Lunar Occultation',
    titleVi: 'Sao Hỏa Xung Đối & Che Khuất Mặt Trăng',
    summaryEn: 'Mars shines at -1.9 mag in Taurus while the Full Moon occults Mars across North America & Europe.',
    summaryVi: 'Sao Hỏa rực sáng -1.9 mag ở chòm Kim Ngưu đồng thời bị Trăng Tròn che khuất tại Bắc Mỹ & Âu.',
    visibilityEn: 'Northern Hemisphere',
    visibilityVi: 'Bắc Bán Cầu',
    primaryBodyId: 'mars',
    secondaryBodyId: 'moon',
    magnitudeOrSeparation: '-1.9 mag / 0.544 AU',
  },
  {
    id: 'venus_conj_2023',
    dateIso: '2023-08-13',
    year: 2023,
    category: 'venus_transit_event',
    titleEn: 'Venus Inferior Conjunction (8° Pass)',
    titleVi: 'Sao Kim Giao Hội Dưới',
    summaryEn: 'Venus passes between Earth and Sun as an ultra-thin 1% crescent before emerging as Morning Star.',
    summaryVi: 'Sao Kim đi giữa Trái Đất và Mặt Trời tạo lưỡi liềm mảnh 1% trước khi trở thành Sao Mai.',
    visibilityEn: 'Daytime telescopic solar offset',
    visibilityVi: 'Quan sát kính thiên văn lệch Mặt Trời',
    primaryBodyId: 'venus',
    secondaryBodyId: 'sun',
    magnitudeOrSeparation: '7.7° ecliptic offset',
  },
  {
    id: 'solar_eclipse_2024_04',
    dateIso: '2024-04-08',
    year: 2024,
    category: 'solar_eclipse',
    titleEn: 'Great North American Total Solar Eclipse',
    titleVi: 'Nhật Thực Toàn Phần Bắc Mỹ',
    summaryEn: '4m 28s of totality across Mexico, US, and Canada with prominent solar corona near solar maximum.',
    summaryVi: '4 phút 28 giây nhật thực toàn phần qua Mexico, Mỹ và Canada với nhật hoa rực rỡ gần cực đại Mặt Trời.',
    visibilityEn: 'Mexico, USA, Eastern Canada',
    visibilityVi: 'Mexico, Hoa Kỳ, Đông Canada',
    primaryBodyId: 'sun',
    secondaryBodyId: 'moon',
    magnitudeOrSeparation: 'Mag 1.057 (4m28s)',
  },
  {
    id: 'mars_opp_2025',
    dateIso: '2025-01-16',
    year: 2025,
    category: 'mars_opposition',
    titleEn: 'Mars Opposition 2025 (Gemini)',
    titleVi: 'Sao Hỏa Xung Đối 2025 (Song Tử)',
    summaryEn: 'Mars reaches opposition at -1.4 mag, 0.642 AU from Earth in Gemini.',
    summaryVi: 'Sao Hỏa đạt xung đối ở độ sáng -1.4 mag, cách Trái Đất 0.642 AU trong chòm Song Tử.',
    visibilityEn: 'Global night sky',
    visibilityVi: 'Toàn cầu vào ban đêm',
    primaryBodyId: 'mars',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '-1.4 mag / 0.642 AU',
  },
  {
    id: 'lunar_eclipse_2025_03',
    dateIso: '2025-03-14',
    year: 2025,
    category: 'lunar_eclipse',
    titleEn: 'Total Lunar Eclipse (65m Totality)',
    titleVi: 'Nguyệt Thực Toàn Phần 2025',
    summaryEn: 'Moon enters full umbral shadow for 65 minutes, visible across the Americas and Pacific.',
    summaryVi: 'Mặt Trăng đi trọn vào vùng bóng tối 65 phút, quan sát rõ tại Châu Mỹ và Thái Bình Dương.',
    visibilityEn: 'Americas, Pacific, Western Europe',
    visibilityVi: 'Châu Mỹ, Thái Bình Dương, Tây Âu',
    primaryBodyId: 'moon',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: 'Umbral mag 1.178',
  },
  {
    id: 'venus_conj_2025',
    dateIso: '2025-03-23',
    year: 2025,
    category: 'venus_transit_event',
    titleEn: 'Venus Double-Visibility Inferior Conjunction',
    titleVi: 'Sao Kim Giao Hội Dưới Kép',
    summaryEn: 'High northern ecliptic latitude allows Venus to be spotted both evening and morning around conjunction.',
    summaryVi: 'Vĩ độ hoàng đạo cao cho phép thấy Sao Kim cả buổi chiều lẫn sáng sớm quanh thời điểm giao hội.',
    visibilityEn: 'Northern mid-latitudes',
    visibilityVi: 'Vĩ độ trung bình Bắc Bán Cầu',
    primaryBodyId: 'venus',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '8.4° north of Sun',
  },
  {
    id: 'lunar_eclipse_2026_03',
    dateIso: '2026-03-03',
    year: 2026,
    category: 'lunar_eclipse',
    titleEn: 'Total Lunar Eclipse (Asia–Pacific)',
    titleVi: 'Nguyệt Thực Toàn Phần (Châu Á–TBD)',
    summaryEn: '58-minute total lunar eclipse peaking cleanly over Vietnam, East Asia, Australia, and the Pacific.',
    summaryVi: 'Nguyệt thực toàn phần kéo dài 58 phút cực kỳ thuận lợi tại Việt Nam, Đông Á, Úc và Thái Bình Dương.',
    visibilityEn: 'Vietnam, East Asia, Oceania, W. Americas',
    visibilityVi: 'Việt Nam, Đông Á, Châu Đại Dương, Tây Mỹ',
    primaryBodyId: 'moon',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: 'Umbral mag 1.151',
  },
  {
    id: 'solar_eclipse_2026_08',
    dateIso: '2026-08-12',
    year: 2026,
    category: 'solar_eclipse',
    titleEn: 'Arctic & Iberian Total Solar Eclipse',
    titleVi: 'Nhật Thực Toàn Phần Bắc Cực & Tây Ban Nha',
    summaryEn: 'First total solar eclipse touching mainland Europe since 1999, crossing Greenland, Iceland, and Spain.',
    summaryVi: 'Nhật thực toàn phần đầu tiên qua lục địa Âu từ 1999, quét qua Greenland, Iceland và Tây Ban Nha.',
    visibilityEn: 'Greenland, Iceland, Spain',
    visibilityVi: 'Greenland, Iceland, Tây Ban Nha',
    primaryBodyId: 'sun',
    secondaryBodyId: 'moon',
    magnitudeOrSeparation: 'Mag 1.039 (2m18s)',
  },
  {
    id: 'mars_opp_2027',
    dateIso: '2027-02-19',
    year: 2027,
    category: 'mars_opposition',
    titleEn: 'Mars Aphelic Opposition 2027',
    titleVi: 'Sao Hỏa Xung Đối Viễn Điểm 2027',
    summaryEn: 'Mars reaches opposition near aphelion at 0.678 AU (-1.2 mag) in Leo.',
    summaryVi: 'Sao Hỏa xung đối gần viễn điểm ở khoảng cách 0.678 AU (-1.2 mag) trong chòm Sư Tử.',
    visibilityEn: 'Global night sky',
    visibilityVi: 'Toàn cầu vào ban đêm',
    primaryBodyId: 'mars',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '-1.2 mag / 0.678 AU',
  },
  {
    id: 'solar_eclipse_2027_08',
    dateIso: '2027-08-02',
    year: 2027,
    category: 'solar_eclipse',
    titleEn: 'Century-Class Total Solar Eclipse (Luxor)',
    titleVi: 'Nhật Thực Toàn Phần Thế Kỷ (Ai Cập)',
    summaryEn: '6m 22s of totality over Egypt and the Red Sea—the longest land-based total solar eclipse until 2114.',
    summaryVi: '6 phút 22 giây toàn phần qua Ai Cập và Biển Đỏ—dài nhất trên đất liền cho tới năm 2114.',
    visibilityEn: 'North Africa, Egypt, Saudi Arabia',
    visibilityVi: 'Bắc Phi, Ai Cập, Ả Rập Xê Út',
    primaryBodyId: 'sun',
    secondaryBodyId: 'moon',
    magnitudeOrSeparation: 'Mag 1.079 (6m22s)',
  },
  {
    id: 'solar_eclipse_2028_07',
    dateIso: '2028-07-22',
    year: 2028,
    category: 'solar_eclipse',
    titleEn: 'Sydney & Outback Total Solar Eclipse',
    titleVi: 'Nhật Thực Toàn Phần Qua Sydney & Úc',
    summaryEn: 'Path of totality passes directly over downtown Sydney for 3m 48s of midday darkness.',
    summaryVi: 'Đường toàn phần quét thẳng qua trung tâm Sydney tạo 3 phút 48 giây tối giữa trưa.',
    visibilityEn: 'Australia, New Zealand',
    visibilityVi: 'Úc, New Zealand',
    primaryBodyId: 'sun',
    secondaryBodyId: 'moon',
    magnitudeOrSeparation: 'Mag 1.056 (5m10s)',
  },
  {
    id: 'lunar_eclipse_2028_12',
    dateIso: '2028-12-31',
    year: 2028,
    category: 'lunar_eclipse',
    titleEn: 'New Year\'s Eve Blue-Blood Total Lunar Eclipse',
    titleVi: 'Nguyệt Thực Toàn Phần Đêm Giao Thừa 2028',
    summaryEn: 'Rare New Year\'s Eve total lunar eclipse lasting 71 minutes across Asia, Europe, and Africa.',
    summaryVi: 'Nguyệt thực toàn phần hiếm có đúng đêm Giao thừa kéo dài 71 phút khắp Châu Á, Âu, Phi.',
    visibilityEn: 'Vietnam, Asia, Europe, Africa',
    visibilityVi: 'Việt Nam, Châu Á, Châu Âu, Châu Phi',
    primaryBodyId: 'moon',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: 'Umbral mag 1.246',
  },
  {
    id: 'mars_opp_2031',
    dateIso: '2031-05-04',
    year: 2031,
    category: 'mars_opposition',
    titleEn: 'Mars Opposition 2031 (0.558 AU)',
    titleVi: 'Sao Hỏa Xung Đối 2031 (0.558 AU)',
    summaryEn: 'Mars brightens to -1.9 mag in Libra, marking the start of closer 2030s oppositions.',
    summaryVi: 'Sao Hỏa sáng tới -1.9 mag ở Thiên Bình, mở đầu chuỗi xung đối gần thập niên 2030.',
    visibilityEn: 'Global night sky',
    visibilityVi: 'Toàn cầu vào ban đêm',
    primaryBodyId: 'mars',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '-1.9 mag / 0.558 AU',
  },
  {
    id: 'mercury_transit_2032',
    dateIso: '2032-11-13',
    year: 2032,
    category: 'venus_transit_event',
    titleEn: 'Transit of Mercury Across the Solar Disk',
    titleVi: 'Sao Thủy Đi Qua Đĩa Mặt Trời',
    summaryEn: 'Inner-planet transit silhouette across the Sun (next Venus transit is 2117; Mercury transits in 2032 & 2039).',
    summaryVi: 'Hành tinh vòng trong đi ngang đĩa Mặt Trời (Sao Kim quá cảnh kế tiếp vào 2117; Sao Thủy vào 2032 & 2039).',
    visibilityEn: 'Asia, Europe, Africa, Australia',
    visibilityVi: 'Châu Á, Châu Âu, Châu Phi, Úc',
    primaryBodyId: 'mercury',
    secondaryBodyId: 'sun',
    magnitudeOrSeparation: '4h 37m solar transit',
  },
  {
    id: 'mars_opp_2035',
    dateIso: '2035-09-15',
    year: 2035,
    category: 'mars_opposition',
    titleEn: 'Mars Perihelic Super-Opposition (0.380 AU)',
    titleVi: 'Sao Hỏa Siêu Xung Đối Cận Điểm (0.380 AU)',
    summaryEn: 'Closest Mars approach of the 2030s at 0.380 AU and dazzling -2.8 mag!',
    summaryVi: 'Lần Sao Hỏa tiến gần Trái Đất nhất thập niên 2030 ở 0.380 AU với độ sáng rực -2.8 mag!',
    visibilityEn: 'Global night sky',
    visibilityVi: 'Toàn cầu vào ban đêm',
    primaryBodyId: 'mars',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '-2.8 mag / 0.380 AU',
  },
  {
    id: 'great_conjunction_2040',
    dateIso: '2040-10-31',
    year: 2040,
    category: 'jupiter_saturn_conjunction',
    titleEn: '2040 Jupiter–Saturn Great Conjunction',
    titleVi: 'Đại Giao Hội Sao Mộc & Sao Thổ 2040',
    summaryEn: 'Twenty-year synodic cycle brings Jupiter and Saturn within 1.1° in Virgo pre-dawn sky.',
    summaryVi: 'Chu kỳ giao hội 20 năm đưa Sao Mộc và Sao Thổ tiến sát trong khoảng 1.1° trên bầu trời rạng đông.',
    visibilityEn: 'Pre-dawn Eastern sky globally',
    visibilityVi: 'Chân trời Đông trước bình minh toàn cầu',
    primaryBodyId: 'jupiter',
    secondaryBodyId: 'saturn',
    magnitudeOrSeparation: '1.14° separation',
  },
  {
    id: 'venus_brilliancy_2043',
    dateIso: '2043-09-21',
    year: 2043,
    category: 'venus_transit_event',
    titleEn: 'Venus Peak Greatest Brilliancy & Conjunction Window',
    titleVi: 'Sao Kim Đạt Độ Sáng Cực Đại',
    summaryEn: 'Venus reaches -4.8 mag crescent brilliance while inner-system alignments peak.',
    summaryVi: 'Sao Kim đạt độ sáng -4.8 mag rực rỡ nhất ở pha lưỡi liềm.',
    visibilityEn: 'Global twilight sky',
    visibilityVi: 'Bầu trời chạng vạng toàn cầu',
    primaryBodyId: 'venus',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '-4.8 mag',
  },
  {
    id: 'solar_eclipse_2045_08',
    dateIso: '2045-08-12',
    year: 2045,
    category: 'solar_eclipse',
    titleEn: '2045 Coast-to-Coast Total Solar Eclipse',
    titleVi: 'Nhật Thực Toàn Phần Xuyên Lục Địa 2045',
    summaryEn: '6m 06s of totality spanning California to Florida, Haiti, and Brazil.',
    summaryVi: '6 phút 06 giây toàn phần trải dài từ California tới Florida, Haiti và Brazil.',
    visibilityEn: 'USA, Caribbean, South America',
    visibilityVi: 'Hoa Kỳ, Caribe, Nam Mỹ',
    primaryBodyId: 'sun',
    secondaryBodyId: 'moon',
    magnitudeOrSeparation: 'Mag 1.077 (6m06s)',
  },
  {
    id: 'lunar_eclipse_2047_01',
    dateIso: '2047-01-12',
    year: 2047,
    category: 'lunar_eclipse',
    titleEn: 'Deep Winter Total Lunar Eclipse 2047',
    titleVi: 'Nguyệt Thực Toàn Phần 2047',
    summaryEn: '95-minute total lunar eclipse peaking over Europe, Africa, and South Asia.',
    summaryVi: 'Nguyệt thực toàn phần kéo dài 95 phút quan sát rõ tại Châu Âu, Phi và Nam Á.',
    visibilityEn: 'Europe, Africa, Americas, W. Asia',
    visibilityVi: 'Châu Âu, Phi, Mỹ, Tây Á',
    primaryBodyId: 'moon',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: 'Umbral mag 1.388',
  },
  {
    id: 'mars_opp_2050',
    dateIso: '2050-08-14',
    year: 2050,
    category: 'mars_opposition',
    titleEn: '2050 Mars Perihelic Super-Opposition (0.374 AU)',
    titleVi: 'Siêu Xung Đối Sao Hỏa 2050 (0.374 AU)',
    summaryEn: 'Mid-century perihelic opposition brings Mars within 0.374 AU of Earth at -2.9 mag.',
    summaryVi: 'Xung đối cận điểm giữa thế kỷ đưa Sao Hỏa tới chỉ 0.374 AU cách Trái Đất ở độ sáng -2.9 mag.',
    visibilityEn: 'Global night sky',
    visibilityVi: 'Toàn cầu vào ban đêm',
    primaryBodyId: 'mars',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '-2.9 mag / 0.374 AU',
  },
];

const EXTRA_EVENTS_2020_2065: AlmanacEvent[] = [
  {
    id: 'comet_67p_perihelion_2021',
    dateIso: '2021-11-02',
    year: 2021,
    category: 'comet_perihelion',
    titleEn: 'Comet 67P/Churyumov–Gerasimenko Perihelion (1.21 AU)',
    titleVi: 'Sao Chổi 67P Đạt Cận Nhật (1,21 AU)',
    summaryEn: 'Rosetta target comet 67P passes perihelion at 1.21 AU with peak H2O/CO2 outgassing jets.',
    summaryVi: 'Sao chổi hai thùy 67P (mục tiêu Rosetta) đi qua cận nhật ở 1,21 AU với hoạt động phun hơi mạnh nhất.',
    visibilityEn: 'Northern dawn sky (telescopic)',
    visibilityVi: 'Bầu trời rạng đông Bắc Bán Cầu (kính thiên văn)',
    primaryBodyId: 'comet_67p',
    secondaryBodyId: 'sun',
    magnitudeOrSeparation: '1.21 AU / +8.8 mag',
  },
  {
    id: 'perseids_outburst_2028',
    dateIso: '2028-08-12',
    year: 2028,
    category: 'meteor_outburst',
    titleEn: 'Perseid Meteor Filament Outburst (ZHR ~200+)',
    titleVi: 'Bùng Nổ Mưa Sao Băng Perseids (ZHR ~200+)',
    summaryEn: 'Earth slices through a dense 109P/Swift–Tuttle dust trail filament delivering boosted ZHR under dark skies.',
    summaryVi: 'Trái Đất cắt qua sợi bụi dày đặc của sao chổi 109P/Swift–Tuttle, nâng ZHR lên mức bùng nổ.',
    visibilityEn: 'Northern Hemisphere pre-dawn',
    visibilityVi: 'Bắc Bán Cầu trước bình minh',
    primaryBodyId: 'earth',
    secondaryBodyId: 'comet_67p',
    magnitudeOrSeparation: 'ZHR 180–240 / hr',
  },
  {
    id: 'apophis_flyby_2029',
    dateIso: '2029-04-13',
    year: 2029,
    category: 'asteroid_flyby',
    titleEn: '99942 Apophis Historic Earth Flyby (31,600 km)',
    titleVi: 'Tiểu Hành Tinh 99942 Apophis Bay Sượt Trái Đất (31.600 km)',
    summaryEn: '340-meter asteroid passes inside geostationary satellite altitude (0.00025 AU) at naked-eye +3.1 mag.',
    summaryVi: 'Tiểu hành tinh rộng 340 m bay thấp hơn quỹ đạo vệ tinh địa tĩnh ở độ sáng +3,1 mag nhìn thấy bằng mắt thường.',
    visibilityEn: 'Europe, Africa, Western Asia (naked eye)',
    visibilityVi: 'Châu Âu, Châu Phi, Tây Á (mắt thường)',
    primaryBodyId: 'bennu',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '31,600 km / +3.1 mag',
  },
  {
    id: 'leonids_outburst_2033',
    dateIso: '2033-11-17',
    year: 2033,
    category: 'meteor_outburst',
    titleEn: 'Leonid 55P/Tempel–Tuttle Outburst Window',
    titleVi: 'Cửa Sổ Bùng Nổ Mưa Sao Băng Leonids 2033',
    summaryEn: 'High-velocity 71 km/s Leonid meteoroids encounter Earth near the 1899/1932 ejecta ribbons.',
    summaryVi: 'Dòng thiên thạch Leonids vận tốc 71 km/s gặp Trái Đất gần dải bụi 1899/1932 tạo nhiều cầu lửa sáng.',
    visibilityEn: 'East Asia, Americas pre-dawn',
    visibilityVi: 'Đông Á, Châu Mỹ trước bình minh',
    primaryBodyId: 'earth',
    magnitudeOrSeparation: '71 km/s / ZHR 150–300',
  },
  {
    id: 'asteroid_2001_wn5_2028',
    dateIso: '2028-06-26',
    year: 2028,
    category: 'asteroid_flyby',
    titleEn: 'Asteroid (153814) 2001 WN5 Lunar-Distance Flyby',
    titleVi: 'Tiểu Hành Tinh 2001 WN5 Bay Gần Khoảng Cách Mặt Trăng',
    summaryEn: '900-meter NEA passes smoothly at 0.65 lunar distances (249,000 km) without impact hazard.',
    summaryVi: 'Tiểu hành tinh gần Trái Đất 900 m bay qua an toàn ở khoảng cách 0,65 lần Mặt Trăng (249.000 km).',
    visibilityEn: 'Binocular / small telescope',
    visibilityVi: 'Ống nhòm & kính thiên văn nhỏ',
    primaryBodyId: 'vesta',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '249,000 km / +6.7 mag',
  },
  {
    id: 'solar_eclipse_2053_09',
    dateIso: '2053-09-12',
    year: 2053,
    category: 'solar_eclipse',
    titleEn: 'Mediterranean & Red Sea Total Solar Eclipse 2053',
    titleVi: 'Nhật Thực Toàn Phần Địa Trung Hải & Biển Đỏ 2053',
    summaryEn: '3m 04s of solar totality spanning Gibraltar, North Africa, Saudi Arabia, and Indonesia.',
    summaryVi: '3 phút 04 giây nhật thực toàn phần đi qua Gibraltar, Bắc Phi, Ả Rập Xê Út và Indonesia.',
    visibilityEn: 'Spain, North Africa, Middle East, SE Asia',
    visibilityVi: 'Tây Ban Nha, Bắc Phi, Trung Đông, Đông Nam Á',
    primaryBodyId: 'sun',
    secondaryBodyId: 'moon',
    magnitudeOrSeparation: 'Mag 1.033 (3m04s)',
  },
  {
    id: 'lunar_eclipse_2058_06',
    dateIso: '2058-06-06',
    year: 2058,
    category: 'lunar_eclipse',
    titleEn: 'Total Lunar Eclipse Over Asia & Americas 2058',
    titleVi: 'Nguyệt Thực Toàn Phần Châu Á & Châu Mỹ 2058',
    summaryEn: 'Long umbral passage turns the June Full Moon deep copper-red for 80 minutes.',
    summaryVi: 'Pha toàn phần kéo dài 80 phút nhuộm đỏ đồng Mặt Trăng tháng 6.',
    visibilityEn: 'Asia, Pacific, Americas',
    visibilityVi: 'Châu Á, Thái Bình Dương, Châu Mỹ',
    primaryBodyId: 'moon',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: 'Umbral mag 1.321',
  },
  {
    id: 'great_conjunction_2060',
    dateIso: '2060-04-09',
    year: 2060,
    category: 'jupiter_saturn_conjunction',
    titleEn: '2060 Jupiter–Saturn Great Conjunction',
    titleVi: 'Đại Giao Hội Sao Mộc & Sao Thổ 2060',
    summaryEn: 'Synodic 20-year alignment brings Jupiter and Saturn to 1.09° separation in Taurus.',
    summaryVi: 'Chu kỳ 20 năm đưa Sao Mộc và Sao Thổ giao hội ở khoảng cách góc 1,09° tại chòm Kim Ngưu.',
    visibilityEn: 'Western evening twilight globally',
    visibilityVi: 'Chân trời Tây lúc chạng vạng tối toàn cầu',
    primaryBodyId: 'jupiter',
    secondaryBodyId: 'saturn',
    magnitudeOrSeparation: '1.09° separation',
  },
  {
    id: 'halley_perihelion_2061',
    dateIso: '2061-07-28',
    year: 2061,
    category: 'comet_perihelion',
    titleEn: '1P/Halley 2061 Perihelion Return (0.59 AU)',
    titleVi: 'Sao Chổi 1P/Halley Trở Lại Cận Nhật 2061 (0,59 AU)',
    summaryEn: 'Iconic 75.3-year retrograde comet returns inside Venus orbit, shining at -0.3 mag on the same side of Sun as Earth!',
    summaryVi: 'Sao chổi chu kỳ 75,3 năm quay nghịch trở lại bên trong quỹ đạo Sao Kim ở độ sáng -0,3 mag cực thuận lợi cho Trái Đất!',
    visibilityEn: 'Global summer twilight sky (naked eye)',
    visibilityVi: 'Bầu trời chạng vạng toàn cầu (mắt thường)',
    primaryBodyId: 'comet_halley',
    secondaryBodyId: 'sun',
    magnitudeOrSeparation: '0.59 AU / -0.3 mag',
  },
  {
    id: 'mars_opp_2065',
    dateIso: '2065-11-11',
    year: 2065,
    category: 'mars_opposition',
    titleEn: 'Mars Close Opposition 2065 (0.45 AU)',
    titleVi: 'Sao Hỏa Xung Đối Gần 2065 (0,45 AU)',
    summaryEn: 'Mars shines brightly at -2.3 mag high in Northern autumn skies.',
    summaryVi: 'Sao Hỏa rực sáng -2,3 mag trên bầu trời mùa thu Bắc Bán Cầu.',
    visibilityEn: 'Global night sky',
    visibilityVi: 'Toàn cầu vào ban đêm',
    primaryBodyId: 'mars',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '-2.3 mag / 0.450 AU',
  },
  {
    id: 'bennu_close_approach_2060',
    dateIso: '2060-09-23',
    year: 2060,
    category: 'asteroid_flyby',
    titleEn: '101955 Bennu Close Earth Approach (748,000 km)',
    titleVi: 'Tiểu Hành Tinh 101955 Bennu Tiếp Cận Trái Đất (748.000 km)',
    summaryEn: 'OSIRIS-REx sampled rubble-pile NEA passes within 1.95 lunar distances.',
    summaryVi: 'Tiểu hành tinh đống đá vụn Bennu bay qua ở khoảng cách 1,95 lần Mặt Trăng.',
    visibilityEn: 'Optical & radar tracking observatories',
    visibilityVi: 'Đài quan sát quang học & radar',
    primaryBodyId: 'bennu',
    secondaryBodyId: 'earth',
    magnitudeOrSeparation: '748,000 km (1.95 LD)',
  },
];

export const ALMANAC_EVENTS_2020_2065: AlmanacEvent[] = [
  ...ALMANAC_EVENTS_2020_2050,
  ...EXTRA_EVENTS_2020_2065,
].sort((a, b) => a.dateIso.localeCompare(b.dateIso));

export interface AlmanacFilter {
  category?: AlmanacEventCategory | 'all';
  yearFrom?: number;
  yearTo?: number;
  query?: string;
}

export function getAlmanacEvents(filter: AlmanacFilter = {}): AlmanacEvent[] {
  const { category = 'all', yearFrom = 2020, yearTo = 2065, query = '' } = filter;
  const normQ = query.trim().toLowerCase();

  return ALMANAC_EVENTS_2020_2065.filter((ev) => {
    if (category !== 'all' && ev.category !== category) return false;
    if (ev.year < yearFrom || ev.year > yearTo) return false;
    if (normQ) {
      const hay = `${ev.titleEn} ${ev.titleVi} ${ev.summaryEn} ${ev.summaryVi} ${ev.dateIso} ${ev.primaryBodyId}`.toLowerCase();
      if (!hay.includes(normQ)) return false;
    }
    return true;
  });
}

export const queryAlmanacEvents = getAlmanacEvents;

export function getAlmanacEventSimTime(event: AlmanacEvent): number {
  return astronomicalDateToSimTime(`${event.dateIso}T12:00:00Z`);
}

export function jumpClockToAlmanacEvent(event: AlmanacEvent): number {
  const simTime = getAlmanacEventSimTime(event);
  SimulationClock.getInstance().simulationTime = simTime;
  return simTime;
}

export function getNextUpcomingAlmanacEvent(fromDateIso?: string): AlmanacEvent | null {
  const ref = fromDateIso ?? new Date().toISOString().slice(0, 10);
  return ALMANAC_EVENTS_2020_2065.find((ev) => ev.dateIso >= ref) ?? ALMANAC_EVENTS_2020_2065[ALMANAC_EVENTS_2020_2065.length - 1] ?? null;
}

// ============================================================================
// Explorer Passport & Expedition Badges (localStorage-persisted discoveries)
// ============================================================================

export const PASSPORT_STORAGE_KEY = 'universe_cosmic_passport_v1';

export const EXPEDITION_BADGE_IDS = [
  'solar_explorer_15',
  'spacecraft_architect',
  'landing_commander',
  'cryo_biologist',
  'multi_messenger_observer',
  'comet_watcher',
  'astro_scholar_10',
] as const;

export type ExpeditionBadgeId = (typeof EXPEDITION_BADGE_IDS)[number];

export interface ExpeditionBadgeMeta {
  id: ExpeditionBadgeId;
  titleEn: string;
  titleVi: string;
  requirementEn: string;
  requirementVi: string;
}

export const EXPEDITION_BADGE_META: Record<ExpeditionBadgeId, ExpeditionBadgeMeta> = {
  solar_explorer_15: {
    id: 'solar_explorer_15',
    titleEn: 'Solar System Cartographer',
    titleVi: 'Nhà Bản Đồ Hệ Mặt Trời',
    requirementEn: 'Log 15+ celestial bodies',
    requirementVi: 'Khám phá ≥ 15 thiên thể',
  },
  spacecraft_architect: {
    id: 'spacecraft_architect',
    titleEn: 'Spacecraft & Optics Architect',
    titleVi: 'Kiến Trúc Sư Khoang Tàu & Quang Học',
    requirementEn: 'Explore ISS Cupola & JWST TMA lab',
    requirementVi: 'Khám phá khoang ISS Cupola & JWST TMA',
  },
  landing_commander: {
    id: 'landing_commander',
    titleEn: 'EDL & Surface Commander',
    titleVi: 'Chỉ Huy Đổ Bộ & Bề Mặt',
    requirementEn: 'Run EDL descent or land on 3+ surfaces',
    requirementVi: 'Mở EDL hoặc hạ cánh ≥ 3 bề mặt',
  },
  cryo_biologist: {
    id: 'cryo_biologist',
    titleEn: 'Cryo-Ocean Astrobiologist',
    titleVi: 'Nhà Sinh Học Đại Dương Băng',
    requirementEn: 'Dive Hydrobot & inspect cryo-ocean lab',
    requirementVi: 'Lặn Hydrobot & phổ sinh học băng',
  },
  multi_messenger_observer: {
    id: 'multi_messenger_observer',
    titleEn: 'Multi-Messenger Interferometrist',
    titleVi: 'Quan Sát Viên Đa Sứ Giả',
    requirementEn: 'Operate EHT VLBI / GW / IceCube lab',
    requirementVi: 'Vận hành đài EHT VLBI / LIGO / IceCube',
  },
  comet_watcher: {
    id: 'comet_watcher',
    titleEn: 'Comet & Bolide Sentinel',
    titleVi: 'Người Gác Sao Chổi & Cầu Lửa',
    requirementEn: 'Analyze 67P / Chelyabinsk Bolide lab',
    requirementVi: 'Mô phỏng sao chổi 67P & cầu lửa Bolide',
  },
  astro_scholar_10: {
    id: 'astro_scholar_10',
    titleEn: 'Astrophysics Scholar',
    titleVi: 'Học Giả Vật Lý Thiên Văn',
    requirementEn: 'Score 10+ quiz points / solve 10 clues',
    requirementVi: 'Đạt ≥ 10 điểm / giải câu đố 3D',
  },
};

const VALID_BADGES = new Set<string>(EXPEDITION_BADGE_IDS);

export interface CosmicPassportProgress {
  discoveredBodies: string[];
  discoveredSurfaces: string[];
  discoveredLabs: string[];
  quizSolvedIds: string[];
  quizScore: number;
  badges: string[];
}

export function createDefaultPassportProgress(): CosmicPassportProgress {
  return {
    discoveredBodies: [],
    discoveredSurfaces: [],
    discoveredLabs: [],
    quizSolvedIds: [],
    quizScore: 0,
    badges: [],
  };
}

function uniqueStringList(val: unknown, max = 128): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of val) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
        if (out.length >= max) break;
      }
    }
  }
  return out;
}

export function evaluatePassportBadges(progress: CosmicPassportProgress): string[] {
  const set = new Set<string>(uniqueStringList(progress.badges, 32));
  if (progress.discoveredBodies.length >= 15) set.add('solar_explorer_15');
  if (progress.discoveredLabs.includes('spacecraft_interiors')) set.add('spacecraft_architect');
  if (progress.discoveredLabs.includes('edl_descent') || progress.discoveredSurfaces.length >= 3) {
    set.add('landing_commander');
  }
  if (progress.discoveredLabs.includes('subsurface_cryo_ocean')) set.add('cryo_biologist');
  if (progress.discoveredLabs.includes('multi_messenger')) set.add('multi_messenger_observer');
  if (progress.discoveredLabs.includes('comet_bolide')) set.add('comet_watcher');
  if (progress.quizScore >= 10 || progress.quizSolvedIds.length >= 10) set.add('astro_scholar_10');
  return Array.from(set);
}

export function readCosmicPassport(): CosmicPassportProgress {
  const fallback = createDefaultPassportProgress();
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      discoveredBodies: uniqueStringList(parsed.discoveredBodies, 128),
      discoveredSurfaces: uniqueStringList(parsed.discoveredSurfaces, 32),
      discoveredLabs: uniqueStringList(parsed.discoveredLabs, 64),
      quizSolvedIds: uniqueStringList(parsed.quizSolvedIds, 64),
      quizScore:
        typeof parsed.quizScore === 'number' && Number.isFinite(parsed.quizScore)
          ? Math.max(0, Math.floor(parsed.quizScore))
          : 0,
      badges: Array.isArray(parsed.badges) ? uniqueStringList(parsed.badges, 32) : [],
    };
  } catch {
    return fallback;
  }
}

export function writeCosmicPassport(progress: CosmicPassportProgress): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordPassportDiscovery(
  kind: 'body' | 'surface' | 'lab',
  id: string
): CosmicPassportProgress {
  const clean = id.trim();
  const current = readCosmicPassport();
  if (!clean || clean === 'none') return current;

  const key =
    kind === 'body'
      ? 'discoveredBodies'
      : kind === 'surface'
      ? 'discoveredSurfaces'
      : 'discoveredLabs';

  const updatedList = current[key].includes(clean) ? current[key] : [...current[key], clean];
  const candidate: CosmicPassportProgress = {
    ...current,
    [key]: updatedList,
  };
  const nextBadges = evaluatePassportBadges(candidate);
  const changed =
    updatedList !== current[key] ||
    nextBadges.length !== current.badges.length ||
    nextBadges.some((b, idx) => current.badges[idx] !== b);

  if (!changed) return current;

  const next: CosmicPassportProgress = {
    ...candidate,
    badges: nextBadges,
  };
  writeCosmicPassport(next);
  return next;
}

export function recordPassportBadge(badgeId: string): CosmicPassportProgress {
  const clean = badgeId.trim();
  const current = readCosmicPassport();
  if (!clean || !VALID_BADGES.has(clean) || current.badges.includes(clean)) {
    return current;
  }
  const next: CosmicPassportProgress = {
    ...current,
    badges: [...current.badges, clean],
  };
  writeCosmicPassport(next);
  return next;
}

// ============================================================================
// Interactive 3D Astro Quiz (Click matching celestial body in 3D canvas!)
// ============================================================================

export interface AstroQuizQuestion {
  id: string;
  targetBodyId: string;
  promptEn: string;
  promptVi: string;
  hintEn: string;
  hintVi: string;
  difficulty: 'cadet' | 'navigator' | 'astrophysicist';
}

export const ASTRO_QUIZ_BANK: AstroQuizQuestion[] = [
  {
    id: 'q_venus_retrograde',
    targetBodyId: 'venus',
    promptEn: 'Click the planet that spins backwards (axial tilt 177.3°) and suffers a 464°C runaway CO2 greenhouse.',
    promptVi: 'Hãy nhấp vào hành tinh tự quay ngược chiều (độ nghiêng 177.3°) và có hiệu ứng nhà kính 464°C.',
    hintEn: 'Second planet from the Sun, Earth\'s twin in size.',
    hintVi: 'Hành tinh thứ hai tính từ Mặt Trời, kích thước tương đương Trái Đất.',
    difficulty: 'cadet',
  },
  {
    id: 'q_mars_olympus',
    targetBodyId: 'mars',
    promptEn: 'Locate and click the Red Planet home to Olympus Mons, the tallest shield volcano in the Solar System.',
    promptVi: 'Tìm và nhấp vào Hành tinh Đỏ nơi có ngọn núi lửa Olympus Mons cao nhất Hệ Mặt Trời.',
    hintEn: 'Fourth planet from the Sun with iron-oxide dust.',
    hintVi: 'Hành tinh thứ tư từ Mặt Trời phủ đầy bụi oxit sắt.',
    difficulty: 'cadet',
  },
  {
    id: 'q_jupiter_grs',
    targetBodyId: 'jupiter',
    promptEn: 'Select the largest planet in our Solar System, whose magnetosphere powers the Io plasma torus.',
    promptVi: 'Chọn hành tinh lớn nhất Hệ Mặt Trời, nơi từ quyển tạo vành plasma quanh vệ tinh Io.',
    hintEn: 'Fifth planet, gas giant with Great Red Spot.',
    hintVi: 'Hành tinh thứ năm, hành tinh khí khổng lồ với Vết Đỏ Lớn.',
    difficulty: 'cadet',
  },
  {
    id: 'q_saturn_rings',
    targetBodyId: 'saturn',
    promptEn: 'Click the gas giant famous for dazzling water-ice rings and the hexagonal north polar jetstream.',
    promptVi: 'Nhấp vào hành tinh nổi tiếng với hệ vành đai băng nước lộng lẫy và dòng tia lục giác cực Bắc.',
    hintEn: 'Sixth planet from the Sun, orbited by Titan and Enceladus.',
    hintVi: 'Hành tinh thứ sáu từ Mặt Trời, có vệ tinh Titan và Enceladus.',
    difficulty: 'cadet',
  },
  {
    id: 'q_uranus_tilt',
    targetBodyId: 'uranus',
    promptEn: 'Find and click the ice giant rolling on its side with a 97.77° axial tilt and dark epsilon rings.',
    promptVi: 'Tìm và nhấp vào hành tinh băng khổng lồ nằm nghiêng 97.77° với hệ vành đai tối.',
    hintEn: 'Seventh planet from the Sun, pale cyan methane atmosphere.',
    hintVi: 'Hành tinh thứ bảy từ Mặt Trời, khí quyển mêtan màu xanh lơ nhạt.',
    difficulty: 'navigator',
  },
  {
    id: 'q_neptune_winds',
    targetBodyId: 'neptune',
    promptEn: 'Click the outermost major planet, whipped by 2,100 km/h supersonic winds and orbited by retrograde Triton.',
    promptVi: 'Nhấp vào hành tinh lớn ngoài cùng với gió siêu thanh 2.100 km/h và vệ tinh Triton quay nghịch.',
    hintEn: 'Eighth planet from the Sun, deep cobalt blue.',
    hintVi: 'Hành tinh thứ tám từ Mặt Trời, xanh coban thẫm.',
    difficulty: 'navigator',
  },
  {
    id: 'q_europa_ocean',
    targetBodyId: 'europa',
    promptEn: 'Select the icy Galilean moon hiding a global saltwater subsurface ocean beneath reddish lineae fractures.',
    promptVi: 'Chọn vệ tinh băng của Sao Mộc ẩn chứa đại dương nước mặn toàn cầu dưới lớp vỏ nứt đỏ.',
    hintEn: 'Second Galilean moon orbiting Jupiter.',
    hintVi: 'Vệ tinh Galile thứ hai quay quanh Sao Mộc.',
    difficulty: 'navigator',
  },
  {
    id: 'q_titan_methane',
    targetBodyId: 'titan',
    promptEn: 'Click the only moon in the Solar System with a thick nitrogen atmosphere and liquid methane/ethane lakes.',
    promptVi: 'Nhấp vào vệ tinh duy nhất có khí quyển nitơ dày đặc và các hồ mêtan/etan lỏng.',
    hintEn: 'Largest moon of Saturn.',
    hintVi: 'Vệ tinh lớn nhất của Sao Thổ.',
    difficulty: 'navigator',
  },
  {
    id: 'q_io_volcano',
    targetBodyId: 'io',
    promptEn: 'Locate the most volcanically active world in the Solar System, heated by Laplace tidal flexing.',
    promptVi: 'Tìm thiên thể có hoạt động núi lửa dữ dội nhất Hệ Mặt Trời do lực thủy triều cộng hưởng Laplace.',
    hintEn: 'Innermost Galilean moon of Jupiter.',
    hintVi: 'Vệ tinh Galile trong cùng của Sao Mộc.',
    difficulty: 'astrophysicist',
  },
  {
    id: 'q_triton_retrograde',
    targetBodyId: 'triton',
    promptEn: 'Select the captured Kuiper Belt object orbiting Neptune backwards at 156.8° inclination.',
    promptVi: 'Chọn thiên thể Vành đai Kuiper bị bắt giữ quay nghịch quanh Sao Hải Vương ở độ nghiêng 156.8°.',
    hintEn: 'Largest moon of Neptune with nitrogen cryogeysers.',
    hintVi: 'Vệ tinh lớn nhất của Sao Hải Vương có mạch phun nitơ lạnh.',
    difficulty: 'astrophysicist',
  },
  {
    id: 'q_gargantua_bh',
    targetBodyId: 'blackhole',
    promptEn: 'Click the supermassive relativistic singularity with an event horizon and glowing accretion disk.',
    promptVi: 'Nhấp vào kỳ dị siêu khối lượng tương đối tính có chân trời sự kiện và đĩa bồi tụ rực sáng.',
    hintEn: 'Deep space singularity (Gargantua).',
    hintVi: 'Hố đen Gargantua ngoài không gian sâu.',
    difficulty: 'astrophysicist',
  },
  {
    id: 'q_pulsar_neutron',
    targetBodyId: 'pulsar',
    promptEn: 'Select the rapidly spinning magnetized neutron star sweeping relativistic radio beams.',
    promptVi: 'Chọn sao neutron từ hóa quay siêu nhanh phát chùm tia vô tuyến tương đối tính.',
    hintEn: 'Deep space remnant star near Gargantua.',
    hintVi: 'Tàn tích sao neutron ngoài không gian sâu.',
    difficulty: 'astrophysicist',
  },
  // Waves 52..63 & Deep Solar System expansion (questions 13..30)
  {
    id: 'q_iss_cupola_orbit',
    targetBodyId: 'iss',
    promptEn: 'Click the orbital station housing the 7-window Cupola dome in a 51.6° inclined 92.9-minute orbit.',
    promptVi: 'Nhấp vào trạm quỹ đạo mang vòm quan sát 7 cửa sổ Cupola trên quỹ đạo nghiêng 51,6° chu kỳ 92,9 phút.',
    hintEn: 'Low Earth Orbit laboratory assisted by Canadarm2.',
    hintVi: 'Phòng thí nghiệm quỹ đạo thấp có cánh tay Canadarm2.',
    difficulty: 'cadet',
  },
  {
    id: 'q_jwst_tma_strehl',
    targetBodyId: 'jwst',
    promptEn: 'Select the L2 space telescope using 18 hexagonal TMA mirrors, a 383→40 K Kapton sunshield, and 6.7 K MIRI.',
    promptVi: 'Chọn kính viễn vọng tại L2 dùng 18 gương lục giác TMA, tấm chắn Kapton 383→40 K và máy dò MIRI 6,7 K.',
    hintEn: 'Gold-coated beryllium infrared observatory at Sun-Earth L2.',
    hintVi: 'Kính viễn vọng hồng ngoại gương vàng tại điểm Lagrange L2.',
    difficulty: 'navigator',
  },
  {
    id: 'q_moon_apollo_pdi',
    targetBodyId: 'moon',
    promptEn: 'Click the airless world where Apollo/Artemis Powered Descent Initiation requires v_z ≤ 2.0 m/s and v_h ≤ 1.0 m/s.',
    promptVi: 'Nhấp vào thiên thể nơi pha hạ cánh động lực Apollo/Artemis yêu cầu v_z ≤ 2,0 m/s và v_h ≤ 1,0 m/s.',
    hintEn: 'Earth\'s natural satellite, gravity 1.62 m/s².',
    hintVi: 'Vệ tinh tự nhiên của Trái Đất, trọng lực 1,62 m/s².',
    difficulty: 'cadet',
  },
  {
    id: 'q_mars_skycrane_trn',
    targetBodyId: 'mars',
    promptEn: 'Select the planet where EDL enters at 125 km Mach 25 before supersonic chute, TRN radar, and Skycrane hover.',
    promptVi: 'Chọn hành tinh nơi tàu đổ bộ vào khí quyển ở 125 km Mach 25 rồi bung dù siêu thanh, radar TRN và cẩu Skycrane.',
    hintEn: 'Thin CO2 atmosphere requires rocket-powered Skycrane bridle.',
    hintVi: 'Khí quyển CO2 loãng cần cẩu hãm tên lửa Skycrane.',
    difficulty: 'navigator',
  },
  {
    id: 'q_titan_huygens_chute',
    targetBodyId: 'titan',
    promptEn: 'Click the moon whose dense 1.5-bar nitrogen sky lets Huygens descend safely under a 3-stage parachute alone.',
    promptVi: 'Nhấp vào vệ tinh có khí quyển nitơ 1,5 bar dày cho phép Huygens hạ cánh chỉ bằng dù 3 tầng ở v_z ≤ 5,5 m/s.',
    hintEn: 'Saturn\'s largest moon with orange organic haze.',
    hintVi: 'Vệ tinh lớn nhất của Sao Thổ phủ sương mù hữu cơ màu cam.',
    difficulty: 'navigator',
  },
  {
    id: 'q_enceladus_hydrobot',
    targetBodyId: 'enceladus',
    promptEn: 'Select Saturn\'s icy moon venting tiger-stripe plumes enriched with H2, SiO2, and Glycine (75 amu) from 350°C vents.',
    promptVi: 'Chọn vệ tinh băng của Sao Thổ phun luồng hơi giàu H2, SiO2 và Glycine (75 amu) từ miệng thủy nhiệt 350°C.',
    hintEn: 'Small bright moon of Saturn with south polar geysers.',
    hintVi: 'Vệ tinh nhỏ sáng rực của Sao Thổ có mạch phun băng cực Nam.',
    difficulty: 'astrophysicist',
  },
  {
    id: 'q_europa_cryobot',
    targetBodyId: 'europa',
    promptEn: 'Click the Jovian moon where a thermal Cryobot melts through ice to deploy a Hydrobot sonar into a 100 km ocean.',
    promptVi: 'Nhấp vào vệ tinh Sao Mộc nơi mũi khoan nhiệt Cryobot xuyên băng thả tàu lặn Hydrobot xuống đại dương 100 km.',
    hintEn: 'Smooth fractured ice crust orbiting Jupiter every 3.55 days.',
    hintVi: 'Vỏ băng nứt chằng chịt quay quanh Sao Mộc chu kỳ 3,55 ngày.',
    difficulty: 'navigator',
  },
  {
    id: 'q_earth_dms_archean',
    targetBodyId: 'earth',
    promptEn: 'Click our home planet—host to IceCube\'s 5,160 Antarctic DOM neutrino sensors and DMS marine biosignatures at 3.4 µm.',
    promptVi: 'Nhấp vào hành tinh xanh—nơi đặt 5.160 cảm biến neutrino IceCube ở Nam Cực và chuẩn phổ DMS biển tại 3,4 µm.',
    hintEn: 'Third planet from the Sun, 21% O2 atmosphere.',
    hintVi: 'Hành tinh thứ ba tính từ Mặt Trời, khí quyển 21% O2.',
    difficulty: 'cadet',
  },
  {
    id: 'q_blackhole_eht_vlbi',
    targetBodyId: 'blackhole',
    promptEn: 'Select the relativistic singularity imaged by 9-station EHT VLBI at 1.3 mm with CLEAN & EVPA polarization.',
    promptVi: 'Chọn hố đen được tái tạo ảnh 64x64 bởi 9 trạm EHT VLBI ở 1,3 mm dùng thuật toán CLEAN và phân cực EVPA.',
    hintEn: 'Supermassive black hole target (M87* / Gargantua analog).',
    hintVi: 'Mục tiêu hố đen siêu khối lượng trong chế độ đa sứ giả.',
    difficulty: 'astrophysicist',
  },
  {
    id: 'q_pulsar_gw170817',
    targetBodyId: 'pulsar',
    promptEn: 'Click the compact neutron remnant tied to kilonova r-process mergers like GW170817 triangulated to NGC 4993.',
    promptVi: 'Nhấp vào tàn tích sao neutron gắn với vụ sáp nhập kilonova GW170817 được LIGO–Virgo–KAGRA định vị tại NGC 4993.',
    hintEn: 'Ultra-dense 1.4-solar-mass spinning stellar core.',
    hintVi: 'Lõi sao siêu đặc quay nhanh ngoài không gian sâu.',
    difficulty: 'astrophysicist',
  },
  {
    id: 'q_comet_67p_philae',
    targetBodyId: 'comet_67p',
    promptEn: 'Click the bilobed rubber-duck comet where Philae bounced 3 times due to microgravity and sublimation jets.',
    promptVi: 'Nhấp vào sao chổi hai thùy hình vịt cao su nơi trạm Philae nảy 3 lần do vi trọng lực và vòi phun thăng hoa.',
    hintEn: 'Explored by ESA\'s Rosetta spacecraft.',
    hintVi: 'Được tàu Rosetta của ESA thám hiểm trực tiếp.',
    difficulty: 'navigator',
  },
  {
    id: 'q_comet_halley_2061',
    targetBodyId: 'comet_halley',
    promptEn: 'Select the famous retrograde 75.3-year comet scheduled for a bright 0.59 AU perihelion return in July 2061.',
    promptVi: 'Chọn sao chổi quay nghịch nổi tiếng chu kỳ 75,3 năm sẽ trở lại cận nhật sáng rực ở 0,59 AU vào tháng 7/2061.',
    hintEn: 'Source of the Eta Aquariid and Orionid meteor showers.',
    hintVi: 'Nguồn gốc trận mưa sao băng Orionids và Eta Aquariids.',
    difficulty: 'cadet',
  },
  {
    id: 'q_bennu_chelyabinsk_nea',
    targetBodyId: 'bennu',
    promptEn: 'Click the near-Earth carbonaceous asteroid sampled by OSIRIS-REx, helping calibrate bolide airburst defense.',
    promptVi: 'Nhấp vào tiểu hành tinh gần Trái Đất giàu cacbon được OSIRIS-REx lấy mẫu, giúp hiệu chuẩn phòng thủ cầu lửa Bolide.',
    hintEn: 'Spinning-top NEA crossing near 1.13 AU.',
    hintVi: 'Tiểu hành tinh NEA hình con quay ở quỹ đạo 1,13 AU.',
    difficulty: 'navigator',
  },
  {
    id: 'q_psyche_metallic',
    targetBodyId: 'psyche',
    promptEn: 'Select the M-type iron-nickel asteroid thought to be the exposed metallic core of a shattered protoplanet.',
    promptVi: 'Chọn tiểu hành tinh loại M giàu sắt-niken được cho là lõi kim loại lộ thiên của một tiền hành tinh cổ đại.',
    hintEn: 'Main belt target 16 Psyche at 2.92 AU.',
    hintVi: 'Mục tiêu 16 Psyche trong vành đai tiểu hành tinh ở 2,92 AU.',
    difficulty: 'navigator',
  },
  {
    id: 'q_sun_heliophysics',
    targetBodyId: 'sun',
    promptEn: 'Click the G2V star driving the 11-year Parker spiral magnetic cycle and Chelyabinsk/EUV atmospheric heating.',
    promptVi: 'Nhấp vào ngôi sao G2V dẫn động chu kỳ từ trường xoắn ốc Parker 11 năm và nung nóng khí quyển ngoại hành tinh.',
    hintEn: 'Contains 99.86% of the Solar System\'s mass.',
    hintVi: 'Chiếm 99,86% tổng khối lượng Hệ Mặt Trời.',
    difficulty: 'cadet',
  },
  {
    id: 'q_mercury_caloris',
    targetBodyId: 'mercury',
    promptEn: 'Click the innermost 3:2 spin-orbit resonant planet scarred by the Caloris impact basin and solar glare.',
    promptVi: 'Nhấp vào hành tinh trong cùng cộng hưởng quay-quỹ đạo 3:2 mang bồn địa va chạm Caloris khổng lồ.',
    hintEn: 'Closest planet to the Sun, 88-day orbit.',
    hintVi: 'Hành tinh gần Mặt Trời nhất, chu kỳ 88 ngày.',
    difficulty: 'cadet',
  },
  {
    id: 'q_pluto_charon',
    targetBodyId: 'dwarf_pluto',
    promptEn: 'Select the Kuiper Belt binary dwarf world famous for Sputnik Planitia\'s convecting nitrogen-ice glaciers.',
    promptVi: 'Chọn hành tinh lùn đôi Vành đai Kuiper nổi tiếng với sông băng nitơ đối lưu ở đồng bằng Sputnik Planitia.',
    hintEn: 'Visited by New Horizons in 2015 at ~39.5 AU.',
    hintVi: 'Được tàu New Horizons ghé thăm năm 2015 ở ~39,5 AU.',
    difficulty: 'cadet',
  },
  {
    id: 'q_sedna_oort',
    targetBodyId: 'dwarf_sedna',
    promptEn: 'Click the detached red inner-Oort dwarf planet following an extreme 11,400-year orbit out to 937 AU.',
    promptVi: 'Nhấp vào hành tinh lùn đỏ thẫm tách rời vùng rìa trong Đám mây Oort có chu kỳ quỹ đạo 11.400 năm.',
    hintEn: 'Farthest detached dwarf world in the catalog (90377).',
    hintVi: 'Hành tinh lùn xa xôi nhất trong danh mục (90377).',
    difficulty: 'astrophysicist',
  },
];

export const COSMIC_QUIZ_QUESTIONS = ASTRO_QUIZ_BANK;

export function evaluateQuizCanvasSelection(
  question: AstroQuizQuestion,
  clickedBodyId: string | null
): 'correct' | 'wrong' | 'pending' {
  if (!clickedBodyId) return 'pending';
  return clickedBodyId === question.targetBodyId ? 'correct' : 'wrong';
}

// ============================================================================
// Red Night-Vision Astronomer CSS Theme Helper
// ============================================================================

export const NIGHT_VISION_STORAGE_KEY = 'universe_night_vision_red';
const NIGHT_VISION_STYLE_ID = 'universe-night-vision-style';

const NIGHT_VISION_CSS = `
html.night-vision-red {
  filter: sepia(100%) hue-rotate(-52deg) saturate(260%) brightness(0.86) contrast(1.06);
}
html.night-vision-red body {
  background-color: #090101 !important;
}
html.night-vision-red .glass-panel,
html.night-vision-red .glass-panel-glow {
  border-color: rgba(239, 68, 68, 0.45) !important;
}
`;

export function readNightVisionTheme(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(NIGHT_VISION_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function applyNightVisionTheme(enabled: boolean): boolean {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(NIGHT_VISION_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage quota errors
    }
  }

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (enabled) {
      root.classList.add('night-vision-red');
      root.dataset.nightVision = 'red';
      if (!document.getElementById(NIGHT_VISION_STYLE_ID)) {
        const style = document.createElement('style');
        style.id = NIGHT_VISION_STYLE_ID;
        style.textContent = NIGHT_VISION_CSS;
        document.head.appendChild(style);
      }
    } else {
      root.classList.remove('night-vision-red');
      delete root.dataset.nightVision;
    }
  }

  return enabled;
}
