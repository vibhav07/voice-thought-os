import { motion } from "framer-motion";
import type { IntentType } from "../types";

export function BrandCrest() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-11 w-11 shrink-0 drop-shadow-[0_6px_18px_rgba(234,88,12,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="crestLeather" cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="42%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#7C2D12" />
        </radialGradient>
        <linearGradient id="crestBrass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#D99B26" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      {/* Guitar rosette outer ring */}
      <circle cx="32" cy="32" r="30" fill="#17120E" stroke="url(#crestBrass)" strokeWidth="2.2" />
      <circle cx="32" cy="32" r="25.5" fill="none" stroke="#EA580C" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
      {/* Inner basketball sphere */}
      <circle cx="32" cy="32" r="21" fill="url(#crestLeather)" />
      {/* Authentic basketball seam curves */}
      <path d="M11 32 H53" stroke="#17120E" strokeWidth="2.2" opacity="0.85" />
      <path d="M32 11 V53" stroke="#17120E" strokeWidth="2.2" opacity="0.85" />
      <path d="M17 17 C24 25, 24 39, 17 47" fill="none" stroke="#17120E" strokeWidth="2.1" opacity="0.85" />
      <path d="M47 17 C40 25, 40 39, 47 47" fill="none" stroke="#17120E" strokeWidth="2.1" opacity="0.85" />
      {/* Acoustic guitar pick / soundbar center emblem */}
      <path
        d="M32 19 C38 19, 42 24, 39 33 C36.8 39, 34 42.5, 32 45 C30 42.5, 27.2 39, 25 33 C22 24, 26 19, 32 19 Z"
        fill="#0E0B09"
        stroke="url(#crestBrass)"
        strokeWidth="1.8"
      />
      {/* 3 mini guitar strings inside pick */}
      <line x1="29.5" y1="22.5" x2="29.5" y2="39.5" stroke="#FAF4EB" strokeWidth="1" opacity="0.85" />
      <line x1="32" y1="21.5" x2="32" y2="41.5" stroke="#F5C451" strokeWidth="1.3" />
      <line x1="34.5" y1="22.5" x2="34.5" y2="39.5" stroke="#FAF4EB" strokeWidth="1" opacity="0.85" />
    </svg>
  );
}

export function ArenaBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Warm arena floodlights */}
      <div
        className="absolute -left-32 -top-40 h-[560px] w-[560px] rounded-full opacity-25 blur-3xl"
        style={{ background: "radial-gradient(circle, #EA580C 0%, rgba(234,88,12,0) 70%)" }}
      />
      <div
        className="absolute -right-28 top-10 h-[520px] w-[520px] rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(circle, #F5C451 0%, rgba(245,196,81,0) 72%)" }}
      />
      <div
        className="absolute bottom-0 left-1/3 h-[380px] w-[620px] rounded-full opacity-15 blur-3xl"
        style={{ background: "radial-gradient(circle, #C2410C 0%, rgba(14,11,9,0) 75%)" }}
      />

      {/* Complex dual-motif SVG blueprint: Half-Court (Left) + Acoustic Fretboard & Rosette (Right) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full opacity-[0.14]"
      >
        <defs>
          <linearGradient id="courtLine" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FB923C" />
            <stop offset="100%" stopColor="#F5C451" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="fretGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5C451" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* ── Left: Hardwood Half-Court Lines ── */}
        <g stroke="url(#courtLine)" fill="none" strokeWidth="1.6">
          {/* Sideline / Baseline frame */}
          <rect x="-40" y="90" width="540" height="720" rx="6" />
          {/* 3-Point Arc */}
          <path d="M -40 165 L 130 165 A 295 295 0 0 1 130 735 L -40 735" strokeWidth="2.2" />
          {/* Paint / Key */}
          <rect x="-40" y="325" width="235" height="250" strokeWidth="1.8" />
          {/* Free-throw circle */}
          <circle cx="195" cy="450" r="82" strokeWidth="1.6" />
          <path d="M 195 368 A 82 82 0 0 0 195 532" strokeDasharray="8 8" opacity="0.6" />
          {/* Restricted arc & Rim */}
          <path d="M 10 400 A 52 52 0 0 1 10 500" />
          <circle cx="24" cy="450" r="14" stroke="#FB923C" strokeWidth="2" />
          {/* Net diamond lattice behind rim */}
          <path d="M 14 438 L 0 444 L 14 450 L 0 456 L 14 462" opacity="0.65" />
          {/* Center court jump circle bleeding off top-middle */}
          <circle cx="720" cy="450" r="140" opacity="0.35" />
          <circle cx="720" cy="450" r="46" strokeDasharray="6 6" opacity="0.4" />
          <line x1="720" y1="0" x2="720" y2="900" opacity="0.22" />
        </g>

        {/* ── Right: Angled 6-String Guitar Neck, Frets, Inlays & Soundhole Rosette ── */}
        <g transform="translate(1030, -80) rotate(22)" stroke="url(#fretGold)" fill="none">
          {/* Acoustic soundhole rosette at bottom */}
          <circle cx="160" cy="790" r="158" strokeWidth="2.4" opacity="0.85" />
          <circle cx="160" cy="790" r="144" strokeWidth="1.2" strokeDasharray="5 5" />
          <circle cx="160" cy="790" r="132" strokeWidth="2" stroke="#FB923C" opacity="0.7" />
          <circle cx="160" cy="790" r="118" strokeWidth="1" opacity="0.5" />

          {/* Fretboard rails */}
          <line x1="90" y1="-40" x2="70" y2="700" strokeWidth="2.2" />
          <line x1="230" y1="-40" x2="250" y2="700" strokeWidth="2.2" />

          {/* Frets */}
          {[40, 105, 165, 222, 276, 326, 373, 417, 458, 496, 531, 563, 592].map((y, i) => (
            <line key={y} x1={90 - i * 1.4} y1={y} x2={230 + i * 1.4} y2={y} strokeWidth="1.5" opacity="0.75" />
          ))}

          {/* Pearloid fret inlays */}
          {[135, 249, 350, 437].map((y) => (
            <circle key={y} cx="160" cy={y} r="6.5" fill="#F5C451" fillOpacity="0.45" stroke="none" />
          ))}
          {/* Double dot inlay at 12th fret */}
          <circle cx="130" cy="547" r="5.5" fill="#FB923C" fillOpacity="0.55" stroke="none" />
          <circle cx="190" cy="547" r="5.5" fill="#FB923C" fillOpacity="0.55" stroke="none" />

          {/* 6 graduated guitar strings */}
          {[0, 1, 2, 3, 4, 5].map((s) => {
            const topX = 104 + s * 22.4;
            const botX = 90 + s * 28;
            return (
              <line
                key={s}
                x1={topX}
                y1="-40"
                x2={botX}
                y2="920"
                stroke="#FAF4EB"
                strokeWidth={2.0 - s * 0.22}
                opacity={0.75 - s * 0.06}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}

export function BasketballMicGraphic({
  active,
  routing,
}: {
  active: boolean;
  routing: boolean;
}) {
  return (
    <motion.div
      animate={
        routing
          ? { rotate: 360 }
          : active
            ? { scale: [1, 1.06, 1], rotate: [0, -4, 4, 0] }
            : { rotate: 0, scale: 1 }
      }
      transition={
        routing
          ? { duration: 1.8, repeat: Infinity, ease: "linear" }
          : active
            ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
            : { type: "spring", stiffness: 260, damping: 20 }
      }
      className="relative h-14 w-14"
    >
      <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
        <defs>
          <radialGradient id="ballGrad" cx="32%" cy="26%" r="72%">
            <stop offset="0%" stopColor={active ? "#FEF08A" : "#FDBA74"} />
            <stop offset="38%" stopColor={active ? "#F59E0B" : "#EA580C"} />
            <stop offset="100%" stopColor="#6C220A" />
          </radialGradient>
        </defs>

        {/* Outer ball */}
        <circle cx="40" cy="40" r="36" fill="url(#ballGrad)" stroke="#17120E" strokeWidth="2.4" />

        {/* Leather dimple texture dots */}
        <g fill="#451A03" opacity="0.22">
          <circle cx="26" cy="22" r="1.4" />
          <circle cx="34" cy="18" r="1.4" />
          <circle cx="52" cy="21" r="1.4" />
          <circle cx="20" cy="34" r="1.4" />
          <circle cx="58" cy="34" r="1.4" />
          <circle cx="24" cy="54" r="1.4" />
          <circle cx="56" cy="53" r="1.4" />
          <circle cx="46" cy="62" r="1.4" />
        </g>

        {/* Authentic basketball black channels */}
        <g stroke="#140E0A" strokeWidth="2.8" fill="none" strokeLinecap="round" opacity="0.88">
          <path d="M 4 40 H 76" />
          <path d="M 40 4 V 76" />
          <path d="M 15 15 C 29 29, 29 51, 15 65" />
          <path d="M 65 15 C 51 29, 51 51, 65 65" />
        </g>

        {/* Embedded dark studio mic badge */}
        <circle cx="40" cy="40" r="16" fill="#120E0B" stroke="#F5C451" strokeWidth="2" />
        {/* Mic capsule */}
        <rect x="35" y="29" width="10" height="15" rx="5" fill={active ? "#F5C451" : "#FAF4EB"} />
        <line x1="36.5" y1="34" x2="43.5" y2="34" stroke="#120E0B" strokeWidth="1.2" />
        <line x1="36.5" y1="37.5" x2="43.5" y2="37.5" stroke="#120E0B" strokeWidth="1.2" />
        {/* Mic cradle & stand */}
        <path
          d="M 31 39 C 31 46, 35 49, 40 49 C 45 49, 49 46, 49 39"
          fill="none"
          stroke="#F5C451"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line x1="40" y1="49" x2="40" y2="53" stroke="#F5C451" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </motion.div>
  );
}

export function AnimatedGuitarStrings({ excited }: { excited: boolean }) {
  const strings = [
    { y: 12, width: 2.2, color: "#D99B26", amp: 8, dur: 0.72 },
    { y: 26, width: 1.9, color: "#F5C451", amp: 11, dur: 0.61 },
    { y: 40, width: 1.65, color: "#FB923C", amp: 13, dur: 0.54 },
    { y: 54, width: 1.4, color: "#E8DDD0", amp: 10, dur: 0.48 },
    { y: 68, width: 1.15, color: "#FAF4EB", amp: 9, dur: 0.41 },
    { y: 82, width: 0.95, color: "#FDE68A", amp: 7, dur: 0.36 },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-45" aria-hidden="true">
      <svg viewBox="0 0 1000 94" preserveAspectRatio="none" className="h-full w-full">
        {/* Subtle vertical brass fret bars */}
        {[120, 260, 410, 560, 710, 860].map((x) => (
          <line
            key={x}
            x1={x}
            y1="0"
            x2={x}
            y2="94"
            stroke="#F5C451"
            strokeWidth="1.2"
            opacity="0.16"
          />
        ))}
        {/* Fretboard pearloid markers */}
        <circle cx="335" cy="47" r="4.5" fill="#F5C451" opacity="0.18" />
        <circle cx="635" cy="47" r="4.5" fill="#FB923C" opacity="0.18" />

        {/* 6 Vibrating strings */}
        {strings.map((s, idx) => {
          const rest = `M 0 ${s.y} Q 500 ${s.y} 1000 ${s.y}`;
          const up = `M 0 ${s.y} Q 500 ${s.y - s.amp} 1000 ${s.y}`;
          const down = `M 0 ${s.y} Q 500 ${s.y + s.amp} 1000 ${s.y}`;
          return (
            <motion.path
              key={idx}
              d={rest}
              stroke={s.color}
              strokeWidth={s.width}
              fill="none"
              opacity={excited ? 0.85 : 0.35}
              animate={
                excited
                  ? { d: [rest, up, down, up, rest] }
                  : { d: [rest, `M 0 ${s.y} Q 500 ${s.y + (idx % 2 === 0 ? 1.5 : -1.5)} 1000 ${s.y}`, rest] }
              }
              transition={
                excited
                  ? { duration: s.dur, repeat: Infinity, ease: "easeInOut" }
                  : { duration: 4.5 + idx * 0.4, repeat: Infinity, ease: "easeInOut" }
              }
            />
          );
        })}
      </svg>
    </div>
  );
}

export function IntentEmblem({ intent, className = "h-3.5 w-3.5" }: { intent: IntentType; className?: string }) {
  switch (intent) {
    case "idea":
      // Guitar pick spark
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 3 C18 3, 21 8, 18.5 14 C16.5 18.5, 13.8 20.5, 12 21.5 C10.2 20.5, 7.5 18.5, 5.5 14 C3 8, 6 3, 12 3 Z" />
          <path d="M12 8 L12 15 M9.5 11.5 L14.5 11.5" strokeLinecap="round" />
        </svg>
      );
    case "reminder":
      // Arena shot-clock horn/timer
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9 V13 L14.8 15" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 2 H15" strokeLinecap="round" />
        </svg>
      );
    case "note":
      // Chord chart / Playbook card
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M8 4 V20 M12 4 V20 M16 4 V20 M4 9 H20 M4 14 H20" strokeWidth="1.4" opacity="0.8" />
          <circle cx="8" cy="11.5" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="16" cy="16.5" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case "chart":
      // Court 3-pt arc analytics
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19 V13 A8 8 0 0 1 20 13 V19" strokeLinecap="round" />
          <rect x="7" y="13" width="2.8" height="6" fill="currentColor" stroke="none" rx="0.5" />
          <rect x="11" y="9" width="2.8" height="10" fill="currentColor" stroke="none" rx="0.5" />
          <rect x="15" y="11" width="2.8" height="8" fill="currentColor" stroke="none" rx="0.5" />
        </svg>
      );
    case "spec":
      // Guitar headstock tuning blueprint
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 21 V11 L7 6 L12 3 L17 6 L15 11 V21 Z" strokeLinejoin="round" />
          <circle cx="5.5" cy="7.5" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="18.5" cy="7.5" r="1.3" fill="currentColor" stroke="none" />
          <line x1="12" y1="7" x2="12" y2="21" strokeWidth="1.4" />
        </svg>
      );
  }
}
