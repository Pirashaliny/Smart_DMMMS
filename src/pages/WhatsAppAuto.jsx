import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { MessageCircle, Plus, Trash2, ToggleLeft, ToggleRight, Info } from 'lucide-react'
import { useCompany } from '../context/CompanyContext'
import {
  getWhatsappRules,
  createWhatsappRule,
  updateWhatsappRule,
  deleteWhatsappRule,
} from '../firebase/firestore'
import LoadingSpinner from '../components/LoadingSpinner'

export default function WhatsAppAuto() {
  const { company } = useCompany()
  const [rules, setRules]     = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm()

  const fetchRules = async () => {
    if (!company?.id) return
    setLoading(true)
    try {
      const snap = await getWhatsappRules(company.id)
      setRules(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchRules() }, [company?.id])

  const onAdd = async (data) => {
    try {
      await createWhatsappRule({ ...data, companyId: company.id, isActive: true })
      toast.success('Rule added!')
      reset()
      setShowForm(false)
      await fetchRules()
    } catch {
      toast.error('Failed to add rule.')
    }
  }

  const toggleRule = async (rule) => {
    try {
      await updateWhatsappRule(rule.id, { isActive: !rule.isActive })
      setRules((prev) =>
        prev.map((r) => r.id === rule.id ? { ...r, isActive: !r.isActive } : r),
      )
    } catch {
      toast.error('Update failed.')
    }
  }

  const deleteRule = async (rule) => {
    if (!confirm('Delete this rule?')) return
    try {
      await deleteWhatsappRule(rule.id)
      setRules((prev) => prev.filter((r) => r.id !== rule.id))
      toast.success('Rule deleted.')
    } catch {
      toast.error('Delete failed.')
    }
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-2">
        <MessageCircle size={22} className="text-green-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">WhatsApp Auto Message</h1>
          <p className="text-gray-500 text-sm">
            Set up auto-reply rules for your WhatsApp Business account.
          </p>
        </div>
      </div>

      {/* Info banner */}
      <div className="flex gap-3 bg-green-50 border border-green-200 rounded-xl p-4 text-sm text-green-900">
        <Info size={18} className="shrink-0 mt-0.5 text-green-600" />
        <div>
          <p className="font-medium">WhatsApp Business Cloud API</p>
          <p className="mt-0.5 text-green-800">
            Business-initiated messages must use pre-approved Meta templates.
            Free-form replies are only available within 24 hours of a customer message.
            Connect your WhatsApp Business number on the{' '}
            <a href="/connect" className="underline font-medium">Social Connect</a> page first.
          </p>
        </div>
      </div>

      {/* Rule list */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-800">Auto-Reply Rules</h2>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Plus size={16} /> Add Rule
          </button>
        </div>

        {/* Add form */}
        {showForm && (
          <form onSubmit={handleSubmit(onAdd)} className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Trigger keyword
                </label>
                <input
                  className="input-field text-sm"
                  placeholder="e.g. hello, price, order"
                  {...register('keyword', { required: 'Keyword required' })}
                />
                {errors.keyword && <p className="text-red-500 text-xs mt-1">{errors.keyword.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Rule type</label>
                <select className="input-field text-sm" {...register('ruleType')}>
                  <option value="keyword_reply">Keyword Reply</option>
                  <option value="welcome">Welcome Message</option>
                  <option value="away">Away Message</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Reply text</label>
              <textarea
                rows={2}
                className="input-field text-sm resize-none"
                placeholder="Auto-reply message…"
                {...register('replyText', { required: 'Reply text required' })}
              />
              {errors.replyText && <p className="text-red-500 text-xs mt-1">{errors.replyText.message}</p>}
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={isSubmitting} className="btn-primary text-sm">
                {isSubmitting ? 'Saving…' : 'Save Rule'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">
                Cancel
              </button>
            </div>
          </form>
        )}

        {rules.length === 0 ? (
          <p className="text-sm text-gray-400 py-4 text-center">No rules yet. Add your first auto-reply rule.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {rules.map((rule) => (
              <li key={rule.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-800">
                      {rule.ruleType === 'welcome' ? '👋 Welcome' :
                       rule.ruleType === 'away'    ? '🌙 Away'    :
                       `🔑 "${rule.keyword}"`}
                    </span>
                    <span className={rule.isActive ? 'badge-success' : 'badge-gray'}>
                      {rule.isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{rule.replyText}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => toggleRule(rule)}
                    className="p-1.5 text-gray-500 hover:text-green-600 rounded"
                    title={rule.isActive ? 'Pause' : 'Activate'}
                  >
                    {rule.isActive ? <ToggleRight size={20} className="text-green-600" /> : <ToggleLeft size={20} />}
                  </button>
                  <button
                    onClick={() => deleteRule(rule)}
                    className="p-1.5 text-gray-400 hover:text-red-500 rounded"
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Message log placeholder */}
      <div className="card">
        <h2 className="font-semibold text-gray-800 mb-2">Message Log</h2>
        <p className="text-sm text-gray-400">
          Incoming messages and auto-replies will appear here once your WhatsApp Business number is connected
          and the webhook is configured via your Cloud Function.
        </p>
      </div>
    </div>
  )
}
