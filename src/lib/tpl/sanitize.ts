// Theme templates produce HTML, and HTML in this window could run script
// with access to the app's commands (which launch programs). Everything a
// template renders therefore goes through this filter before it is shown:
// no scripts, no inline event handlers, no javascript: links, no frames.

import DOMPurify from 'dompurify'

const FORBID_TAGS = ['script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'form', 'base', 'link', 'meta', 'template', 'noscript']
const FORBID_ATTR = ['formaction', 'srcdoc', 'ping', 'action']

let ready = false

function setup() {
  ready = true
  DOMPurify.addHook('afterSanitizeAttributes', node => {
    if (node.tagName === 'A' && node.hasAttribute('target')) node.setAttribute('rel', 'noopener noreferrer')
  })
}

export function sanitize(html: string): string {
  if (!ready) setup()
  return DOMPurify.sanitize(html, { FORBID_TAGS, FORBID_ATTR, ADD_ATTR: ['target'] })
}
