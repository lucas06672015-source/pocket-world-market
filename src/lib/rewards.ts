export const POINTS_PER_DOWNLOAD = 10;
export const POINTS_PER_CREDIT = 100;

export function canExchangePoints(points: number): boolean {
  return Number.isSafeInteger(points) && points >= POINTS_PER_CREDIT;
}

export function downloadPoints(isOwner: boolean, previouslyRewarded: boolean): number {
  return isOwner || previouslyRewarded ? 0 : POINTS_PER_DOWNLOAD;
}