import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Car,
  Compass,
  Cpu,
  ExternalLink,
  Flag,
  MapPin,
  Rocket,
  ShieldCheck,
  Sparkles,
  SunMoon,
  Trophy,
  Wrench,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import heroBannerImg from '../assets/images/city_racing_banner.jpg';

interface AboutUsModalProps {
  onClose: () => void;
}

interface DeveloperProfile {
  name: string;
  role: string;
  initials: string;
  carNumber: string;
  instagramUrl: string;
  handle: string;
}

const DEVELOPER_TEAM: DeveloperProfile[] = [
  {
    name: 'Krishna Patil',
    role: 'Game Developer',
    initials: 'KP',
    carNumber: '01',
    instagramUrl: 'https://www.instagram.com/mr.krishna_rajput_12/',
    handle: '@mr.krishna_rajput_12',
  },
  {
    name: 'Girish Sonar',
    role: 'Development Team',
    initials: 'GS',
    carNumber: '02',
    instagramUrl: 'https://www.instagram.com/gxirish/',
    handle: '@gxirish',
  },
  {
    name: 'Krutika Sonawne',
    role: 'Development Team',
    initials: 'KS',
    carNumber: '03',
    instagramUrl: 'https://www.instagram.com/krutika_sonawane_26/',
    handle: '@krutika_sonawane_26',
  },
  {
    name: 'Arti Shinde',
    role: 'Development Team',
    initials: 'AS',
    carNumber: '04',
    instagramUrl: 'https://www.instagram.com/artishinde1747/',
    handle: '@artishinde1747',
  },
];

const GAME_FEATURES = [
  {
    icon: MapPin,
    title: 'Realistic City Racing Environments',
    description:
      'Detailed metropolitan avenues, coastal harbor boulevards, and high-speed expressways built for precision cornering.',
  },
  {
    icon: Car,
    title: 'Multiple Selectable Sports Cars',
    description:
      'Drive distinct street machines, muscle coupes, and track hypercars—or import custom 3D models into your showroom.',
  },
  {
    icon: SunMoon,
    title: 'Day, Night & Cyberpunk Modes',
    description:
      'Compete under crisp daylight skies, floodlit night grids, or neon Cyberpunk City expressways with glowing holographic arches.',
  },
  {
    icon: Cpu,
    title: 'Competitive AI Opponents',
    description:
      'Smart racing rivals fill open grid positions in every match, battling cleanly through apexes and straights.',
  },
  {
    icon: Flag,
    title: 'Four-Lap Racing Challenges',
    description:
      'Tackle structured four-lap city showdowns and customizable multi-lap endurance runs with live gap timing.',
  },
  {
    icon: Wrench,
    title: 'Vehicle Collection & Customization',
    description:
      'Unlock showroom cars with earned Coins and fit five visual and mechanical performance upgrade stages in the Garage.',
  },
  {
    icon: Trophy,
    title: 'Achievements, Rewards & Progression',
    description:
      'Collect track Coins, earn race XP to level up your driver career, and claim milestone trophies along the way.',
  },
];

const FUTURE_UPDATES = [
  'Additional city districts, elevated highway interchanges, and endurance night circuits.',
  'Expanded garage tuning options, custom liveries, and aerodynamic body kits.',
  'Seasonal time-trial leaderboards and deeper multiplayer room tournaments.',
  'Continued handling physics, audio synthesis, and mobile frame-rate refinements.',
];

const NAV_SECTIONS = [
  { id: 'about-overview', label: 'Overview' },
  { id: 'about-story', label: 'Our Story' },
  { id: 'about-features', label: 'Features' },
  { id: 'about-team', label: 'Meet the Team' },
  { id: 'about-updates', label: 'Future Updates' },
] as const;

const InstagramIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const DriverEmblem: React.FC<{ initials: string; carNumber: string }> = ({
  initials,
  carNumber,
}) => (
  <div className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-white/15 bg-gradient-to-b from-[#1a1d24] to-[#0a0b0e] shadow-inner">
    <svg
      viewBox="0 0 96 96"
      className="h-full w-full"
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="44" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1.5" />
      <path
        d="M 14 48 A 34 34 0 0 1 82 48"
        fill="none"
        stroke="#dc2626"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M 24 66 L 72 66" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
    </svg>
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <span className="font-display text-2xl font-bold tracking-wider text-white">
        {initials}
      </span>
      <span className="font-mono text-[10px] font-bold tracking-widest text-red-500 tabular-nums">
        #{carNumber}
      </span>
    </div>
  </div>
);

export const AboutUsModal: React.FC<AboutUsModalProps> = ({ onClose }) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeSection, setActiveSection] = useState<string>('about-overview');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.playUi('back');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const scrollToSection = (sectionId: string) => {
    soundEngine.playUi('click');
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="about-motion fixed inset-0 z-40 flex flex-col bg-[#07080B] text-slate-100 animate-[fadeIn_180ms_ease-out]">
      {/* Subtle racing red top hairline accent */}
      <div className="h-[3px] w-full shrink-0 bg-gradient-to-r from-red-700 via-red-500 to-red-700" />

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="shrink-0 border-b border-white/10 bg-[#0A0C10]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-3">
          {/* Zone 1: Single-line Brand Wordmark */}
          <span className="font-display text-base sm:text-lg font-bold tracking-wide text-white whitespace-nowrap shrink-0">
            City Car Racing
          </span>

          {/* Zone 2: Smooth-scrolling single-line section links */}
          <nav
            aria-label="About Us sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
          >
            {NAV_SECTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`relative py-1 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  activeSection === item.id
                    ? 'text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
                {activeSection === item.id && (
                  <span className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-red-600" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary Action — Back to Garage */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playUi('back');
              onClose();
            }}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs sm:text-sm font-bold text-white transition-colors duration-150 hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Garage</span>
          </button>
        </div>

        {/* Mobile Quick Jump Strip (visible below md) */}
        <nav
          aria-label="Mobile section navigation"
          className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-white/5 px-4 py-2 text-xs font-semibold text-slate-400"
        >
          {NAV_SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className={`whitespace-nowrap shrink-0 py-0.5 cursor-pointer ${
                activeSection === item.id ? 'text-red-500' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Scrollable Content (clean scrollbar-free wheel & touch scrolling) */}
      <div
        ref={scrollRef}
        className="racing-scroll flex-1"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8 sm:py-10 space-y-12 sm:space-y-14">
          {/* 1. About the Game — Hero Showcase */}
          <section
            id="about-overview"
            className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0D1016]"
          >
            <div className="relative min-h-[300px] sm:min-h-[360px] flex items-end">
              {!heroImgFailed ? (
                <img
                  src={heroBannerImg}
                  alt="Sports cars racing through a rain-slicked city circuit at night"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-[#1b080b] via-[#0c0e14] to-[#07080B]" />
              )}

              {/* Measured Contrast Scrim */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#07080B] via-[#07080B]/75 to-black/35" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#07080B]/90 via-[#07080B]/45 to-transparent" />

              <div className="relative z-10 max-w-3xl p-6 sm:p-10">
                <p className="text-xs sm:text-sm font-semibold tracking-wider text-red-500 uppercase">
                  About Us · City Car Racing
                </p>
                <h1 className="font-display mt-2 text-3xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
                  City Car Racing
                </h1>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-200 max-w-2xl">
                  City Car Racing is an action-packed 3D street racing experience built for speed,
                  precision handling, and head-to-head rivalry. Master realistic city circuits across
                  daylight and floodlit night modes, challenge competitive AI opponents in intense
                  four-lap races, expand your vehicle collection, customize performance in the Garage,
                  and unlock achievements as you climb the driver ranks.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-300">
                  <span>3D City &amp; Cyberpunk Circuits</span>
                  <span aria-hidden="true" className="text-red-600">·</span>
                  <span>Day, Night &amp; Neon Modes</span>
                  <span aria-hidden="true" className="text-red-600">·</span>
                  <span>4-Lap Trials &amp; Peer Rooms</span>
                  <span aria-hidden="true" className="text-red-600">·</span>
                  <span>Garage Upgrades &amp; Career</span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Our Story & Our Mission */}
          <section
            id="about-story"
            className="grid gap-6 md:grid-cols-2 items-stretch"
          >
            <article className="rounded-2xl border border-white/10 bg-[#0D1016] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-red-500">
                  <Compass className="h-5 w-5" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                    Our Story
                  </h2>
                </div>
                <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-slate-300">
                  City Car Racing started with a shared passion for arcade-accessible yet rewarding
                  3D motorsport. We set out to build a focused city circuit racer where every car
                  feels distinct on the road, the Garage invites players to tune and inspect their
                  machines up close, and each four-lap showdown pushes clean racing lines from green
                  flag to finish.
                </p>
              </div>
              <p className="mt-5 border-t border-white/10 pt-4 text-xs font-medium text-slate-400">
                Built from the ground up with real-time 3D graphics, responsive controls, and continuous community iteration.
              </p>
            </article>

            <article className="rounded-2xl border border-white/10 bg-[#0D1016] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-red-500">
                  <Flag className="h-5 w-5" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                    Our Mission
                  </h2>
                </div>
                <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-slate-300">
                  Our mission is to deliver an exciting, polished racing game that runs smoothly on
                  both desktop and mobile screens without unnecessary clutter. We focus on responsive
                  driving physics, fair competition against intelligent AI and live peers, and a
                  progression system where every lap, upgrade, and collected coin feels earned.
                </p>
              </div>
              <p className="mt-5 border-t border-white/10 pt-4 text-xs font-medium text-slate-400">
                Designed around crisp readability, competitive fairness, and pure street-circuit adrenaline.
              </p>
            </article>
          </section>

          {/* 3. Game Features */}
          <section id="about-features">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-red-500 uppercase">
                  Core Experience
                </p>
                <h2 className="font-display mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Game Features
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-400">
                Everything engineered into the City Car Racing circuit
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {GAME_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="group rounded-xl border border-white/10 bg-[#0D1016] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-red-600/60 hover:bg-[#11151d]"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-600/30 bg-red-600/10 text-red-500 transition-colors duration-200 group-hover:bg-red-600 group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-white">
                      {feat.title}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-400">
                      {feat.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Meet the Team */}
          <section id="about-team">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-red-500 uppercase">
                  Creators &amp; Engineers
                </p>
                <h2 className="font-display mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Meet the Team
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-400">
                Follow the developers behind City Car Racing on Instagram
              </p>
            </div>

            <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              {DEVELOPER_TEAM.map((member) => (
                <article
                  key={member.name}
                  className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0D1016] p-6 text-center transition-all duration-200 hover:-translate-y-1 hover:border-red-600/70 hover:bg-[#12161f]"
                >
                  <div>
                    <DriverEmblem
                      initials={member.initials}
                      carNumber={member.carNumber}
                    />
                    <h3 className="font-display mt-4 text-lg font-bold tracking-wide text-white">
                      {member.name}
                    </h3>
                    <p className="mt-1 text-xs font-semibold tracking-wide text-red-500 uppercase">
                      {member.role}
                    </p>
                    <p className="mt-2 font-mono text-xs text-slate-400 truncate">
                      {member.handle}
                    </p>
                  </div>

                  <a
                    href={member.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${member.name}'s Instagram profile (${member.handle})`}
                    onClick={() => soundEngine.playUi('click')}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#151922] px-4 py-2.5 text-xs font-bold text-white transition-colors duration-150 hover:border-red-600 hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 whitespace-nowrap"
                  >
                    <InstagramIcon className="h-4 w-4 shrink-0" />
                    <span>Instagram</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  </a>
                </article>
              ))}
            </div>
          </section>

          {/* 5. Future Updates & Credits and Acknowledgements */}
          <section
            id="about-updates"
            className="grid gap-6 md:grid-cols-2 items-stretch"
          >
            <article className="rounded-2xl border border-white/10 bg-[#0D1016] p-6 sm:p-8">
              <div className="flex items-center gap-2.5 text-red-500">
                <Rocket className="h-5 w-5" />
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Future Updates
                </h2>
              </div>
              <ul className="mt-4 space-y-3 text-sm text-slate-300">
                {FUTURE_UPDATES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="rounded-2xl border border-white/10 bg-[#0D1016] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-red-500">
                  <ShieldCheck className="h-5 w-5" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                    Credits &amp; Acknowledgements
                  </h2>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-300">
                  Built originally in Unity with TextMeshPro UI and brought to interactive 3D
                  cross-platform play. Special thanks to the creators of the project&apos;s vehicle
                  models, city street architectures, garage workshop assets, and sound effects, as
                  well as every playtester who helped sharpen race balance and controls.
                </p>
              </div>
              <div className="mt-5 border-t border-white/10 pt-4 text-xs text-slate-400">
                <span>Built for Desktop &amp; Mobile · Matoshri College of Engineering</span>
              </div>
            </article>
          </section>

          {/* Footer: Engineering Graphics Project Attribution & Copyright */}
          <footer className="rounded-2xl border border-white/10 bg-[#0D1016] p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="space-y-1.5">
                <p className="font-display text-sm sm:text-base font-bold tracking-wide text-red-500">
                  Developed as an Engineering Graphics Project
                </p>
                <p className="text-sm sm:text-base font-bold text-white">
                  Matoshri College of Engineering &amp; Research Centre, Nashik
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs sm:text-sm text-slate-400">
                  <span className="font-semibold text-slate-200">City Car Racing – 2026</span>
                  <span aria-hidden="true" className="text-red-600">·</span>
                  <span>© 2026 City Car Racing. All Rights Reserved.</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUi('back');
                  onClose();
                }}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#151821] px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition-colors duration-150 hover:border-red-600 hover:bg-red-600 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Garage</span>
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};
