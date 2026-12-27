export const site = {
  name: 'Vancouver Tonight',
  description:
    'Friday and Saturday nightlife in Granville, Gastown and Yaletown. Compare cover, music, drinks and the door.',
  currency: 'CAD',
  nightBus: 'https://www.translink.ca/nightbus',
  tripPlanner: 'https://www.translink.ca/trip-planner',
} as const

export const areas = ['Granville', 'Gastown', 'Yaletown'] as const
export const doors = ['Strict', 'Smart casual', 'Casual'] as const
export const commentLimit = 160
export const claimLimit = 600
