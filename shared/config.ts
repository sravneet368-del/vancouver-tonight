export const site = {
  name: 'Vancouver Tonight',
  description:
    'Friday and Saturday nightlife in Granville, Gastown and Yaletown. Compare cover, music, drinks and the door.',
  currency: 'CAD',
  stationMap:
    'https://www.translink.ca/-/media/translink/documents/schedules-and-maps/transit-system-maps/regional-maps/2025/january/cc_2025-01.pdf',
  nightBus: 'https://www.translink.ca/nightbus',
  tripPlanner: 'https://www.translink.ca/trip-planner',
} as const

export const areas = ['Granville', 'Gastown', 'Yaletown'] as const
export const doors = ['Strict', 'Smart casual', 'Casual'] as const
export const commentLimit = 160
export const claimLimit = 600
