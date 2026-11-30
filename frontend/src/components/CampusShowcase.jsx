import React, { useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";

export default function CampusShowcase({
  className = "",
  videoSrc = "/campus.mp4",
  posterSrc = "/images/bmsce_campus.jpg",
  defaultTag = "Explore BMSCE • Campus Video"
}) {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [hasLoadedVideo, setHasLoadedVideo] = useState(false);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (!hasLoadedVideo) {
      setHasLoadedVideo(true);
      videoRef.current.src = videoSrc;
      videoRef.current.load();
    }
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  return (
    <div
      className={`scene ${className}`}
      aria-label="BMSCE Campus Video Showcase"
    >
      <video
        ref={videoRef}
        poster={posterSrc}
        width={1280}
        height={720}
        muted={isMuted}
        loop
        playsInline
        preload="none"
        loading="lazy"
        aria-label="BMSCE Campus Video"
      />

      <span className="tag">{defaultTag}</span>

      <div
        style={{
          position: "absolute",
          bottom: "20px",
          right: "20px",
          zIndex: 3,
          display: "flex",
          gap: "8px"
        }}
      >
        <button
          type="button"
          className="pause-btn"
          onClick={toggleMute}
          aria-label={isMuted ? "Unmute video" : "Mute video"}
          title={isMuted ? "Unmute audio" : "Mute audio"}
          style={{
            position: "static",
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            background: "rgba(24, 44, 61, 0.75)"
          }}
        >
          {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
          <span>{isMuted ? "Unmute" : "Mute"}</span>
        </button>

        <button
          type="button"
          className="pause-btn"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause video" : "Play video"}
          title={isPlaying ? "Pause" : "Play"}
          style={{
            position: "static",
            display: "inline-flex",
            alignItems: "center",
            gap: "5px"
          }}
        >
          {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          <span>{isPlaying ? "Pause" : "Play"}</span>
        </button>
      </div>
    </div>
  );
}
