import React, { useState } from "react";
import { Dadi } from "./Illustrations";

/**
 * A polaroid of Dadi. Put a real photo at frontend/public/photos/dadi.jpg and it shows up here;
 * until then, the drawn portrait is used.
 */
export const DadiPhoto: React.FC<{ className?: string; caption?: string; rotate?: number }> = ({
  className = "",
  caption = "Dadi's kitchen",
  rotate = -4,
}) => {
  const [hasPhoto, setHasPhoto] = useState(true);
  return (
    <figure
      className={`relative rounded-md bg-white p-3 pb-12 shadow-[0_18px_40px_-12px_rgba(35,25,21,0.35)] ${className}`}
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      <span className="tape -top-3 left-1/2 -translate-x-1/2" aria-hidden />
      <div className="aspect-[4/5] overflow-hidden rounded-sm bg-[#FCE4CF]">
        {hasPhoto ? (
          <img
            src="/photos/dadi.jpg"
            alt="Dadi cooking in her kitchen"
            className="h-full w-full object-cover"
            onError={() => setHasPhoto(false)}
          />
        ) : (
          <Dadi className="h-full w-full" />
        )}
      </div>
      <figcaption className="absolute inset-x-0 bottom-3 text-center truncate px-2 font-[family-name:var(--font-hand)] text-base text-[#4A3830]">
        {caption}
      </figcaption>
    </figure>
  );
};
