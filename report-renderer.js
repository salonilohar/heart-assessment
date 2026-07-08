/**
 * report-renderer.js
 * -----------------------------------------------------------------------
 * Takes a scored result (from scoring-engine.js) + report-text.json and
 * derives the presentational bits that aren't pure scoring math:
 *   - which sections count as "strengths" vs "growth areas"
 *   - band color for chart/table styling
 *   - assembled interpretation copy
 *
 * TO EDIT REPORT WORDING: change data/report-text.json, not this file.
 * TO EDIT WHICH SECTIONS COUNT AS STRENGTHS: change the threshold logic
 * below (clearly marked).
 * -----------------------------------------------------------------------
 */

const ReportRenderer = (() => {

  const bandColorVar = {
    'Developmental': '--band-developmental',
    'Emerging': '--band-emerging',
    'Proficient': '--band-proficient',
    'Advanced': '--band-advanced',
    'Transformational': '--band-transformational'
  };

  /**
   * Decide which sections are "strengths" and which are "growth areas".
   * EDIT HERE if you want different logic: currently, the top 2 sections
   * by standardized score are strengths, and the bottom 2 are growth
   * areas (the middle section is neither, to avoid overstating a modest
   * spread as decisive).
   */
  function classifySections(sectionStandardized) {
    const entries = Object.entries(sectionStandardized)
      .sort((a, b) => b[1] - a[1]); // descending by score

    const strengths = entries.slice(0, 2).map(e => e[0]);
    const growthAreas = entries.slice(-2).map(e => e[0]);
    return { strengths, growthAreas, ranked: entries };
  }

  /**
   * Build the full presentational report object from a scored result.
   * @param {Object} result - output of ScoringEngine.scoreAttempt
   * @param {Object} config - scoring-config.json
   * @param {Object} reportText - report-text.json
   */
  function buildReport(result, config, reportText) {
    const { strengths, growthAreas, ranked } = classifySections(result.sectionStandardized);

    const sectionDetails = Object.keys(result.sectionStandardized).map(sec => {
      const score = result.sectionStandardized[sec];
      const band = result.sectionBand[sec];
      const text = reportText.sections[sec][band] || { headline: '', body: '' };
      return {
        code: sec,
        label: config.sections[sec].label,
        subtitle: config.sections[sec].subtitle,
        score,
        band,
        colorVar: bandColorVar[band] || '--ink-soft',
        headline: text.headline,
        body: text.body,
        isStrength: strengths.includes(sec),
        isGrowthArea: growthAreas.includes(sec)
      };
    }).sort((a, b) => {
      const order = ['H', 'E', 'A', 'R', 'T'];
      return order.indexOf(a.code) - order.indexOf(b.code);
    });

    const compositeText = reportText.composite[result.compositeBand] || { headline: '', body: '' };

    const validityText = result.validity.reviewRecommended
      ? reportText.validityNotice.flagged
      : reportText.validityNotice.clear;

    return {
      sectionDetails,
      strengths: sectionDetails.filter(s => s.isStrength),
      growthAreas: sectionDetails.filter(s => s.isGrowthArea),
      composite: {
        score: result.composite,
        band: result.compositeBand,
        colorVar: bandColorVar[result.compositeBand] || '--ink-soft',
        headline: compositeText.headline,
        body: compositeText.body
      },
      validity: {
        ...result.validity,
        message: validityText
      },
      completeness: result.completeness
    };
  }

  return { buildReport, classifySections, bandColorVar };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ReportRenderer;
}
