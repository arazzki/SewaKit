import React from "react";

/**
 * High-clarity Warm Frosted Editorial ambient mesh backdrop.
 * Combines a subtle architectural dot-grid with vibrant brand-aligned orbs
 * positioned directly behind the Navbar, Hero, and Catalog card edges so
 * `backdrop-filter: blur()` produces unmistakable optical glass refraction.
 */
export default function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Subtle architectural dot matrix underneath orbs so glass blur visibly distorts geometry */}
      <div
        className="absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "radial-gradient(rgba(20, 20, 19, 0.14) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Orb 1: Vibrant Terracotta Coral intersecting left edge of Hero & Catalog */}
      <div
        className="glass-orb-slow absolute -left-[4%] top-[10%] h-[34rem] w-[34rem] rounded-full blur-[68px] sm:h-[42rem] sm:w-[42rem]"
        style={{
          background:
            "radial-gradient(circle at 46% 46%, rgba(210, 62, 43, 0.56) 0%, rgba(234, 122, 60, 0.30) 46%, transparent 72%)",
        }}
      />

      {/* Orb 2: Rich Forest Emerald directly behind top-right Navbar & Spotlight Card */}
      <div
        className="glass-orb-slow-reverse absolute -right-[2%] -top-[6%] h-[34rem] w-[34rem] rounded-full blur-[74px] sm:h-[44rem] sm:w-[44rem]"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(22, 98, 72, 0.50) 0%, rgba(56, 152, 118, 0.28) 48%, transparent 74%)",
        }}
      />

      {/* Orb 3: Warm Golden Champagne & Amber behind COD Card & middle sections */}
      <div
        className="glass-orb-slow absolute right-[14%] top-[44%] h-[32rem] w-[32rem] rounded-full blur-[78px] sm:h-[40rem] sm:w-[40rem]"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(234, 166, 56, 0.48) 0%, rgba(214, 92, 58, 0.22) 50%, transparent 75%)",
        }}
      />

      {/* Orb 4: Cool Slate-Mist counterweight in lower-left for rich refraction while scrolling */}
      <div
        className="glass-orb-slow-reverse absolute -bottom-[10%] left-[16%] h-[30rem] w-[36rem] rounded-full blur-[84px] sm:h-[36rem] sm:w-[46rem]"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(92, 128, 178, 0.38) 0%, rgba(164, 190, 224, 0.20) 52%, transparent 76%)",
        }}
      />
    </div>
  );
}
