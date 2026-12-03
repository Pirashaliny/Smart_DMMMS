import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Info, CheckCircle2, AlertCircle, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { useCompany } from '../context/CompanyContext'
import { useAuth }    from '../context/AuthContext'
import { getSocialAccounts, upsertSocialAccount, disconnectSocialAccount } from '../firebase/firestore'
import LoadingSpinner from '../components/LoadingSpinner'
import {
  FacebookIcon, InstagramIcon, TikTokIcon,
  YouTubeIcon, LinkedInIcon, WhatsAppIcon,
} from '../components/SocialIcons'

const PLATFORMS = [
  {
    id: 'facebook',
    label: 'Facebook',
    icon: FacebookIcon,
    bg: '#1877F215',
    border: '#1877F240',
    accent: '#1877F2',
    description: 'Publish to Facebook Pages',
    api: 'Meta Graph API',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    icon: InstagramIcon,
    bg: '#E1306C15',
    border: '#E1306C40',
    accent: '#E1306C',
    description: 'Business & Creator account posts',
    api: 'Meta Graph API',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    icon: TikTokIcon,
    bg: '#00000010',
    border: '#00000030',
    accent: '#000000',
    description: 'Short video posts',
    api: 'TikTok Content Posting API',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    icon: YouTubeIcon,
    bg: '#FF000015',
    border: '#FF000040',
    accent: '#FF0000',
    description: 'Video uploads & shorts',
    api: 'YouTube Data API v3',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    icon: LinkedInIcon,
    bg: '#0A66C215',
    border: '#0A66C240',
    accent: '#0A66C2',
    description: 'Profile & company page posts',
    api: 'LinkedIn Share API',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    icon: WhatsAppIcon,
    bg: '#25D36615',
    border: '#25D36640',
    accent: '#25D366',
    description: 'Auto-reply & message templates',
    api: 'WhatsApp Business Cloud API',
  },
]

export default function ConnectSocial() {
  const { company }        = useCompany()
  const { user }           = useAuth()
  const [searchParams]     = useSearchParams()
  const [accounts, setAccounts] = useState({})
  const [loading, setLoading]   = useState(true)
  const [busy, setBusy]         = useState(null)

  const SERVER = 'http://localhost:3001'

  const loadAccounts = async () => {
    if (!company?.id) return
    setLoading(true)
    try {
      // Firestore accounts
      const snap = await getSocialAccounts(company.id)
      const map  = {}
      snap.docs.forEach((d) => { map[d.data().platform] = { id: d.id, ...d.data() } })

      // Facebook from server
      try {
        const fbRes  = await fetch(`${SERVER}/api/facebook/accounts?companyId=${company.id}`)
        const fbData = await fbRes.json()
        const fbAccounts = fbData.accounts || []
        if (fbAccounts.length > 0) {
          const fb = fbAccounts.find(a => a.status === 'connected') || fbAccounts[0]
          map['facebook'] = { platform: 'facebook', status: fb.status, accountName: fb.pageName, pageId: fb.pageId }
        }
      } catch { /* server not running */ }

      // YouTube from server
      try {
        const ytRes  = await fetch(`${SERVER}/api/youtube/accounts?companyId=${company.id}`)
        const ytData = await ytRes.json()
        const ytAccounts = ytData.accounts || []
        if (ytAccounts.length > 0) {
          const yt = ytAccounts.find(a => a.status === 'connected') || ytAccounts[0]
          map['youtube'] = { platform: 'youtube', status: yt.status, accountName: yt.pageName, pageId: yt.pageId }
        }
      } catch { /* server not running */ }

      // TikTok from server
      try {
        const ttRes  = await fetch(`${SERVER}/api/tiktok/accounts?companyId=${company.id}`)
        const ttData = await ttRes.json()
        const ttAccounts = ttData.accounts || []
        if (ttAccounts.length > 0) {
          const tt = ttAccounts.find(a => a.status === 'connected') || ttAccounts[0]
          map['tiktok'] = { platform: 'tiktok', status: tt.status, accountName: tt.pageName, pageId: tt.pageId }
        }
      } catch { /* server not running */ }

      setAccounts(map)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadAccounts() }, [company?.id])

    // Handle OAuth callbacks
  useEffect(() => {
    const fb    = searchParams.get('fb')
    const yt    = searchParams.get('yt')
    const tt    = searchParams.get('tt')
    const error = searchParams.get('error')
    if (fb === 'connected') { toast.success('Facebook connected! ✅'); loadAccounts() }
    if (yt === 'connected') { toast.success('YouTube connected! ✅'); loadAccounts() }
    if (tt === 'connected') { toast.success('TikTok connected! ✅'); loadAccounts() }
    if (error) toast.error(`Connection failed: ${error}`)
  }, [searchParams])

  const handleConnect = async (platform) => {
    if (!company?.id || !user?.uid) { toast.error('No company selected.'); return }

    if (platform === 'facebook') {
      window.location.href = `${SERVER}/api/facebook/connect?companyId=${company.id}&userId=${user.uid}`
      return
    }
    if (platform === 'youtube') {
      window.location.href = `${SERVER}/api/youtube/connect?companyId=${company.id}&userId=${user.uid}`
      return
    }
    if (platform === 'tiktok') {
      window.location.href = `${SERVER}/api/tiktok/connect?companyId=${company.id}&userId=${user.uid}`
      return
    }

    setBusy(platform)
    try {
      await upsertSocialAccount(company.id, platform, {
        accountName: `${platform}_demo_account`,
        accountId:   `demo_${platform}_id`,
        status:      'connected',
      })
      setAccounts((prev) => ({
        ...prev,
        [platform]: { platform, status: 'connected' },
      }))
      toast.success(`${capitalize(platform)} connected!`)
    } catch {
      toast.error(`Failed to connect ${capitalize(platform)}.`)
    } finally {
      setBusy(null)
    }
  }

  const handleDisconnect = async (platform) => {
    if (!confirm(`Disconnect ${capitalize(platform)}?`)) return
    setBusy(platform)
    try {
      await disconnectSocialAccount(company.id, platform)
      setAccounts((prev) => ({
        ...prev,
        [platform]: { ...prev[platform], status: 'disconnected' },
      }))
      toast.success(`${capitalize(platform)} disconnected.`)
    } catch {
      toast.error('Failed to disconnect.')
    } finally {
      setBusy(null)
    }
  }

  const connectedCount = Object.values(accounts).filter(a => a.status === 'connected').length

  if (loading) return <LoadingSpinner />

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Social Media Accounts</h1>
        <p className="text-gray-500 text-sm mt-1">
          Connect your accounts to publish from one place.
        </p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card text-center py-4">
          <p className="text-2xl font-bold text-gray-900">{connectedCount}</p>
          <p className="text-xs text-gray-500 mt-1">Connected</p>
        </div>
        <div className="card text-center py-4">
          <p className="text-2xl font-bold text-gray-900">{PLATFORMS.length - connectedCount}</p>
          <p className="text-xs text-gray-500 mt-1">Not Connected</p>
        </div>
        <div className="card text-center py-4">
          <p className="text-2xl font-bold text-gray-900">{PLATFORMS.length}</p>
          <p className="text-xs text-gray-500 mt-1">Total Platforms</p>
        </div>
      </div>

      {/* Info banner */}
      <div className="flex gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
        <Info size={18} className="shrink-0 mt-0.5" />
        <p>
          Each platform uses OAuth 2.0. Access tokens are stored server-side only and never exposed to the browser.
          You need to create a developer app on each platform before connecting.
        </p>
      </div>

      {/* Platform grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {PLATFORMS.map((p) => {
          const account = accounts[p.id]
          const status  = account?.status || 'disconnected'
          const isConnected = status === 'connected'
          const isExpired   = status === 'expired'
          const isBusy      = busy === p.id

          return (
            <div
              key={p.id}
              className="bg-white rounded-2xl border-2 overflow-hidden transition-all hover:shadow-md"
              style={{ borderColor: isConnected ? p.accent : '#e5e7eb' }}
            >
              {/* Card header */}
              <div
                className="px-5 pt-5 pb-4 flex items-start justify-between"
                style={{ background: isConnected ? p.bg : 'transparent' }}
              >
                <div className="flex items-center gap-3">
                  <p.icon size={40} />
                  <div>
                    <p className="font-bold text-gray-900 text-base">{p.label}</p>
                    <p className="text-xs text-gray-500">{p.api}</p>
                  </div>
                </div>

                {/* Status badge */}
                {isConnected && (
                  <span className="flex items-center gap-1 text-xs font-medium text-green-700 bg-green-100 px-2 py-1 rounded-full">
                    <CheckCircle2 size={12} /> Live
                  </span>
                )}
                {isExpired && (
                  <span className="flex items-center gap-1 text-xs font-medium text-yellow-700 bg-yellow-100 px-2 py-1 rounded-full">
                    <AlertCircle size={12} /> Expired
                  </span>
                )}
                {!isConnected && !isExpired && (
                  <span className="flex items-center gap-1 text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                    <XCircle size={12} /> Off
                  </span>
                )}
              </div>

              {/* Card body */}
              <div className="px-5 pb-5">
                <p className="text-xs text-gray-500 mb-4">{p.description}</p>

                {isConnected ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-2">
                      <CheckCircle2 size={12} className="text-green-500" />
                      <span>Account connected</span>
                    </div>
                    <button
                      onClick={() => handleDisconnect(p.id)}
                      disabled={isBusy}
                      className="w-full py-2 text-sm font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
                    >
                      {isBusy ? 'Disconnecting…' : 'Disconnect'}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => handleConnect(p.id)}
                    disabled={isBusy}
                    className="w-full py-2.5 text-sm font-semibold text-white rounded-lg transition-all disabled:opacity-50 hover:opacity-90 active:scale-95"
                    style={{ backgroundColor: p.accent }}
                  >
                    {isBusy ? 'Connecting…' : isExpired ? 'Reconnect' : `Connect ${p.label}`}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)
