/**
 * scoring-engine.js
 * -----------------------------------------------------------------------
 * PURE scoring logic for the HEART Framework assessment.
 * No DOM access here on purpose — this file can be tested by itself
 * (open it in Node, or paste into a console with sample answers) and
 * reused unchanged if you ever rebuild the front end.
 *
 * WHAT LIVES HERE (do not hardcode numbers elsewhere in the app):
 *   - Converting raw answers -> raw points per item
 *   - Summing raw points per section
 *   - Standardizing each section to a 0-100 scale
 *   - Computing the weighted composite HEART score
 *   - Mapping any 0-100 score to an interpretation band
 *   - Running the validity/consistency pair checks
 *
 * If you (a human, no AI needed) ever want to change HOW scoring works,
 * you likely only need to edit data/scoring-config.json, NOT this file.
 * This file just reads that config and applies the documented formulas.
 * -----------------------------------------------------------------------
 */

const ScoringEngine = (() => {

  /**
   * Compute raw points earned for a single answered item.
   * @param {Object} question - one item object from questions.json
   * @param {string|number} answer - for MCQ: the selected letter ("A"-"D").
   *                                 for Likert: the selected number (1-5).
   * @returns {number} points earned for this item
   */
  function scoreItem(question, answer) {
    if (answer === undefined || answer === null || answer === '') return 0;

    if (question.responseType === 'likert5') {
      const val = Number(answer);
      if (Number.isNaN(val) || val < 1 || val > 5) return 0;
      return val; // Likert items are scored as their raw 1-5 value
    }

    if (question.responseType === 'mcq') {
      const opt = question.options.find(o => o.letter === answer);
      return opt ? opt.points : 0;
    }

    return 0;
  }

  /**
   * Score an entire attempt.
   * @param {Array} questions - full questions.json array
   * @param {Object} answers - map of questionId -> answer, e.g. {"H-01": "B", "E-01": 4}
   * @param {Object} config - scoring-config.json contents
   * @returns {Object} full scoring breakdown
   */
  function scoreAttempt(questions, answers, config) {
    const sectionRaw = { H: 0, E: 0, A: 0, R: 0, T: 0 };
    const perItemResult = {};

    questions.forEach(q => {
      const ans = answers[q.id];
      const pts = scoreItem(q, ans);
      sectionRaw[q.section] += pts;
      perItemResult[q.id] = {
        answer: ans !== undefined ? ans : null,
        points: pts,
        maxPoints: q.maxPoints,
        answered: ans !== undefined && ans !== null && ans !== ''
      };
    });

    const sectionStandardized = {};
    const sectionBand = {};
    let composite = 0;

    Object.keys(sectionRaw).forEach(sec => {
      const maxRaw = config.sections[sec].maxRaw;
      const standardized = (sectionRaw[sec] / maxRaw) * 100;
      sectionStandardized[sec] = round1(standardized);
      sectionBand[sec] = bandFor(standardized, config.interpretationBands);
      composite += standardized * config.sections[sec].weight;
    });

    composite = round1(composite);
    const compositeBand = bandFor(composite, config.interpretationBands);

    const questionsById = {};
    questions.forEach(q => { questionsById[q.id] = q; });

    const validity = runValidityChecks(perItemResult, config, questionsById);
    const completeness = computeCompleteness(perItemResult);

    return {
      perItem: perItemResult,
      sectionRaw,
      sectionStandardized,
      sectionBand,
      composite,
      compositeBand,
      validity,
      completeness
    };
  }

  /** Round to 1 decimal place for clean report display. */
  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  /**
   * Find which interpretation band a 0-100 score falls into.
   * Bands are defined with integer min/max in scoring-config.json (e.g.
   * 0-39, 40-59...), but actual scores are decimals (e.g. 39.6). We treat
   * each band's max as "up to but not including the next band's min",
   * except the very top band, so no decimal score falls into a gap.
   */
  function bandFor(score, bands) {
    const sorted = [...bands].sort((a, b) => a.min - b.min);
    for (let i = 0; i < sorted.length; i++) {
      const band = sorted[i];
      const nextMin = i + 1 < sorted.length ? sorted[i + 1].min : Infinity;
      if (score >= band.min && score < nextMin) return band.label;
    }
    // Edge case: score is exactly the top of the highest band (e.g. 100)
    if (score >= sorted[sorted.length - 1].min) return sorted[sorted.length - 1].label;
    return 'Unclassified';
  }

  /**
   * Convert any item's earned points onto an equivalent 1-5 scale so it can
   * be compared against a genuine Likert answer. Likert items already sit
   * on 1-5 natively. MCQ items (0..maxPoints) are rescaled so that 0 points
   * maps to 1 ("weakest") and maxPoints maps to 5 ("strongest") — matching
   * the direction of the Likert scale where 5 = healthiest/strongest.
   */
  function toFivePointEquivalent(question, itemResult) {
    if (question.responseType === 'likert5') {
      return Number(itemResult.answer);
    }
    // mcq: rescale points (0..maxPoints) onto 1..5
    if (!itemResult.answered || question.maxPoints === 0) return null;
    return 1 + (itemResult.points / question.maxPoints) * 4;
  }

  /**
   * Consistency / validity checks.
   * For each documented pair, both items SHOULD move together in spirit
   * (both reflecting high vs low on the same underlying trait), even if
   * one item is Likert and the other is a scored MCQ. Both sides are first
   * normalized onto an equivalent 1-5 scale, then we flag the pair if the
   * two normalized values diverge by >= flagThreshold.
   */
  function runValidityChecks(perItemResult, config, questionsById) {
    const pairs = config._validityPairs || [];
    const threshold = config.validity.flagThreshold;
    const results = pairs.map(p => {
      const [idA, idB] = p.pair;
      const a = perItemResult[idA];
      const b = perItemResult[idB];
      if (!a || !b || !a.answered || !b.answered) {
        return { pair: p.pair, note: p.note, flagged: false, reason: 'incomplete' };
      }
      const qA = questionsById[idA];
      const qB = questionsById[idB];
      const valA = toFivePointEquivalent(qA, a);
      const valB = toFivePointEquivalent(qB, b);
      const diff = Math.abs(valA - valB);
      return {
        pair: p.pair,
        note: p.note,
        answerA: a.answer,
        answerB: b.answer,
        normalizedA: round1(valA),
        normalizedB: round1(valB),
        diff: round1(diff),
        flagged: diff >= threshold
      };
    });

    const flaggedCount = results.filter(r => r.flagged).length;
    const reviewRecommended = flaggedCount >= config.validity.pairsFlaggedForReviewThreshold;

    return { pairResults: results, flaggedCount, reviewRecommended };
  }

  /** How many of the 100 items were actually answered. */
  function computeCompleteness(perItemResult) {
    const ids = Object.keys(perItemResult);
    const answered = ids.filter(id => perItemResult[id].answered).length;
    return {
      answered,
      total: ids.length,
      percent: round1((answered / ids.length) * 100)
    };
  }

  return { scoreItem, scoreAttempt, bandFor, round1 };
})();

// Export for Node-based testing (e.g. `node js/scoring-engine.test.js`)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ScoringEngine;
}
