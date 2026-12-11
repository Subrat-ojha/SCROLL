const DEVICE_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/;

export function getDeviceId(request: Request) {
  const header = request.headers.get("x-scroll-device");
  if (header && DEVICE_PATTERN.test(header)) return header;
  return "anonymous-preview";
}

export const DEVICE_HEADER = "x-scroll-device";
