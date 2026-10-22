export function InkDefs() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
    >
      <defs>
        <filter id="egg-wobble" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.035"
            numOctaves="2"
            seed="4"
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="3.2"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        <pattern
          id="egg-halftone"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(28)"
        >
          <circle cx="3" cy="3" r="1.15" fill="#1f1722" />
        </pattern>
        <linearGradient id="egg-shade-grad" x1="0.15" y1="0.1" x2="0.95" y2="0.95">
          <stop offset="0.45" stopColor="#000" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <mask id="egg-shade" maskContentUnits="objectBoundingBox">
          <rect width="1" height="1" fill="url(#egg-shade-grad)" />
        </mask>
      </defs>
    </svg>
  );
}
