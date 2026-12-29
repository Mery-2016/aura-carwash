import { useId } from "react";

const BODY =
  "M58 212C46 196 46 170 58 150C64 140 82 134 112 129C176 96 276 54 398 48C506 43 590 66 668 113C772 119 868 134 922 162C944 174 954 196 950 218C949 232 938 239 916 240L852 241A77 77 0 0 0 698 241L292 243A77 77 0 0 0 138 241L84 238C68 236 62 226 58 212Z";
const GLASS = "M226 121C292 82 352 65 414 62C500 58 566 78 632 116C560 122 330 128 226 121Z";

function Wheel({ x, id }: { x: number; id: string }) {
  return (
    <g transform={`translate(${x} 236)`}>
      <circle r="65" fill="#0a0c0d" />
      <circle r="63.500" fill="none" stroke="#3a4348" strokeWidth="1.500" />
      <circle r="47" fill="#1b2023" stroke={`url(#${id}rim)`} strokeWidth="4" />
      {[0, 72, 144, 216, 288].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M-9 -8L-15 -43L-5 -45L0 -12Z" fill="#8e9ba1" />
          <path d="M9 -8L15 -43L5 -45L0 -12Z" fill="#59656b" />
        </g>
      ))}
      <circle r="9" fill="#2b3236" stroke="#aebabf" strokeWidth="1.500" />
    </g>
  );
}

/** Гранатовая машина AURA в профиль, нос вправо. dirty — та же машина до мойки. */
export function Car({ dirty = false, className, title }: { dirty?: boolean; className?: string; title?: string }) {
  const id = `c${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 1000 304" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`${id}paint`} x1="0" y1="48" x2="0" y2="243" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#d9405d" />
          <stop offset=".3" stopColor="#a3203a" />
          <stop offset=".52" stopColor="#8a182f" />
          <stop offset=".56" stopColor="#5d0e1f" />
          <stop offset="1" stopColor="#23070d" />
        </linearGradient>
        <linearGradient id={`${id}glass`} x1="0" y1="62" x2="0" y2="124" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#54666f" />
          <stop offset=".35" stopColor="#1b2328" />
          <stop offset="1" stopColor="#0c0f11" />
        </linearGradient>
        <linearGradient id={`${id}shine`} x1="70" y1="0" x2="940" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".2" stopColor="#fff" stopOpacity=".75" />
          <stop offset=".72" stopColor="#fff" stopOpacity=".95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfe8ec" />
          <stop offset="1" stopColor="#465056" />
        </linearGradient>
        <linearGradient id={`${id}mudfade`} x1="0" y1="60" x2="0" y2="243" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity=".3" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <filter id={`${id}soft`} x="-5%" y="-200%" width="110%" height="500%"><feGaussianBlur stdDeviation="3.500" /></filter>
        <filter id={`${id}mud`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".018 .05" numOctaves="5" seed="11" />
          <feColorMatrix values="0 0 0 0 .46  0 0 0 0 .40  0 0 0 0 .32  1.8 1.4 0 0 -.95" />
        </filter>
        <clipPath id={`${id}body`}><path d={BODY} /></clipPath>
        <mask id={`${id}mask`}><rect width="1000" height="304" fill={`url(#${id}mudfade)`} /></mask>
      </defs>

      <path d="M215 232H775V262C640 268 350 268 215 262Z" fill="#070809" />
      <path d={BODY} fill={`url(#${id}paint)`} />
      <g clipPath={`url(#${id}body)`}>
        {!dirty && (
          <>
            <path d="M66 160C300 137 660 139 946 186" fill="none" stroke={`url(#${id}shine)`} strokeWidth="9" filter={`url(#${id}soft)`} />
            <path d="M66 158C300 135 660 137 946 184" fill="none" stroke={`url(#${id}shine)`} strokeWidth="2.200" />
            <path d="M676 119C776 124 866 138 920 166" fill="none" stroke={`url(#${id}shine)`} strokeWidth="5" filter={`url(#${id}soft)`} />
          </>
        )}
        <path d="M296 226C430 214 570 214 694 224" fill="none" stroke="#e0637a" strokeOpacity={dirty ? 0.1 : 0.45} strokeWidth="2" />
      </g>
      <path d="M118 128C180 95 278 54 398 49C506 44 588 67 664 113" fill="none" stroke={`url(#${id}shine)`} strokeWidth="2.500" opacity={dirty ? 0.15 : 1} />

      <path d={GLASS} fill={`url(#${id}glass)`} />
      {!dirty && <path d="M300 100C356 78 400 71 430 70L398 117C360 119 318 120 270 119Z" fill="#cfe3ea" opacity=".13" />}
      <path d="M436 61L424 125" stroke="#0a0c0d" strokeWidth="11" />
      <g fill="none" stroke="#2a070f" strokeWidth="2" opacity=".85">
        <path d="M424 125C414 160 416 200 428 241" />
        <path d="M640 119C664 150 672 190 664 241" />
        <path d="M250 124C250 140 262 152 284 176" />
      </g>
      <path d="M448 151h34M296 148h32" stroke="#f3c9d1" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
      <path d="M604 112C606 100 622 97 634 103L640 117H610Z" fill="#7d162b" />

      <path d="M868 153C900 158 926 170 938 184C912 182 886 172 868 153Z" fill="#10181c" />
      <path d="M876 157C902 162 922 171 934 182" stroke="#f2fbff" strokeWidth="4" strokeLinecap="round" fill="none" opacity={dirty ? 0.35 : 1} />
      <path d="M57 156C76 146 104 142 138 141L136 149C104 150 78 156 55 166Z" fill="#ff4a4a" opacity={dirty ? 0.35 : 0.95} />
      <path d="M884 214C908 214 930 210 948 202L948 222C930 230 908 230 890 228Z" fill="#0a0c0d" />

      <Wheel x={215} id={id} />
      <Wheel x={775} id={id} />

      {dirty && (
        <g mask={`url(#${id}mask)`}>
          <g clipPath={`url(#${id}body)`}>
            <rect width="1000" height="304" fill="#6b5e4c" opacity=".5" />
            <rect width="1000" height="304" filter={`url(#${id}mud)`} />
          </g>
          <circle cx="215" cy="236" r="60" fill="#6b5e4c" opacity=".55" />
          <circle cx="775" cy="236" r="60" fill="#6b5e4c" opacity=".55" />
        </g>
      )}
    </svg>
  );
}

/** Человечек-мойщик: стоит у носа машины и моет капот губкой */
export function WasherFigure() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M1082 262L1090 330L1086 398" stroke="#39444a" strokeWidth="27" />
      <path d="M1100 262L1116 330L1118 398" stroke="#465359" strokeWidth="27" />
      <path d="M1070 402H1090M1104 402H1124" stroke="#0a0c0d" strokeWidth="18" />
      <path d="M1088 172L1092 262" stroke="#5c6b72" strokeWidth="54" />
      <path d="M1066 226H1116" stroke="#e3eef2" strokeWidth="6" strokeLinecap="butt" />
      <path d="M1100 164L1124 212L1100 244" stroke="#465359" strokeWidth="18" />
      <circle cx="1076" cy="116" r="23" fill="#c99470" />
      <path d="M1053 110C1054 90 1070 84 1084 87C1098 90 1102 102 1100 114L1040 112" fill="#e3eef2" stroke="#e3eef2" strokeWidth="4" />
      <g className="scrub" style={{ "--ox": "1080px", "--oy": "166px" } as React.CSSProperties}>
        <path d="M1080 166L1030 200L978 206" stroke="#6d7e86" strokeWidth="18" />
        <circle cx="972" cy="207" r="9" fill="#c99470" />
        <rect x="942" y="192" width="22" height="36" rx="5" fill="#e5b062" />
      </g>
    </g>
  );
}

export function Foam() {
  return (
    <g fill="#eef7fa">
      {[[930, 208, 9], [905, 226, 6], [948, 232, 7], [876, 212, 5], [918, 246, 4], [890, 236, 8], [856, 230, 5]].map(([x, y, r], i) => (
        <circle key={i} className="foam" cx={x} cy={y} r={r} style={{ "--d": `${i * -290}ms` } as React.CSSProperties} />
      ))}
    </g>
  );
}
