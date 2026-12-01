const directImagePattern = /\.(?:jpe?g|png|webp|gif)$/i;

export function serviceImageUrl(imageUrl?: string, linkUrl?: string): string {
  const image = imageUrl?.trim() || '';
  if (image) return image;

  const link = linkUrl?.trim() || '';
  try {
    const url = new URL(link);
    if ((url.protocol === 'http:' || url.protocol === 'https:') && directImagePattern.test(url.pathname)) {
      return link;
    }
  } catch {
    return '';
  }
  return '';
}
