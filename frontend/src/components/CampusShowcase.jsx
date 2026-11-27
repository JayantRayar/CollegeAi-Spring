import React, { useEffect, useRef, useState } from "react";

const DEFAULT_CAMPUS_VIDEO = "/campus.mp4";

export default function CampusShowcase({
  className = "",
  videoSrc = DEFAULT_CAMPUS_VIDEO,
  defaultTag = "Conceptual campus • 3D animation"
}) {
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const animFrameRef = useRef(null);
  const [usingVideo, setUsingVideo] = useState(false);
  const [tag, setTag] = useState(defaultTag);
  const [paused, setPaused] = useState(() => {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // 1. Try Video Source First
  useEffect(() => {
    let isCancelled = false;
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedData = () => {
      if (isCancelled) return;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      setUsingVideo(true);
      setTag("Explore BMSCE • Campus video");
      if (!pausedRef.current) {
        video.play().catch(() => {
          setPaused(true);
        });
      }
    };

    const handleError = () => {
      if (isCancelled) return;
      setUsingVideo(false);
      setTag(defaultTag);
    };

    video.addEventListener("loadeddata", handleLoadedData, { once: true });
    video.addEventListener("error", handleError, { once: true });

    video.src = videoSrc;
    video.load();

    return () => {
      isCancelled = true;
      video.removeEventListener("loadeddata", handleLoadedData);
      video.removeEventListener("error", handleError);
    };
  }, [videoSrc, defaultTag]);

  // 2. Play / Pause Synchronization
  useEffect(() => {
    if (usingVideo && videoRef.current) {
      if (paused) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch(() => setPaused(true));
      }
    }
  }, [paused, usingVideo]);

  // 3. 3D Isometric Conceptual Canvas Animation Fallback
  useEffect(() => {
    if (usingVideo) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const objects = [];
    function box(x, y, z, w, d, h, col) {
      objects.push({ x, y, z, w, d, h, col });
    }

    // Ground and main pathways
    box(-8, -6, -0.35, 16, 12, 0.35, "#a9c2a5");
    box(-7, -1, 0, 14, 2, 0.04, "#e9e0ce");
    box(-1, -5, 0, 2, 10, 0.05, "#e9e0ce");

    function building(x, y, w, d, h) {
      box(x, y, 0, w, d, h, "#e7d8bc");
      box(x - 0.12, y - 0.12, h, w + 0.24, d + 0.24, 0.22, "#204d46");
      for (let k = 0; k < Math.floor(h / 0.65); k++) {
        for (let j = 0.35; j < w - 0.3; j += 0.7) {
          box(x + j, y - 0.025, 0.35 + k * 0.65, 0.36, 0.04, 0.32, "#476e70");
        }
        for (let j = 0.35; j < d - 0.3; j += 0.7) {
          box(x + w, y + j, 0.35 + k * 0.65, 0.04, 0.36, 0.32, "#476e70");
        }
      }
    }

    // BMSCE Major Academic Blocks
    building(-6, -4, 5, 2.7, 3.2);
    building(2, -4, 4, 3, 2.5);
    building(-6, 2, 4, 2.7, 2.0);
    building(2, 2, 4, 2.7, 1.6);

    // Tree lining along campus boulevard
    for (let x = -7; x <= 7; x += 2) {
      for (let y of [-5.4, 5.3]) {
        box(x, y, 0, 0.13, 0.13, 0.7, "#80674b");
        box(x - 0.36, y - 0.36, 0.55, 0.85, 0.85, 1.1, "#347b69");
      }
    }

    // Central BMSCE Quadrangle Monument
    box(-0.65, -0.65, 0.05, 1.3, 1.3, 0.15, "#c4a16a");
    box(-0.45, -0.45, 0.2, 0.9, 0.9, 0.08, "#80aeb0");

    let campusAngle = 0.65;

    function draw() {
      if (!canvas) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      // Sky gradient
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#dbe8e1");
      g.addColorStop(1, "#f5eee0");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      if (!pausedRef.current) {
        campusAngle += 0.002;
      }

      const s = Math.min(w / 23, h / 15);
      const ca = Math.cos(campusAngle);
      const sa = Math.sin(campusAngle);

      function proj(x, y, z) {
        return [
          w / 2 + (x * ca - y * sa) * s,
          h * 0.54 + (x * sa + y * ca) * s * 0.48 - z * s * 0.86
        ];
      }

      const faces = [];
      for (let o of objects) {
        const { x, y, z, w: a, d: b, h: k, col } = o;
        const v = [
          [x, y, z],
          [x + a, y, z],
          [x + a, y + b, z],
          [x, y + b, z],
          [x, y, z + k],
          [x + a, y, z + k],
          [x + a, y + b, z + k],
          [x, y + b, z + k]
        ];

        const faceConfigs = [
          [[0, 1, 5, 4], 0.83],
          [[1, 2, 6, 5], 0.72],
          [[2, 3, 7, 6], 0.83],
          [[3, 0, 4, 7], 0.72],
          [[4, 5, 6, 7], 1.0]
        ];

        for (let [ids, shade] of faceConfigs) {
          const vs = ids.map((i) => v[i]);
          const depth = vs.reduce((n, p) => n + p[0] * sa + p[1] * ca + p[2] * 0.35, 0) / 4;
          faces.push({ vs, shade, col, depth });
        }
      }

      faces.sort((a, b) => a.depth - b.depth);

      for (let f of faces) {
        ctx.beginPath();
        f.vs.forEach((p, i) => {
          const q = proj(...p);
          if (i === 0) ctx.moveTo(q[0], q[1]);
          else ctx.lineTo(q[0], q[1]);
        });
        ctx.closePath();
        ctx.fillStyle = f.col;
        ctx.fill();

        if (f.shade < 1) {
          ctx.fillStyle = `rgba(20, 40, 35, ${1 - f.shade})`;
          ctx.fill();
        }
      }

      animFrameRef.current = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [usingVideo]);

  const togglePause = () => {
    setPaused((prev) => !prev);
  };

  return (
    <div className={`scene ${className}`}>
      <canvas
        ref={canvasRef}
        hidden={usingVideo}
        aria-label="Animated conceptual three-dimensional campus"
      />
      <video
        ref={videoRef}
        hidden={!usingVideo}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="College campus video"
      />
      <span className="tag">{tag}</span>
      <button
        type="button"
        className="pause-btn"
        onClick={togglePause}
        aria-label={paused ? "Play animation" : "Pause animation"}
      >
        {paused ? (usingVideo ? "Play video" : "Play animation") : (usingVideo ? "Pause video" : "Pause animation")}
      </button>
    </div>
  );
}
