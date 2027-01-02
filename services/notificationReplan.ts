export function replanTrainingNotifications(): void {
  void import('@/services/notificationRefresh')
    .then((module) => module.refreshAllNotifications())
    .catch(() => undefined);
}
