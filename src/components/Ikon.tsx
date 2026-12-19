import type { SVGProps } from "react";

const dasar = (className: string | undefined, def: string): SVGProps<SVGSVGElement> => ({
  viewBox: "0 0 24 24",
  className: className ?? def,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
});

type Props = { className?: string };

export const IkonLokasi = ({ className }: Props) => (
  <svg {...dasar(className, "h-5 w-5")}>
    <circle cx="12" cy="12" r="7" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </svg>
);

export const IkonTambah = ({ className }: Props) => (
  <svg {...dasar(className, "h-5 w-5")}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IkonKabin = ({ className }: Props) => (
  <svg {...dasar(className, "h-5 w-5")}>
    <path d="M3 8h18M10 8l-4 13M14 8l4 13M8 14h8M7 18h10" />
  </svg>
);

export const IkonKurang = ({ className }: Props) => (
  <svg {...dasar(className, "h-5 w-5")}>
    <path d="M5 12h14" />
  </svg>
);
