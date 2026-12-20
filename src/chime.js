const SR = 24000;

function addModes(buf, tSec, modes, opts = {}) {
  const { atk = 0.0005, bend = 0, bendTau = 0.008, rise = 0, loop = false } = opts;
  const len = buf.length;
  const s0 = Math.round(tSec * SR);
  const atkMul = atk > 0 ? Math.exp(-1 / (atk * SR)) : 0;
  const bendMul = bend !== 0 ? Math.exp(-1 / (bendTau * SR)) : 0;

  for (let m = 0; m < modes.length; m++) {
    const [fc, tau, amp, ph0 = 0] = modes[m];
    const n = Math.max(16, Math.ceil(tau * 6.5 * SR));
    const decMul = Math.exp(-1 / (tau * SR));
    const w0 = (2 * Math.PI * fc) / SR;
    let ph = ph0, ea = atk > 0 ? 1 : 0, ed = 1, eb = 1;
    for (let k = 0; k < n; k++) {
      let idx = s0 + k;
      if (loop) {
        idx = ((idx % len) + len) % len;
      } else {
        if (idx < 0) continue;
        if (idx >= len) break;
      }
      buf[idx] += amp * (1 - ea) * ed * Math.sin(ph);
      ph += w0 * (1 + bend * eb + rise * (k / n));
      ea *= atkMul;
      ed *= decMul;
      eb *= bendMul;
    }
  }
}

function finalize(buf, targetPeak, loop = false, drive = 1.15) {
  const n = buf.length;
  let rawPeak = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(buf[i]);
    if (a > rawPeak) rawPeak = a;
  }
  if (rawPeak > 1e-9 && drive > 0) {
    const invNorm = 1 / Math.tanh(drive);
    const s = drive / rawPeak;
    for (let i = 0; i < n; i++) buf[i] = Math.tanh(buf[i] * s) * invNorm;
  }

  if (!loop) {
    const r = Math.exp((-2 * Math.PI * 22) / SR);
    let px = 0, py = 0;
    for (let i = 0; i < n; i++) {
      const x = buf[i];
      py = x - px + r * py;
      px = x;
      buf[i] = py;
    }
    const fi = Math.min(24, n >> 3);
    const fo = Math.min(480, n >> 2);
    for (let i = 0; i < fi; i++) buf[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fi);
    for (let i = 0; i < fo; i++) buf[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fo);

    // Zero-mean adjustment windowed away from endpoints so y[0] = y[n-1] = 0.
    const edge = 24;
    let sum = 0, sumW = 0;
    for (let i = 0; i < n; i++) {
      sum += buf[i];
      sumW += i < edge ? i / edge : i > n - 1 - edge ? (n - 1 - i) / edge : 1;
    }
    const corr = sum / sumW;
    for (let i = 0; i < n; i++) {
      const w = i < edge ? i / edge : i > n - 1 - edge ? (n - 1 - i) / edge : 1;
      buf[i] -= corr * w;
    }
  } else {
    // Periodic 1-pole DC blocker warmed up for 1.0 s around the loop boundary.
    const r = Math.exp((-2 * Math.PI * 18) / SR);
    const warm = Math.min(n, SR);
    let px = buf[n - warm], py = 0;
    for (let k = 1; k < warm; k++) {
      const x = buf[n - warm + k];
      py = x - px + r * py;
      px = x;
    }
    const tmp = new Float64Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const x = buf[i];
      py = x - px + r * py;
      px = x;
      tmp[i] = py;
      sum += py;
    }
    const mean = sum / n;
    // Rotate, without resampling, to a quiet point on the periodic waveform.
    let start = 0;
    for (let j = 1; j < 512; j++) {
      if (Math.abs(tmp[j] - tmp[j - 1]) < 0.0004 && Math.abs(tmp[j]) < .025) {
        start = j;
        break;
      }
    }
    for (let i = 0; i < n; i++) buf[i] = tmp[(i + start) % n] - mean;
  }

  let peak = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  if (peak > 1e-9) {
    const g = targetPeak / peak;
    for (let i = 0; i < n; i++) buf[i] *= g;
  }
  return buf;
}

export function phoneChime() {
  const buf = new Float32Array(SR * 0.5);
  addModes(buf, 0.01, [[659.25, 0.054, 0.64], [1318.5, 0.034, 0.1]], { atk: 0.006 });
  addModes(buf, 0.128, [[880, 0.08, 0.72], [1760, 0.05, 0.13]], { atk: 0.007 });
  return finalize(buf, 0.61, false, 0.45);
}
