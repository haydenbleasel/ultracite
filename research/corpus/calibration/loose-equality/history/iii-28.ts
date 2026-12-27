export const restore = (element: {
  roughness: number;
}): { roughness: number } => ({ roughness: element.roughness || 1 });
