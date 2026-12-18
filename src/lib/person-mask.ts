import type { ImageSegmenter } from "@mediapipe/tasks-vision";

let segmenter: Promise<ImageSegmenter> | undefined;

function loadSegmenter() {
  segmenter ??= import("@mediapipe/tasks-vision").then(async ({ FilesetResolver, ImageSegmenter }) => {
    const files = await FilesetResolver.forVisionTasks("/vision");
    return ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/vision/personas.tflite", delegate: "CPU" },
      runningMode: "IMAGE",
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  }).catch((error) => {
    segmenter = undefined;
    throw error;
  });
  return segmenter;
}

function removeSmallIslands(image: ImageData, count: number) {
  const { width, height, data } = image;
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const minimum = Math.max(12, Math.round(count * 0.012));
  for (let start = 0; start < visited.length; start++) {
    if (visited[start] || data[start * 4 + 3] < 32) continue;
    let end = 1;
    let solid = 0;
    queue[0] = start;
    visited[start] = 1;
    for (let cursor = 0; cursor < end; cursor++) {
      const i = queue[cursor];
      if (data[i * 4 + 3] >= 150) solid++;
      const x = i % width;
      const y = Math.floor(i / width);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          const neighbor = ny * width + nx;
          if (visited[neighbor] || data[neighbor * 4 + 3] < 32) continue;
          visited[neighbor] = 1;
          queue[end++] = neighbor;
        }
      }
    }
    if (solid < minimum) {
      for (let i = 0; i < end; i++) data[queue[i] * 4 + 3] = 0;
    }
  }
}


/** Preserves the picture in the draft and returns only the inferred foreground alpha. */
export async function detectPersonMask(picture: HTMLCanvasElement): Promise<string | null> {
  const model = await loadSegmenter();
  return new Promise((resolve, reject) => {
    try {
      model.segment(picture, ({ confidenceMasks }) => {
        const background = confidenceMasks?.[0];
        if (!background) { resolve(null); return; }
        const output = document.createElement("canvas");
        output.width = background.width;
        output.height = background.height;
        const context = output.getContext("2d");
        if (!context) { resolve(null); return; }
        const values = background.getAsFloat32Array();
        const pixels = context.createImageData(output.width, output.height);
        let opaque = 0;
        for (let i = 0; i < values.length; i++) {
          const confidence = 1 - values[i];
          const alpha = Math.round(255 * Math.max(0, Math.min(1, (confidence - 0.23) / 0.61)));
          if (alpha >= 150) opaque++;
          pixels.data[i * 4 + 3] = alpha;
        }
        if (opaque < values.length * 0.015 || opaque > values.length * 0.985) {
          resolve(null);
          return;
        }
        removeSmallIslands(pixels, opaque);
        context.putImageData(pixels, 0, 0);
        resolve(output.toDataURL("image/png"));
      });
    } catch (error) {
      reject(error);
    }
  });
}


