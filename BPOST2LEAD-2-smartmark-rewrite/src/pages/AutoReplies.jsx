import { useState } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { Bot, Plus, Trash2 } from 'lucide-react'
import { db } from '../lib/firebase'
import { useCompany } from '../context/CompanyContext'
import { useLiveQuery } from '../lib/hooks'
import { Field, PageHeader, Spinner } from '../components/ui'

function RuleEditor({ rule, onSave, onCancel }) {
  const [form, setForm] = useState({ type: 'keyword', keywords: [], reply: '', active: true, priority: 10, ...rule })
  const [kw, setKw] = useState((rule?.keywords || []).join(', '))
  const save = () => {
    const keywords = kw.split(',').map((k) => k.trim()).filter(Boolean).slice(0, 20)
    if (form.type === 'keyword' && !keywords.length) return toast.error('Add at least one keyword.')
    if (!form.reply.trim()) return toast.error('Write the reply.')
    onSave({ type: form.type, keywords: form.type === 'keyword' ? keywords : [], reply: form.reply.trim().slice(0, 1000), active: form.active, priority: Number(form.priority) || 10 })
  }
  return (
    <div className="card space-y-3">
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Type">
          <select className="input-field" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="keyword">Keyword reply</option>
            <option value="welcome">Welcome message</option>
          </select>
        </Field>
        {form.type === 'keyword' && (
          <Field label="Keywords" hint="Comma separated, any language. e.g. price, vilai, விலை, mila">
            <input className="input-field" value={kw} onChange={(e) => setKw(e.target.value)} />
          </Field>
        )}
        <Field label="Priority" hint="Lower number is checked first">
          <input className="input-field" type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} />
        </Field>
      </div>
      <Field label="Reply"><textarea className="input-field" rows={3} maxLength={1000} value={form.reply} onChange={(e) => setForm({ ...form, reply: e.target.value })} /></Field>
      <div className="flex gap-2"><button className="btn-primary" onClick={save}>Save</button><button className="btn-secondary" onClick={onCancel}>Cancel</button></div>
    </div>
  )
}

export default function AutoReplies() {
  const { companyId, canEdit } = useCompany()
  const rules = useLiveQuery(collection(db, 'companies', companyId, 'autoReplies'), companyId)
  const [editing, setEditing] = useState(null) // 'new' | id
  const col = collection(db, 'companies', companyId, 'autoReplies')

  const save = async (data) => {
    try {
      if (editing === 'new') await addDoc(col, data)
      else await updateDoc(doc(col, editing), data)
      setEditing(null)
      toast.success('Saved.')
    } catch (e) {
      toast.error(e.message)
    }
  }

  if (rules.loading) return <Spinner />
  const sorted = [...rules.data].sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50))
  return (
    <div>
      <PageHeader title="WhatsApp auto-replies" subtitle="Reply instantly, even at night. Keyword replies are checked first; the welcome message goes to a customer at most once a day."
        actions={canEdit && <button className="btn-primary flex items-center gap-1" onClick={() => setEditing('new')}><Plus size={15} /> Add reply</button>} />
      {editing === 'new' && <div className="mb-4"><RuleEditor onSave={save} onCancel={() => setEditing(null)} /></div>}
      <div className="space-y-3">
        {sorted.map((r) => editing === r.id ? (
          <RuleEditor key={r.id} rule={r} onSave={save} onCancel={() => setEditing(null)} />
        ) : (
          <div key={r.id} className={`card p-4 ${r.active ? '' : 'opacity-60'}`}>
            <div className="flex items-start gap-3">
              <Bot size={18} className="text-green-600 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{r.type === 'welcome' ? 'Welcome message' : `When message contains: ${r.keywords.join(', ')}`}</p>
                <p className="text-sm text-gray-600 mt-1 whitespace-pre-wrap">{r.reply}</p>
              </div>
              {canEdit && (
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={r.active} onChange={(e) => updateDoc(doc(col, r.id), { active: e.target.checked }).catch((er) => toast.error(er.message))} /> On</label>
                  <button className="text-xs text-primary-700" onClick={() => setEditing(r.id)}>Edit</button>
                  <button onClick={() => confirm('Delete this reply?') && deleteDoc(doc(col, r.id))} aria-label="Delete"><Trash2 size={15} className="text-gray-400 hover:text-red-600" /></button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
