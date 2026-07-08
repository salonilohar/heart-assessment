/**
 * timer.js
 * -----------------------------------------------------------------------
 * A simple, dependency-free countdown timer for the assessment.
 * - Starts at config.timerMinutes (see data/scoring-config.json) minutes.
 * - Persists its end-time in sessionStorage so a refresh mid-test doesn't
 *   reset the clock (test-takers can't "buy time" by refreshing).
 * - Calls onTick(remainingSeconds) every second for UI updates.
 * - Calls onExpire() exactly once when time runs out (used to auto-submit).
 *
 * TO CHANGE THE TIME LIMIT: edit "timerMinutes" in data/scoring-config.json.
 * Nothing in this file needs to change.
 * -----------------------------------------------------------------------
 */

class AssessmentTimer {
  /**
   * @param {number} minutes - total time allowed
   * @param {Function} onTick - called every second with remaining seconds
   * @param {Function} onExpire - called once when the timer hits zero
   * @param {string} storageKey - sessionStorage key to persist end-time
   */
  constructor(minutes, onTick, onExpire, storageKey = 'heart_assessment_end_time') {
    this.onTick = onTick;
    this.onExpire = onExpire;
    this.storageKey = storageKey;
    this.intervalId = null;
    this.expired = false;

    const existingEnd = sessionStorage.getItem(this.storageKey);
    if (existingEnd) {
      // Resuming an in-progress attempt (e.g. after accidental refresh)
      this.endTime = Number(existingEnd);
    } else {
      this.endTime = Date.now() + minutes * 60 * 1000;
      sessionStorage.setItem(this.storageKey, String(this.endTime));
    }
  }

  start() {
    this._tick(); // fire immediately so UI shows correct time with no delay
    this.intervalId = setInterval(() => this._tick(), 1000);
  }

  _tick() {
    const remainingMs = this.endTime - Date.now();
    const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));

    if (this.onTick) this.onTick(remainingSeconds);

    if (remainingSeconds <= 0 && !this.expired) {
      this.expired = true;
      this.stop();
      if (this.onExpire) this.onExpire();
    }
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /** Call this once the test is submitted (normally or via expiry) to clear state. */
  clear() {
    this.stop();
    sessionStorage.removeItem(this.storageKey);
  }

  /** Format seconds as MM:SS for display. */
  static formatTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
