import { useEffect, useState } from 'react';
import { BASE, messageOf } from '../lib/api';
import { updateProfile, type User } from '../lib/auth';
import { toast } from '../lib/toast';

/** The person's picture, or their initial when there is none or it cannot be loaded. */
export function Avatar({ user }: { user: User }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [user.avatarUrl]);
  if (!user.avatarUrl || broken) return <>{user.displayName.slice(0, 1).toUpperCase()}</>;
  return <img className="h-full w-full rounded-full object-cover" src={BASE + user.avatarUrl} alt="" onError={() => setBroken(true)} />;
}

const SIDE = 256;

/** Cuts the middle square and shrinks it here, so only a small picture is ever sent. */
async function square(file: File): Promise<string> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('That file could not be read as a picture. Use a JPEG, PNG or WebP.');
  });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const draw = canvas.getContext('2d')!;
  // JPEG has no transparency, so see-through parts get a plain backing.
  draw.fillStyle = '#fff';
  draw.fillRect(0, 0, SIDE, SIDE);
  draw.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

export async function uploadPhoto(file: File) {
  try {
    await updateProfile('avatar', 'PUT', { image: await square(file) });
    toast('Photo updated.');
  } catch (error) {
    toast(error instanceof Error && error.message.startsWith('That file') ? error.message : messageOf(error), 'error');
  }
}
