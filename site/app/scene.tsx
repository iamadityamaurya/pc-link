/** One view seen through two screens. The boat sails out of the laptop and into the phone. */
const pines = (list: number[][], y: number) => list.map(([x, h]) => <path key={x} d={`M${x} ${y}l${h * 0.24} ${-h * 0.42}h${-h * 0.1}l${h * 0.2} ${-h * 0.32}h${-h * 0.08}l${h * 0.14} ${-h * 0.26}l${h * 0.14} ${h * 0.26}h${-h * 0.08}l${h * 0.2} ${h * 0.32}h${-h * 0.1}l${h * 0.24} ${h * 0.42}z`} />);
export function Scene() {
  return (
    <svg className="scene" viewBox="0 0 1240 640" role="img" aria-label="A laptop and a phone show two parts of the same seaside view, joined by a cord. A boat sails from one to the other.">
      <defs>
        <clipPath id="both"><rect x="74" y="44" width="736" height="462" rx="10" /><rect x="932" y="86" width="232" height="490" rx="34" /></clipPath>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#5db4ff" /><stop offset=".62" stopColor="#d9f0ff" /></linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2f7be6" /><stop offset="1" stopColor="#1746ad" /></linearGradient>
        <linearGradient id="deck" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#efe9e4" /><stop offset="1" stopColor="#bdb3ab" /></linearGradient>
      </defs>
      <ellipse cx="442" cy="566" rx="430" ry="16" fill="#c93b06" opacity=".55" /><ellipse cx="1050" cy="604" rx="140" ry="12" fill="#c93b06" opacity=".55" />
      <path className="wire" d="M826 520 C 880 520, 866 622, 930 622 S 1048 640, 1048 590" />
      <path className="pulse" d="M826 520 C 880 520, 866 622, 930 622 S 1048 640, 1048 590" />
      <rect x="54" y="24" width="776" height="502" rx="24" fill="#17110e" /><rect x="920" y="74" width="256" height="514" rx="46" fill="#17110e" /><path d="M1176 180v52M1176 256v84" stroke="#17110e" strokeWidth="7" strokeLinecap="round" />
      <g clipPath="url(#both)">
        <rect width="1240" height="640" fill="url(#sky)" />
        <circle cx="596" cy="196" r="104" fill="#fff" opacity=".28" /><circle cx="596" cy="196" r="66" fill="#fffbe8" />
        <g fill="#fff"><path d="M150 176h196a26 26 0 0 0-10-50 46 46 0 0 0-84-22 34 34 0 0 0-58 22 25 25 0 0 0-44 50z" /><path d="M948 214h170a22 22 0 0 0-8-43 40 40 0 0 0-74-18 30 30 0 0 0-50 20 21 21 0 0 0-38 41z" /><path opacity=".7" d="M676 118h104a14 14 0 0 0-6-27 26 26 0 0 0-48-10 19 19 0 0 0-32 12 13 13 0 0 0-18 25z" /></g>
        <path d="M0 384 160 262l92 66 118-114 150 124 96-58 160 104z" fill="#9cc4f5" /><path d="m370 214-42 41 30 6 18-12 22 14 24-7zM160 262l-32 25 26 2 16-8 24 6z" fill="#fff" />
        <path d="M640 384c90-10 170-96 266-96s110 44 184 40 90-30 150-34v90z" fill="#7fb0ef" />
        <rect y="380" width="1240" height="260" fill="url(#sea)" />
        <g stroke="#bfe0ff" strokeWidth="5" strokeLinecap="round" opacity=".6"><path d="M548 402h96M572 420h50M528 440h134M560 462h66M118 410h58M704 418h44M954 416h70M1078 440h54M970 470h40" /></g>
        <g className="boat"><path d="M-46 0h100c-6 22-20 30-34 30h-38c-16 0-24-12-28-30z" fill="#fff" /><path d="M-46 0h100l-3 9h-94z" fill="#ff5a1f" /><path d="M2-104V0" stroke="#17110e" strokeWidth="5" /><path d="M8-104c44 26 52 66 46 94H8z" fill="#ff5a1f" /><path d="M-4-88c-28 24-38 54-38 78h38z" fill="#ffd9c7" /></g>
        <path d="M0 452c90-26 176 6 236 42s120 40 180 60 40 86 40 86H0z" fill="#17356f" /><path d="M0 500c70-14 140 6 200 44s70 96 70 96H0z" fill="#0e2350" />
        <g fill="#0e2350">{pines([[104, 150], [150, 108], [212, 78]], 520)}</g>
        <path d="M1240 470c-60-14-120 8-160 44s-70 40-110 46-40 80-40 80h310z" fill="#17356f" />
        <path d="m1106 500 7-120h30l7 120z" fill="#fff" /><path d="m1110.500 424 1.500-24h32l1.500 24zM1107.500 472l1.500-24h38l1.500 24z" fill="#ff5a1f" /><rect x="1111" y="356" width="34" height="24" rx="3" fill="#fff3b8" /><path d="M1105 356h46l-23-20z" fill="#17110e" /><rect x="1104" y="379" width="48" height="6" fill="#17110e" />
        <g fill="#0e2350">{pines([[958, 96]], 600)}<path d="M932 580c60-22 140-18 240 4v60H932z" /></g>
      </g>
      <rect x="1012" y="98" width="72" height="20" rx="10" fill="#17110e" />
      <path d="M8 526h868l-18 22a22 22 0 0 1-17 8H43a22 22 0 0 1-17-8z" fill="url(#deck)" /><path d="M8 526h868l-4 6H12z" fill="#fff" /><path d="M372 526h140c-2 9-8 12-16 12H388c-8 0-14-3-16-12z" fill="#bdb3ab" />
    </svg>
  );
}
