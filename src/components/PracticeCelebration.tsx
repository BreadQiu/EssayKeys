import { useEffect, useRef } from "react";
import { cheerSource, usePracticeAudio } from "../lib/practiceAudio";

const colors = ["#df4829", "#eaa800", "#db458c", "#5d5ad2", "#20a487", "#1784c8"];

export function PracticeCelebration({ soundEnabled }: { soundEnabled: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  usePracticeAudio(soundEnabled ? cheerSource : null);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || typeof CanvasRenderingContext2D === "undefined") return;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sparks = Array.from({ length: 180 }, (_, index) => {
      const angle = (index / 180) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      return { angle, reach: 0.18 + Math.random() * 0.94, color: colors[index % colors.length] };
    });
    const duration = 2350;
    const began = performance.now();
    let frame: number;

    function draw(now: number) {
      const bounds = surface!.getBoundingClientRect();
      const width = bounds.width;
      const height = bounds.height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (surface!.width !== pixelWidth || surface!.height !== pixelHeight) {
        surface!.width = pixelWidth;
        surface!.height = pixelHeight;
      }
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, width, height);
      const progress = Math.min(1, (now - began) / duration);
      if (progress === 1) return;
      const spread = reduced ? 0.83 : 1 - Math.pow(1 - progress, 3);
      const centerX = width * 0.5;
      const centerY = height * 0.43;
      ctx!.globalAlpha = reduced ? 0.42 : Math.min(0.78, (1 - progress) * 1.25);
      for (const spark of sparks) {
        const vx = Math.cos(spark.angle) * spark.reach * width * 0.58;
        const vy = Math.sin(spark.angle) * spark.reach * height * 0.6;
        const x = centerX + vx * spread;
        const y = centerY + vy * spread + (reduced ? 0 : progress * progress * 95);
        ctx!.strokeStyle = spark.color;
        ctx!.lineWidth = 1.5 + spark.reach * 2;
        ctx!.beginPath();
        ctx!.moveTo(x - vx * 0.05, y - vy * 0.05);
        ctx!.lineTo(x, y);
        ctx!.stroke();
      }
      frame = requestAnimationFrame(draw);
    }

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas className="completion-fireworks" aria-hidden="true" ref={canvas} />;
}
