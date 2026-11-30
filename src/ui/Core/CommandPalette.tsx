import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Compass,
  Globe2,
  Rocket,
  Play,
  Camera,
  Volume2,
  Sliders,
  X,
  Orbit,
  Film,
  Disc,
  Sparkles,
  Scale,
  Navigation,
  Waves,
  Bomb,
  Bot,
  Bookmark,
  Flame,
  Sun,
  Activity,
  Telescope,
  Layers,
  ShieldAlert,
  Radio,
  Atom,
  Eye,
  Satellite,
  Gamepad2,
  Calendar,
  Zap
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { CELESTIAL_BODIES, ALL_CELESTIAL_KEYS, getLocalizedBodyData } from '@/data/celestialData';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { CinematicDirector } from '@/engine/camera/CinematicDirector';
import { HarmonicesMundiSynth } from '@/engine/audio/HarmonicesMundiSynth';
import { SimulationManager } from '@/simulation/core/SimulationManager';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { COSMIC_LAB_LIST, type ActiveCosmicLabId } from '@/scenes/CosmicLabs/cosmicLabRegistry';
import { useTranslation } from '@/i18n';
import { normalizeViText } from '@/i18n/normalizeViText';

const LAB_COMMAND_ICONS: Record<ActiveCosmicLabId, React.ReactNode> = {
  eclipse: <Sun className="w-4 h-4 text-amber-400" />,
  binary_merger: <Activity className="w-4 h-4 text-cyan-400" />,
  stellar_lab: <Sparkles className="w-4 h-4 text-fuchsia-400" />,
  planetarium: <Telescope className="w-4 h-4 text-sky-300" />,
  nbody_sandbox: <Orbit className="w-4 h-4 text-amber-300" />,
  mars_terraform: <Globe2 className="w-4 h-4 text-emerald-300" />,
  planetary_cutaway: <Layers className="w-4 h-4 text-orange-300" />,
  planetary_defense: <ShieldAlert className="w-4 h-4 text-rose-300" />,
  trappist_exoplanets: <Radio className="w-4 h-4 text-rose-300" />,
  dyson_megastructure: <Atom className="w-4 h-4 text-yellow-300" />,
  relativity_lab: <Eye className="w-4 h-4 text-violet-300" />,
  kessler_leo: <Satellite className="w-4 h-4 text-sky-300" />,
  magnetar_frb: <Zap className="w-4 h-4 text-fuchsia-300" />,
  lagrange_trojans: <Orbit className="w-4 h-4 text-emerald-300" />,
  kirkwood_yarkovsky: <Flame className="w-4 h-4 text-amber-300" />,
  heliosphere_voyager: <Compass className="w-4 h-4 text-emerald-300" />,
  kilonova_rprocess: <Flame className="w-4 h-4 text-amber-300" />,
  quasar_agn_jet: <Radio className="w-4 h-4 text-sky-300" />,
  roche_tidal_rings: <Orbit className="w-4 h-4 text-rose-300" />,
  dark_matter_halo: <Disc className="w-4 h-4 text-violet-300" />,
  laniakea_cosmic_web: <Compass className="w-4 h-4 text-amber-300" />,
  stellar_parallax_3d: <Sparkles className="w-4 h-4 text-indigo-300" />,
  next_gen_astrophysics: <Telescope className="w-4 h-4 text-sky-300" />,
  exoplanet_atlas: <Orbit className="w-4 h-4 text-amber-300" />,
  earth_observatory: <Telescope className="w-4 h-4 text-emerald-300" />,
  spacecraft_interiors: <Satellite className="w-4 h-4 text-sky-300" />,
  edl_descent: <Navigation className="w-4 h-4 text-amber-300" />,
  subsurface_cryo_ocean: <Waves className="w-4 h-4 text-cyan-300" />,
  multi_messenger: <Radio className="w-4 h-4 text-fuchsia-300" />,
  comet_bolide: <Flame className="w-4 h-4 text-orange-300" />,
};

export const CommandPalette: React.FC = () => {
  const { t, language } = useTranslation();
  const isOpen = useAppStore((state) => state.isCommandPaletteOpen);
  const setIsOpen = useAppStore((state) => state.setCommandPaletteOpen);
  const targetId = useAppStore((state) => state.targetId);
  const setTargetId = useAppStore((state) => state.setTargetId);
  const setCameraMode = useAppStore((state) => state.setCameraMode);
  const startTour = useAppStore((state) => state.startTour);
  const setPhotoMode = useAppStore((state) => state.setPhotoMode);
  const setCompareMode = useAppStore((state) => state.setCompareMode);
  const setScaleExplorer = useAppStore((state) => state.setScaleExplorer);
  const setInExoSystem = useAppStore((state) => state.setInExoSystem);
  const setSandboxOpen = useAppStore((state) => state.setSandboxOpen);
  const setTarsOpen = useAppStore((state) => state.setTarsOpen);
  const toggleOrbits = useAppStore((state) => state.toggleOrbits);
  const toggleStarMap = useAppStore((state) => state.toggleStarMap);
  const toggleRadar = useAppStore((state) => state.toggleRadar);
  const toggleSound = useAppStore((state) => state.toggleSound);
  const soundEnabled = useAppStore((state) => state.soundEnabled);
  const setGraphicsQuality = useAppStore((state) => state.setGraphicsQuality);
  const savedBookmarks = useAppStore((state) => state.savedBookmarks);
  const saveCameraBookmark = useAppStore((state) => state.saveCameraBookmark);
  const recentExperiences = useAppStore((state) => state.recentExperiences);
  const recordRecentExperience = useAppStore((state) => state.recordRecentExperience);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen(!isOpen);
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setIsOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isOpen]);

  const commands = useMemo(() => {
    const list = [
      {
        id: 'galaxy',
        title: t('commandPalette.cmdGalaxy'),
        category: t('commandPalette.catNavigation'),
        icon: <Compass className="w-4 h-4 text-purple-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          CameraManager.getInstance().flyToGalaxyView();
        }
      },
      {
        id: 'earth-launch',
        title: language === 'vi' ? 'Mô Phỏng Phóng Tàu Từ Trái Đất (3D Cockpit)' : 'Earth Launch Simulation (3D Cockpit)',
        category: language === 'vi' ? 'Mô Phỏng' : 'Simulation',
        icon: <Rocket className="w-4 h-4 text-cyan-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          SimulationManager.getInstance().startScenario('earth_launch');
        }
      },
      {
        id: 'earth-history',
        title: language === 'vi' ? 'Dòng Thời Gian Lịch Sử Trái Đất (-4.54 Tỷ Năm)' : 'Earth Geological History Timeline (-4.54 Ga)',
        category: language === 'vi' ? 'Mô Phỏng' : 'Simulation',
        icon: <Globe2 className="w-4 h-4 text-emerald-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          SimulationManager.getInstance().startScenario('earth_history');
        }
      },
      {
        id: 'cosmic-history',
        title: language === 'vi' ? 'Sự Kiện Vũ Trụ: Big Bang, Sao & Siêu Tân Tinh' : 'Cosmic Events: Big Bang & Supernova',
        category: language === 'vi' ? 'Mô Phỏng' : 'Simulation',
        icon: <Sparkles className="w-4 h-4 text-purple-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          SimulationManager.getInstance().startScenario('cosmic_history');
        }
      },
      {
        id: 'land-mars',
        title: t('vip.quickLandMars'),
        category: t('commandPalette.catExperience'),
        icon: <Navigation className="w-4 h-4 text-orange-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSurface('mars');
        }
      },
      {
        id: 'land-moon',
        title: t('vip.quickLandMoon'),
        category: t('commandPalette.catExperience'),
        icon: <Navigation className="w-4 h-4 text-slate-300" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSurface('moon');
        }
      },
      {
        id: 'land-europa',
        title: t('cosmic.landEuropaTitle'),
        category: t('commandPalette.catExperience'),
        icon: <Navigation className="w-4 h-4 text-cyan-300" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSurface('europa');
        }
      },
      {
        id: 'land-titan',
        title: t('cosmic.landTitanTitle'),
        category: t('commandPalette.catExperience'),
        icon: <Navigation className="w-4 h-4 text-amber-300" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSurface('titan');
        }
      },
      {
        id: 'solar-storm',
        title: t('cosmic.solarStormTitle'),
        category: t('commandPalette.catExperience'),
        icon: <Flame className="w-4 h-4 text-emerald-400" />,
        action: () => {
          ModeOrchestrator.getInstance().toggleSolarStorm(true);
        }
      },
      ...COSMIC_LAB_LIST.map((entry) => ({
        id: entry.commandId,
        title: entry.titleKey
          ? t(entry.titleKey)
          : language === 'vi'
          ? entry.fallbackTitleVi ?? entry.id
          : entry.fallbackTitleEn ?? entry.id,
        category: t(entry.commandCategoryKey),
        icon: LAB_COMMAND_ICONS[entry.id],
        action: () => {
          recordRecentExperience(entry.id);
          if (entry.enter) {
            entry.enter();
          } else {
            ModeOrchestrator.getInstance().enterCosmicLab(entry.id);
          }
        },
      })),
      {
        id: 'alignment-scanner',
        title: t('cosmic.alignmentTitle'),
        category: t('cosmic.tabTools'),
        icon: <Calendar className="w-4 h-4 text-amber-300" />,
        action: () => {
          ModeOrchestrator.getInstance().toggleAlignmentObservatory(true);
        }
      },
      {
        id: 'multi_spectral',
        title: t('cosmic.multiSpectralTitle'),
        category: t('cosmic.tabTools'),
        icon: <Eye className="w-4 h-4 text-cyan-300" />,
        action: () => {
          ModeOrchestrator.getInstance().toggleScienceMode(true, 'infrared');
        }
      },
      {
        id: 'lightspeed_dsn',
        title: t('cosmic.lightSpeedDsnTitle'),
        category: t('cosmic.tabPhysics'),
        icon: <Radio className="w-4 h-4 text-cyan-300" />,
        action: () => {
          recordRecentExperience('lightspeed_dsn');
          ModeOrchestrator.getInstance().toggleLightSpeedDsn(true);
        }
      },
      {
        id: 'astro_story_studio',
        title: t('cosmic.storyStudioTitle'),
        category: t('cosmic.tabTools'),
        icon: <Film className="w-4 h-4 text-amber-300" />,
        action: () => {
          useAppStore.getState().setStoryStudioOpen(true);
        }
      },
      {
        id: 'data_sonification',
        title: t('cosmic.sonificationTitle'),
        category: t('cosmic.tabTools'),
        icon: <Waves className="w-4 h-4 text-emerald-300" />,
        action: () => {
          recordRecentExperience('data_sonification');
          ModeOrchestrator.getInstance().toggleSonification(true);
        }
      },
      {
        id: 'space-game-hub',
        title: t('games.hubTitle'),
        category: t('games.navLabel'),
        icon: <Gamepad2 className="w-4 h-4 text-cyan-400" />,
        action: () => {
          if (useAppStore.getState().activeSpaceGame !== 'none') {
            ModeOrchestrator.getInstance().exitSpaceGame();
          }
          useAppStore.getState().setGameHubOpen(true);
        }
      },
      {
        id: 'game-starlight-sanctuary',
        title: `${t('games.sanctuaryTitle')} — ${language === 'vi' ? 'Thế Giới Mở 3D' : '3D Open World'}`,
        category: t('games.navLabel'),
        icon: <Sparkles className="w-4 h-4 text-amber-300" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('starlight_sanctuary');
        }
      },
      {
        id: 'game-astro-survivor',
        title: `${t('games.survivorTitle')} — ${language === 'vi' ? 'Trò Chơi 3D' : '3D Game'}`,
        category: t('games.navLabel'),
        icon: <Flame className="w-4 h-4 text-sky-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('astro_survivor');
        }
      },
      {
        id: 'game-jetpack-odyssey',
        title: `${t('games.odysseyTitle')} — ${language === 'vi' ? 'Trò Chơi 3D' : '3D Game'}`,
        category: t('games.navLabel'),
        icon: <Rocket className="w-4 h-4 text-amber-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('jetpack_odyssey');
        }
      },
      {
        id: 'game-mech-arena',
        title: `${t('games.mechTitle')} — ${language === 'vi' ? 'Trò Chơi 3D' : '3D Game'}`,
        category: t('games.navLabel'),
        icon: <ShieldAlert className="w-4 h-4 text-blue-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('mech_arena');
        }
      },
      {
        id: 'game-exo-miner',
        title: `${t('games.minerTitle')} — ${language === 'vi' ? 'Trò Chơi 3D' : '3D Game'}`,
        category: t('games.navLabel'),
        icon: <Compass className="w-4 h-4 text-emerald-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('exo_miner');
        }
      },
      {
        id: 'game-zero-g-rescue',
        title: `${t('games.rescueTitle')} — ${language === 'vi' ? 'Trò Chơi 3D' : '3D Game'}`,
        category: t('games.navLabel'),
        icon: <Satellite className="w-4 h-4 text-violet-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('zero_g_rescue');
        }
      },
      {
        id: 'game-cosmic-bastion',
        title: `${t('games.bastionTitle')} — ${language === 'vi' ? 'Phòng Thủ Tháp 3D' : '3D Tower Defense'}`,
        category: t('games.navLabel'),
        icon: <ShieldAlert className="w-4 h-4 text-cyan-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('cosmic_bastion');
        }
      },
      {
        id: 'game-starship-fleet',
        title: language === 'vi' ? 'Chỉ Huy Hạm Đội Chiến Hạm — 3D' : 'Starship Fleet Command — 3D Game',
        category: t('games.navLabel'),
        icon: <Rocket className="w-4 h-4 text-sky-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('starship_fleet');
        }
      },
      {
        id: 'game-orbital-racing',
        title: language === 'vi' ? 'Đua Phi Thuyền Quỹ Đạo — 3D' : 'Orbital Anti-Grav Racing — 3D Game',
        category: t('games.navLabel'),
        icon: <Zap className="w-4 h-4 text-amber-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('orbital_racing');
        }
      },
      {
        id: 'game-mars-colony',
        title: language === 'vi' ? 'Xây Dựng Thuộc Địa Sao Hỏa — 3D' : 'Mars Colony Builder — 3D Game',
        category: t('games.navLabel'),
        icon: <Globe2 className="w-4 h-4 text-orange-400" />,
        action: () => {
          ModeOrchestrator.getInstance().enterSpaceGame('mars_colony');
        }
      },
      {
        id: 'hohmann-planner',
        title: t('cosmic.hohmannTitle'),
        category: t('commandPalette.catNavigation'),
        icon: <Compass className="w-4 h-4 text-sky-400" />,
        action: () => {
          ModeOrchestrator.getInstance().toggleMissionPlanner(true);
        }
      },
      {
        id: 'deep-space-fleet',
        title: language === 'vi' ? 'Hạm Đội Tàu Thám Hiểm Lịch Sử (7 Tàu)' : 'Historic Deep-Space Fleet (7 Probes)',
        category: t('commandPalette.catNavigation'),
        icon: <Satellite className="w-4 h-4 text-emerald-300" />,
        action: () => {
          ModeOrchestrator.getInstance().toggleDeepSpaceFleet(true);
        }
      },
      {
        id: 'cosmic-passport',
        title: language === 'vi' ? 'Hộ Chiếu Vũ Trụ, Lịch 2020–2065 & Đố Vui 3D' : 'Cosmic Passport, 2020–2065 Almanac & 3D Quiz',
        category: t('commandPalette.catExperience'),
        icon: <Calendar className="w-4 h-4 text-amber-300" />,
        action: () => {
          useAppStore.getState().setCosmicPassportOpen(true, 'passport');
        }
      },
      {
        id: 'webxr-spatial',
        title: language === 'vi' ? 'Không Gian WebXR (VR & AR Để Bàn)' : 'WebXR Spatial Mode (VR & Tabletop AR)',
        category: t('commandPalette.catExperience'),
        icon: <Eye className="w-4 h-4 text-sky-300" />,
        action: () => {
          useAppStore.getState().setWebXrOpen(true);
        }
      },
      {
        id: 'spacecraft_iss_cupola',
        title: language === 'vi' ? 'Khoang ISS Cupola 7 Cửa Sổ & Canadarm2' : 'ISS 7-Window Cupola & Canadarm2',
        category: t('cosmic.tabPlanets'),
        icon: <Satellite className="w-4 h-4 text-cyan-300" />,
        action: () => {
          useAppStore.getState().setSpacecraftSubMode('iss_cupola');
          ModeOrchestrator.getInstance().enterCosmicLab('spacecraft_interiors');
        }
      },
      {
        id: 'spacecraft_jwst_tma',
        title: language === 'vi' ? 'Bàn Quang Học JWST TMA 18 Gương (6-DOF)' : 'JWST TMA 18-Hex Optical Bench (6-DOF)',
        category: t('cosmic.tabPlanets'),
        icon: <Telescope className="w-4 h-4 text-amber-300" />,
        action: () => {
          useAppStore.getState().setSpacecraftSubMode('jwst_tma');
          ModeOrchestrator.getInstance().enterCosmicLab('spacecraft_interiors');
        }
      },
      {
        id: 'edl_apollo_lunar',
        title: language === 'vi' ? 'EDL: Hạ Cánh Mặt Trăng Apollo / Artemis PDI' : 'EDL: Apollo / Artemis Lunar PDI Landing',
        category: t('cosmic.tabSurfaces'),
        icon: <Navigation className="w-4 h-4 text-slate-300" />,
        action: () => {
          useAppStore.getState().setEdlMissionId('apollo_artemis_lunar');
          ModeOrchestrator.getInstance().enterCosmicLab('edl_descent');
        }
      },
      {
        id: 'edl_mars_skycrane',
        title: language === 'vi' ? 'EDL: Cẩu Skycrane & Radar TRN Sao Hỏa' : 'EDL: Mars Skycrane & TRN Hazard Divert',
        category: t('cosmic.tabSurfaces'),
        icon: <Navigation className="w-4 h-4 text-rose-300" />,
        action: () => {
          useAppStore.getState().setEdlMissionId('mars_skycrane_edl');
          ModeOrchestrator.getInstance().enterCosmicLab('edl_descent');
        }
      },
      {
        id: 'edl_titan_huygens',
        title: language === 'vi' ? 'EDL: Dù 3 Tầng Huygens Trên Titan' : 'EDL: Titan Huygens 3-Stage Parachute',
        category: t('cosmic.tabSurfaces'),
        icon: <Navigation className="w-4 h-4 text-amber-300" />,
        action: () => {
          useAppStore.getState().setEdlMissionId('titan_huygens_chute');
          ModeOrchestrator.getInstance().enterCosmicLab('edl_descent');
        }
      },
      {
        id: 'cryo_europa',
        title: language === 'vi' ? 'Tàu Lặn Hydrobot Đại Dương Ngầm Europa' : 'Hydrobot Dive: Europa Subsurface Ocean',
        category: t('cosmic.tabSurfaces'),
        icon: <Waves className="w-4 h-4 text-sky-300" />,
        action: () => {
          useAppStore.getState().setCryoWorldId('europa');
          useAppStore.getState().setCryoBioSubMode('cryo_ocean_dive');
          ModeOrchestrator.getInstance().enterCosmicLab('subsurface_cryo_ocean');
        }
      },
      {
        id: 'cryo_enceladus',
        title: language === 'vi' ? 'Tàu Lặn Hydrobot Miệng Phun Enceladus' : 'Hydrobot Dive: Enceladus Plumes',
        category: t('cosmic.tabSurfaces'),
        icon: <Waves className="w-4 h-4 text-cyan-200" />,
        action: () => {
          useAppStore.getState().setCryoWorldId('enceladus');
          useAppStore.getState().setCryoBioSubMode('cryo_ocean_dive');
          ModeOrchestrator.getInstance().enterCosmicLab('subsurface_cryo_ocean');
        }
      },
      {
        id: 'cryo_jwst_retrieval',
        title: language === 'vi' ? 'Truy Xuất Phổ Truyền Qua JWST (0,6–12 µm)' : 'JWST Exoplanet Transmission Retrieval (0.6-12 um)',
        category: t('cosmic.tabDeepSpace'),
        icon: <Sparkles className="w-4 h-4 text-emerald-300" />,
        action: () => {
          useAppStore.getState().setCryoBioSubMode('jwst_transmission_retrieval');
          ModeOrchestrator.getInstance().enterCosmicLab('subsurface_cryo_ocean');
        }
      },
      {
        id: 'mm_eht_vlbi',
        title: language === 'vi' ? 'EHT VLBI 9 Trạm & Ảnh 64×64 CLEAN' : 'EHT VLBI 9-Station 64x64 CLEAN Imaging',
        category: t('cosmic.tabPhysics'),
        icon: <Radio className="w-4 h-4 text-amber-300" />,
        action: () => {
          useAppStore.getState().setMultiMessengerSubMode('eht_vlbi');
          ModeOrchestrator.getInstance().enterCosmicLab('multi_messenger');
        }
      },
      {
        id: 'mm_gw_triangulation',
        title: language === 'vi' ? 'Định Vị Sóng Hấp Dẫn LIGO–Virgo–KAGRA (GW170817)' : 'LIGO-Virgo-KAGRA Sky Triangulation (GW170817)',
        category: t('cosmic.tabPhysics'),
        icon: <Activity className="w-4 h-4 text-purple-300" />,
        action: () => {
          useAppStore.getState().setMultiMessengerSubMode('gw_sky_triangulation');
          ModeOrchestrator.getInstance().enterCosmicLab('multi_messenger');
        }
      },
      {
        id: 'mm_icecube_neutrino',
        title: language === 'vi' ? 'Đài Neutrino IceCube Nam Cực (5.160 DOM)' : 'IceCube South Pole Neutrino Array (5,160 DOMs)',
        category: t('cosmic.tabPhysics'),
        icon: <Zap className="w-4 h-4 text-cyan-300" />,
        action: () => {
          useAppStore.getState().setMultiMessengerSubMode('icecube_neutrino');
          ModeOrchestrator.getInstance().enterCosmicLab('multi_messenger');
        }
      },
      {
        id: 'cb_comet_67p',
        title: language === 'vi' ? 'Sao Chổi 67P Vòi Phun & 3 Cú Nảy Philae' : 'Comet 67P Sublimation Jets & Philae Bounce',
        category: t('cosmic.tabDeepSpace'),
        icon: <Sparkles className="w-4 h-4 text-cyan-300" />,
        action: () => {
          useAppStore.getState().setCometBolideSubMode('comet_nucleus');
          ModeOrchestrator.getInstance().enterCosmicLab('comet_bolide');
        }
      },
      {
        id: 'cb_meteor_stream',
        title: language === 'vi' ? 'Ống Bụi Thiên Thạch & Mưa Sao Băng ZHR' : 'Heliocentric Meteoroid Stream & ZHR',
        category: t('cosmic.tabDeepSpace'),
        icon: <Orbit className="w-4 h-4 text-violet-300" />,
        action: () => {
          useAppStore.getState().setCometBolideSubMode('meteoroid_stream');
          ModeOrchestrator.getInstance().enterCosmicLab('comet_bolide');
        }
      },
      {
        id: 'cb_bolide_chelyabinsk',
        title: language === 'vi' ? 'Cầu Lửa Bolide & Nổ Khí Quyển Chelyabinsk' : 'Chelyabinsk Bolide Entry & Infrasound Airburst',
        category: t('cosmic.tabDeepSpace'),
        icon: <Flame className="w-4 h-4 text-amber-300" />,
        action: () => {
          useAppStore.getState().setCometBolideSubMode('bolide_entry');
          ModeOrchestrator.getInstance().enterCosmicLab('comet_bolide');
        }
      },
      {
        id: 'parker_spiral',
        title: t('planetScience.parkerSpiralToggle'),
        category: t('cosmic.tabPhysics'),
        icon: <Sun className="w-4 h-4 text-amber-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          usePlanetSandboxStore.getState().setParkerSpiralEnabled(true);
          setTargetId('sun');
          setCameraMode('ORBIT');
          CameraManager.getInstance().focusPlanet('sun');
        }
      },
      {
        id: 'slingshot_planner',
        title: language === 'vi' ? 'Hoạch Định Bắn Ná Hấp Dẫn Đa Hành Tinh' : 'Multi-Planet Gravity Assist Slingshot Planner',
        category: t('commandPalette.catNavigation'),
        icon: <Zap className="w-4 h-4 text-emerald-400" />,
        action: () => {
          ModeOrchestrator.getInstance().toggleMissionPlanner(true);
          useAppStore.getState().setSlingshotTabActive(true);
        }
      },
      {
        id: 'webxr_tabletop',
        title: language === 'vi' ? 'Bật/Tắt Xem Thử Sa Bàn WebXR Tabletop' : 'Toggle WebXR Tabletop AR Preview',
        category: t('commandPalette.catView'),
        icon: <Eye className="w-4 h-4 text-cyan-300" />,
        action: () => {
          const st = useAppStore.getState();
          st.setWebXrTabletopPreview(!st.webXrTabletopPreview);
        }
      },
      {
        id: 'spatial_audio',
        title: language === 'vi' ? 'Bật/Tắt Âm Thanh Không Gian 3D HRTF' : 'Toggle 3D HRTF Spatial Audio Director',
        category: t('commandPalette.catAudio'),
        icon: <Volume2 className="w-4 h-4 text-sky-400" />,
        action: () => {
          const st = useAppStore.getState();
          const next = !st.spatialAudioEnabled;
          st.setSpatialAudioEnabled(next);
          if (next && !st.soundEnabled) {
            toggleSound();
            AudioManager.getInstance().updateSoundState(true);
          }
        }
      },
      {
        id: 'toggle-night-vision',
        title: language === 'vi' ? 'Bật/Tắt Thị Lực Đỏ Ban Đêm' : 'Toggle Red Night-Vision Theme',
        category: t('commandPalette.catView'),
        icon: <Eye className="w-4 h-4 text-rose-400" />,
        action: () => {
          const st = useAppStore.getState();
          st.setNightVisionRed(!st.nightVisionRed);
        }
      },
      {
        id: 'wormhole',
        title: t('vip.quickWormhole'),
        category: t('commandPalette.catExperience'),
        icon: <Waves className="w-4 h-4 text-cyan-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          setInExoSystem(true);
        }
      },
      {
        id: 'compare',
        title: language === 'vi' ? 'So Sánh Kích Thước Thiên Thể (1:1)' : 'Celestial Scale Comparison (1:1)',
        category: t('commandPalette.catExperience'),
        icon: <Scale className="w-4 h-4 text-indigo-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          setCompareMode(true);
          setCameraMode('ORBIT');
          CameraManager.getInstance().flyToCompareView();
        }
      },
      {
        id: 'scale-explorer',
        title: language === 'vi' ? 'Thước Đo Vũ Trụ (10⁻¹⁵m - 10²⁶m)' : 'Cosmic Scale Explorer (10⁻¹⁵m - 10²⁶m)',
        category: t('commandPalette.catExperience'),
        icon: <Compass className="w-4 h-4 text-sky-400" />,
        action: () => {
          if (useAppStore.getState().activeSpaceGame !== 'none') {
            ModeOrchestrator.getInstance().exitSpaceGame();
          }
          setScaleExplorer(true);
        }
      },
      {
        id: 'sandbox',
        title: language === 'vi' ? 'Mở Hộp Cát Thảm Họa Vũ Trụ' : 'Open Cosmic Sandbox Cataclysms',
        category: t('commandPalette.catExperience'),
        icon: <Bomb className="w-4 h-4 text-rose-400" />,
        action: () => {
          if (useAppStore.getState().activeSpaceGame !== 'none') {
            ModeOrchestrator.getInstance().exitSpaceGame();
          }
          setSandboxOpen(true);
        }
      },
      {
        id: 'tars',
        title: language === 'vi' ? 'Mở Trợ Lý AI TARS 9000' : 'Open AI TARS 9000 Copilot',
        category: t('commandPalette.catExperience'),
        icon: <Bot className="w-4 h-4 text-sky-400" />,
        action: () => {
          if (useAppStore.getState().activeSpaceGame !== 'none') {
            ModeOrchestrator.getInstance().exitSpaceGame();
          }
          setTarsOpen(true);
        }
      },
      {
        id: 'save-bookmark',
        title: t('vip.saveView'),
        category: t('commandPalette.catView'),
        icon: <Bookmark className="w-4 h-4 text-amber-400" />,
        action: () => {
          const cam = CameraManager.getInstance();
          const label = targetId
            ? getLocalizedBodyData(targetId)?.name || targetId
            : language === 'vi'
            ? 'Toàn cảnh Hệ Mặt Trời'
            : 'Solar Overview';
          saveCameraBookmark(cam.captureBookmarkPayload(label, targetId));
        }
      },
      {
        id: 'blackhole',
        title: t('commandPalette.cmdBlackHole'),
        category: t('commandPalette.catSingularity'),
        icon: <Orbit className="w-4 h-4 text-orange-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          setTargetId('blackhole');
          setCameraMode('ORBIT');
          CameraManager.getInstance().flyToBlackHole();
        }
      },
      {
        id: 'flight',
        title: t('commandPalette.cmdFlight'),
        category: t('commandPalette.catNavigation'),
        icon: <Rocket className="w-4 h-4 text-emerald-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          setCameraMode('FREE_FLIGHT');
        }
      },
      {
        id: 'pulsar',
        title: t('commandPalette.cmdPulsar'),
        category: t('commandPalette.catSingularity'),
        icon: <Sparkles className="w-4 h-4 text-cyan-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          setTargetId('pulsar');
          setCameraMode('ORBIT');
          CameraManager.getInstance().flyToPulsar();
        }
      },
      {
        id: 'tour',
        title: t('commandPalette.cmdTour'),
        category: t('commandPalette.catExperience'),
        icon: <Play className="w-4 h-4 text-amber-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          startTour();
        }
      },
      {
        id: 'photo',
        title: t('nav.photoMode'),
        category: t('commandPalette.catExperience'),
        icon: <Camera className="w-4 h-4 text-rose-400" />,
        action: () => {
          if (useAppStore.getState().activeSpaceGame !== 'none') {
            ModeOrchestrator.getInstance().exitSpaceGame();
          }
          setPhotoMode(true);
        }
      },
      {
        id: 'cinema-drift',
        title: t('commandPalette.cmdCinemaDrift'),
        category: t('commandPalette.catCinema'),
        icon: <Film className="w-4 h-4 text-amber-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          CinematicDirector.getInstance().enterCinemaMode('ORBITAL_DRIFT');
        }
      },
      {
        id: 'cinema-rings',
        title: t('commandPalette.cmdCinemaRingSki'),
        category: t('commandPalette.catCinema'),
        icon: <Film className="w-4 h-4 text-sky-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          CinematicDirector.getInstance().enterCinemaMode('RING_SKI');
        }
      },
      {
        id: 'cinema-slingshot',
        title: t('commandPalette.cmdCinemaSlingshot'),
        category: t('commandPalette.catCinema'),
        icon: <Film className="w-4 h-4 text-purple-400" />,
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          CinematicDirector.getInstance().enterCinemaMode('SLINGSHOT');
        }
      },
      {
        id: 'kepler-synth',
        title: t('commandPalette.cmdKeplerSynth'),
        category: t('commandPalette.catAudio'),
        icon: <Disc className="w-4 h-4 text-indigo-400" />,
        action: () => {
          HarmonicesMundiSynth.getInstance().toggle();
          useAppStore.getState().toggleHarmonicesMundi();
        }
      },
      {
        id: 'orbits',
        title: t('commandPalette.cmdOrbits'),
        category: t('commandPalette.catView'),
        icon: <Sliders className="w-4 h-4 text-sky-400" />,
        action: () => {
          toggleOrbits();
        }
      },
      {
        id: 'starmap',
        title: t('vip.starMapTooltip'),
        category: t('commandPalette.catView'),
        icon: <Sparkles className="w-4 h-4 text-cyan-400" />,
        action: () => {
          toggleStarMap();
        }
      },
      {
        id: 'radar-toggle',
        title: `${t('vip.radarExpand')} / ${t('vip.radarCollapse')}`,
        category: t('commandPalette.catView'),
        icon: <Compass className="w-4 h-4 text-emerald-400" />,
        action: () => {
          toggleRadar();
        }
      },
      {
        id: 'sound',
        title: soundEnabled ? t('nav.muteAudio') : t('nav.enableAudio'),
        category: t('commandPalette.catAudio'),
        icon: <Volume2 className="w-4 h-4 text-indigo-400" />,
        action: () => {
          const next = !useAppStore.getState().soundEnabled;
          toggleSound();
          AudioManager.getInstance().updateSoundState(next);
        }
      },
      {
        id: 'graphics-ultra',
        title: t('commandPalette.cmdUltraGraphics'),
        category: t('commandPalette.catGraphics'),
        icon: <Sliders className="w-4 h-4 text-emerald-400" />,
        action: () => {
          setGraphicsQuality('ULTRA');
        }
      }
    ];

    const bookmarkItems = savedBookmarks.map((bm) => ({
      id: `saved-${bm.id}`,
      title: `${bm.name}`,
      category: t('vip.savedViews'),
      icon: <Bookmark className="w-4 h-4 text-amber-300" />,
      action: () => {
        ModeOrchestrator.getInstance().exitAllModes();
        if (bm.targetId) setTargetId(bm.targetId);
        CameraManager.getInstance().restoreBookmark(bm);
      }
    }));

    const bodyItems = ALL_CELESTIAL_KEYS.map((key) => {
      const loc = getLocalizedBodyData(key);
      const bodyType = CELESTIAL_BODIES[key]?.type;
      const isMoon = bodyType === 'moon';
      const isSpacecraft = bodyType === 'spacecraft';
      const isConstellation = bodyType === 'constellation';
      const isComet = bodyType === 'comet';
      const isBlackHole = key === 'blackhole';
      const isPulsar = key === 'pulsar';

      return {
        id: `body-${key}`,
        title: loc.displayName,
        category:
          isBlackHole || isPulsar
            ? t('commandPalette.catSingularity')
            : isConstellation
            ? t('nav.constellations')
            : isComet
            ? language === 'vi'
              ? 'Sao Chổi'
              : 'Comets'
            : isMoon
            ? t('targetHud.knownMoons')
            : isSpacecraft
            ? t('nav.flight')
            : t('commandPalette.catNavigation'),
        icon: isBlackHole ? (
          <Orbit className="w-4 h-4 text-orange-400" />
        ) : isPulsar ? (
          <Sparkles className="w-4 h-4 text-cyan-400" />
        ) : isConstellation ? (
          <Sparkles className="w-4 h-4 text-amber-300" />
        ) : isComet ? (
          <Flame className="w-4 h-4 text-cyan-300" />
        ) : isSpacecraft ? (
          <Rocket className="w-4 h-4 text-emerald-400" />
        ) : isMoon ? (
          <div className="w-2.5 h-2.5 rounded-full bg-slate-300 ml-0.5" />
        ) : (
          <Globe2 className="w-4 h-4 text-sky-400" />
        ),
        action: () => {
          ModeOrchestrator.getInstance().exitAllModes();
          setTargetId(key);
          setCameraMode('ORBIT');
          if (key === 'blackhole') {
            CameraManager.getInstance().flyToBlackHole();
          } else if (key === 'pulsar') {
            CameraManager.getInstance().flyToPulsar();
          } else {
            CameraManager.getInstance().focusPlanet(key);
          }
        }
      };
    });

    const RECENT_TO_CMD_ID: Record<string, string> = {
      eclipse: 'eclipse-lab',
      binary_merger: 'binary-merger',
      stellar_lab: 'stellar-lab',
      planetarium: 'planetarium',
      land_europa: 'land-europa',
      land_titan: 'land-titan',
      land_surface: 'land-mars',
      solar_storm: 'solar-storm',
      earth_history: 'earth-history',
      cosmic_history: 'cosmic-history',
      scale_explorer: 'scale-explorer',
      photo_mode: 'photo',
      guided_tour: 'tour',
      cinema_imax: 'cinema-drift',
      game_starlight_sanctuary: 'game-starlight-sanctuary',
      game_astro_survivor: 'game-astro-survivor',
      game_jetpack_odyssey: 'game-jetpack-odyssey',
      game_mech_arena: 'game-mech-arena',
      game_exo_miner: 'game-exo-miner',
      game_zero_g_rescue: 'game-zero-g-rescue',
      game_cosmic_bastion: 'game-cosmic-bastion',
      alignment_scanner: 'alignment-scanner',
      multi_spectral: 'multi_spectral',
    };

    const listById = new Map(list.map((c) => [c.id, c]));
    const recentItems = recentExperiences
      .map((id) => listById.get(id) ?? listById.get(RECENT_TO_CMD_ID[id] ?? ''))
      .filter((c): c is (typeof list)[number] => Boolean(c))
      .map((c) => ({
        ...c,
        id: `recent-${c.id}`,
        category: t('cosmic.megaHubRecent'),
      }));

    return [...recentItems, ...bookmarkItems, ...list, ...bodyItems];
  }, [
    t,
    language,
    targetId,
    savedBookmarks,
    recentExperiences,
    recordRecentExperience,
    saveCameraBookmark,
    setCameraMode,
    setTargetId,
    startTour,
    setPhotoMode,
    setCompareMode,
    setScaleExplorer,
    setInExoSystem,
    setSandboxOpen,
    setTarsOpen,
    toggleOrbits,
    toggleStarMap,
    toggleRadar,
    soundEnabled,
    toggleSound,
    setGraphicsQuality
  ]);

  const filtered = useMemo(() => {
    const q = normalizeViText(query);
    if (!q) return commands;
    return commands.filter(
      (c) =>
        !c.id.startsWith('recent-') &&
        (normalizeViText(c.title).includes(q) ||
          normalizeViText(c.category).includes(q) ||
          normalizeViText(c.id.replace(/[_-]/g, ' ')).includes(q))
    );
  }, [commands, query]);

  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const prevFocusedRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      prevFocusedRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    } else if (!isOpen && wasOpenRef.current) {
      const prev = prevFocusedRef.current;
      prevFocusedRef.current = null;
      if (prev && prev.isConnected) {
        queueMicrotask(() => prev.focus({ preventScroll: true }));
      }
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  const activeIdx = Math.min(selectedIndex, Math.max(0, filtered.length - 1));

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>('[data-cmd-active="true"]');
    activeEl?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIdx, isOpen, filtered.length]);

  if (!isOpen) return null;

  const activeOptionId = filtered[activeIdx] ? `cmd-option-${filtered[activeIdx].id}` : undefined;

  const handleKeyDownTrap = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('commandPalette.placeholder')}
      onKeyDown={handleKeyDownTrap}
      onClick={() => setIsOpen(false)}
      className="fixed inset-0 z-[70] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl glass-panel-glow rounded-2xl overflow-hidden shadow-2xl border border-sky-500/30 flex flex-col"
      >
        <div className="flex items-center px-4 py-3 border-b border-white/10">
          <Search className="w-4 h-4 text-sky-400 mr-3" />
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeOptionId}
            placeholder={t('commandPalette.placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === 'Home') {
                e.preventDefault();
                setSelectedIndex(0);
              } else if (e.key === 'End') {
                e.preventDefault();
                setSelectedIndex(Math.max(0, filtered.length - 1));
              } else if (e.key === 'Enter' && filtered.length > 0) {
                e.preventDefault();
                AudioManager.getInstance().playUIClick();
                filtered[activeIdx]?.action();
                setIsOpen(false);
              }
            }}
            autoFocus
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={() => setIsOpen(false)}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          id="command-palette-listbox"
          ref={listRef}
          role="listbox"
          onWheel={(e) => e.stopPropagation()}
          className="max-h-80 overflow-y-auto overscroll-contain touch-pan-y vip-scrollbar p-2 space-y-1"
        >
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 font-mono">
              {t('commandPalette.noResults')}
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                id={`cmd-option-${item.id}`}
                role="option"
                aria-selected={idx === activeIdx}
                data-cmd-active={idx === activeIdx ? 'true' : undefined}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => {
                  AudioManager.getInstance().playUIClick();
                  item.action();
                  setIsOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition-colors group cursor-pointer ${
                  idx === activeIdx ? 'bg-sky-500/20 border border-sky-400/30' : 'hover:bg-white/10 border border-transparent'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0 pr-2">
                  {item.icon}
                  <span className="text-xs text-slate-200 group-hover:text-white font-medium truncate">
                    {item.title}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 shrink-0">
                  {item.category}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
