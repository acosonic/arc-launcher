import { useState, useEffect } from 'react'
import type { ApiKeys } from '../../../shared/types'

export default function Settings() {
  const [keys, setKeys] = useState<ApiKeys>({ openai: '', rawg: '', youtube: '' })
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    window.api.getApiKeys().then(setKeys)
  }, [])

  const handleSave = async () => {
    await window.api.saveApiKeys(keys)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const Field = ({ label, field, placeholder, hint }: { label: string; field: keyof ApiKeys; placeholder: string; hint: string }) => (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-text">{label}</label>
      <input
        type="password"
        value={keys[field]}
        onChange={(e) => setKeys((k) => ({ ...k, [field]: e.target.value }))}
        placeholder={placeholder}
        className="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm text-text placeholder-muted outline-none focus:border-accent transition-colors font-mono"
      />
      <p className="text-xs text-muted">{hint}</p>
    </div>
  )

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-lg">
        <h1 className="text-xl font-bold text-text mb-1">Settings</h1>
        <p className="text-sm text-text-dim mb-8">API keys are stored locally and never transmitted anywhere except their respective services.</p>

        <div className="flex flex-col gap-6">
          <Field
            label="OpenAI API Key"
            field="openai"
            placeholder="sk-..."
            hint="Used to identify game names from executable filenames (GPT-4o)"
          />
          <Field
            label="RAWG API Key"
            field="rawg"
            placeholder="Your RAWG key"
            hint="Free at rawg.io — provides cover art, screenshots, description, metacritic"
          />
          <Field
            label="YouTube Data API Key (optional)"
            field="youtube"
            placeholder="AIza..."
            hint="Free at console.cloud.google.com — enables embedded trailers on game pages. Without it, a YouTube search link is shown instead."
          />

          <button
            onClick={handleSave}
            className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors w-fit"
          >
            {saved ? (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Saved
              </>
            ) : 'Save Keys'}
          </button>
        </div>

        <div className="mt-10 p-4 rounded-xl bg-surface border border-border">
          <p className="text-xs font-semibold text-text-dim uppercase tracking-widest mb-3">Quick Setup</p>
          <ol className="flex flex-col gap-2 text-sm text-text-dim list-decimal list-inside">
            <li>Get a free RAWG API key at <span className="text-accent">rawg.io/apidocs</span></li>
            <li>Get an OpenAI key at <span className="text-accent">platform.openai.com</span></li>
            <li>Optionally get a YouTube Data v3 key at Google Cloud Console</li>
            <li>Paste keys above and click Save</li>
            <li>Drag any .exe or .lnk file onto the launcher window</li>
          </ol>
        </div>
      </div>
    </div>
  )
}
