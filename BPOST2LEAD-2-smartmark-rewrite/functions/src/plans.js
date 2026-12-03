/**
 * Single source of truth for plan limits. Prices are in docs/01-BUSINESS-PLAN.md.
 */
const PLANS = {
  trial:    { label: 'Trial',        aiGenerations: 30,  posts: 30,   members: 2  },
  starter:  { label: 'Starter',      aiGenerations: 60,  posts: 60,   members: 1  },
  business: { label: 'Business',     aiGenerations: 200, posts: 200,  members: 3  },
  agency:   { label: 'Agency',       aiGenerations: 600, posts: 1000, members: 10 },
  dfy:      { label: 'Done-for-you', aiGenerations: 600, posts: 1000, members: 10 },
}

const TRIAL_DAYS = 14
const COMPANIES_PER_OWNER = 2
const COMPANIES_PER_AGENCY_OWNER = 10

function limitsFor(plan) {
  return PLANS[plan] || PLANS.trial
}

/** Whether a company may publish / use AI right now. */
function isPlanUsable(company) {
  if (!company) return false
  if (company.planStatus !== 'active') return false
  if (company.plan === 'trial') {
    const ends = company.trialEndsAt?.toMillis ? company.trialEndsAt.toMillis() : 0
    return ends > Date.now()
  }
  return true
}

/** "202611" style key for monthly usage docs (Asia/Colombo month). */
function monthKey(date = new Date()) {
  const local = new Date(date.getTime() + 5.5 * 3600 * 1000) // UTC+5:30, no DST in Sri Lanka
  return `${local.getUTCFullYear()}${String(local.getUTCMonth() + 1).padStart(2, '0')}`
}

module.exports = { PLANS, TRIAL_DAYS, COMPANIES_PER_OWNER, COMPANIES_PER_AGENCY_OWNER, limitsFor, isPlanUsable, monthKey }
