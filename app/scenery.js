"use client";
import { useLayoutEffect, useRef } from "react";

const w = 420;
const h = 116;

// Draw on an integer grid for crisp pixel edges at any banner width.
function ridge(ctx, points, color) {
  ctx.fillStyle = color;
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];
    for (let x = x1; x < x2; x++) {
      const y = Math.round(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1));
      ctx.fillRect(x, y, 1, h - y);
    }
  }
}

function moonlitForest(ctx) {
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
  ridge(
    ctx,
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
    ctx,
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
    ctx,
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
}

function paintSky(ctx, colors) {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  colors.forEach((color, i) =>
    gradient.addColorStop(i / (colors.length - 1), color),
  );
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

function sunDisk(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  for (let dy = -radius; dy <= radius; dy++) {
    const half = Math.floor(Math.sqrt(radius * radius - dy * dy));
    ctx.fillRect(x - half, y + dy, 2 * half + 1, 1);
  }
}

function sunriseCanyon(ctx) {
  paintSky(ctx, ["#5c364e", "#b26768", "#eea472", "#f4c78c"]);
  sunDisk(ctx, 325, 55, 20, "#ffe3a0");
  ridge(
    ctx,
    [
      [0, 81],
      [36, 66],
      [62, 67],
      [78, 58],
      [111, 58],
      [127, 70],
      [179, 77],
      [218, 55],
      [252, 55],
      [264, 64],
      [285, 64],
      [299, 76],
      [337, 79],
      [355, 65],
      [376, 65],
      [388, 61],
      [412, 61],
      [420, 67],
    ],
    "#b86565",
  );
  ridge(
    ctx,
    [
      [0, 94],
      [56, 84],
      [79, 80],
      [92, 68],
      [129, 68],
      [143, 85],
      [174, 84],
      [193, 96],
      [225, 98],
      [246, 89],
      [262, 73],
      [281, 73],
      [294, 93],
      [326, 96],
      [353, 82],
      [370, 82],
      [382, 69],
      [420, 69],
    ],
    "#8d474f",
  );
  ctx.fillStyle = "#c37565";
  for (const [x, y, length] of [
    [87, 77, 44],
    [78, 84, 65],
    [256, 80, 28],
    [247, 87, 42],
    [379, 75, 41],
    [373, 81, 47],
    [362, 87, 58],
  ]) {
    ctx.fillRect(x, y, length, 1);
  }
  ridge(
    ctx,
    [
      [0, 94],
      [44, 88],
      [100, 94],
      [133, 97],
      [151, 103],
      [202, 108],
      [233, 112],
      [264, 109],
      [298, 103],
      [332, 108],
      [373, 101],
      [420, 98],
    ],
    "#592f42",
  );
  ctx.fillStyle = "#e9aa7d";
  ctx.fillRect(213, 106, 43, 1);
  ctx.fillRect(224, 108, 46, 1);
  ctx.fillRect(226, 110, 17, 1);
}

function auroraLake(ctx) {
  paintSky(ctx, ["#131a39", "#1e465b", "#478087", "#163448"]);
  ctx.fillStyle = "#dce9f2";
  for (let i = 0; i < 44; i++) {
    ctx.fillRect((i * 97 + 23) % w, (i * i * 37 + 19) % 44, 1, 1);
  }
  for (let x = 75; x < w; x++) {
    const y = Math.round(31 + 12 * Math.sin(x / 47) + 6 * Math.sin(x / 24));
    const curtain = ctx.createLinearGradient(0, y - 18, 0, y + 3);
    curtain.addColorStop(0, "transparent");
    curtain.addColorStop(1, "#79ffd588");
    ctx.fillStyle = curtain;
    ctx.fillRect(x, y - 18, 1, 20);
    ctx.fillStyle = "#a2f8d584";
    ctx.fillRect(x, y, 1, 1);
  }
  ridge(
    ctx,
    [
      [0, 71],
      [60, 58],
      [102, 68],
      [141, 48],
      [181, 67],
      [200, 53],
      [234, 66],
      [269, 39],
      [291, 61],
      [324, 49],
      [345, 62],
      [386, 36],
      [420, 59],
    ],
    "#7ca6b8",
  );
  ridge(
    ctx,
    [
      [0, 68],
      [46, 73],
      [91, 68],
      [120, 74],
      [145, 60],
      [181, 74],
      [217, 66],
      [242, 71],
      [273, 49],
      [293, 69],
      [328, 57],
      [349, 72],
      [385, 46],
      [403, 62],
      [420, 62],
    ],
    "#304f66",
  );
  ctx.save();
  ctx.translate(0, 152);
  ctx.scale(1, -1);
  ctx.drawImage(ctx.canvas, 0, 38, w, 38, 0, 38, w, 38);
  ctx.restore();
  ctx.fillStyle = "#122c4a90";
  ctx.fillRect(0, 76, w, 40);
  ctx.fillStyle = "#5b96a7";
  ctx.fillRect(0, 76, w, 1);
  for (let i = 0; i < 38; i++) {
    ctx.fillStyle = i % 3 ? "#274b63" : "#73b3b38a";
    ctx.fillRect(
      (37 * i + 170) % w,
      78 + ((i * 7) % 38),
      5 + ((i * 19) % 32),
      1,
    );
  }
}

function skyCitadel(ctx) {
  paintSky(ctx, ["#252244", "#544a78", "#947aa4", "#e3a3b4"]);
  sunDisk(ctx, 348, 35, 22, "#f9d3bc");
  ridge(
    ctx,
    [
      [0, 77],
      [36, 74],
      [52, 69],
      [83, 70],
      [107, 62],
      [145, 64],
      [162, 69],
      [193, 68],
      [218, 74],
      [249, 66],
      [273, 69],
      [299, 63],
      [330, 66],
      [341, 70],
      [381, 61],
      [411, 64],
      [420, 69],
    ],
    "#b18eae",
  );
  ctx.fillStyle = "#604768";
  for (let x = 245; x < 367; x++) {
    const edge = Math.min(x - 245, 366 - x);
    const depth = Math.min(edge / 2, 23) + Math.sin(x / 9) * 3;
    ctx.fillRect(x, 72, 1, Math.max(2, Math.floor(depth)));
  }
  ctx.fillStyle = "#504160";
  ctx.fillRect(253, 63, 104, 9);
  ctx.fillRect(277, 49, 58, 24);
  for (const [x, top, width] of [
    [262, 46, 15],
    [282, 36, 18],
    [306, 22, 18],
    [331, 40, 17],
    [350, 52, 11],
  ]) {
    ctx.fillStyle = "#665271";
    ctx.fillRect(x, top, width, 73 - top);
    ctx.fillStyle = "#38304d";
    for (let step = 0; step < Math.ceil(width / 2); step++) {
      ctx.fillRect(x + step, top - step - 1, width - step * 2, 1);
    }
    ctx.fillStyle = "#f7ce88";
    ctx.fillRect(x + Math.floor(width / 2), top + 5, 2, 4);
    ctx.fillRect(x + Math.floor(width / 2), top + 14, 2, 3);
  }
  ridge(
    ctx,
    [
      [0, 102],
      [33, 91],
      [87, 93],
      [110, 88],
      [151, 94],
      [184, 101],
      [204, 102],
      [221, 109],
      [258, 111],
      [292, 102],
      [321, 104],
      [349, 97],
      [369, 98],
      [393, 88],
      [420, 90],
    ],
    "#79658f",
  );
  ctx.fillStyle = "#9b82a5";
  for (const [x, y, length] of [
    [96, 93, 49],
    [153, 100, 48],
    [231, 112, 49],
    [307, 106, 44],
    [391, 94, 29],
  ]) {
    ctx.fillRect(x, y, length, 2);
  }
}

const paint = {
  "moonlit-forest": moonlitForest,
  "sunrise-canyon": sunriseCanyon,
  "aurora-lake": auroraLake,
  "sky-citadel": skyCitadel,
};

export default function Scenery({ theme, fadeIn = false }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const ctx = ref.current.getContext("2d");
    if (ctx) paint[theme](ctx);
  }, [theme]);
  return (
    <canvas
      className={fadeIn ? "scenery scenery-fade-in" : "scenery"}
      aria-hidden="true"
      ref={ref}
      width={w}
      height={h}
    />
  );
}
