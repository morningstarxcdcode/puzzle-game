const DEVICE_KEY = "dplg_device_id";

const createDeviceId = (): string => {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `dev_${timePart}_${randomPart}`;
};

export const getOrCreateDeviceId = (): string => {
  const existing = window.localStorage.getItem(DEVICE_KEY);
  if (existing) {
    return existing;
  }

  const next = createDeviceId();
  window.localStorage.setItem(DEVICE_KEY, next);
  return next;
};
