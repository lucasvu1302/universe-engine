import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  HelpCircle,
  Eye,
  X,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  Compass,
  Minimize2,
  Maximize2,
  ShieldCheck,
} from 'lucide-react';
import {
  ALMANAC_EVENTS_2020_2065,
  ASTRO_QUIZ_BANK,
  EXPEDITION_BADGE_IDS,
  EXPEDITION_BADGE_META,
  applyNightVisionTheme,
  evaluatePassportBadges,
  evaluateQuizCanvasSelection,
  getAlmanacEvents,
  jumpClockToAlmanacEvent,
  readCosmicPassport,
  readNightVisionTheme,
  recordPassportDiscovery,
  writeCosmicPassport,
  type AlmanacEvent,
  type AlmanacEventCategory,
  type CosmicPassportProgress,
} from '@/engine/ephemeris/AlmanacEngine';
import { ALL_CELESTIAL_KEYS, CELESTIAL_BODIES, PLANET_KEYS } from '@/data/celestialData';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { useAppStore } from '@/stores/useAppStore';
import { useTranslation } from '@/i18n';

export const COSMIC_QUIZ_QUESTIONS = ASTRO_QUIZ_BANK;

export type PassportModalTab = 'passport' | 'almanac' | 'quiz';

export interface CosmicPassportModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  initialTab?: PassportModalTab;
  onJumpToEvent?: (event: AlmanacEvent) => void;
}

interface OptionalPassportStore {
  cosmicPassportOpen?: boolean;
  setCosmicPassportOpen?: (open: boolean) => void;
  nightVisionRed?: boolean;
  setNightVisionRed?: (enabled: boolean) => void;
  discoveredBodies?: string[];
  recordDiscoveredBody?: (id: string) => void;
}

export const CosmicPassportModal: React.FC<CosmicPassportModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'passport',
  onJumpToEvent,
}) => {
  const { language } = useTranslation();
  const isVi = language === 'vi';

  const targetId = useAppStore((s) => s.targetId);
  const activeSurface = useAppStore((s) => s.activeSurface);
  const activeCosmicLab = useAppStore((s) => s.activeCosmicLab);

  const storeOpen = useAppStore((s) => (s as unknown as OptionalPassportStore).cosmicPassportOpen);
  const storeSetOpen = useAppStore((s) => (s as unknown as OptionalPassportStore).setCosmicPassportOpen);
  const storeNightVision = useAppStore((s) => (s as unknown as OptionalPassportStore).nightVisionRed);
  const storeSetNightVision = useAppStore((s) => (s as unknown as OptionalPassportStore).setNightVisionRed);
  const storeRecordBody = useAppStore((s) => (s as unknown as OptionalPassportStore).recordDiscoveredBody);

  const visible = isOpen ?? storeOpen ?? true;

  const [tab, setTab] = useState<PassportModalTab>(initialTab);
  const [passport, setPassport] = useState<CosmicPassportProgress>(() => readCosmicPassport());
  const [nightVision, setNightVision] = useState<boolean>(() => storeNightVision ?? readNightVisionTheme());

  // Almanac filters
  const [almanacCategory, setAlmanacCategory] = useState<AlmanacEventCategory | 'all'>('all');
  const [almanacQuery, setAlmanacQuery] = useState('');
  const [lastJumpedId, setLastJumpedId] = useState<string | null>(null);

  // Interactive 3D Astro Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizMinimized, setQuizMinimized] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [quizBaseTarget, setQuizBaseTarget] = useState<string | null>(null);

  // Sync discoveries automatically whenever user focuses a body, lands, or enters a lab
  useEffect(() => {
    if (targetId) {
      setPassport(recordPassportDiscovery('body', targetId));
      storeRecordBody?.(targetId);
    }
  }, [targetId, storeRecordBody]);

  useEffect(() => {
    if (activeSurface && activeSurface !== 'none') {
      setPassport(recordPassportDiscovery('surface', activeSurface));
    }
  }, [activeSurface]);

  useEffect(() => {
    if (activeCosmicLab && activeCosmicLab !== 'none') {
      setPassport(recordPassportDiscovery('lab', activeCosmicLab));
    }
  }, [activeCosmicLab]);

  useEffect(() => {
    if (typeof storeNightVision === 'boolean') {
      setNightVision(storeNightVision);
      applyNightVisionTheme(storeNightVision);
    }
  }, [storeNightVision]);

  // Listen to 3D canvas body clicks when Interactive 3D Astro Quiz is active & waiting
  const activeQuestion = COSMIC_QUIZ_QUESTIONS[quizIdx % COSMIC_QUIZ_QUESTIONS.length];
  useEffect(() => {
    if (!visible || tab !== 'quiz' || !quizMinimized || quizFeedback === 'correct') return;
    if (!targetId || targetId === quizBaseTarget) return;

    const verdict = evaluateQuizCanvasSelection(activeQuestion, targetId);
    if (verdict === 'correct') {
      AudioManager.getInstance().playVictoryFanfare();
      setQuizFeedback('correct');
      setPassport((prev) => {
        const already = prev.quizSolvedIds.includes(activeQuestion.id);
        const candidate: CosmicPassportProgress = {
          ...prev,
          quizSolvedIds: already ? prev.quizSolvedIds : [...prev.quizSolvedIds, activeQuestion.id],
          quizScore: already ? prev.quizScore : prev.quizScore + 100,
        };
        const next: CosmicPassportProgress = {
          ...candidate,
          badges: evaluatePassportBadges(candidate),
        };
        writeCosmicPassport(next);
        return next;
      });
    } else if (verdict === 'wrong') {
      AudioManager.getInstance().playHitDamage();
      setQuizFeedback('wrong');
      setQuizBaseTarget(targetId);
    }
  }, [visible, tab, quizMinimized, quizFeedback, targetId, quizBaseTarget, activeQuestion]);

  const filteredEvents = useMemo(
    () => getAlmanacEvents({ category: almanacCategory, query: almanacQuery }),
    [almanacCategory, almanacQuery]
  );

  if (!visible) return null;

  const handleClose = () => {
    AudioManager.getInstance().playUIClick();
    setQuizMinimized(false);
    if (onClose) {
      onClose();
    } else {
      storeSetOpen?.(false);
    }
  };

  const handleToggleNightVision = () => {
    AudioManager.getInstance().playUIClick();
    const next = !nightVision;
    setNightVision(next);
    applyNightVisionTheme(next);
    storeSetNightVision?.(next);
  };

  const handleJumpEvent = (ev: AlmanacEvent) => {
    AudioManager.getInstance().playAlignmentLock();
    jumpClockToAlmanacEvent(ev);
    setLastJumpedId(ev.id);
    if (ev.primaryBodyId && CELESTIAL_BODIES[ev.primaryBodyId]) {
      useAppStore.getState().setTargetId(ev.primaryBodyId);
      CameraManager.getInstance().focusPlanet(ev.primaryBodyId);
    }
    onJumpToEvent?.(ev);
  };

  const handleStartCanvasQuiz = () => {
    AudioManager.getInstance().playUIClick();
    setQuizBaseTarget(useAppStore.getState().targetId);
    setQuizFeedback('idle');
    setQuizMinimized(true);
  };

  const handleNextQuestion = () => {
    AudioManager.getInstance().playUIClick();
    setQuizIdx((i) => (i + 1) % COSMIC_QUIZ_QUESTIONS.length);
    setQuizBaseTarget(useAppStore.getState().targetId);
    setQuizFeedback('idle');
  };

  const handleCheckCurrentTarget = () => {
    const verdict = evaluateQuizCanvasSelection(activeQuestion, targetId);
    if (verdict === 'correct') {
      AudioManager.getInstance().playVictoryFanfare();
      setQuizFeedback('correct');
      setPassport((prev) => {
        const already = prev.quizSolvedIds.includes(activeQuestion.id);
        const candidate: CosmicPassportProgress = {
          ...prev,
          quizSolvedIds: already ? prev.quizSolvedIds : [...prev.quizSolvedIds, activeQuestion.id],
          quizScore: already ? prev.quizScore : prev.quizScore + 100,
        };
        const next: CosmicPassportProgress = {
          ...candidate,
          badges: evaluatePassportBadges(candidate),
        };
        writeCosmicPassport(next);
        return next;
      });
    } else {
      AudioManager.getInstance().playHitDamage();
      setQuizFeedback('wrong');
    }
  };

  // Compact non-blocking floating banner when user is clicking bodies directly on 3D Canvas!
  if (tab === 'quiz' && quizMinimized) {
    return (
      <div
        data-testid="astro-quiz-floating-banner"
        className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[min(32rem,calc(100vw-1.5rem))] glass-panel-glow rounded-2xl p-3.5 text-white border border-amber-400/45 shadow-2xl space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <HelpCircle className="w-4 h-4" />
            <span>
              {isVi ? 'Đố Vui 3D: Nhấp Thiên Thể Trên Màn Hình' : '3D Canvas Quiz: Click the Matching Body'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={isVi ? 'Mở rộng' : 'Expand'}
              onClick={() => setQuizMinimized(false)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={isVi ? 'Đóng' : 'Close'}
              onClick={handleClose}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-100 leading-relaxed">
          {isVi ? activeQuestion.promptVi : activeQuestion.promptEn}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-400">
            {isVi ? 'Đang chọn:' : 'Selected:'}{' '}
            <strong className="text-sky-300">{targetId ?? '—'}</strong>
          </span>

          {quizFeedback === 'correct' && (
            <span className="flex items-center gap-1 text-emerald-300 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isVi ? 'Chính xác! +100 điểm' : 'Correct! +100 pts'}
            </span>
          )}
          {quizFeedback === 'wrong' && (
            <span className="flex items-center gap-1 text-rose-300 font-semibold">
              <XCircle className="w-3.5 h-3.5" />
              {isVi ? 'Chưa đúng — hãy chọn thiên thể khác!' : 'Not quite — click another body!'}
            </span>
          )}

          <button
            type="button"
            onClick={handleNextQuestion}
            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
          >
            {isVi ? 'Câu Tiếp Theo →' : 'Next Clue →'}
          </button>
        </div>
      </div>
    );
  }

  const totalBodies = ALL_CELESTIAL_KEYS.length;
  const discoveredCount = passport.discoveredBodies.length;
  const pctBodies = Math.min(100, Math.round((discoveredCount / Math.max(1, totalBodies)) * 100));
  const unlockedBadgesCount = EXPEDITION_BADGE_IDS.filter((id) => passport.badges.includes(id)).length;

  return (
    <div
      data-testid="cosmic-passport-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'Hộ Chiếu Vũ Trụ & Lịch Thiên Văn' : 'Cosmic Passport & Almanac'}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm"
    >
      <div className="glass-panel-glow w-[min(46rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-2rem)] flex flex-col rounded-3xl text-white border border-sky-400/35 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <Award className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                {isVi ? 'Hộ Chiếu Thám Hiểm, Lịch 2020–2065 & Đố Vui 3D' : 'Cosmic Passport, 2020–2065 Almanac & 3D Quiz'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isVi
                  ? `${discoveredCount}/${totalBodies} thiên thể • ${unlockedBadgesCount}/${EXPEDITION_BADGE_IDS.length} huy hiệu • ${passport.quizScore} điểm`
                  : `${discoveredCount}/${totalBodies} bodies logged • ${unlockedBadgesCount}/${EXPEDITION_BADGE_IDS.length} badges • ${passport.quizScore} quiz pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="night-vision-toggle"
              onClick={handleToggleNightVision}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer ${
                nightVision
                  ? 'bg-red-600/30 border-red-400/60 text-red-200'
                  : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
              }`}
              title={isVi ? 'Chế độ Thị Lực Đỏ Ban Đêm' : 'Astronomer Red Night-Vision Theme'}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thị Lực Đỏ' : 'Night Vision'}</span>
            </button>

            <button
              type="button"
              aria-label={isVi ? 'Đóng' : 'Close'}
              onClick={handleClose}
              className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-4 sm:px-5 py-2.5 border-b border-white/10 bg-white/[0.02]">
          <button
            type="button"
            data-testid="passport-tab-passport"
            onClick={() => setTab('passport')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'passport' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{isVi ? 'Hộ Chiếu' : 'Passport'}</span>
          </button>

          <button
            type="button"
            data-testid="passport-tab-almanac"
            onClick={() => setTab('almanac')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'almanac' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{isVi ? 'Lịch 2020–2065' : '2020–2065 Almanac'}</span>
          </button>

          <button
            type="button"
            data-testid="passport-tab-quiz"
            onClick={() => setTab('quiz')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'quiz' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{isVi ? 'Đố Vui 3D' : '3D Astro Quiz'}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto vip-scrollbar p-4 sm:p-5 space-y-4">
          {tab === 'passport' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-sky-200">
                    {isVi ? 'Tiến Độ Khám Phá Thiên Thể' : 'Celestial Discovery Progress'}
                  </span>
                  <span className="font-mono text-sky-300">
                    {discoveredCount}/{totalBodies} ({pctBodies}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-black/50 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${pctBodies}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['sun', ...PLANET_KEYS, 'moon', 'europa', 'titan', 'blackhole', 'pulsar'] as const).map(
                  (bodyId) => {
                    const visited = passport.discoveredBodies.includes(bodyId);
                    const meta = CELESTIAL_BODIES[bodyId];
                    return (
                      <button
                        key={bodyId}
                        type="button"
                        onClick={() => {
                          useAppStore.getState().setTargetId(bodyId);
                          setPassport(recordPassportDiscovery('body', bodyId));
                          storeRecordBody?.(bodyId);
                        }}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                          visited
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                        }`}
                      >
                        <span className="truncate">{meta?.name ?? bodyId}</span>
                        {visited ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <Sparkles className="w-3 h-3 text-slate-600 shrink-0" />
                        )}
                      </button>
                    );
                  }
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
                  <div className="text-slate-400 text-[11px]">
                    {isVi ? 'Bề Mặt Đã Hạ Cánh' : 'Surfaces Landed'}
                  </div>
                  <div className="text-lg font-bold text-amber-300 font-mono">
                    {passport.discoveredSurfaces.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
                  <div className="text-slate-400 text-[11px]">
                    {isVi ? 'Phòng Thí Nghiệm Đã Mở' : 'Cosmic Labs Explored'}
                  </div>
                  <div className="text-lg font-bold text-sky-300 font-mono">
                    {passport.discoveredLabs.length}
                  </div>
                </div>
              </div>

              {/* Expedition Badges Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-amber-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                    {isVi ? 'Huy Hiệu Thám Hiểm' : 'Expedition Badges'}
                  </span>
                  <span className="font-mono text-[11px] text-amber-300">
                    {unlockedBadgesCount}/{EXPEDITION_BADGE_IDS.length}
                  </span>
                </div>
                <div
                  data-testid="passport-badges-grid"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                >
                  {EXPEDITION_BADGE_IDS.map((badgeId) => {
                    const meta = EXPEDITION_BADGE_META[badgeId];
                    const unlocked = passport.badges.includes(badgeId);
                    return (
                      <div
                        key={badgeId}
                        data-testid={`passport-badge-${badgeId}`}
                        className={`rounded-xl border px-3 py-2 text-xs transition ${
                          unlocked
                            ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
                            : 'bg-white/5 border-white/10 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="truncate">{isVi ? meta.titleVi : meta.titleEn}</span>
                          {unlocked ? (
                            <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          ) : (
                            <Sparkles className="w-3 h-3 text-slate-600 shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {isVi ? meta.requirementVi : meta.requirementEn}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'almanac' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={almanacQuery}
                  onChange={(e) => setAlmanacQuery(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder={isVi ? 'Tìm sự kiện, năm 2061, Apophis, Sao Hỏa...' : 'Search year, Apophis, Halley, Mars...'}
                  className="flex-1 min-w-[10rem] px-3 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none select-text"
                />
                <select
                  aria-label={isVi ? 'Lọc loại sự kiện' : 'Filter event category'}
                  value={almanacCategory}
                  onChange={(e) => setAlmanacCategory(e.target.value as AlmanacEventCategory | 'all')}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-slate-200 cursor-pointer"
                >
                  <option value="all">{isVi ? `Tất cả (${ALMANAC_EVENTS_2020_2065.length})` : `All (${ALMANAC_EVENTS_2020_2065.length})`}</option>
                  <option value="solar_eclipse">{isVi ? 'Nhật thực' : 'Solar Eclipses'}</option>
                  <option value="lunar_eclipse">{isVi ? 'Nguyệt thực' : 'Lunar Eclipses'}</option>
                  <option value="mars_opposition">{isVi ? 'Sao Hỏa xung đối' : 'Mars Oppositions'}</option>
                  <option value="jupiter_saturn_conjunction">{isVi ? 'Giao hội Mộc-Thổ' : 'Jupiter-Saturn'}</option>
                  <option value="venus_transit_event">{isVi ? 'Sao Kim & Quá cảnh' : 'Venus & Transits'}</option>
                  <option value="asteroid_flyby">{isVi ? 'Tiểu hành tinh bay gần' : 'Asteroid Flybys'}</option>
                  <option value="comet_perihelion">{isVi ? 'Sao chổi cận nhật' : 'Comet Perihelia'}</option>
                  <option value="meteor_outburst">{isVi ? 'Mưa sao băng bùng nổ' : 'Meteor Outbursts'}</option>
                </select>
              </div>

              <div className="space-y-2">
                {filteredEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className={`rounded-2xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      lastJumpedId === ev.id
                        ? 'bg-sky-500/15 border-sky-400/50'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
                          {ev.dateIso}
                        </span>
                        <span className="text-sky-300">{ev.magnitudeOrSeparation}</span>
                      </div>
                      <div className="text-xs font-bold text-white">
                        {isVi ? ev.titleVi : ev.titleEn}
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {isVi ? ev.summaryVi : ev.summaryEn}
                      </p>
                      <div className="text-[10px] text-slate-400">
                        {isVi ? `Quan sát: ${ev.visibilityVi}` : `Visibility: ${ev.visibilityEn}`}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`almanac-jump-${ev.id}`}
                      onClick={() => handleJumpEvent(ev)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Nhảy Đồng Hồ' : 'Jump Clock'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'quiz' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-amber-500/10 border border-amber-400/35 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono uppercase text-amber-300">
                    {activeQuestion.difficulty} • {quizIdx + 1}/{COSMIC_QUIZ_QUESTIONS.length}
                  </span>
                  <span className="font-mono text-emerald-300">
                    {isVi ? `Đã giải: ${passport.quizSolvedIds.length}` : `Solved: ${passport.quizSolvedIds.length}`}
                  </span>
                </div>
                <p className="text-sm font-semibold text-white leading-relaxed">
                  {isVi ? activeQuestion.promptVi : activeQuestion.promptEn}
                </p>
                <p className="text-xs text-slate-300 italic">
                  {isVi ? `Gợi ý: ${activeQuestion.hintVi}` : `Hint: ${activeQuestion.hintEn}`}
                </p>
              </div>

              {quizFeedback === 'correct' && (
                <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/45 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isVi
                      ? 'Chính xác tuyệt đối! Bạn đã nhận được +100 điểm.'
                      : 'Spot on! +100 Explorer Points awarded.'}
                  </span>
                </div>
              )}

              {quizFeedback === 'wrong' && (
                <div className="rounded-xl bg-rose-500/20 border border-rose-400/45 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {isVi
                      ? `Mục tiêu "${targetId ?? '—'}" chưa đúng. Hãy thử lại!`
                      : `Target "${targetId ?? '—'}" does not match. Try another world!`}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="quiz-start-canvas-btn"
                  onClick={handleStartCanvasQuiz}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>
                    {isVi ? 'Thu Nhỏ Để Nhấp Trực Tiếp Trên 3D Canvas' : 'Minimize & Click Body in 3D Canvas'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="quiz-check-current-btn"
                  onClick={handleCheckCurrentTarget}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white cursor-pointer"
                >
                  {isVi
                    ? `Kiểm Tra Mục Tiêu (${targetId ?? 'chưa chọn'})`
                    : `Check Current Target (${targetId ?? 'none'})`}
                </button>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="px-3.5 py-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-xs font-semibold text-sky-200 cursor-pointer"
                >
                  {isVi ? 'Câu Tiếp Theo →' : 'Next Clue →'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CosmicPassportModal;
