import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import MapView, { Marker, Polyline, type LatLng } from 'react-native-maps'
import { C, R } from '@/lib/theme'

export type MapPoint = { lat: number; lon: number; color?: string }

const ll = (p: { lat: number; lon: number }): LatLng => ({ latitude: p.lat, longitude: p.lon })

/** The system map (Apple Maps on iPhone, Google Maps on Android) with our route line and friend-coloured pins. */
export function MapBox({ points, line, onMove, fitKey, height = 260 }: { points: MapPoint[]; line?: [number, number][]; onMove?: (p: { lat: number; lon: number }) => void; fitKey?: string; height?: number }) {
  const map = useRef<MapView>(null)
  // Markers are drawn to a bitmap: keep tracking until their views have laid out, then stop (cheaper), and again when they change.
  const [track, setTrack] = useState(true)
  const sig = points.map((p) => p.lat + p.lon).join('|')
  useEffect(() => {
    setTrack(true)
    const id = setTimeout(() => setTrack(false), 600)
    return () => clearTimeout(id)
  }, [sig])
  const key = fitKey ?? points.map((p) => p.lat + ',' + p.lon).join('|')
  useEffect(() => {
    const id = setTimeout(() => map.current?.fitToCoordinates(points.map(ll).concat(line?.map(([a, b]) => ({ latitude: a, longitude: b })) ?? []), { edgePadding: { top: 50, right: 50, bottom: 50, left: 50 }, animated: false }), 150)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return (
    <View style={[s.box, { height }]}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        userInterfaceStyle="dark"
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        onPress={onMove ? (e) => onMove({ lat: e.nativeEvent.coordinate.latitude, lon: e.nativeEvent.coordinate.longitude }) : undefined}
        initialRegion={{ latitude: points[0].lat, longitude: points[0].lon, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
      >
        {line && <Polyline coordinates={line.map(([a, b]) => ({ latitude: a, longitude: b }))} strokeColor="#6ec1ff" strokeWidth={5} />}
        {points.map((p, i) => (
          <Marker
            key={i}
            coordinate={ll(p)}
            draggable={!!onMove}
            onDragEnd={(e) => onMove?.({ lat: e.nativeEvent.coordinate.latitude, lon: e.nativeEvent.coordinate.longitude })}
            tracksViewChanges={track}
          >
            <View style={[s.pin, { backgroundColor: p.color ?? C.text }]} />
          </Marker>
        ))}
      </MapView>
    </View>
  )
}

const s = StyleSheet.create({
  box: { borderRadius: R.group, overflow: 'hidden', backgroundColor: C.surface },
  pin: { width: 26, height: 26, borderRadius: 13, borderWidth: 4, borderColor: '#fff' }, // plain dots: text inside a marker is drawn to a bitmap and can come out blank
})
