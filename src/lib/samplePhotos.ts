/**
 * Illustrated sample images (clearly labelled as samples): used by the sample data and by the
 * "Use sample photo" buttons, so a demo can move ahead without a camera.
 */

/** SVG as a data URL (UTF-8 safe, so any name can be drawn). */
const svgUrl = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
/** Escape text placed inside the SVG. */
const x = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Sample "photo" of the vendor person (illustration, clearly labelled as a sample). */
export function vendorPersonSvg(name: string, company: string): string {
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="600" viewBox="0 0 480 600">
<rect width="480" height="600" fill="#cfd8e3"/><rect y="420" width="480" height="180" fill="#8796a8"/>
<circle cx="240" cy="210" r="92" fill="#c58c62"/><path d="M148 190 q92 -120 184 0 q-10 -70 -92 -78 q-82 8 -92 78z" fill="#2b2b2b"/>
<path d="M70 600 q20 -190 170 -200 q150 10 170 200z" fill="#1565c0"/><rect x="214" y="300" width="52" height="50" fill="#c58c62"/>
<path d="M150 150 q90 -70 180 0 v18 h-180z" fill="#f9a825"/><rect x="140" y="162" width="200" height="16" rx="8" fill="#f57f17"/>
<rect x="290" y="450" width="70" height="46" rx="6" fill="#fff"/><text x="325" y="478" font-family="Arial" font-size="13" text-anchor="middle" fill="#1565c0">${x(company.split(' ')[0])}</text>
<rect x="0" y="540" width="480" height="60" fill="rgba(0,0,0,.55)"/><text x="20" y="577" font-family="Arial" font-size="20" fill="#fff">Sample photo: ${x(name)}</text></svg>`)
}

/** Sample ID card photo (fictional details). */
export function idCardSvg(name: string, company: string, idNo: string): string {
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
<rect width="640" height="420" fill="#6d7480"/><rect x="60" y="50" width="520" height="320" rx="22" fill="#fff"/>
<rect x="60" y="50" width="520" height="70" rx="22" fill="#1565c0"/><rect x="60" y="100" width="520" height="20" fill="#1565c0"/>
<text x="90" y="95" font-family="Arial" font-size="26" font-weight="bold" fill="#fff">${x(company)}</text>
<rect x="90" y="150" width="130" height="160" rx="8" fill="#cfd8e3"/><circle cx="155" cy="210" r="34" fill="#c58c62"/><path d="M105 310 q50 -80 100 0z" fill="#1565c0"/>
<text x="250" y="180" font-family="Arial" font-size="15" fill="#777">Name</text><text x="250" y="206" font-family="Arial" font-size="22" fill="#222">${x(name)}</text>
<text x="250" y="244" font-family="Arial" font-size="15" fill="#777">Employee ID</text><text x="250" y="270" font-family="Arial" font-size="22" fill="#222">${x(idNo)}</text>
<text x="250" y="306" font-family="Arial" font-size="15" fill="#777">Valid till 31-12-2027</text>
<text x="320" y="356" font-family="Arial" font-size="13" text-anchor="middle" fill="#c62828">SAMPLE ID CARD - DEMO DATA</text></svg>`)
}

/** Illustrated sample "site photo" (clearly labelled as a sample) for the photo checklist item. */
export function samplePhotoSvg(caption: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
<rect width="640" height="480" fill="#d9dde3"/><rect y="330" width="640" height="150" fill="#9aa1ab"/>
<rect x="60" y="120" width="220" height="210" fill="#5d6673"/><rect x="80" y="140" width="180" height="60" fill="#7c8592"/>
<rect x="400" y="170" width="70" height="160" rx="28" fill="#d32f2f"/><rect x="418" y="140" width="34" height="34" fill="#333"/>
<path d="M452 152 h40 v12 h-40z" fill="#333"/><rect x="410" y="230" width="50" height="40" fill="#fff" opacity=".85"/>
<text x="435" y="256" font-family="Arial" font-size="14" text-anchor="middle" fill="#d32f2f">CO2</text>
<rect x="0" y="420" width="640" height="60" fill="rgba(0,0,0,.55)"/>
<text x="20" y="457" font-family="Arial" font-size="20" fill="#fff">${x(caption)}</text></svg>`
  return svgUrl(svg)
}

