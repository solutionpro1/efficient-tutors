import { useEffect, useState } from "react";

const SIZE_CLASSES = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-7 h-7 text-xs",
  md: "w-9 h-9 text-xs",
  lg: "w-12 h-12 text-sm",
  xl: "w-20 h-20 text-xl",
  "2xl": "w-24 h-24 text-2xl",
};

export function getInitials(name, email) {
  const source = String(name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function UserAvatar({
  src,
  name,
  email,
  size = "md",
  ring = false,
  className = "",
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const ringCls = ring ? "ring-2 ring-gold/60 ring-offset-2 ring-offset-white" : "";
  const initials = getInitials(name, email);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || email || "User avatar"}
        onError={() => setFailed(true)}
        className={`${sizeCls} ${ringCls} rounded-full object-cover shrink-0 bg-navy/10 ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={name || email || "User"}
      className={`${sizeCls} ${ringCls} rounded-full bg-navy text-gold font-bold inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {initials}
    </span>
  );
}