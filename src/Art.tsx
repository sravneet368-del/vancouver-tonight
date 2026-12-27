import { memo, useId } from 'react'

export function Logo() {
  return (
    <svg viewBox="0 0 51 43" width="40" height="35" aria-hidden="true">
      <path fill="currentColor" d="M0 6h10l11 29-4 8h-2zm14 0h10l3 8-5 12zm21 0h14L28 43H18z" />
      <path d="M45 0q0 5 6 5-6 0-6 6 0-6-6-6 6 0 6-5Z" fill="currentColor" />
    </svg>
  )
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const star = 'M0 -11 Q1 -1 10 0 Q1 1 0 11 Q-1 1 -10 0 Q-1 -1 0 -11Z'
function Spark({
  x,
  y,
  size = 1,
  color = '#fffbea',
}: {
  x: number
  y: number
  size?: number
  color?: string
}) {
  return <path d={star} fill={color} transform={`translate(${x} ${y}) scale(${size})`} />
}

// A miniature skyline with a cut-paper ridge, observation deck, high-rises and inlet.
export const Skyline = memo(function Skyline() {
  const buildings = [
    [24, 7, 18],
    [48, 13, 12],
    [69, 20, 21],
    [85, 13, 30],
    [110, 32, 18],
    [134, 23, 25],
    [151, 45, 15],
    [175, 39, 28],
    [200, 28, 20],
    [216, 52, 19],
    [238, 60, 17],
    [249, 43, 25],
    [272, 30, 23],
    [293, 53, 15],
    [311, 40, 29],
    [343, 66, 17],
    [358, 48, 19],
    [379, 39, 26],
    [402, 28, 22],
    [426, 32, 19],
    [460, 20, 34],
    [492, 18, 16],
    [519, 12, 25],
  ]
  return (
    <svg className="skyline" viewBox="0 0 560 182" fill="none" aria-hidden="true">
      <defs>
        <pattern id="moon-lines" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 .5H4" stroke="#16191c" strokeWidth="1.4" />
        </pattern>
        <pattern id="ridge-dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle r=".75" cx="2" cy="2" fill="#8d9675" />
        </pattern>
        <pattern id="lights" width="11" height="13" patternUnits="userSpaceOnUse">
          <path d="M2 2h2v2H2zm0 5h2v2H2zm5 3h2v1.9H7z" fill="#a7ac91" />
          <path d="M7 2h2v2H7" fill="#d6ff54" />
        </pattern>
        <clipPath id="horizon">
          <path d="M0 0H560V145H0Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#horizon)">
        <circle cx="309" cy="95" r="79" fill="#d3fa5b" />
        <path d="M230 94a79 79 0 0 0 158 0Z" fill="url(#moon-lines)" />
        <path
          fill="#343931"
          d="M8 143 110 116 159 84 171 90 193 79 207 86 241 65 249 68 259 55 286 77 297 71 331 99 359 84 374 87 399 67 415 81 428 79 451 95 459 88 494 117 550 144Z"
        />
        <path
          d="m122 120 43-24 30-16 12 7 34-21 8 3 10-13 26 22 11-6 33 26 30-13 15 3 25-20 16 14 12-2 23 16 9-7 36 28"
          stroke="#777f60"
          strokeWidth="1.2"
        />
        <path
          d="m98 142 88-35 37-12 17-13 25 12 20-4 40 16 37-6 37-27 62 39 77 30Z"
          fill="url(#ridge-dots)"
        />
        <path
          d="m193 106 47-26 11 2 8-25 4 19 12 6-17-7-8 15 14 7-23-10-26 23m149-9 32-27-7 16 8-5 23 21-31-12Z"
          fill="#222722"
        />
        <path
          fill="#171c1a"
          d="M0 145 157 103 171 101 193 80 183 99 195 93 225 104 257 101 299 121 377 105 397 93 451 106 492 125 560 145Z"
        />
        <g fill="#101214">
          {buildings.map(([x, h, w], i) => (
            <g key={x}>
              <path d={`M${x} 145v-${h}h${w}v${h}Z`} stroke="#414538" strokeWidth=".7" />
              {i % 3 === 0 && <rect x={x + 3} y={141 - h} width={w / 2} height="6" />}
              {i % 4 !== 0 && (
                <rect
                  x={x + 3}
                  y={149 - h}
                  width={w - 6}
                  height={h - 4}
                  fill="url(#lights)"
                  opacity={i % 3 === 1 ? 0.8 : 0.38}
                />
              )}
            </g>
          ))}
          <path d="M312 146V61h9v85M316.5 60V24" stroke="#111315" strokeWidth="2.5" />
          <path d="M308 51h17l2 5 10 3v4l-6 6-5 4h-19l-5-5-5-6v-3l9-3Z" />
          <path
            d="M300 62h33m-29 4h25m-21 4h17"
            stroke="#cfec6e"
            strokeWidth="1.5"
            strokeDasharray="2 1"
          />
          <path d="M316 80v59" stroke="#62684c" strokeWidth="1.2" strokeDasharray="2 3" />
          <path d="M261 144V91l2-23 5-5 1-15 2 14 5 2v81" stroke="#171913" strokeWidth="1.4" />
          <path d="m264 71 8-5v66l-8 8z" fill="url(#lights)" />
          <path d="M112 145v-19h54v-9h29v25l10-18h27l8 21m48-6v-24h35v-9h16v22h34v-9h21v20h41v6H288z" />
          <path d="M182 114v-45h2v45M165 75h48l-26-9-7 2Z" stroke="#1c211c" strokeWidth="2" />
          <path d="M190 76v12" stroke="#1c211c" />
          <path
            d="M408 141v-39h4v37m41 0v-29h3v29m-70-7q21-4 24-29 19 27 45 9 8 13 39 20"
            stroke="#7f876b"
            strokeWidth="1.6"
            fill="none"
          />
          <path d="M383 138h111" stroke="#b4bf7f" strokeWidth="1.4" strokeDasharray="3 3" />
        </g>
      </g>
      <g strokeLinecap="round">
        {range(43).map((i) => (
          <path
            key={i}
            stroke={i % 4 ? '#40483b' : '#afc75f'}
            opacity={1 - (i % 7) * 0.1}
            strokeWidth={i % 3 === 0 ? 1.4 : 0.8}
            d={`M${45 + ((i * 79) % 450)} ${148 + (i % 7) * 3}h${5 + ((i * 23) % 42)}`}
          />
        ))}
      </g>
      <Spark x={163} y={43} size={0.82} color="#e3fab4" />
      <Spark x={425} y={38} size={0.96} color="#e3fab4" />
      <Spark x={376} y={22} size={0.38} />
      <Spark x={115} y={85} size={0.44} />
      <Spark x={202} y={25} size={0.35} />
      <Spark x={466} y={63} size={0.35} />
      <path d="M55 90l72-30-36 18m302-42 65-34-35 20" fill="#828976" opacity=".7" />
    </svg>
  )
})

function RecordArt() {
  return (
    <g transform="rotate(-26 56 56)">
      <circle cx="54" cy="58" r="48" fill="currentColor" />
      {range(12).map((i) => (
        <circle
          key={i}
          cx="54"
          cy="58"
          r={21 + 2.2 * i}
          fill="none"
          stroke="var(--paper)"
          strokeWidth=".65"
          opacity={i % 3 === 1 ? 0.75 : 0.4}
        />
      ))}
      <path d="M54 58 40 13Q52 9 66 12ZM54 58 44 103Q56 107 67 103Z" fill="var(--paper)" opacity=".38" />
      <circle cx="54" cy="58" r="17" fill="var(--paper)" />
      <circle cx="54" cy="58" r="4" />
      <path stroke="var(--paper)" strokeWidth="1.8" d="m54 35 1-23m0 70-1 22" />
    </g>
  )
}
function Disco() {
  return (
    <g transform="rotate(18 55 52)" stroke="currentColor">
      <circle cx="56" cy="56" r="42" fill="var(--paper)" strokeWidth="3" />
      {range(9).map((i) => (
        <ellipse
          key={i}
          cx="56"
          cy="56"
          rx={Math.abs(Math.cos(i * 0.195) * 42)}
          ry="42"
          fill="none"
          strokeWidth={i < 3 ? 2.5 : 1.2}
        />
      ))}
      {range(11).map((i) => {
        const y = (i - 5) * 7.9
        const dx = Math.sqrt(42 * 42 - y * y)
        return (
          <path
            key={i}
            d={`M${56 - dx} ${y + 56} Q56 ${y + 72 - Math.abs(y) * 0.35} ${56 + dx} ${y + 56}`}
            fill="none"
            strokeWidth="1.45"
          />
        )
      })}
      <path d="M14 53Q35 93 77 91C49 112 14 86 14 53ZM49 38h7v9h-7zm7 9h8v8h-8zm8 8h8v8h-8zm8-18h7v8h-7zm-32 9h8v8h-8zm-15 6h4v7h-4zm4 9h5v6h-5zm6 6h5v8h-5zm13 10h8v8h-8zm8-6h8v8h-8zm16-3h7v8h-7zm8-8h6v7h-6zm5-17h5v7h-5zm-52-16h5v7h-5zm7 3h8v8h-8z" />
      <path d="M56 14V-12" strokeWidth="2.5" />
    </g>
  )
}
function AudioArt() {
  return (
    <g transform="rotate(-14 56 56)">
      <rect x="23" y="8" width="68" height="100" rx="6" fill="currentColor" />
      <rect x="27" y="12" width="60" height="92" rx="3" stroke="var(--paper)" strokeWidth="1.3" />
      {[
        [57, 70, 26],
        [57, 31, 15],
      ].map(([x, y, r]) => (
        <g key={y}>
          <circle cx={x} cy={y} r={r} fill="var(--paper)" />
          <circle cx={x} cy={y} r={r - 2} fill="currentColor" />
          <circle
            cx={x}
            cy={y}
            r={r - 6}
            stroke="var(--paper)"
            strokeDasharray="1.2 1.4"
            strokeWidth="4"
          />
          <circle cx={x} cy={y} r={r / 2 - 3} fill="var(--paper)" />
        </g>
      ))}
      <path d="M3 31l14 8L1 36m3 13h11L2 55m3 11 10-7-7 11m85-33 12-12-3 10m-9 8 20-6-14 10m-4 3 14 7-14-1Z" />
    </g>
  )
}
function BurstArt() {
  return (
    <g transform="rotate(-15 56 56)">
      <path
        d={
          range(32)
            .map((i) => {
              const r = i % 2 ? 27 : 58
              return (
                (i ? 'L' : 'M') +
                (56 + r * Math.sin((i * Math.PI) / 16)) +
                ' ' +
                (56 + r * Math.cos((i * Math.PI) / 16))
              )
            })
            .join('') + 'Z'
        }
      />
      <path fill="var(--paper)" d="M22 56Q55 22 90 56Q55 91 22 56Z" />
      <circle cx="56" cy="56" r="15" />
      <Spark x={59} y={53} size={0.65} />
    </g>
  )
}
function WaveArt() {
  return (
    <g transform="rotate(-20 56 56)">
      {range(15).map((i) => (
        <ellipse
          key={i}
          cx="56"
          cy="56"
          rx={11 + i * 2.9}
          ry="50"
          strokeWidth="2.25"
          stroke="currentColor"
          fill="none"
          transform={`rotate(${i * 9} 56 56)`}
        />
      ))}
    </g>
  )
}
function DeckArt() {
  return (
    <g transform="rotate(14 56 56)">
      <rect x="8" y="22" width="96" height="68" rx="5" />
      <rect x="13" y="27" width="86" height="47" rx="4" fill="var(--paper)" />
      <path d="M36 82l4-6h32l4 6Z" fill="var(--paper)" />
      <path d="M14 35h82m-82 31h82" stroke="currentColor" strokeWidth="2" />
      <rect x="25" y="39" width="62" height="23" rx="11" />
      {[37, 75].map((x) => (
        <circle
          key={x}
          cx={x}
          cy="50.5"
          r="7"
          fill="var(--paper)"
          strokeDasharray="3 4"
          stroke="currentColor"
          strokeWidth="3"
        />
      ))}
      <path stroke="var(--paper)" strokeWidth="5" d="M49 51h14" />
    </g>
  )
}
const covers = [RecordArt, Disco, AudioArt, BurstArt, WaveArt, DeckArt]
const featured: Record<string, number> = {
  'gorg-o-mish': 0,
  'twelve-west': 1,
  'the-moose': 2,
  'red-room': 3,
  'the-pint': 5,
}
export const Poster = memo(function Poster({ id }: { id: string }) {
  const key = useId().replaceAll(':', '')
  const index = featured[id] ?? Array.from(id).reduce((v, c) => v + c.charCodeAt(0) * 13, 0)
  const Art = covers[index % covers.length]
  return (
    <svg
      viewBox="0 0 112 112"
      aria-hidden="true"
      className={'poster color-' + (index % 7)}
      fill="currentColor"
    >
      <defs>
        <pattern id={key} width="3" height="3" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".7" />
        </pattern>
      </defs>
      <rect width="112" height="112" fill="var(--paper)" />
      <path d="M0 0H112L0 54Zm0 112L112 60v52Z" fill={`url(#${key})`} opacity=".33" />
      <Art />
      <Spark x={17} y={24} size={0.6} />
      <Spark x={88} y={28} size={1.1} />
      <Spark x={26} y={87} size={0.84} />
      <Spark x={96} y={11} size={0.37} />
    </svg>
  )
})
