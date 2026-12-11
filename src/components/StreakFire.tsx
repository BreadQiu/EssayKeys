import { useEffect, useRef } from "react";

const width = 260;
const height = 48;

export function StreakFire({ intensity }: { intensity: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const visible = intensity > 0;

  useEffect(() => {
    if (!visible || typeof CanvasRenderingContext2D === "undefined") return;
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const heat = new Float32Array(width * height);
    const image = context.createImageData(width, height);
    const base = (height - 1) * width;
    const fuel = Array.from({ length: 23 }, () => Math.random());
    let frame = 0;
    let previous = 0;
    let time = 0;

    function update() {
      time += 0.09;
      for (let x = 0; x < width; x += 1) {
        const region = x / width * (fuel.length - 1);
        const left = Math.floor(region);
        const localFuel = fuel[left] + (fuel[left + 1] - fuel[left]) * (region - left);
        const wave = Math.sin(x * 0.23 + time) * Math.sin(x * 0.071 - time * 0.8);
        heat[base + x] = Math.min(1, 0.24 + 0.53 * localFuel + 0.29 * wave + Math.random() * 0.42);
      }

      for (let y = 0; y < height - 1; y += 1) {
        const row = y * width;
        const below = row + width;
        const sway = Math.round(Math.sin(time + y * 0.17) * 0.7);
        for (let x = 0; x < width; x += 1) {
          const drift = Math.round(Math.sin(x * 0.061 + y * 0.13 - time) * 0.95);
          const center = Math.max(0, Math.min(width - 1, x + drift + sway));
          const left = Math.max(0, center - 1);
          const right = Math.min(width - 1, center + 1);
          const rising = heat[below + center] * 0.66 + (heat[below + left] + heat[below + right]) * 0.17;
          heat[row + x] = Math.max(0, rising - 0.025 - Math.random() * 0.016);
        }
      }
    }

    function paint() {
      for (let index = 0; index < heat.length; index += 1) {
        const energy = heat[index];
        const offset = index * 4;
        image.data[offset] = Math.min(255, 188 + 152 * energy);
        image.data[offset + 1] = 28 + 226 * energy ** 1.33;
        image.data[offset + 2] = 14 + 175 * energy ** 3;
        image.data[offset + 3] = Math.min(255, energy * 410);
      }
      context!.putImageData(image, 0, 0);
    }

    function animate(now: number) {
      if (now - previous >= 31) {
        previous = now;
        update();
        paint();
      }
      frame = requestAnimationFrame(animate);
    }

    for (let step = 0; step < height; step += 1) update();
    paint();
    if (!reduced) frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [visible]);

  return (
    <canvas
      ref={canvas}
      className="streak-fire"
      width={width}
      height={height}
      aria-hidden="true"
      style={{ opacity: visible ? 0.42 + intensity * 0.48 : 0, scale: `1 ${0.22 + intensity * 0.78}` }}
    />
  );
}
