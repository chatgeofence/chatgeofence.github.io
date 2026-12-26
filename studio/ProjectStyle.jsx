import React, { useRef, useState } from 'react'
import { ImagePlus, RotateCcw, X } from 'lucide-react'
import { Modal } from './Pages'
import {
  defaults,
  titleFonts,
  checkAppearance,
  prepareLogo,
  appearanceVars,
  contrast,
  ink,
} from './appearance.js'
import './project-style.css'

export function GameHeading({ name, appearance, preview = false }) {
  const Heading = preview ? 'strong' : 'h1'
  return (
    <div className="game-heading" style={appearanceVars(appearance)}>
      {appearance.logo && (
        <img src={appearance.logo} alt="" width={64} height={64} />
      )}
      <Heading>{appearance.title.trim() || name}</Heading>
    </div>
  )
}

export function ProjectStyle({ project, save, close }) {
  const [style, set] = useState(project.appearance || defaults)
  const [busy, wait] = useState(false)
  const [plain, reset] = useState(false)
  const [error, report] = useState('')
  const input = useRef(null)
  const low = contrast(style.background, style.color) < 3
  const change = (patch) => {
    reset(false)
    set((old) => ({ ...old, ...patch }))
    report('')
  }
  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    wait(true)
    report('')
    try {
      change({ logo: await prepareLogo(file) })
    } catch (err) {
      report(err.message)
    } finally {
      wait(false)
    }
  }
  function submit(e) {
    e.preventDefault()
    if (busy) return
    try {
      const appearance = { ...style, title: style.title.trim() }
      checkAppearance(appearance)
      const next = { ...project, appearance }
      if (plain) delete next.appearance
      save(next)
    } catch (err) {
      report(err.message)
    }
  }
  return (
    <Modal title="Project style" close={close}>
      <form className="style-form" onSubmit={submit}>
        <section aria-label="Player preview" className="style-preview">
          {plain ? (
            <strong className="plain-preview">{project.name}</strong>
          ) : (
            <GameHeading name={project.name} appearance={style} preview />
          )}
        </section>
        <label>
          Game title
          <input
            value={style.title}
            maxLength={80}
            placeholder={project.name}
            onChange={(e) => change({ title: e.target.value })}
          />
        </label>
        <div className="type-pair">
          <label>
            Title font
            <select
              value={style.font}
              onChange={(e) => change({ font: e.target.value })}
            >
              {Object.entries(titleFonts).map(([k, font]) => (
                <option key={k} value={k}>
                  {font.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>
              Title size <span className="size-value">{style.size} px</span>
            </span>
            <input
              aria-label="Title size"
              type="range"
              min="20"
              max="44"
              value={style.size}
              onChange={(e) => change({ size: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="style-colors">
          {Object.entries({
            background: 'Banner',
            color: 'Title color',
            accent: 'Buttons',
          }).map(([key, label]) => (
            <label key={key}>
              {label}
              <span className="swatch-field">
                <input
                  type="color"
                  aria-label={label}
                  value={style[key]}
                  onChange={(e) => change({ [key]: e.target.value })}
                />
                <span aria-hidden="true">{style[key]}</span>
              </span>
            </label>
          ))}
        </div>
        {low && (
          <div className="contrast-warning">
            <small role="alert">
              The title is hard to read on this banner.
            </small>
            <button
              type="button"
              className="secondary"
              onClick={() => change({ color: ink(style.background) })}
            >
              Fix contrast
            </button>
          </div>
        )}
        <div className="style-logo">
          <input
            type="file"
            hidden
            ref={input}
            aria-label="Choose project logo"
            accept="image/png,image/jpeg,image/webp"
            onChange={pick}
          />
          <div className="row">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => input.current.click()}
            >
              <ImagePlus />
              {busy ? 'Preparing…' : style.logo ? 'Replace logo' : 'Add logo'}
            </button>
            {style.logo && (
              <button
                className="danger"
                disabled={busy}
                type="button"
                onClick={() => change({ logo: '' })}
              >
                <X />
                Remove logo
              </button>
            )}
          </div>
          <small>
            One PNG, JPEG or WebP up to 500 KB. We’ll fit it inside 256 × 256
            pixels without cropping.
          </small>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              set(defaults)
              report('')
              reset(true)
            }}
          >
            <RotateCcw />
            Reset style
          </button>
          <button className="primary grow" disabled={busy || low}>
            Save style
          </button>
        </div>
        <small>Use My projects → Save a copy for a cloud backup.</small>
      </form>
    </Modal>
  )
}
