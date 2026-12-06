
import { useState, useEffect } from 'react'
import './App.css'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile } from '@ffmpeg/util'

const base = new URL(
  import.meta.env.BASE_URL,
  window.location.origin
)

const coreURL = new URL('ffmpeg/ffmpeg-core.js', base).href
const wasmURL = new URL('ffmpeg/ffmpeg-core.wasm', base).href

export default function App() {
  const [file, F] = useState(null)
  const [url, U] = useState('')
  const [rpm, R] = useState(20)
  const [size, S] = useState(95)
  const [minutes, M] = useState(0)
  const [seconds, T] = useState(37)
  const [loop, L] = useState(false)
  const [playing, P] = useState(true)
  const [busy, B] = useState(false)
  const [progress, G] = useState(0)
  const [error, E] = useState('')
  const [status, setStatus] = useState('')
  const [log, setLog] = useState('')
  const [x, X] = useState(50)
  const [y, Y] = useState(50)
  const [format, setFormat] = useState('webm')

  const transparent = format === 'webm'

  useEffect(() => {
    if (!file) {
      U('')
      return
    }

    const u = URL.createObjectURL(file)
    U(u)

    return () => URL.revokeObjectURL(u)
  }, [file])

  const requested = Math.max(1, minutes * 60 + seconds)
  const turn = Math.round(3600 / rpm)

  const frames = loop
    ? Math.ceil(requested * 60 / turn) * turn
    : requested * 60

  const actualRpm = loop ? 3600 / turn : rpm

  async function render() {
    if (!file || busy) return

    B(true)
    G(0)
    E('')
    setLog('')
    setStatus('Cargando motor FFmpeg...')

    const ffmpeg = new FFmpeg()
    let timeout

    try {
      ffmpeg.on('log', ({ message }) => {
        setLog(message)
        console.log('[FFmpeg]', message)

        const match = message.match(/frame=\s*(\d+)/)

        if (match) {
          const rendered = Number(match[1])

          G(previous => Math.max(
            previous,
            Math.min(99, Math.floor(rendered / frames * 100))
          ))
        }
      })

      await Promise.race([
        ffmpeg.load({ coreURL, wasmURL }),

        new Promise((_, reject) => {
          timeout = setTimeout(() => {
            reject(new Error(
              'FFmpeg no pudo inicializarse en 120 segundos.'
            ))
          }, 120000)
        })
      ])

      clearTimeout(timeout)

      setStatus('Motor cargado. Preparando vinilo...')

      const canvas = document.createElement('canvas')
      canvas.width = 1080
      canvas.height = 1080

      const ctx = canvas.getContext('2d', {
        alpha: true
      })

      ctx.clearRect(0, 0, 1080, 1080)

      if (!transparent) {
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, 1080, 1080)
      }

      const img = await createImageBitmap(file)

      const side = 1080 * size / 100

      const scale = Math.min(
        side / img.width,
        side / img.height
      )

      const w = img.width * scale
      const h = img.height * scale

      ctx.drawImage(
        img,
        540 - w * x / 100,
        540 - h * y / 100,
        w,
        h
      )

      img.close()

      const png = await new Promise(resolve => {
        canvas.toBlob(resolve, 'image/png')
      })

      if (!png) {
        throw new Error('No se pudo preparar la imagen.')
      }

      await ffmpeg.writeFile(
        'input.png',
        await fetchFile(png)
      )

      setStatus(
        transparent
          ? 'Renderizando WebM transparente...'
          : 'Renderizando video MP4...'
      )

      const filter = transparent
        ? (
          `format=rgba,` +
          `rotate=2*PI*${actualRpm}/60*t:` +
          `ow=iw:oh=ih:c=black@0,` +
          `pad=1920:1080:420:0:color=black@0,` +
          `format=yuva420p`
        )
        : (
          `rotate=2*PI*${actualRpm}/60*t:` +
          `ow=iw:oh=ih:c=black,` +
          `pad=1920:1080:420:0:black,` +
          `format=yuv420p`
        )

      const output = transparent
        ? 'output.webm'
        : 'output.mp4'

      const codec = transparent
        ? [
          '-c:v', 'libvpx-vp9',
          '-pix_fmt', 'yuva420p',
          '-crf', '28',
          '-b:v', '0',
          '-deadline', 'realtime',
          '-cpu-used', '6',
          '-auto-alt-ref', '0',
          '-threads', '1'
        ]
        : [
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '23',
          '-threads', '1',
          '-movflags', '+faststart'
        ]

      const code = await ffmpeg.exec([
        '-loop', '1',
        '-framerate', '60',
        '-i', 'input.png',
        '-vf', filter,
        '-frames:v', String(frames),
        '-an',
        ...codec,
        '-y',
        output
      ])

      if (code !== 0) {
        throw new Error(
          'FFmpeg terminó con código ' + code
        )
      }

      setStatus('Preparando descarga...')

      const bytes = await ffmpeg.readFile(output)

      const videoURL = URL.createObjectURL(
        new Blob([bytes], {
          type: transparent ? 'video/webm' : 'video/mp4'
        })
      )

      const a = document.createElement('a')

      a.href = videoURL
      a.download = transparent
        ? 'Strawberry_Records_Transparent.webm'
        : 'Strawberry_Records.mp4'

      document.body.appendChild(a)
      a.click()
      a.remove()

      setTimeout(() => {
        URL.revokeObjectURL(videoURL)
      }, 60000)

      G(100)
      setStatus('¡Exportación completada!')

    } catch (e) {
      E(e.message || String(e))
      setStatus('Error durante la exportación.')

    } finally {
      clearTimeout(timeout)
      ffmpeg.terminate()
      B(false)
    }
  }

  return (
    <div className="studio">

      <header>
        <h1>🍓 Strawberry Records</h1>
        <p>VINYL ANIMATOR</p>
      </header>

      <main>
        <section>
          <div
            className="preview"
            style={transparent ? {
              backgroundColor: '#ccc',
              backgroundImage:
                'conic-gradient(#999 25%, #ccc 0 50%, #999 0 75%, #ccc 0)',
              backgroundSize: '24px 24px'
            } : {
              background: '#000'
            }}
          >
            {url ? (
              <img
                key={url}
                src={url}
                style={{
                  width: `${size * 9 / 16}%`,
                  height: `${size}%`,
                  transformOrigin: `${x}% ${y}%`,
                  '--dx': `${50 - x}%`,
                  '--dy': `${50 - y}%`,
                  animationDuration: `${60 / actualRpm}s`,
                  animationPlayState: playing
                    ? 'running'
                    : 'paused'
                }}
              />
            ) : (
              <span>Elegí tu vinilo</span>
            )}
          </div>

          <div className="bar">
            <span>1920 × 1080 · 60 FPS</span>

            <button onClick={() => P(!playing)}>
              {playing ? 'Pausa' : 'Reproducir'}
            </button>
          </div>
        </section>

        <aside>
          <h2>Vinyl settings</h2>

          <label>
            Imagen PNG / JPG / WebP

            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={e => F(e.target.files[0] || null)}
              disabled={busy}
            />
          </label>

          <label>
            Formato de exportación

            <select
              value={format}
              onChange={e => setFormat(e.target.value)}
              disabled={busy}
            >
              <option value="webm">
                WebM — Fondo transparente
              </option>

              <option value="mp4">
                MP4 — Fondo negro
              </option>
            </select>
          </label>

          <label>
            Velocidad

            <select
              value={rpm}
              onChange={e => R(+e.target.value)}
              disabled={busy}
            >
              {[10, 15, 20, 25, 100 / 3, 45].map(v => (
                <option key={v} value={v}>
                  {v === 100 / 3 ? '33⅓' : v} RPM
                </option>
              ))}
            </select>
          </label>

          <label>
            Tamaño: {size}%

            <input
              type="range"
              min="20"
              max="100"
              value={size}
              onChange={e => S(+e.target.value)}
              disabled={busy}
            />
          </label>

          <h3>Centro de rotación</h3>

          {[
            ['X', x, X],
            ['Y', y, Y]
          ].map(([axis, value, set]) => (
            <label key={axis}>
              Centro {axis}: {value.toFixed(2)}%

              <input
                type="range"
                min="45"
                max="55"
                step="0.01"
                value={value}
                onChange={e => set(+e.target.value)}
                disabled={busy}
              />

              <input
                type="number"
                min="45"
                max="55"
                step="0.01"
                value={value}
                onChange={e => set(
                  Math.max(45, Math.min(55, +e.target.value))
                )}
                disabled={busy}
              />
            </label>
          ))}

          <button
            disabled={busy}
            onClick={() => {
              X(50)
              Y(50)
            }}
          >
            Restablecer centro
          </button>

          <label>
            Minutos

            <input
              type="number"
              min="0"
              max="60"
              value={minutes}
              onChange={e => M(
                Math.max(0, Math.min(
                  60, Math.floor(+e.target.value) || 0
                ))
              )}
              disabled={busy}
            />
          </label>

          <label>
            Segundos

            <input
              type="number"
              min="0"
              max="59"
              value={seconds}
              onChange={e => T(
                Math.max(0, Math.min(
                  59, Math.floor(+e.target.value) || 0
                ))
              )}
              disabled={busy}
            />
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={loop}
              onChange={e => L(e.target.checked)}
              disabled={busy}
            />

            Bucle perfecto
          </label>

          <p>
            Duración: {(frames / 60).toFixed(3)} s
            · {frames} frames
          </p>

          <button
            className="export"
            disabled={!file || busy}
            onClick={render}
          >
            {busy
              ? 'Procesando…'
              : transparent
                ? 'Export WebM'
                : 'Export MP4'}
          </button>

          {status && (
            <p style={{
              fontSize: '13px',
              color: '#e8c99b',
              marginTop: '12px'
            }}>
              {status}
            </p>
          )}

          {(busy || progress === 100) && (
            <>
              <progress max="100" value={progress} />
              <span>{progress}%</span>
            </>
          )}

          {busy && log && (
            <div style={{
              background: '#111',
              color: '#aaa',
              fontSize: '11px',
              padding: '10px',
              borderRadius: '6px',
              overflowWrap: 'anywhere',
              marginTop: '8px'
            }}>
              {log}
            </div>
          )}

          {error && (
            <p className="error">{error}</p>
          )}

        </aside>
      </main>
    </div>
  )
}
