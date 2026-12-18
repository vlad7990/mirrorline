import { ImageResponse } from 'next/og'

/**
 * The card a link to the site unfurls into (D176). There was none, so a
 * shared link showed a bare URL. Drawn rather than photographed: every photo
 * on the site is an AI-generated sample, and a share card has no room for the
 * label that has to travel with one.
 *
 * Colours are the site's own tokens (packages/ui theme.css), written out
 * because ImageResponse cannot read CSS custom properties.
 */

export const alt = 'Mirrorline — original short video for accounts you own'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: 'linear-gradient(135deg, #0e1116 0%, #161b22 100%)',
          color: '#f5f3ec',
          fontFamily: 'serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9999,
              border: '5px solid #f5b83d',
            }}
          />
          Mirrorline
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 84, lineHeight: 1.05 }}>
          <span>Original short video,</span>
          <span style={{ color: '#f5b83d' }}>for accounts you own.</span>
        </div>
        <div style={{ display: 'flex', fontSize: 28, color: '#b4b8c0', fontFamily: 'sans-serif' }}>
          Research, scripts and checked videos, built from what is growing in your niche.
        </div>
      </div>
    ),
    size,
  )
}
