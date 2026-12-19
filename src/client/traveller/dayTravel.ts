import type { ItineraryActivity } from '@/client/api/tripFlowApi';

export const FAR_TRAVEL_MINUTES = 60;
export const DAILY_TRAVEL_WARNING = 120;

export function hasTimeSlot(activity: ItineraryActivity) {
  return Boolean(activity.startTime && activity.endTime);
}

export function summarizeDayTravel(activities: ItineraryActivity[]) {
  const scheduled = activities
    .filter(hasTimeSlot)
    .sort((a, b) => a.itemOrder - b.itemOrder);

  const legs = scheduled.slice(1);

  const knownLegs = legs.filter(
    (a) => a.travelTimeMinutes != null
  );

  const totalTravelMinutes = knownLegs.reduce(
    (sum, a) => sum + (a.travelTimeMinutes ?? 0),
    0
  );

  const distanceComplete =
    legs.length > 0 &&
    legs.every((a) => a.travelDistanceMeters != null);

  return {
    scheduled,

    unscheduledCount:
      activities.length - scheduled.length,

    legCount: legs.length,

    knownLegCount: knownLegs.length,

    longTravelCount: knownLegs.filter(
      (a) =>
        (a.travelTimeMinutes ?? 0) > FAR_TRAVEL_MINUTES
    ).length,

    totalTravelMinutes,

    totalTravelDistanceMeters: distanceComplete
      ? legs.reduce(
        (sum, a) => sum + (a.travelDistanceMeters ?? 0),
        0
      )
      : null,
  };
}