import { MemoryFileProvider } from './providers.js';
import type { FileItem } from './types.js';

const KB = 1024, MB = 1024 * KB;
const day = (n: number) => new Date(Date.UTC(2026, 10, 27) - n * 86_400_000).toISOString();

function file(path: string, size: number, ageDays: number, contentType: string, extra: Record<string, string> = {}): FileItem {
  return { name: path.split('/').pop()!, path, isFolder: false, size, modified: day(ageDays), created: day(ageDays + 30), contentType, metadata: extra };
}

/** Sample tree for demos, docs and tests. Paged by 20 so "Load more" can be seen in the Photos folder. */
export function createDemoProvider(pageSize = 20): MemoryFileProvider {
  const photos = Array.from({ length: 35 }, (_, i) =>
    file(`Photos/IMG_${String(1000 + i)}.jpg`, (2 + (i % 5)) * MB, i, 'image/jpeg', { 'Storage class': 'STANDARD' }));
  return new MemoryFileProvider([
    file('README.md', 3 * KB, 1, 'text/markdown'),
    file('Documents/Q3-report.pdf', 4.8 * MB, 1, 'application/pdf', { 'Storage tier': 'Hot', ETag: '0x8DD4F1A41' }),
    file('Documents/budget.xlsx', 1.9 * MB, 7, 'application/vnd.ms-excel'),
    file('Documents/contract.docx', 212 * KB, 15, 'application/msword'),
    file('Documents/roadmap.pptx', 6.2 * MB, 40, 'application/vnd.ms-powerpoint'),
    file('Documents/Archive/2024-backup.zip', 220 * MB, 400, 'application/zip', { 'Storage tier': 'Cool' }),
    file('Source/app.ts', 12 * KB, 2, 'text/plain'),
    file('Source/server.py', 8 * KB, 3, 'text/x-python'),
    file('Source/data.json', 90 * KB, 20, 'application/json'),
    file('Media/intro.mp4', 85 * MB, 60, 'video/mp4'),
    file('Media/theme.mp3', 6 * MB, 90, 'audio/mpeg'),
    ...photos,
  ], pageSize);
}
