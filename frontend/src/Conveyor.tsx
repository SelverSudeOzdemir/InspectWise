import { displayedLevel, phases, type Event } from "./inspection";

export function Conveyor({
  row,
  step,
  run,
  labels,
  duration,
}: {
  row?: Event;
  step: number;
  run: boolean;
  labels: string[];
  duration: number;
}) {
  const pos = [61, 201, 304, 421, 546, 672, 795, 918];
  const active = row ? step : -1,
    bin = row?.final || 0;
  const y = labels.length === 2 ? (bin ? 25 : -25) : (bin - 2.5) * 11;
  const live = active === 1;
  return (
    <svg
      className={"machine " + (run ? "moving2" : "")}
      viewBox="0 0 1050 228"
      role="img"
      aria-label={"Konveyör simülasyonu · " + (row ? phases[step] : "hazır")}
    >
      <defs>
        {(
          [
            ["steel", "#fefefe", "#b9cbd3", "#718696"],
            ["rail", "#dce7ec", "#9daeb9", "#677d8d"],
            ["case", "#457080", "#194358", "#0d283d"],
            ["green", "#59dec2", "#009e8b", "#007764"],
          ] as string[][]
        ).map(([id, a, b, c]) => (
          <linearGradient key={id} id={id} x2="0" y2="1">
            <stop stopColor={a} />
            <stop offset=".54" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
        <linearGradient id="roll">
          <stop stopColor="#8298a7" />
          <stop offset=".43" stopColor="#f5fafb" />
          <stop offset=".74" stopColor="#b3c7d1" />
          <stop offset="1" stopColor="#667f8d" />
        </linearGradient>
        <pattern id="mesh" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M18 0H0V18" fill="none" stroke="#cedfe5" strokeWidth=".8" />
        </pattern>
        <pattern
          id="hazard"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
          patternTransform="skewX(-32)"
        >
          <rect width="16" height="16" fill="#fdc356" />
          <rect width="8" height="16" fill="#334c59" />
        </pattern>
      </defs>
      <rect width="1050" height="228" fill="#edf4f7" />
      <rect width="1050" height="228" fill="url(#mesh)" />
      <ellipse cx="491" cy="201" rx="467" ry="17" fill="#769ba9" opacity=".2" />
      {[73, 259, 457, 700, 849].map((x) => (
        <g key={x}>
          <path fill="url(#rail)" d={`M${x} 158h30v42h-30z`} />
          <rect x={x + 6} y="165" width="6" height="34" fill="#718997" />
          <rect x={x - 5} y="198" width="40" height="6" rx="2" fill="#3a5365" />
        </g>
      ))}
      <path d="M18 158L66 96H916L872 158Z" fill="#425e70" />
      <path d="M64 96V86H922V96Z" fill="url(#rail)" />
      {Array.from({ length: 44 }, (_, i) => (
        <g key={i} transform={`translate(${66 + i * 19.5} 96) skewX(-34)`}>
          <rect width="18" height="63" rx="4" fill="url(#roll)" />
          <path
            d="M3 2V61"
            stroke="white"
            strokeWidth="3"
            opacity=".45"
            className="reflection"
          />
        </g>
      ))}
      <rect
        x="16"
        y="155"
        width="868"
        height="28"
        rx="5"
        fill="url(#steel)"
        stroke="#688294"
      />
      <rect x="23" y="164" width="853" height="12" rx="5" fill="#486175" />
      {Array.from({ length: 44 }, (_, i) => (
        <g key={i} transform={`translate(${33 + i * 19.35} 170)`}>
          <circle r="6.5" fill="url(#steel)" />
          <path
            className="spindle"
            d="M-3 0H3"
            stroke="#5a7688"
            strokeWidth="2"
          />
        </g>
      ))}
      {[30, 770].map((x) => (
        <rect key={x} x={x} y="180" width="95" height="6" fill="url(#hazard)" />
      ))}
      <path
        d="M239 53H811"
        stroke="#adc7cf"
        strokeWidth="2"
        strokeDasharray="5 5"
      />
      <path
        d={`M238 53H${Math.max(238, pos[active] || 0)}`}
        stroke="#009380"
        strokeWidth="3"
        strokeDasharray="7 5"
        className="wire"
      />
      {pos.slice(2, 7).map((x, i) => (
        <g transform={`translate(${x},53)`} key={x}>
          <path
            d="M0 16V44"
            stroke={active === i + 2 ? "#008c7c" : "#8ea7b4"}
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <rect
            x="-23"
            y="-16"
            width="46"
            height="34"
            rx="7"
            fill={active === i + 2 ? "url(#green)" : "url(#case)"}
          />
          <path
            d={
              [
                "M-11 -5H6L2 -10M11 5H-6L-2 10",
                "M-9 -9H9V9H-9ZM-5 -5H5V5H-5ZM-13 0H-9M9 0H13",
                "M0 -10L10 0L0 10L-10 0Z",
                "M-10 -5L0 -10L10 -5L0 0ZM-10 1L0 6L10 1M-10 6L0 11L10 6",
                "M-10 0L-2 8L10 -8",
              ][i]
            }
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle
            cx="17"
            cy="-10"
            r="2"
            fill={active >= i + 2 ? "#57ffca" : "#93aab9"}
          />
        </g>
      ))}
      <path
        d="M132 96V42L148 33H241V47H151V96Z"
        fill="url(#rail)"
        stroke="#698495"
      />
      <path
        d="M138 87V32Q138 16 162 18H206V39"
        stroke="#304658"
        strokeWidth="5"
        fill="none"
      />
      <path d="M169 32L179 22H230L238 30V65L229 74H169Z" fill="url(#case)" />
      <rect
        x="166"
        y="31"
        width="62"
        height="40"
        rx="5"
        fill="url(#steel)"
        stroke="#395768"
      />
      <rect x="172" y="38" width="48" height="23" rx="3" fill="#12384b" />
      <circle cx="211" cy="45" r="3" fill={live ? "#48fcd8" : "#92b2be"} />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={176 + 6 * i}
          y="42"
          width="3"
          height="14"
          rx="1.5"
          fill="#819daa"
        />
      ))}
      <rect x="181" y="71" width="37" height="17" rx="3" fill="url(#case)" />
      <rect x="178" y="78" width="43" height="4" fill="#537988" />
      <ellipse
        cx="199"
        cy="87"
        rx="17"
        ry="4"
        fill="#102736"
        stroke="#768e9c"
      />
      <ellipse
        cx="199"
        cy="88"
        rx="11"
        ry="2"
        fill={live ? "#5cffe5" : "#92cce2"}
      />
      <g transform="translate(866 63)">
        <rect x="8" width="162" height="130" rx="10" fill="url(#rail)" />
        <rect x="15" y="6" width="148" height="113" rx="5" fill="#e0ebef" />
        {labels.map((s, i) => (
          <g
            key={s}
            transform={`translate(63,${9 + (i * 108) / labels.length})`}
          >
            <rect
              width="96"
              height={108 / labels.length - 2}
              rx="4"
              fill={
                active === 7 && bin === i
                  ? labels.length === 2 && bin
                    ? "#b83239"
                    : "#007b6b"
                  : "#fff"
              }
            />
            <text
              x="48"
              y={54 / labels.length + 3}
              textAnchor="middle"
              fontSize="12"
              fill={active === 7 && bin === i ? "white" : "#244359"}
            >
              {s}
            </text>
          </g>
        ))}
      </g>
      <path
        d={`M852 127L919 ${127 + (active === 7 ? y : 0)}`}
        stroke="#435d6a"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <circle cx="852" cy="127" r="10" fill="url(#steel)" />
      {row && (
        <g
          key={row.id}
          className="piece"
          style={{
            transform: `translate(${pos[step]}px,${126 + (step === 7 ? y : 0)}px)`,
            transitionDuration: duration + "ms",
          }}
        >
          <g transform="skewX(-28) scale(1 .68)">
            <rect
              x="-32"
              y="-30"
              width="64"
              height="76"
              rx="4"
              fill="#324e62"
            />
            <rect
              x="-32"
              y="-38"
              width="64"
              height="76"
              rx="4"
              fill="url(#steel)"
              stroke="#3d5a6a"
            />
            <image
              href={row.quality[displayedLevel(row, step)].img}
              x="-29"
              y="-35"
              width="58"
              height="70"
              preserveAspectRatio="xMidYMid meet"
            />
          </g>
        </g>
      )}
      {live && (
        <>
          <path d="M193 89L145 148H241L205 89Z" fill="#00dfba" opacity=".28" />
          <path
            className="scan"
            d="M157 112H247"
            stroke="#51ffe4"
            strokeWidth="4"
          />
        </>
      )}
      {phases.map((s, i) => (
        <g key={s}>
          <text
            x={pos[i]}
            y={i === 1 ? 219 : 21}
            fontSize="14"
            textAnchor="middle"
            fontWeight="650"
            fill={active === i ? "#007365" : "#41596b"}
          >
            {s}
          </text>
          {i === active && (
            <rect
              x={pos[i] - 31}
              y={i === 1 ? 222 : 25}
              width="62"
              height="3"
              rx="2"
              fill="#009a83"
            />
          )}
        </g>
      ))}
    </svg>
  );
}
