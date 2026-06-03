export async function sendNotification(payload: {
  userId?: string;
  type: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}) {
  const baseUrl = process.env.NOTIFICATION_SERVICE_URL ?? 'http://localhost:3006';
  try {
    await fetch(`${baseUrl}/api/notifications/internal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Key': process.env.INTERNAL_KEY ?? 'internal' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.error('Failed to send notification:', err);
  }
}
