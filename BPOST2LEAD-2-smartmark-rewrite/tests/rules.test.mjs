/**
 * Security rules tests (Firestore + Storage). Run: npm run test:rules
 * Each case is an attack that must fail or a normal flow that must work.
 */
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import {
  doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, collection, collectionGroup, query, where, getDocs, serverTimestamp,
} from 'firebase/firestore'
import { ref, uploadString, getBytes } from 'firebase/storage'

const FS_PORT = Number(process.env.FIRESTORE_PORT || 8080)
const ST_PORT = Number(process.env.STORAGE_PORT || 9199)

const env = await initializeTestEnvironment({
  projectId: 'demo-smartmark',
  firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8'), host: '127.0.0.1', port: FS_PORT },
  storage: { rules: readFileSync('firebase/storage.rules', 'utf8'), host: '127.0.0.1', port: ST_PORT },
})

// ── Seed (as the server would) ──
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore()
  await setDoc(doc(db, 'companies/coA'), { name: 'A', ownerId: 'alice', plan: 'trial', planStatus: 'active' })
  await setDoc(doc(db, 'companies/coA/members/alice'), { uid: 'alice', role: 'owner' })
  await setDoc(doc(db, 'companies/coA/members/ed'), { uid: 'ed', role: 'editor' })
  await setDoc(doc(db, 'companies/coA/members/vic'), { uid: 'vic', role: 'viewer' })
  await setDoc(doc(db, 'companies/coB'), { name: 'B', ownerId: 'bob', plan: 'trial', planStatus: 'active' })
  await setDoc(doc(db, 'companies/coB/members/bob'), { uid: 'bob', role: 'owner' })
  await setDoc(doc(db, 'companies/coB/posts/pB'), { caption: 'secret', status: 'draft', createdBy: 'bob' })
  await setDoc(doc(db, 'companies/coA/posts/pSched'), { caption: 'x', status: 'scheduled', createdBy: 'alice' })
  await setDoc(doc(db, 'companies/coA/leads/94770000000'), { phone: '94770000000', status: 'new', value: 0 })
  await setDoc(doc(db, 'companies/coA/notifications/n1'), { title: 't', read: false })
  await setDoc(doc(db, 'channelSecrets/coA_fb_1'), { tokenEnc: 'x' })
  await setDoc(doc(db, 'jobs/j1'), { status: 'queued' })
})

const as = (uid) => env.authenticatedContext(uid).firestore()
const alice = as('alice'), ed = as('ed'), vic = as('vic'), bob = as('bob'), anon = env.unauthenticatedContext().firestore()
const draft = (uid, extra = {}) => ({ caption: 'hi', hashtags: [], mediaUrls: [], mediaPaths: [], mediaType: null, channelIds: [], waLinkEnabled: true, trackingCode: 'P-AAAA', status: 'draft', createdBy: uid, createdAt: serverTimestamp(), ...extra })

const results = []
const t = async (name, p) => {
  try { await p; results.push(['PASS', name]) } catch (e) { results.push(['FAIL', `${name} :: ${e.message.split('\n')[0]}`]) }
}

// Tenant isolation
await t('ATTACK anon reads company', assertFails(getDoc(doc(anon, 'companies/coA'))))
await t('ATTACK alice reads coB', assertFails(getDoc(doc(alice, 'companies/coB'))))
await t('ATTACK alice reads coB post', assertFails(getDoc(doc(alice, 'companies/coB/posts/pB'))))
await t('ATTACK alice writes post into coB', assertFails(addDoc(collection(alice, 'companies/coB/posts'), draft('alice'))))
await t('ATTACK alice makes herself member of coB', assertFails(setDoc(doc(alice, 'companies/coB/members/alice'), { uid: 'alice', role: 'owner' })))
await t('ATTACK alice lists members of coB via collection group', assertFails(getDocs(query(collectionGroup(alice, 'members'), where('uid', '==', 'bob')))))
// Server-only data
await t('ATTACK client creates a company', assertFails(setDoc(doc(alice, 'companies/coX'), { name: 'X', ownerId: 'alice' })))
await t('ATTACK owner upgrades own plan', assertFails(updateDoc(doc(alice, 'companies/coA'), { plan: 'agency' })))
await t('ATTACK owner changes ownerId', assertFails(updateDoc(doc(alice, 'companies/coA'), { ownerId: 'bob' })))
await t('ATTACK editor promotes self', assertFails(updateDoc(doc(ed, 'companies/coA/members/ed'), { role: 'owner' })))
await t('ATTACK read channel tokens', assertFails(getDoc(doc(alice, 'channelSecrets/coA_fb_1'))))
await t('ATTACK read jobs', assertFails(getDoc(doc(alice, 'jobs/j1'))))
await t('ATTACK write channel doc', assertFails(setDoc(doc(alice, 'companies/coA/channels/fb_1'), { status: 'connected' })))
await t('ATTACK write usage', assertFails(setDoc(doc(alice, 'companies/coA/usage/202611'), { aiGenerations: -100 })))
await t('ATTACK create notification', assertFails(addDoc(collection(alice, 'companies/coA/notifications'), { title: 'x' })))
await t('ATTACK create lead', assertFails(setDoc(doc(alice, 'companies/coA/leads/123'), { status: 'won', value: 1 })))
// Post workflow
await t('ATTACK create post already published', assertFails(addDoc(collection(alice, 'companies/coA/posts'), draft('alice', { status: 'published' }))))
await t('ATTACK create post as someone else', assertFails(addDoc(collection(alice, 'companies/coA/posts'), draft('ed'))))
await t('ATTACK edit scheduled post', assertFails(updateDoc(doc(alice, 'companies/coA/posts/pSched'), { caption: 'changed' })))
await t('ATTACK delete scheduled post', assertFails(deleteDoc(doc(alice, 'companies/coA/posts/pSched'))))
await t('ATTACK viewer creates post', assertFails(addDoc(collection(vic, 'companies/coA/posts'), draft('vic'))))
await t('ATTACK lead value negative', assertFails(updateDoc(doc(alice, 'companies/coA/leads/94770000000'), { status: 'won', value: -5 })))
await t('ATTACK lead change phone', assertFails(updateDoc(doc(alice, 'companies/coA/leads/94770000000'), { phone: '1' })))
await t('ATTACK viewer marks lead won', assertFails(updateDoc(doc(vic, 'companies/coA/leads/94770000000'), { status: 'won' })))
await t('ATTACK editor edits company profile', assertFails(updateDoc(doc(ed, 'companies/coA'), { name: 'Hacked' })))

// Normal flows
await t('OK member reads company', assertSucceeds(getDoc(doc(vic, 'companies/coA'))))
await t('OK my memberships via collection group', assertSucceeds(getDocs(query(collectionGroup(alice, 'members'), where('uid', '==', 'alice')))))
await t('OK user writes own profile', assertSucceeds(setDoc(doc(alice, 'users/alice'), { activeCompanyId: 'coA' }, { merge: true })))
await t('ATTACK user writes other profile', assertFails(setDoc(doc(alice, 'users/bob'), { activeCompanyId: 'coA' })))
await t('OK admin edits profile fields', assertSucceeds(updateDoc(doc(alice, 'companies/coA'), { products: 'Saree LKR 5000', updatedAt: serverTimestamp() })))
let newPost
await t('OK editor creates draft', assertSucceeds(addDoc(collection(ed, 'companies/coA/posts'), draft('ed')).then((r) => { newPost = r })))
await t('OK editor edits draft', assertSucceeds(updateDoc(doc(ed, 'companies/coA/posts', newPost?.id || 'x'), { caption: 'v2', updatedAt: serverTimestamp() })))
await t('ATTACK editor sets status on draft', assertFails(updateDoc(doc(ed, 'companies/coA/posts', newPost?.id || 'x'), { status: 'published' })))
await t('OK editor deletes draft', assertSucceeds(deleteDoc(doc(ed, 'companies/coA/posts', newPost?.id || 'x'))))
await t('OK editor marks lead won', assertSucceeds(updateDoc(doc(ed, 'companies/coA/leads/94770000000'), { status: 'won', value: 4500, updatedAt: serverTimestamp() })))
await t('OK editor adds auto-reply', assertSucceeds(addDoc(collection(ed, 'companies/coA/autoReplies'), { type: 'keyword', keywords: ['price'], reply: 'Hi', active: true, priority: 1 })))
await t('ATTACK auto-reply bad type', assertFails(addDoc(collection(ed, 'companies/coA/autoReplies'), { type: 'spam', keywords: [], reply: 'x' })))
await t('OK member marks notification read', assertSucceeds(updateDoc(doc(vic, 'companies/coA/notifications/n1'), { read: true })))
await t('ATTACK notification edit text', assertFails(updateDoc(doc(vic, 'companies/coA/notifications/n1'), { title: 'x' })))

// Storage
const st = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).storage()
const img = { contentType: 'image/png' }
await t('OK editor uploads media', assertSucceeds(uploadString(ref(st('ed'), 'companies/coA/media/a.png'), 'x', 'raw', img)))
await t('ATTACK viewer uploads media', assertFails(uploadString(ref(st('vic'), 'companies/coA/media/b.png'), 'x', 'raw', img)))
await t('ATTACK other tenant uploads media', assertFails(uploadString(ref(st('bob'), 'companies/coA/media/c.png'), 'x', 'raw', img)))
await t('ATTACK upload html', assertFails(uploadString(ref(st('ed'), 'companies/coA/media/x.html'), '<script>', 'raw', { contentType: 'text/html' })))
await t('OK public can fetch one media file (Meta needs this)', assertSucceeds(getBytes(ref(st(null), 'companies/coA/media/a.png'))))

await env.cleanup()
for (const [s, n] of results) console.log(`${s} ${n}`)
const failed = results.filter(([s]) => s === 'FAIL').length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
