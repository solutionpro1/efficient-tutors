import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { SITE } from "../data/siteContent";

export default function BrandLogo({ size = "md", darkBg = false }) {
  const [imgError, setImgError] = useState(false);

  const dims = size === "sm" ? "w-9 h-9" : "w-11 h-11";

  if (!imgError && SITE.logoPath) {
    return (
      <div
        className={`${dims} rounded-xl overflow-hidden flex items-center justify-center shrink-0 shadow-sm ${
          darkBg
            ? "bg-white/95 p-1 border border-gold/30"
            : "bg-white p-1 border border-navy/10"
        }`}
      >
        <img
          src={SITE.logoPath}
          alt={`${SITE.brandName} logo`}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
        darkBg ? "bg-gold text-navy" : "bg-navy text-gold"
      }`}
    >
      <GraduationCap className={size === "sm" ? "w-5 h-5" : "w-6 h-6"} />
    </div>
  );
}