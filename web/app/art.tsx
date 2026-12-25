import { motion, useReducedMotion } from "motion/react";
// Adapted from Aceternity UI Hero Highlight
export function Highlight({ children }: { children: React.ReactNode }) {
  return (
    <motion.span
      className="highlight"
      initial={{ backgroundSize: "0% 100%" }}
      animate={{ backgroundSize: "100% 100%" }}
      transition={{ duration: useReducedMotion() ? 0 : 0.55, ease: "easeOut" }}
    >
      {children}
    </motion.span>
  );
}
export function Art({ id, step = 2 }: { id: number; step?: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 300 160"
      stroke="#151515"
      strokeWidth="3.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      <defs>
        <path
          id={"star" + id}
          d="M0 -11 Q1 0 10 0 Q1 1 0 11 Q-1 1 -10 0 Q-1 0 0 -11Z"
          fill="white"
        />
      </defs>
      <use href={"#star" + id} x="55" y="73" />
      <use href={"#star" + id} x="246" y="112" />
      {
        [
          <g key="plant">
            <circle cx="212" cy="42" r="21" fill="#ffda37" />
            <path d="M212 11V5m31 37h7m-16-22 6-6m-50 6-6-6m50 50 6 6" />
            <path fill="#36c76e" d="M147 102Q81 115 77 47Q139 45 147 102Z" />
            <path fill="#27bb88" d="M149 81Q137 21 190 14Q199 69 149 81Z" />
            <path fill="#5ee36c" d="M151 121Q158 68 222 75Q205 131 151 121Z" />
            <path d="M150 139L148 76L173 38M148 104L98 66M151 121L198 90" />
            {step > 0 && (
              <path d="M87 150q23-31 65-18 35-13 64 18Z" fill="#db9364" />
            )}
            {step > 1 && (
              <g fill="white">
                <circle cx="68" cy="31" r="7" />
                <circle cx="104" cy="20" r="4" />
                <circle cx="233" cy="91" r="5" />
              </g>
            )}
          </g>,
          <g key="space" transform="rotate(-21 150 82)">
            <circle cx="150" cy="82" r="57" fill="#ffcf49" />
            <path
              d="M104 50Q150 67 196 50M111 41Q150 55 189 41M104 115Q150 131 196 115"
              stroke="#171717"
            />
            {step > 0 && (
              <path
                fill="#fff"
                d="M94 70C20 76 8 107 150 107S280 76 206 70L207 80C264 94 36 94 93 80Z"
              />
            )}
            {step > 1 && <circle cx="244" cy="52" r="12" fill="#ab97fb" />}
          </g>,
          <g key="water">
            <circle cx="113" cy="66" r="35" fill="#ffda38" />
            <path d="M113 17V7M79 31l-8-8M65 65H54M149 31l8-8" />
            {step > 0 && (
              <path
                fill="white"
                d="M103 108a24 24 0 0 1 2-48q7-29 35-21 55-39 69 22a24 24 0 0 1 0 47Z"
              />
            )}
            {step > 1 &&
              [119, 158, 197].map((x) => (
                <path
                  key={x}
                  transform={"translate(" + x + " 120)"}
                  d="M0 0q-17 25 0 25T0 0Z"
                  fill="#549aff"
                />
              ))}
          </g>,
          <g key="atom" transform="translate(150 82)">
            {[0, 60, 120].slice(0, step + 1).map((v) => (
              <g key={v} transform={"rotate(" + v + ")"}>
                <ellipse rx="78" ry="29" />
                <circle cx="73" cy="10" r="9" fill="#39ddce" />
              </g>
            ))}
            <circle r="19" fill="#ff88ae" />
          </g>,
        ][id]
      }
    </svg>
  );
}
