import type { Place } from './core/store'

// Example places for phone-testing builds (VITE_SAMPLE_PLACES=1). Pins are near, not exactly at, these addresses.
export const samplePlaces: Place[] = [
  { id: 's-noa', name: 'נועה', address: 'דיזנגוף 100, תל אביב', lat: 32.079, lon: 34.774 },
  { id: 's-itay', name: 'איתי', address: 'אבן גבירול 70, תל אביב', lat: 32.082, lon: 34.7815 },
  { id: 's-maya', name: 'מאיה', address: 'ביאליק 20, רמת גן', lat: 32.0835, lon: 34.813 },
  { id: 's-dana', name: 'דנה', address: 'ויצמן 30, גבעתיים', lat: 32.0715, lon: 34.8105 },
  { id: 's-omer', name: 'עומר', address: 'הרצל 50, תל אביב', lat: 32.057, lon: 34.769 },
  { id: 's-yoav', name: 'יואב', address: 'סוקולוב 40, רמת השרון', lat: 32.146, lon: 34.839 },
  { id: 's-cinema', name: 'סינמה סיטי גלילות', address: 'גלילות', lat: 32.142, lon: 34.806 },
  { id: 's-azrieli', name: 'עזריאלי', address: 'דרך מנחם בגין 132, תל אביב', lat: 32.0745, lon: 34.792 },
  { id: 's-gordon', name: 'חוף גורדון', address: 'חוף גורדון, תל אביב', lat: 32.084, lon: 34.768 },
]
