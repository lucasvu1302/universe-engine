/**
 * Pure deterministic spectral band definitions for Multi-Spectral Observatory.
 * 100% offline, zero external dependencies.
 */

export type SpectralBand = 'visible' | 'infrared' | 'ultraviolet' | 'xray' | 'radio';

export interface SpectralBandState {
  id: SpectralBand;
  nameEn: string;
  nameVi: string;
  wavelengthLabel: string;
  observatoryRef: string;
  tintHex: string;
  overlayOpacity: number;
  highlightBodies: string[];
  physicsSummaryEn: string;
  physicsSummaryVi: string;
}

export const SPECTRAL_BANDS: SpectralBandState[] = [
  {
    id: 'visible',
    nameEn: 'Optical (Visible)',
    nameVi: 'Quang học (Khả kiến)',
    wavelengthLabel: '400 – 700 nm',
    observatoryRef: 'Hubble WFC3 / Gaia',
    tintHex: '#e2e8f0',
    overlayOpacity: 0.0,
    highlightBodies: ['earth', 'mars', 'jupiter', 'saturn'],
    physicsSummaryEn: 'Reflected solar photosphere light revealing planetary albedos, cloud bands, and dust.',
    physicsSummaryVi: 'Ánh sáng phản chiếu từ quang cầu Mặt Trời làm nổi bật suất phản chiếu, dải mây và bụi bề mặt.',
  },
  {
    id: 'infrared',
    nameEn: 'Thermal Infrared',
    nameVi: 'Hồng ngoại nhiệt (JWST)',
    wavelengthLabel: '1.4 – 28 µm',
    observatoryRef: 'JWST NIRCam / MIRI',
    tintHex: '#fb7185',
    overlayOpacity: 0.24,
    highlightBodies: ['jupiter', 'io', 'venus', 'comet_halley', 'dwarf_pluto'],
    physicsSummaryEn: 'Thermal blackbody glow piercing dense dust to trace warm volcanoes, gas giants, and icy Kuiper worlds.',
    physicsSummaryVi: 'Bức xạ nhiệt vật đen xuyên qua bụi vũ trụ, làm lộ rõ núi lửa Io, khí nóng sao Mộc và thiên thể Kuiper.',
  },
  {
    id: 'ultraviolet',
    nameEn: 'Ultraviolet (UV)',
    nameVi: 'Tử ngoại (UV)',
    wavelengthLabel: '10 – 400 nm',
    observatoryRef: 'Hubble STIS / Parker UV',
    tintHex: '#a78bfa',
    overlayOpacity: 0.22,
    highlightBodies: ['sun', 'earth', 'jupiter', 'comet_halebopp'],
    physicsSummaryEn: 'Auroral hydrogen Lyman-alpha emission and ionized cometary comas excited by extreme solar UV.',
    physicsSummaryVi: 'Phát xạ cực quang hydro Lyman-alpha và vùng coma ion hóa sao chổi bị kích thích bởi tia UV năng lượng cao.',
  },
  {
    id: 'xray',
    nameEn: 'High-Energy X-Ray',
    nameVi: 'Tia X năng lượng cao',
    wavelengthLabel: '0.5 – 10 keV',
    observatoryRef: 'Chandra / XMM-Newton',
    tintHex: '#22d3ee',
    overlayOpacity: 0.3,
    highlightBodies: ['sun', 'blackhole', 'pulsar', 'jupiter'],
    physicsSummaryEn: 'Relativistic accretion coronas, solar flares, and bremsstrahlung plasma halos above 10^6 Kelvin.',
    physicsSummaryVi: 'Quầng bồi tụ tương đối tính, bùng phát nhật hoa và plasma hãm bức xạ ở nhiệt độ hàng triệu độ K.',
  },
  {
    id: 'radio',
    nameEn: 'Millimeter & Radio',
    nameVi: 'Sóng Vô tuyến (ALMA / VLA)',
    wavelengthLabel: '1 mm – 10 m',
    observatoryRef: 'ALMA / Event Horizon',
    tintHex: '#34d399',
    overlayOpacity: 0.26,
    highlightBodies: ['jupiter', 'pulsar', 'blackhole', 'voyager1'],
    physicsSummaryEn: 'Synchrotron magnetospheres, pulsar beacons, and molecular rotational gas emission across the heliosphere.',
    physicsSummaryVi: 'Bức xạ synchrotron từ quyển Sao Mộc, chùm xung sao pulsar và tín hiệu vô tuyến xuyên nhật quyển.',
  },
];

export function evaluateSpectralBand(band: SpectralBand): SpectralBandState {
  return SPECTRAL_BANDS.find((b) => b.id === band) ?? SPECTRAL_BANDS[0];
}
