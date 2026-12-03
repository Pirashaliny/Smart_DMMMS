/**
 * SMARTMARK Cloud Functions entry point. See docs/03-ARCHITECTURE.md.
 */
const { setGlobalOptions } = require('firebase-functions/v2')
const { REGION } = require('./lib/config')

setGlobalOptions({ region: REGION, maxInstances: 20 })

const company = require('./company')
const ai = require('./ai')
const publisher = require('./publisher')
const oauth = require('./meta/oauth')
const channels = require('./channels')
const whatsapp = require('./whatsapp')

// Company & team
exports.createCompany = company.createCompany
exports.addMember = company.addMember
exports.removeMember = company.removeMember

// AI
exports.generateCaption = ai.generateCaption

// Publishing
exports.schedulePost = publisher.schedulePost
exports.cancelPost = publisher.cancelPost
exports.retryPost = publisher.retryPost
exports.runDueJobs = publisher.runDueJobs

// Meta (Facebook + Instagram)
exports.metaAuthUrl = oauth.metaAuthUrl
exports.metaOAuthCallback = oauth.metaOAuthCallback
exports.listMetaAssets = oauth.listMetaAssets
exports.connectMetaAssets = oauth.connectMetaAssets

// Channels & platform admin
exports.disconnectChannel = channels.disconnectChannel
exports.adminConnectWhatsApp = channels.adminConnectWhatsApp
exports.adminSetPlan = channels.adminSetPlan
exports.adminFindCompanies = channels.adminFindCompanies

// WhatsApp
exports.whatsappWebhook = whatsapp.whatsappWebhook
