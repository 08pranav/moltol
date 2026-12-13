import type { Crop } from '../../engine'

/** Real market photos from Wikimedia Commons. Credits are in public/photos/CREDITS.md and the README. */
const SRC: Record<Crop, string> = {
  onion: '/photos/onion.jpg',
  tomato: '/photos/tomato.jpg',
  potato: '/photos/potato.jpg',
}

export function CropPhoto({ crop, alt }: { crop: Crop; alt: string }) {
  return <img className="crop-photo" src={SRC[crop]} alt={alt} loading="eager" decoding="async" />
}
