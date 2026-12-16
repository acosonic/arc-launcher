// The logo taken apart: its rocket, which flies, and the letter it leaves
// behind. Both are cut from the one logo file, so they always match it.

import logo from '../../assets/arc-logo.svg?raw'
import asteroid from '../../assets/asteroid.svg'

const url = (svg: string) => 'data:image/svg+xml,' + encodeURIComponent(svg)

export const rocketSvg = logo.replace(/<g id="letter-a">[\s\S]*?<\/g>/, '')
export const letterSvg = logo.replace(/<g id="exhaust">[\s\S]*<\/svg>/, '</svg>')

export const rocket = url(rocketSvg)
export const letter = url(letterSvg)
export { asteroid }
