"use client";
import { useEffect, useRef } from "react";

// Draw a low-resolution alpine nightscape on an integer grid for crisp pixel edges.
export default function Scenery() {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current.getContext("2d"),
      w = 420,
      h = 116;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#282442");
    sky.addColorStop(0.62, "#73658f");
    sky.addColorStop(1, "#c39288");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    let random = 17;
    function rand() {
      random = (random * 16807) % 2147483647;
      return random / 2147483647;
    }
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(rand() * w),
        y = Math.floor(rand() * 72);
      ctx.fillStyle = i % 3 ? "#ae9db6" : "#fff2dc";
      ctx.fillRect(x, y, 1, 1);
      if (i % 13 === 0) {
        ctx.fillRect(x - 1, y, 3, 1);
        ctx.fillRect(x, y - 1, 1, 3);
      }
    }
    for (let y = -12; y <= 12; y++)
      for (let x = -12; x <= 12; x++) {
        if (x * x + y * y <= 144 && (x - 5) ** 2 + (y + 5) ** 2 > 107) {
          ctx.fillStyle = "#ffe6ad";
          ctx.fillRect(328 + x, 24 + y, 1, 1);
        }
      }
    function ridge(points, color) {
      ctx.fillStyle = color;
      for (let i = 1; i < points.length; i++) {
        const [x1, y1] = points[i - 1],
          [x2, y2] = points[i];
        for (let x = x1; x < x2; x++) {
          const y = Math.round(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1));
          ctx.fillRect(x, y, 1, h - y);
        }
      }
    }
    ridge(
      [
        [0, 85],
        [42, 68],
        [62, 75],
        [109, 51],
        [132, 66],
        [183, 43],
        [210, 61],
        [246, 38],
        [262, 49],
        [291, 27],
        [320, 55],
        [348, 42],
        [371, 57],
        [403, 37],
        [420, 47],
      ],
      "#736486",
    );
    ridge(
      [
        [0, 91],
        [78, 66],
        [110, 77],
        [152, 60],
        [193, 76],
        [232, 54],
        [258, 68],
        [287, 53],
        [319, 69],
        [362, 50],
        [390, 68],
        [420, 58],
      ],
      "#584f74",
    );
    ridge(
      [
        [0, 100],
        [72, 82],
        [119, 88],
        [184, 72],
        [225, 85],
        [272, 76],
        [312, 85],
        [359, 71],
        [420, 78],
      ],
      "#3e3c58",
    );
    for (let layer = 0; layer < 2; layer++) {
      const ground = layer ? 108 : 91;
      ctx.fillStyle = layer ? "#202434" : "#333346";
      for (let x = 0; x < w; x += 1 + Math.floor(rand() * 5)) {
        const base = ground + Math.round(Math.sin(x / 28) * 5);
        const size = 5 + Math.floor(rand() * (layer ? 24 : 13));
        ctx.fillRect(x, base, 5, h - base);
        for (let k = 0; k < 3; k++) {
          const top = base - size + Math.floor(k * size * 0.21);
          const len = Math.ceil(size * 0.57);
          for (let j = 0; j < len; j++) {
            const r = Math.floor(j * 0.32);
            ctx.fillRect(x - r, top + j, 2 * r + 1, 1);
          }
        }
      }
    }
  }, []);
  return (
    <canvas
      className="scenery"
      aria-hidden="true"
      ref={ref}
      width="420"
      height="116"
    />
  );
}
