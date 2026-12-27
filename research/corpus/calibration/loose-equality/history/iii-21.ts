export const lines = (message: {
  id?: string;
}): (string | false | undefined)[] => [message.id && `id: ${message.id}`];
