import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export interface AvatarMeta {
  id: string;
  name: string;
  url: string;
  thumbnail: string | null;
}

export async function GET() {
  const avatarsDir = path.join(process.cwd(), 'public', 'avatars');

  try {
    if (!fs.existsSync(avatarsDir)) {
      return NextResponse.json([] as AvatarMeta[]);
    }

    const files = fs.readdirSync(avatarsDir);
    const glbFiles = files.filter(f => f.toLowerCase().endsWith('.glb'));

    const avatars: AvatarMeta[] = glbFiles.map(file => {
      const base = file.slice(0, -4); // strip .glb
      const name = base
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, c => c.toUpperCase());

      const thumbExts = ['.png', '.jpg', '.jpeg', '.webp'];
      const thumbFile = thumbExts.map(e => base + e).find(f => files.includes(f));

      return {
        id: base,
        name,
        url: `/avatars/${file}`,
        thumbnail: thumbFile ? `/avatars/${thumbFile}` : null,
      };
    });

    return NextResponse.json(avatars);
  } catch {
    return NextResponse.json([] as AvatarMeta[]);
  }
}
