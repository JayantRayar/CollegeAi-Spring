import React from "react";
import { MapPin, BookOpen, Coffee, Building2, Trees } from "lucide-react";

export default function CampusIllustration() {
  return (
    <div className="campus-art" role="img" aria-label="BMS College of Engineering Campus">
      <img
        src="/images/bmsce_campus.jpg"
        alt="B.M.S. College of Engineering Campus"
        className="campus-art-photo"
      />
      <div className="art-overlay" />
      <div className="art-topline">
        <span className="live-dot" /> BMSCE CAMPUS • BASAVANAGUDI
      </div>
      <div className="campus-pin pin-main">
        <MapPin size={14} fill="currentColor" />
        <span>Academic Block</span>
      </div>
      <div className="campus-pin pin-cafe">
        <Coffee size={14} />
        <span>Canteen</span>
      </div>
      <div className="art-bottom-card">
        <span className="bottom-icon">
          <BookOpen size={17} />
        </span>
        <span>
          <strong>Everything about your college</strong>
          <small>Grounded in official BMSCE documents</small>
        </span>
        <span className="bottom-arrow">↗</span>
      </div>
      <div className="art-stats">
        <Building2 size={14} /> 18+ DEPTS <span>•</span> <Trees size={14} /> 15-ACRE CAMPUS
      </div>
    </div>
  );
}
