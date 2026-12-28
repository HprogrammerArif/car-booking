"use client";

import { motion, useReducedMotion } from "motion/react";
import { EASE } from "./reveal";

/**
 * A fleet of black luxury cars behind the home page headline: a full-size SUV in
 * front and an executive sedan set back on each side, lit only at their edges
 * like a showroom at night. Original drawings, side-on, from real proportions
 * (about 147 units a metre); front faces left, ground at y=260.
 */
const G = 260;

type Car = {
  w: number; r: number; rim: number; wheels: [number, number];
  body: string; top: string; glass: string; pillars: string[]; shoulder: string; trim: string;
  doors: string[]; handles: [number, number][]; mirror: string; head: string; drl?: string; tail: string;
};

const CARS: Record<"sedan" | "suv", Car> = {
  // A long-wheelbase executive sedan: 5.2 m long, 1.5 m tall.
  sedan: {
    w: 784, r: 54, rim: 38, wheels: [160, 615],
    body: "M22 214C16 196 18 172 34 162L60 152C140 144 220 136 278 128C318 92 352 60 398 46C460 36 540 36 590 44C628 54 660 84 690 110L760 116C776 120 784 136 782 160L778 210C776 224 768 230 752 232L671 232A62 62 0 1 0 559 232L216 232A62 62 0 1 0 104 232L48 232C32 232 24 226 22 214Z",
    top: "M34 162L60 152C140 144 220 136 278 128C318 92 352 60 398 46C460 36 540 36 590 44C628 54 660 84 690 110L760 116C776 120 784 136 782 160",
    glass: "M300 124C336 92 366 66 404 54C462 44 532 44 578 50C604 56 626 76 646 112Z",
    pillars: ["M486 47L482 119L495 119L499 47Z"],
    shoulder: "M40 170C250 160 520 150 778 140",
    trim: "M232 224L548 224",
    doors: ["M292 130C290 170 292 200 298 230", "M490 122L486 230", "M648 114C652 150 652 190 646 222"],
    handles: [[372, 140], [566, 134]],
    mirror: "M296 122C300 110 314 106 324 110L326 124Z",
    head: "M28 166C40 160 64 156 92 154L90 164C68 166 46 170 30 174Z",
    tail: "M762 124L782 130L782 148L766 143Z",
  },
  // A full-size luxury SUV: 5.4 m long, 1.9 m tall, upright and square.
  suv: {
    w: 814, r: 59, rim: 42, wheels: [160, 610],
    body: "M24 196C16 160 18 110 30 92L52 84C130 80 210 78 270 76C300 40 330 4 360 -10L770 -16C792 -16 804 -4 806 14L812 170C814 196 806 210 786 212L677 212A68 68 0 1 0 543 212L227 212A68 68 0 1 0 93 212L44 212C30 212 24 206 24 196Z",
    top: "M30 92L52 84C130 80 210 78 270 76C300 40 330 4 360 -10L770 -16C792 -16 804 -4 806 14",
    glass: "M292 78C314 46 336 18 362 4L766 -2C782 -2 790 8 792 22L796 72Z",
    pillars: ["M476 1L474 77L488 77L490 1Z", "M636 -1L635 75L651 75L652 -1Z", "M752 -2L756 73L796 72L792 22C790 8 782 -2 766 -2Z"],
    shoulder: "M40 108C300 100 560 94 808 88",
    trim: "M236 203L536 203",
    doors: ["M290 82C288 130 290 170 296 206", "M482 80L482 208", "M644 78C646 120 648 160 642 200"],
    handles: [[376, 100], [556, 97]],
    mirror: "M290 72C294 58 312 54 324 60L326 76Z",
    head: "M28 100L66 94L64 103L29 108Z",
    drl: "M25 113L29 113L30 132L26 132Z",
    tail: "M800 22L808 24L810 80L802 78Z",
  },
};

/** Ids are prefixed: the home page has other drawings with their own gradients. */
const id = (name: string) => `fleet-${name}`;
const url = (name: string) => `url(#${id(name)})`;

function Wheel({ cx, car }: { cx: number; car: Car }) {
  const cy = G - car.r;
  return (
    <>
      <circle cx={cx} cy={cy} r={car.r} fill="#030304" />
      <circle cx={cx} cy={cy} r={car.r - 3} fill="none" stroke="#202227" strokeWidth={1.5} />
      <circle cx={cx} cy={cy} r={car.rim} fill={url("rim")} />
      {Array.from({ length: 10 }, (_, i) => (
        <path
          key={i}
          d={`M${cx - 2.2} ${cy - 9}L${cx - 3.6} ${cy - car.rim + 3}L${cx + 3.6} ${cy - car.rim + 3}L${cx + 2.2} ${cy - 9}Z`}
          fill={url("spoke")}
          transform={`rotate(${i * 36 + 8} ${cx} ${cy})`}
        />
      ))}
      <circle cx={cx} cy={cy} r={car.rim} fill="none" stroke="#9aa0a8" strokeOpacity={0.4} strokeWidth={1.6} />
      <circle cx={cx} cy={cy} r={7} fill="#24272c" stroke="#c9cdd3" strokeOpacity={0.7} strokeWidth={1.2} />
      <path d={`M${cx - car.r + 5} ${cy - 6}A${car.r - 5} ${car.r - 5} 0 0 1 ${cx - 8} ${cy - car.r + 6}`} fill="none" stroke="#fff" strokeOpacity={0.09} strokeWidth={2.5} />
    </>
  );
}

/** One car's paint, glass, chrome and wheels, with its lamps off. */
function Body({ car }: { car: Car }) {
  return (
    <>
      <path d={car.body} fill={url("paint")} />
      <path d={car.body} fill={url("sheen")} />
      <path d={car.glass} fill={url("glass")} />
      {car.pillars.map((d) => <path key={d} d={d} fill="#07080a" />)}
      <path d={car.glass} fill="none" stroke="#dfe3e8" strokeOpacity={0.5} strokeWidth={2} strokeLinejoin="round" />
      <path d={car.top} fill="none" stroke={url("edge")} strokeWidth={2.2} strokeLinecap="round" />
      <path d={car.shoulder} fill="none" stroke="#fff" strokeOpacity={0.045} strokeWidth={12} strokeLinecap="round" />
      <path d={car.shoulder} fill="none" stroke="#fff" strokeOpacity={0.2} strokeWidth={1.3} strokeLinecap="round" />
      <path d={car.trim} fill="none" stroke="#c9cdd3" strokeOpacity={0.4} strokeWidth={2.4} strokeLinecap="round" />
      {car.doors.map((d) => (
        <g key={d}>
          <path d={d} fill="none" stroke="#000" strokeOpacity={0.85} strokeWidth={1.5} />
          <path d={d} transform="translate(1.8 0)" fill="none" stroke="#fff" strokeOpacity={0.05} strokeWidth={1} />
        </g>
      ))}
      {car.handles.map(([x, y]) => <rect key={x} x={x} y={y} width={28} height={5} rx={2.5} fill="#c9cdd3" fillOpacity={0.5} />)}
      <path d={car.mirror} fill="#0c0d10" stroke="#fff" strokeOpacity={0.16} strokeWidth={1.2} />
      {car.wheels.map((cx) => <Wheel key={cx} cx={cx} car={car} />)}
      <path d={car.head} fill="#dfe5ee" fillOpacity={0.55} />
      <path d={car.tail} fill="#b3262a" fillOpacity={0.75} />
      {car.drl && <path d={car.drl} fill="#dfe5ee" fillOpacity={0.45} />}
    </>
  );
}

type Place = { kind: keyof typeof CARS; x: number; ground: number; scale: number; flip?: boolean; dim?: number };

function Vehicle({ kind, x, ground, scale, flip, dim = 1, lampsDelay, still }: Place & { lampsDelay: number; still: boolean }) {
  const car = CARS[kind];
  const y = ground - G * scale;
  const transform = flip ? `translate(${x + car.w * scale} ${y}) scale(${-scale} ${scale})` : `translate(${x} ${y}) scale(${scale})`;
  return (
    <g transform={transform}>
      <ellipse cx={car.w / 2} cy={G + 2} rx={car.w / 2 + 30} ry={14} fill={url("shadow")} />
      {/* The floor: a faint mirror image, fading away from the car. */}
      <g opacity={0.13} transform={`translate(0 ${2 * G}) scale(1 -1)`} mask={url("reflection")}>
        <Body car={car} />
      </g>
      <g opacity={dim}>
        <Body car={car} />
        {/* The lamps come on once the fleet has faded in. */}
        <motion.g initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: lampsDelay }}>
          <ellipse cx={-40} cy={G - 20} rx={190} ry={34} fill={url("beam")} />
          <path d={car.head} fill="#eef3ff" filter={url("glow")} />
          <path d={car.head} fill="#fff" />
          <path d={car.tail} fill="#ff2d2d" fillOpacity={0.9} filter={url("glow-red")} />
        </motion.g>
      </g>
    </g>
  );
}

/** The SUV in front; a sedan set back on each side, facing out. */
const BACK = { ground: 392, scale: 0.8, dim: 0.72 };
const FLEET: Place[] = [
  { kind: "sedan", x: 150, ...BACK },
  { kind: "sedan", x: 1850 - CARS.sedan.w * BACK.scale, ...BACK, flip: true },
  { kind: "suv", x: 1000 - CARS.suv.w / 2, ground: 425, scale: 1 },
];

/** `className` places and sizes it (keep the 2000:470 shape); the fade-in moves the inside. */
export function FleetBackdrop({ className }: { className?: string }) {
  const still = !!useReducedMotion();
  return (
    <div aria-hidden className={className}>
    <motion.div
      className="size-full"
      initial={still ? false : { opacity: 0, y: 28, scale: 1.04 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 1.6, delay: 0.15, ease: EASE }}
    >
      <svg viewBox="0 0 2000 470" preserveAspectRatio="xMidYMax slice" className="block size-full">
        <defs>
          <linearGradient id={id("paint")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#262a31" /><stop offset=".36" stopColor="#0e0f12" /><stop offset="1" stopColor="#040405" />
          </linearGradient>
          <linearGradient id={id("sheen")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".28" stopColor="#fff" stopOpacity=".06" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset=".72" stopColor="#fff" stopOpacity=".045" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id("glass")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b4351" /><stop offset=".5" stopColor="#12151b" /><stop offset="1" stopColor="#07080a" />
          </linearGradient>
          <linearGradient id={id("edge")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity=".05" /><stop offset=".3" stopColor="#fff" stopOpacity=".5" /><stop offset=".55" stopColor="#fff" stopOpacity=".9" /><stop offset=".85" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" stopOpacity=".05" />
          </linearGradient>
          <radialGradient id={id("rim")} cx=".42" cy=".38" r=".75">
            <stop offset="0" stopColor="#4b5058" /><stop offset=".7" stopColor="#1a1c20" /><stop offset="1" stopColor="#0b0c0e" />
          </radialGradient>
          <linearGradient id={id("spoke")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d6d9de" stopOpacity=".6" /><stop offset="1" stopColor="#d6d9de" stopOpacity=".18" />
          </linearGradient>
          <radialGradient id={id("shadow")}><stop offset="0" stopColor="#000" stopOpacity=".85" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <radialGradient id={id("beam")}><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <radialGradient id={id("backlight")}><stop offset="0" stopColor="#fff" stopOpacity=".085" /><stop offset=".6" stopColor="#fff" stopOpacity=".03" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <filter id={id("glow")} x="-2" y="-4" width="5" height="9"><feGaussianBlur stdDeviation="7" /></filter>
          <filter id={id("glow-red")} x="-3" y="-2" width="7" height="5"><feGaussianBlur stdDeviation="6" /></filter>
          <linearGradient id={id("reflection-fade")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <mask id={id("reflection")} maskContentUnits="userSpaceOnUse">
            <rect x="-100" y="-40" width="1100" height="300" fill={url("reflection-fade")} transform="translate(0 520) scale(1 -1)" />
          </mask>
        </defs>
        {/* A soft light on the wall behind, so black cars read against a black page. */}
        <ellipse cx="1000" cy="300" rx="980" ry="230" fill={url("backlight")} />
        {FLEET.map((p, i) => <Vehicle key={i} {...p} lampsDelay={1.3 + (p.kind === "suv" ? 0 : 0.18)} still={still} />)}
      </svg>
    </motion.div>
    </div>
  );
}
