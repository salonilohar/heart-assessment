/**
 * test-controller.js
 * -----------------------------------------------------------------------
 * Manages the in-progress state of a test attempt: which question the
 * test-taker is on, what they've answered so far, and progress stats.
 * This file knows nothing about how questions are RENDERED (that's in
 * test.html's inline script) — it only tracks state and exposes it.
 *
 * Answers persist to sessionStorage as the test-taker progresses, so an
 * accidental tab close/refresh does not lose their work mid-test.
 * -----------------------------------------------------------------------
 */

class TestController {
  /**
   * @param {Array} questions - full questions.json array (all 100 items, in order)
   * @param {string} storageKey - sessionStorage key for persisting answers
   */
  constructor(questions, storageKey = 'heart_assessment_answers') {
    this.questions = questions;
    this.storageKey = storageKey;
    this.currentIndex = 0;

    const saved = sessionStorage.getItem(this.storageKey);
    this.answers = saved ? JSON.parse(saved) : {};
  }

  get total() {
    return this.questions.length;
  }

  get currentQuestion() {
    return this.questions[this.currentIndex];
  }

  /** Record an answer for the current (or specified) question. */
  setAnswer(questionId, value) {
    this.answers[questionId] = value;
    this._persist();
  }

  getAnswer(questionId) {
    return this.answers[questionId];
  }

  isAnswered(questionId) {
    const v = this.answers[questionId];
    return v !== undefined && v !== null && v !== '';
  }

  goTo(index) {
    if (index >= 0 && index < this.total) {
      this.currentIndex = index;
      return true;
    }
    return false;
  }

  next() {
    return this.goTo(this.currentIndex + 1);
  }

  previous() {
    return this.goTo(this.currentIndex - 1);
  }

  goToQuestionId(questionId) {
    const idx = this.questions.findIndex(q => q.id === questionId);
    if (idx !== -1) return this.goTo(idx);
    return false;
  }

  /** Count of answered questions so far. */
  get answeredCount() {
    return this.questions.filter(q => this.isAnswered(q.id)).length;
  }

  get progressPercent() {
    return Math.round((this.answeredCount / this.total) * 100);
  }

  /** List of question ids left unanswered (used for a pre-submit warning). */
  get unansweredIds() {
    return this.questions.filter(q => !this.isAnswered(q.id)).map(q => q.id);
  }

  /** Per-section progress, e.g. { H: {answered: 12, total: 20}, ... } */
  sectionProgress() {
    const progress = {};
    this.questions.forEach(q => {
      if (!progress[q.section]) progress[q.section] = { answered: 0, total: 0 };
      progress[q.section].total += 1;
      if (this.isAnswered(q.id)) progress[q.section].answered += 1;
    });
    return progress;
  }

  _persist() {
    sessionStorage.setItem(this.storageKey, JSON.stringify(this.answers));
  }

  /** Call after successful submission to clear saved in-progress state. */
  clear() {
    sessionStorage.removeItem(this.storageKey);
  }
}
