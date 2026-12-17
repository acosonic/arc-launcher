// Bug reports and ideas go to the project's issues on GitHub. The app only
// opens the form there, with its version and the kind of system filled in;
// nothing is sent until the user has read it and pressed the button.

import { getVersion } from '@tauri-apps/api/app'
import { openUrl } from '@tauri-apps/plugin-opener'
import { get } from 'svelte/store'
import { platform, say } from './platform'

const NEW = 'https://github.com/acosonic/arc-launcher/issues/new'
const NAMES: Record<string, string> = { linux: 'Linux', windows: 'Windows', macos: 'macOS', android: 'Android', ios: 'iOS' }

/** The system in a few words. Only its kind and versions: no device model, names or paths. */
export function systemText(os: string, userAgent: string): string {
  const version = os === 'android' ? userAgent.match(/Android ([\d.]+)/)?.[1] : undefined
  const view = userAgent.match(/(?:Edg|Chrome)\/(\d+)/)?.[1]
  const webkit = userAgent.match(/Version\/([\d.]+)/)?.[1]
  const engine = view ? `WebView ${view}` : webkit ? `WebKit ${webkit}` : ''
  return [[NAMES[os] ?? os, version].filter(Boolean).join(' '), engine].filter(Boolean).join(', ')
}

export function bugUrl(version: string, system: string): string {
  // The names are the ids of the fields in .github/ISSUE_TEMPLATE/bug_report.yml.
  return `${NEW}?${new URLSearchParams({ template: 'bug_report.yml', version, system })}`
}

export const ideaUrl = `${NEW}?template=feature_request.yml`

async function open(url: string) {
  try { await openUrl(url) } catch { say('Could not open the browser. Reports go to github.com/acosonic/arc-launcher/issues', 8000) }
}

export async function reportBug() {
  const version = await getVersion().catch(() => '')
  await open(bugUrl(version, systemText(get(platform).os, navigator.userAgent)))
}

export const suggestIdea = () => open(ideaUrl)
