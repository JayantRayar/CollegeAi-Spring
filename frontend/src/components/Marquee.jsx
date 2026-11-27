import React from "react";

export default function Marquee() {
  return (
    <div
      className="college-marquee"
      tabIndex={0}
      aria-label="BMS College of Engineering since 1946"
    >
      <span>
        <img
          src="/bmsce_logo.jpg"
          alt=""
          className="marquee-logo"
          aria-hidden="true"
        />
        BMS COLLEGE OF ENGINEERING <em>SINCE 1946</em>
      </span>
    </div>
  );
}
