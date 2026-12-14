/**
 * One-Euro Filter (Casiez et al., CHI 2012) for 60fps AR Pose Tracking.
 * - Eliminates micro-jitter when the head is still (low velocity -> low cutoff).
 * - Eliminates lag when the head moves quickly (high velocity -> high cutoff).
 */

function smoothingFactor(te, cutoff) {
  const r = 2 * Math.PI * cutoff * te;
  return r / (r + 1);
}

function exponentialSmoothing(a, x, prevX) {
  return a * x + (1 - a) * prevX;
}

export class OneEuroFilter {
  constructor(minCutoff = 1.5, beta = 0.08, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
  }

  reset(value = null) {
    this.xPrev = value;
    this.dxPrev = 0;
  }

  filter(x, dt) {
    const te = Math.max(dt, 1 / 240);
    if (this.xPrev === null) {
      this.xPrev = x;
      this.dxPrev = 0;
      return x;
    }

    const aD = smoothingFactor(te, this.dCutoff);
    const dx = (x - this.xPrev) / te;
    const dxHat = exponentialSmoothing(aD, dx, this.dxPrev);

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = Math.min(0.95, smoothingFactor(te, cutoff));
    const xHat = exponentialSmoothing(a, x, this.xPrev);

    this.xPrev = xHat;
    this.dxPrev = dxHat;
    return xHat;
  }
}

/**
 * Adaptive One-Euro style filter for THREE.Quaternion using angular velocity.
 */
export class OneEuroQuaternionFilter {
  constructor(minCutoff = 1.5, beta = 0.14) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.qPrev = null;
  }

  reset(quat = null) {
    this.qPrev = quat ? quat.clone() : null;
  }

  filter(qTarget, dt, out) {
    const te = Math.max(dt, 1 / 240);
    if (!this.qPrev) {
      this.qPrev = qTarget.clone();
      out.copy(qTarget);
      return out;
    }

    // Ensure shortest-path slerp
    if (this.qPrev.dot(qTarget) < 0) {
      this.qPrev.set(-this.qPrev.x, -this.qPrev.y, -this.qPrev.z, -this.qPrev.w);
    }

    const angle = this.qPrev.angleTo(qTarget);
    const angularVel = angle / te;
    const cutoff = this.minCutoff + this.beta * angularVel;
    const alpha = Math.min(0.95, smoothingFactor(te, cutoff));

    this.qPrev.slerp(qTarget, alpha);
    out.copy(this.qPrev);
    return out;
  }
}
