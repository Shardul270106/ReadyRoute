import { useEffect, useMemo, useRef, useState } from 'react'
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'

const MUMBAI_CENTER = [19.038, 72.855]

const point = (obj) => (obj?.lat && obj?.lng ? [obj.lat, obj.lng] : MUMBAI_CENTER)

function mapBearing(from, to) {
  const radians = Math.PI / 180
  const a = Math.atan2(
    Math.sin((to.lng - from.lng) * radians) * Math.cos(to.lat * radians),
    Math.cos(from.lat * radians) * Math.sin(to.lat * radians) - Math.sin(from.lat * radians) * Math.cos(to.lat * radians) * Math.cos((to.lng - from.lng) * radians),
  )
  return (a * 180 / Math.PI + 360) % 360
}

const incidentBadgeIcon = (count = 1) => L.divIcon({
  className: 'map-pin-wrap',
  html: `<span class="gh-incident-pin"><b>${count > 1 ? count : '!'}</b></span>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

const hospitalBadgeIcon = (acceptance = 'ACCEPTING', selected = false) => {
  const tone = acceptance === 'DIVERTING' ? 'diverting' : acceptance === 'LIMITED' ? 'limited' : 'accepting'
  return L.divIcon({
    className: 'map-pin-wrap',
    html: `<span class="gh-hosp-pin ${tone} ${selected ? 'selected' : ''}">H</span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  })
}

// Uses U+1F691 (🚑) ambulance emoji alongside the unit code pill on all maps
const unitBadgeIcon = (unitCode = 'ALS-1', status = 'AVAILABLE', heading = 0) => {
  const isAls = String(unitCode).startsWith('ALS')
  const active = ['ASSIGNED', 'EN_ROUTE', 'AT_SCENE', 'PICKED_UP', 'AT_HOSPITAL'].includes(status)
  return L.divIcon({
    className: 'map-pin-wrap',
    html: `<span class="gh-unit-pill ${isAls ? 'als' : 'bls'} ${active ? 'active' : ''}" title="${unitCode} (${heading.toFixed(0)}°)"><span class="gh-amb-emoji" aria-hidden="true">\u{1F691}</span><span>${unitCode}</span></span>`,
    iconSize: [78, 26],
    iconAnchor: [39, 13],
  })
}

function MovingAmbulance({ unit }) {
  const markerRef = useRef(null)
  const [initialPosition] = useState(() => point(unit.location))
  const [heading, setHeading] = useState(0)
  const icon = useMemo(() => unitBadgeIcon(unit.unitCode, unit.status, heading), [unit.unitCode, unit.status, heading])
  const lat = unit.location?.lat
  const lng = unit.location?.lng

  useEffect(() => {
    const marker = markerRef.current
    if (!marker || lat == null || lng == null) return undefined
    const from = marker.getLatLng()
    const to = L.latLng(lat, lng)
    if (Math.abs(from.lat - to.lat) + Math.abs(from.lng - to.lng) < 0.000002) return undefined
    const nextBearing = mapBearing(from, to)
    const startedAt = performance.now()
    const duration = 2600
    let frame = 0
    const animate = (time) => {
      const linear = Math.min(1, (time - startedAt) / duration)
      const eased = linear * linear * (3 - 2 * linear)
      marker.setLatLng([from.lat + (to.lat - from.lat) * eased, from.lng + (to.lng - from.lng) * eased])
      if (linear < 1) frame = requestAnimationFrame(animate)
      else setHeading(nextBearing)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [lat, lng])

  return (
    <Marker ref={markerRef} position={initialPosition} icon={icon} zIndexOffset={1200}>
      <Popup>
        <b>{'\u{1F691}'} {unit.unitCode}</b> ({unit.serviceLevel})<br />
        Status: {unit.status}<br />
        Hub: {unit.hub || 'Mumbai'}<br />
        Source: {unit.locationProvenance}
      </Popup>
    </Marker>
  )
}

function MapViewport({ coords, focusPoints }) {
  const map = useMap()
  const coordsKey = Array.isArray(coords) ? coords.join(',') : coords ? `${coords.lat},${coords.lng}` : ''
  const key = focusPoints.map((p) => p.join(',')).join('|') || coordsKey

  useEffect(() => {
    const pts = focusPoints.length ? focusPoints : coords ? [Array.isArray(coords) ? coords : point(coords)] : [MUMBAI_CENTER]
    if (pts.length > 1) {
      const bounds = L.latLngBounds(pts)
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14, animate: true })
    } else if (pts[0]) {
      map.setView(pts[0], 13, { animate: true })
    }
  }, [map, key]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}

function ClickTarget({ setCoords }) {
  useMapEvents({
    click(event) {
      setCoords?.([event.latlng.lat, event.latlng.lng])
    },
  })
  return null
}

export function MumbaiOperationsMap({
  coords,
  setCoords,
  incidents = [],
  ambulances = [],
  hospitals = [],
  hazards = [],
  routes = [],
  selectedHospitalId = null,
  className = '',
}) {
  const focusPoints = useMemo(() => [
    ...incidents.map((i) => point(i.location)),
    ...routes.flatMap((r) => (r.points?.length > 1 ? [r.points[0], r.points[r.points.length - 1]] : [])),
  ], [incidents, routes])

  return (
    <div className={'map-frame ' + className}>
      <MapContainer center={coords || MUMBAI_CENTER} zoom={12} scrollWheelZoom zoomControl key={setCoords ? 'pick-map' : 'ops-map'}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapViewport coords={coords} focusPoints={focusPoints} />
        {setCoords && <ClickTarget setCoords={setCoords} />}

        {setCoords && coords && <Marker position={coords} icon={incidentBadgeIcon(1)} />}

        {hazards.filter((h) => h.active).map((h) => (
          <Circle
            key={h.hazardId}
            center={[h.lat, h.lng]}
            radius={(h.radiusKm || 0.6) * 1000}
            pathOptions={{ color: '#FC5000', fillColor: '#F5F28E', fillOpacity: 0.35, weight: 2, dashArray: '5 5' }}
          >
            <Popup>
              <b>{h.name}</b> ({h.kind})<br />
              Delay penalty: +{h.delayMinutes} min<br />
              {h.advisory}
            </Popup>
          </Circle>
        ))}

        {hospitals.filter((h) => h.lat && h.lng).map((h) => (
          <Marker
            key={h.hospitalId}
            position={[h.lat, h.lng]}
            icon={hospitalBadgeIcon(h.acceptance, h.hospitalId === selectedHospitalId)}
          >
            <Popup>
              <b>{h.name}</b> ({h.level || 'Hospital'})<br />
              Ward: {h.ward || 'Mumbai'} · Status: {h.acceptance}<br />
              Emergency free: {h.units?.emergency?.available ?? 0} · Trauma free: {h.units?.trauma?.available ?? 0}<br />
              <small>Static listed beds: {h.listedTotalBeds ?? '—'} (UNVERIFIED CSV/KML ref)</small>
            </Popup>
          </Marker>
        ))}

        {incidents.map((inc) => (
          <Marker key={inc.emergencyId} position={point(inc.location)} icon={incidentBadgeIcon(inc.patientCount)} zIndexOffset={1100}>
            <Popup>
              <b>{inc.emergencyId}</b> · {inc.priority?.level}<br />
              {inc.incidentType?.replaceAll('_', ' ')} ({inc.patientCount} patients)<br />
              Status: {inc.status}
            </Popup>
          </Marker>
        ))}

        {ambulances.map((unit) => (
          <MovingAmbulance key={unit.unitCode} unit={unit} />
        ))}

        {routes.map((r, idx) => r.points?.length > 1 && (
          <Polyline
            key={r.id || idx}
            positions={r.points}
            pathOptions={{
              color: r.color || '#524AE9',
              weight: 4,
              opacity: 0.88,
              dashArray: r.dashed ? '7 6' : undefined,
            }}
          />
        ))}
      </MapContainer>
      <span className="map-attribution">Mumbai · OpenStreetMap · Simulated live data</span>
    </div>
  )
}
