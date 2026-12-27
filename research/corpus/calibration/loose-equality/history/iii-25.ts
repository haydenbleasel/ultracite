export const lines = (message: {
  retry?: number;
}): (string | 0 | undefined)[] => [
  message.retry && `retry: ${message.retry}`,
];
