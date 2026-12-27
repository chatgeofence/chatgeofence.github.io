import React, { useEffect, useRef, useState } from 'react'
import { Map as GeoMap, setWorkerUrl } from 'maplibre-gl'
import worker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
setWorkerUrl(worker)
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  Background,
  Controls,
  ReactFlow,
  Position,
  MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  Plus,
  Minus,
  Scan,
  Grid2X2,
  LocateFixed,
  Navigation,
  UserRound,
  LockKeyhole,
  ArrowRight,
  ArrowLeftRight,
} from 'lucide-react'
import { center, ruleLabel, twoWay } from './model'

const style = 'https://tiles.openfreemap.org/styles/positron'

export function MapCanvas({
  p,
  tool,
  selected,
  select,
  clickMap,
  draw,
  finish,
  relocate,
  sim,
  fitId,
  focus,
  notify,
  readOnly = false,
  preview = false,
  locate,
}) {
  const el = useRef(),
    map = useRef(),
    drag = useRef(),
    [ghost, setGhost] = useState(),
    [, redraw] = useState(0)
  const [grid, setGrid] = useState(false),
    [failed, setFailed] = useState(false)
  function fit() {
    const coords = [
      ...p.zones.flatMap((z) => z.points),
      ...p.people.map((a) => a.at),
    ]
    if (!coords.length) return
    const bounds = [Math.min, Math.max].map((fn) =>
      [0, 1].map((i) => fn(...coords.map((pt) => pt[i]))),
    )
    const small = el.current.clientWidth < 640
    const sidebar = !!sim && !small && el.current.clientWidth > 815
    map.current.fitBounds(bounds, {
      padding: preview
        ? { left: 46, right: 58, top: 22, bottom: 43 }
        : readOnly
          ? { left: 43, right: 81, top: 36, bottom: 68 }
          : {
              left: small ? 42 : 115,
              right: small ? 60 : sidebar ? 310 : 115,
              top: small ? 63 : 95,
              bottom: small
                ? sim
                  ? Math.round(el.current.clientHeight * 0.32)
                  : 120
                : 143,
            },
      maxZoom: preview ? 20 : 17,
      duration: 0,
    })
  }
  useEffect(() => {
    const m = new GeoMap({
      container: el.current,
      style,
      center: [-97.743, 30.2665],
      zoom: 14,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      renderWorldCopies: false,
      attributionControl: { compact: true },
    })
    map.current = m
    m.touchZoomRotate.disableRotation()
    m.doubleClickZoom.disable()
    const update = () => redraw((v) => v + 1)
    m.on('move', update)
    m.on('resize', update)
    m.on('error', (e) => {
      if (!e.tile || e.sourceId === 'openmaptiles') setFailed(true)
    })
    m.on('load', () => {
      for (const [name, color] of [
        ['park', '#cde8d4'],
        ['water', '#aed9ee'],
        ['building', '#e1e6e9'],
      ]) {
        if (m.getLayer(name)) m.setPaintProperty(name, 'fill-color', color)
      }
      setFailed(false)
    })
    m.on('sourcedata', (e) => {
      if (e.tile?.state === 'loaded') setFailed(false)
    })
    update()
    return () => m.remove()
  }, [])
  useEffect(() => {
    if (!preview) {
      fit()
      return
    }
    // A modal opens after its children mount. Fit once its viewport is laid out.
    const frame = requestAnimationFrame(() => {
      map.current.resize()
      fit()
    })
    return () => cancelAnimationFrame(frame)
  }, [fitId, !!sim, preview])
  useEffect(() => {
    if (focus?.points) {
      const bounds = [Math.min, Math.max].map((fn) =>
        [0, 1].map((i) => fn(...focus.points.map((pt) => pt[i]))),
      )
      const margin = Math.min(140, Math.round(el.current.clientWidth * 0.14))
      map.current.fitBounds(bounds, {
        padding: {
          top: 60,
          right: Math.max(64, margin),
          bottom: 112,
          left: margin,
        },
        maxZoom: 19,
        duration: 0,
      })
    } else if (focus)
      map.current.easeTo({
        center: focus.at,
        zoom: focus.zoom ?? Math.max(15, map.current.getZoom()),
        duration: 420,
      })
  }, [focus])
  useEffect(() => {
    function place(e) {
      clickMap(e.lngLat.toArray())
    }
    const m = map.current
    m.on('click', place)
    m.getCanvas().style.cursor =
      (tool === 'select' || readOnly) && !sim ? 'grab' : 'crosshair'
    return () => {
      m.off('click', place)
    }
  })
  function project(pt) {
    const a = map.current.project(pt)
    return [a.x, a.y]
  }
  function local(e) {
    let box = el.current.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }
  function start(e, id, index) {
    if (tool !== 'select') return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id, index, origin: local(e) }
  }
  function motion(e) {
    if (!drag.current) return
    const [x, y] = local(e),
      [a, b] = drag.current.origin
    if (Math.hypot(x - a, y - b) > 3)
      setGhost({ ...drag.current, at: map.current.unproject([x, y]).toArray() })
  }
  function end() {
    if (ghost) relocate(ghost)
    drag.current = null
    setGhost(null)
  }
  function cancel() {
    drag.current = null
    setGhost(null)
  }
  const vertices = (z) =>
    z.points.map((v, i) =>
      project(ghost?.id === z.id && ghost.index === i ? ghost.at : v),
    )
  const zoneAt = (id) => project(center(p.zones.find((z) => z.id === id)))
  return (
    <div className={readOnly ? 'mapwrap readOnly' : 'mapwrap'}>
      <div ref={el} className="mapbase" />
      {grid && <div className="grid" />}
      {map.current && (
        <svg
          className="overlay"
          width="100%"
          height="100%"
          onPointerMove={motion}
          onPointerUp={end}
          onPointerCancel={cancel}
        >
          {p.zones.map((z) => (
            <g key={z.id} style={{ color: z.color }}>
              <polygon
                points={vertices(z).join(' ')}
                fill="currentColor"
                fillOpacity={z.active ? 0.21 : 0.11}
                stroke="currentColor"
                strokeWidth={selected === z.id ? 3 : 2.4}
                strokeDasharray={z.active ? '' : '7 5'}
                className={tool === 'draw' ? '' : 'hit'}
                onClick={(e) =>
                  sim || tool === 'person'
                    ? clickMap(map.current.unproject(local(e)).toArray())
                    : select(z.id)
                }
              />
            </g>
          ))}
          {p.rules.map((r) => {
            const [x, y] = zoneAt(r.from),
              [a, b] = zoneAt(r.to)
            const dx = a - x,
              dy = b - y,
              d = Math.hypot(dx, dy) || 1,
              k = Math.min(52, d * 0.2)
            const cx = (x + a) / 2 + (dy / d) * k,
              cy = (y + b) / 2 - (dx / d) * k
            const path =
              'M' + x + ',' + y + ' Q' + cx + ',' + cy + ' ' + a + ',' + b
            const mx = (x + a + 2 * cx) / 4,
              my = (y + b + 2 * cy) / 4
            const isChat = r.action === 'chat' || r.chat
            const both = twoWay(r) || r.both
            const Arrow = both ? ArrowLeftRight : ArrowRight
            const color =
              selected === r.id ? '#008477' : isChat ? '#3069b0' : '#233d49'
            return (
              <g
                key={r.id}
                onClick={() => select(r.id)}
                className={
                  'line ' + (tool === 'select' && !sim ? 'interactive' : '')
                }
              >
                <path d={path} fill="none" stroke="white" strokeWidth="5" />
                <path
                  d={path}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.4"
                  strokeDasharray="6 4"
                />
                <path
                  d={path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="16"
                />
                <g
                  transform={
                    'translate(' +
                    mx +
                    ' ' +
                    my +
                    ') rotate(' +
                    (Math.atan2(dy, dx) * 180) / Math.PI +
                    ')'
                  }
                >
                  <circle r="13" fill={color} stroke="white" strokeWidth="2" />
                  <Arrow
                    x="-8"
                    y="-8"
                    size={16}
                    color="white"
                    strokeWidth={2.6}
                  />
                </g>
              </g>
            )
          })}
          {p.zones.map((z, i) => {
            const [x, pointY] = zoneAt(z.id),
              y = readOnly ? pointY - 23 : pointY,
              w = Math.min(172, 50 + z.name.length * 7.2)
            if (preview === 'template')
              return (
                <g key={z.id} transform={'translate(' + x + ' ' + pointY + ')'}>
                  <circle
                    r={11}
                    fill={z.color}
                    stroke="white"
                    strokeWidth="2"
                  />
                  <text
                    y="4"
                    fill="white"
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="700"
                  >
                    {i + 1}
                  </text>
                </g>
              )
            if (preview)
              return (
                <circle
                  key={z.id}
                  cx={x}
                  cy={pointY}
                  r="5"
                  stroke="white"
                  strokeWidth="2"
                  fill={z.color}
                />
              )
            return (
              <g key={z.id}>
                <g
                  className={
                    !sim && tool !== 'person' && tool !== 'draw'
                      ? 'hit label'
                      : 'label'
                  }
                  onClick={() => select(z.id)}
                  transform={'translate(' + x + ' ' + y + ')'}
                >
                  <rect
                    x={-w / 2}
                    y="-16"
                    width={w}
                    height="32"
                    rx="8"
                    fill="white"
                    stroke={z.color}
                    strokeWidth={selected === z.id ? 2 : 1}
                  />
                  {z.active ? (
                    <circle cx={-w / 2 + 16} r="5" fill={z.color} />
                  ) : (
                    <LockKeyhole
                      x={-w / 2 + 10}
                      y={-7}
                      size={14}
                      color={z.color}
                    />
                  )}
                  <text x="8" y="4.5" textAnchor="middle">
                    {z.name.length > 18 ? z.name.slice(0, 16) + '…' : z.name}
                  </text>
                </g>
                {selected === z.id &&
                  !sim &&
                  tool === 'select' &&
                  vertices(z).map(([a, b], i) => (
                    <circle
                      key={i}
                      cx={a}
                      cy={b}
                      r="6"
                      fill="white"
                      stroke={z.color}
                      strokeWidth="2.5"
                      className="hit drag"
                      onPointerDown={(e) => start(e, z.id, i)}
                    />
                  ))}
              </g>
            )
          })}
          {p.people.map((a) => {
            const [x, y] = project(ghost?.id === a.id ? ghost.at : a.at)
            if (readOnly)
              return (
                <g key={a.id}>
                  <circle cx={x} cy={y} r={15} fill="#126caf" opacity={0.16} />
                  <circle
                    cx={x}
                    cy={y}
                    r={7}
                    fill="#126caf"
                    stroke="white"
                    strokeWidth={3}
                  />
                </g>
              )
            return (
              <g
                key={a.id}
                className={tool === 'select' ? 'hit drag label' : 'label'}
                transform={'translate(' + x + ' ' + y + ')'}
                onPointerDown={(e) => start(e, a.id)}
                onClick={() => select(a.id)}
              >
                <circle
                  r="20"
                  fill={selected === a.id ? '#008477' : '#192d3b'}
                  stroke="white"
                  strokeWidth="3"
                />
                <UserRound size={20} x="-10" y="-10" color="white" />
                <text
                  textAnchor="middle"
                  y="36"
                  stroke="white"
                  strokeWidth="4"
                  paintOrder="stroke"
                >
                  {a.name.slice(0, 18)}
                </text>
              </g>
            )
          })}
          {draw.length > 0 && (
            <g>
              <polygon
                points={draw.map(project).join(' ')}
                stroke="#008477"
                fill="#00847722"
                strokeWidth="2.5"
                strokeDasharray="6 3"
              />
              {draw.map((v, i) => (
                <circle
                  key={i}
                  cx={project(v)[0]}
                  cy={project(v)[1]}
                  r={i ? 5 : 8}
                  fill={i ? 'white' : '#008477'}
                  stroke={i ? '#008477' : 'white'}
                  strokeWidth="2"
                  className={i ? '' : 'hit'}
                  onClick={finish}
                />
              ))}
            </g>
          )}
        </svg>
      )}
      <div className="mapbuttons floating">
        <button
          type="button"
          title="Zoom in"
          onClick={() => map.current.zoomIn()}
        >
          <Plus />
        </button>
        <button
          type="button"
          title="Zoom out"
          onClick={() => map.current.zoomOut()}
        >
          <Minus />
        </button>
        <button type="button" title="Fit all locations" onClick={fit}>
          <Scan />
        </button>
        {locate && (
          <button title="Center on my location" onClick={locate}>
            <Navigation />
          </button>
        )}
        {!readOnly && (
          <>
            <button
              title="Toggle grid"
              className={grid ? 'active' : ''}
              onClick={() => setGrid(!grid)}
            >
              <Grid2X2 />
            </button>
            <button
              title="Go to coordinates"
              onClick={() => {
                const val = prompt('Latitude, longitude (e.g. 30.267, -97.743)')
                if (val === null) return
                const parts = val
                  .split(',')
                  .map((s) => (s.trim() ? Number(s) : NaN))
                if (
                  parts.length !== 2 ||
                  !parts.every(Number.isFinite) ||
                  Math.abs(parts[0]) > 85 ||
                  Math.abs(parts[1]) > 180
                )
                  return notify('Check latitude and longitude.')
                map.current.flyTo({
                  center: parts.reverse(),
                  zoom: 15,
                  duration: 500,
                })
              }}
            >
              <LocateFixed />
            </button>
          </>
        )}
      </div>
      {failed && (
        <span className="offline">
          Basemap unavailable · check your connection
        </span>
      )}
    </div>
  )
}

export function Diagram({ p, select, selected, link, relocate }) {
  const nodes = p.zones.map((z, i) => ({
    id: z.id,
    position: {
      x: z.layout?.[0] ?? i * 315,
      y: z.layout?.[1] ?? (i % 2) * 100,
    },
    sourcePosition: Position.Right,
    targetPosition: Position.Left,
    style: {
      border: '2px solid ' + z.color,
      borderRadius: 12,
      boxShadow: selected === z.id ? '0 0 0 4px #00847735' : 'none',
      background: 'white',
      padding: 16,
      width: 180,
    },
    data: {
      label: (
        <div className="node">
          <strong>{z.name}</strong>
          <small>
            {z.active ? 'Active' : 'Inactive'} · {Object.keys(z.vars).length}{' '}
            variable{Object.keys(z.vars).length === 1 ? '' : 's'}
          </small>
        </div>
      ),
    },
  }))
  const edges = p.rules.map((r) => ({
    id: r.id,
    source: r.from,
    target: r.to,
    label: ruleLabel(r),
    markerStart: twoWay(r) ? { type: MarkerType.ArrowClosed } : undefined,
    style: {
      stroke: r.id === selected ? '#008477' : '#485d68',
      strokeWidth: 2,
    },
    markerEnd: { type: MarkerType.ArrowClosed },
  }))
  return (
    <ReactFlow
      defaultNodes={nodes}
      defaultEdges={edges}
      onConnect={(c) => link(c.source, c.target)}
      onNodeClick={(_, n) => select(n.id)}
      onEdgeClick={(_, e) => select(e.id)}
      onPaneClick={() => select(null)}
      onNodeDragStop={(_, n) =>
        relocate({ id: n.id, layout: [n.position.x, n.position.y] })
      }
      fitView
      fitViewOptions={{ padding: 0.25, maxZoom: 1.2 }}
      deleteKeyCode={null}
    >
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}
