import toast from 'react-hot-toast';

export const useNotifications = () => {
  const requestPermission = async () => {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  };

  const showNotification = (title: string, body: string, icon = 'https://www.svgrepo.com/show/355037/google.svg') => {
    // Always show toast as fallback/primary
    toast(body, {
      icon: '🔔',
      duration: 4000,
      position: 'top-right'
    });

    // Try browser notification
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon });
      } catch (e) {
        console.warn('Browser notification failed', e);
      }
    }
  };

  return { requestPermission, showNotification };
};
