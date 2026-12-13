import {normalizedMargin} from '../src/budget.js'
// Offline probability arithmetic. No calibrated spacecraft inputs are available.
const probability = x => Number.isFinite(x) && x >= 0 && x <= 1

export function probabilisticOverlap(sharedJoint, failureUnion) {
  if (!probability(sharedJoint) || !probability(failureUnion) ||
      failureUnion === 0 || sharedJoint > failureUnion) return null
  return sharedJoint / failureUnion
}

export function classBudget({ upper, baseline, threshold, fresh, consistent }) {
  const bounds = ['PW','PA','WA','PWA'].map(pair => upper?.[pair])
  if (fresh !== true || consistent !== true || !bounds.every(probability) ||
      !probability(baseline) || !probability(threshold) || baseline >= threshold) return null
  const overlap = Math.max(...bounds)
  const margin = threshold - overlap
  const budget = normalizedMargin(overlap,baseline,threshold)
  return { overlap, margin, budget }
}

// The caller supplies the complete design-time list of required failure classes.
export function independenceBudget(required, evidence) {
  if (!required.length) return null
  const values = required.map(name => classBudget(evidence?.[name] ?? {})?.budget)
  return values.every(probability) ? Math.min(...values) : null
}
