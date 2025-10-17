// ---------- utils/helpers.js ----------
// Improved helper utilities with English comments and safer edge-case handling.
export const sendNotification = (title, body) => {
  // Use Notification API if permission granted; fail silently otherwise.
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch (err) {
    // Avoid crashing UI if Notifications are blocked by browser policies.
  }
};

export const formatFileSize = (bytes) => {
  // Format bytes into a human readable string with 2 decimal precision.
  if (bytes === 0) return '0 B';
  if (!bytes || Number.isNaN(Number(bytes)) || !isFinite(bytes)) return 'N/A';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${parseFloat(value.toFixed(2))} ${sizes[i]}`;
};

export const formatViewCount = (count) => {
  // Format view counts using Arabic compact notation when possible.
  if (count === null || count === undefined || Number.isNaN(Number(count))) return null;
  try {
    const formatter = new Intl.NumberFormat('ar-EG', {
      notation: 'compact',
      compactDisplay: 'short'
    });
    return formatter.format(count);
  } catch (err) {
    // Fallback to plain number with separators if Intl fails.
    return Number(count).toLocaleString('en-US');
  }
};
