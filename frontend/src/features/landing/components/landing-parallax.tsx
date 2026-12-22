'use client';

import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';

export function LandingParallax() {
  const reduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const ySlow = useTransform(scrollY, [0, 2400], [0, 160]);
  const yMid = useTransform(scrollY, [0, 2400], [0, -110]);
  const yFast = useTransform(scrollY, [0, 2400], [0, 220]);
  const yLedger = useTransform(scrollY, [0, 2400], [0, -70]);

  if (reduceMotion) {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <ParallaxMotifs />
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <motion.div className="absolute top-24 -left-10 h-40 w-40 rounded-2xl border border-white/[0.05] bg-[#181B20]" style={{ y: ySlow }} />
      <motion.div
        className="absolute top-[28rem] right-[-2rem] h-56 w-36 rounded-xl border border-[#14B8A6]/25 bg-[#132B2B]"
        style={{ y: yMid }}
      />
      <motion.div
        className="absolute top-[52rem] left-[8%] h-px w-48 bg-white/[0.06]"
        style={{ y: yLedger }}
      />
      <motion.div
        className="absolute top-[54rem] left-[8%] h-px w-32 bg-[#14B8A6]/20"
        style={{ y: yLedger }}
      />
      <motion.div
        className="absolute top-[78rem] right-[12%] h-28 w-28 rotate-6 rounded-lg border border-white/[0.06] bg-[#1D2128]"
        style={{ y: yFast }}
      />
      <motion.div
        className="absolute top-[108rem] left-[18%] h-24 w-44 rounded-xl border border-white/[0.05]"
        style={{ y: yMid }}
      />
      <motion.div
        className="absolute top-[132rem] right-[6%] h-36 w-20 rounded-lg border border-[#14B8A6]/20 bg-[#132B2B]"
        style={{ y: ySlow }}
      />
      <motion.div
        className="absolute top-[158rem] left-[4%] h-px w-56 bg-white/[0.05]"
        style={{ y: yLedger }}
      />
      <motion.div
        className="absolute top-[186rem] right-[16%] h-20 w-20 rounded-md border border-white/[0.07] bg-[#181B20]"
        style={{ y: yFast }}
      />
    </div>
  );
}

function ParallaxMotifs() {
  return (
    <>
      <div className="absolute top-24 -left-10 h-40 w-40 rounded-2xl border border-white/[0.05] bg-[#181B20]" />
      <div className="absolute top-[28rem] right-[-2rem] h-56 w-36 rounded-xl border border-[#14B8A6]/25 bg-[#132B2B]" />
      <div className="absolute top-[52rem] left-[8%] h-px w-48 bg-white/[0.06]" />
      <div className="absolute top-[78rem] right-[12%] h-28 w-28 rotate-6 rounded-lg border border-white/[0.06] bg-[#1D2128]" />
      <div className="absolute top-[108rem] left-[18%] h-24 w-44 rounded-xl border border-white/[0.05]" />
      <div className="absolute top-[132rem] right-[6%] h-36 w-20 rounded-lg border border-[#14B8A6]/20 bg-[#132B2B]" />
    </>
  );
}
