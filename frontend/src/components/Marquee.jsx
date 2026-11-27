import React from "react";

export default function Marquee() {
  return (
    <div
      className="college-marquee"
      tabIndex={0}
      aria-label="BMS College of Engineering since 1946"
    >
      <span>
        BMS COLLEGE OF ENGINEERING <em>SINCE 1946</em>
      </span>
    </div>
  );
}
