export function notificationPath(notification) {
  if (notification.resourceType === 'booking' || notification.resourceType === 'payment') return '/bookings';
  if (notification.resourceType === 'enquiry') return '/marketplace/enquiries';
  if (notification.resourceType === 'order') return '/community?tab=My%20orders';
  if (notification.resourceType === 'equipment') return '/equipment/manage';
  if (notification.resourceType === 'product') return '/community?tab=Produce';
  if (notification.resourceType === 'conversation') return '/community';
  if (notification.resourceType === 'work_post') return '/dashboard#work-board';
  return '/dashboard';
}
