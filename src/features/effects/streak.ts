/**
 * One beam of light: a bright 2 px core, a soft halo about three times as thick,
 * and a tail that fades out behind it. The head is at HEAD_X, pointing right.
 */
export const STREAK_W = 40;
export const STREAK_H = 12;
export const HEAD_X = 36;

export function streak(colour: string, ratio = 2): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = STREAK_W * ratio;
  canvas.height = STREAK_H * ratio;
  const c = canvas.getContext('2d')!;
  c.scale(ratio, ratio);
  c.strokeStyle = colour;
  c.lineCap = 'round';
  const y = STREAK_H / 2;
  const line = (from: number, width: number, alpha: number) => {
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(from, y);
    c.lineTo(HEAD_X, y);
    c.stroke();
  };
  line(8, 8, 0.14);
  line(8, 5, 0.24);
  line(4, 2, 1);
  // Fade everything towards the tail.
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-in';
  const fade = c.createLinearGradient(0, 0, HEAD_X, 0);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.65, 'rgba(0,0,0,0.5)');
  fade.addColorStop(0.85, 'rgba(0,0,0,1)');
  c.fillStyle = fade;
  c.fillRect(0, 0, STREAK_W, STREAK_H);
  return canvas;
}
