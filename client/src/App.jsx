import React, { useState } from 'react'
import axios from 'axios'

const apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:5080'

export default function App() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [folder, setFolder] = useState('Inbox')
  const [top, setTop] = useState(10)
  const [length, setLength] = useState('short')
  const [error, setError] = useState('')

  async function run() {
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const url = `${apiBase}/api/messages/summarize?folder=${encodeURIComponent(folder)}&top=${top}&length=${length}`
      const resp = await axios.get(url)
      setResult(resp.data)
    } catch (e) {
      setError(e.response?.data?.error || e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Outlook Mail Summarizer (Simple)</h1>
      <div className="bg-white rounded-2xl shadow p-4 mb-6">
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Folder</label>
            <input value={folder} onChange={e => setFolder(e.target.value)} className="w-full border rounded-xl px-3 py-2" placeholder="Inbox" />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Max messages</label>
            <input type="number" min="1" max="50" value={top} onChange={e => setTop(parseInt(e.target.value || '10'))} className="w-full border rounded-xl px-3 py-2" />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Summary length</label>
            <select value={length} onChange={e => setLength(e.target.value)} className="w-full border rounded-xl px-3 py-2">
              <option value="short">short</option>
              <option value="medium">medium</option>
              <option value="detailed">detailed</option>
            </select>
          </div>
        </div>
        <div className="mt-4">
          <button disabled={loading} onClick={run} className="px-4 py-2 rounded-2xl bg-black text-white disabled:opacity-50">
            {loading ? 'Summarizing…' : 'Summarize Emails'}
          </button>
        </div>
        {error && <div className="text-red-600 mt-3">{error}</div>}
      </div>

      {result && (
        <div className="bg-white rounded-2xl shadow p-4">
          <h2 className="text-xl font-semibold mb-3">Summaries ({result.count})</h2>
          <ul className="space-y-3">
            {result.summaries.map((s, idx) => (
              <li key={idx} className="border rounded-xl p-3">
                <div className="text-sm text-gray-500">{s.from}</div>
                <div className="font-semibold">{s.subject}</div>
                <div className="mt-2 whitespace-pre-wrap">{s.summary}</div>
                {Array.isArray(s.actions) && s.actions.length > 0 && (
                  <div className="mt-2">
                    <div className="text-sm font-medium">Actions</div>
                    <ul className="list-disc ml-6">{s.actions.map((a,i)=><li key={i}>{a}</li>)}</ul>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="text-xs text-gray-500 mt-3">Data source: Graph mailbox if available, otherwise sample file.</div>
        </div>
      )}
    </div>
  )
}
