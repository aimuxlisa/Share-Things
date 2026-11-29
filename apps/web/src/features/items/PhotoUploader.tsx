'use client';

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { MAX_PHOTOS } from '@sharethings/shared';
import { GripVertical, ImagePlus, LoaderCircle, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { api, ApiError } from '@/lib/api';
import { Badge } from '@/components/ui/Display';

export type Photo = { url: string; publicId?: string; width?: number; height?: number };

export type Signature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};

const MAX_MB = 10;

/** Превью фото в сетке: Cloudinary отдаёт уменьшенную копию. */
const thumb = (url: string) => url.replace('/upload/', '/upload/c_fill,w_320,h_240,f_auto,q_auto/');

export async function uploadOne(file: File, sig: Signature): Promise<Photo> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('api_key', sig.apiKey);
  fd.append('timestamp', String(sig.timestamp));
  fd.append('folder', sig.folder);
  fd.append('signature', sig.signature);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
    method: 'POST',
    body: fd,
  });
  if (!r.ok) throw new Error('upload');
  const j = (await r.json()) as {
    secure_url: string;
    public_id: string;
    width: number;
    height: number;
  };
  return { url: j.secure_url, publicId: j.public_id, width: j.width, height: j.height };
}

/** Загрузка до 10 фото с перетаскиванием (TASKS 5.2). Первое фото — обложка. */
export function PhotoUploader({
  value,
  onChange,
}: {
  value: Photo[];
  onChange: (photos: Photo[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const add = async (files: FileList) => {
    setError('');
    const room = MAX_PHOTOS - value.length;
    const list = [...files].filter((f) => f.type.startsWith('image/')).slice(0, room);
    const tooBig = list.filter((f) => f.size > MAX_MB * 1024 * 1024);
    if (tooBig.length) setError(`Файлы больше ${MAX_MB} МБ пропущены: ${tooBig.length}`);
    const ok = list.filter((f) => f.size <= MAX_MB * 1024 * 1024);
    if (!ok.length) return;

    let sig: Signature;
    try {
      sig = await api<Signature>('/items/photos/sign', { method: 'POST' });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'NOT_CONFIGURED') setUnavailable(true);
      else setError(e instanceof ApiError ? e.message : 'Не удалось начать загрузку');
      return;
    }

    setPending(ok.length);
    const uploaded: Photo[] = [];
    // По одному: стабильный порядок и меньше нагрузка на мобильную сеть.
    for (const f of ok) {
      try {
        uploaded.push(await uploadOne(f, sig));
      } catch {
        setError('Часть фото не загрузилась — попробуйте ещё раз');
      }
      setPending((n) => n - 1);
    }
    onChange([...value, ...uploaded]);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = value.findIndex((p) => p.url === active.id);
    const to = value.findIndex((p) => p.url === over.id);
    onChange(arrayMove(value, from, to));
  };

  if (unavailable) {
    return (
      <div className="rounded-[var(--radius-card)] border border-dashed border-line p-6 text-center">
        <p className="font-semibold">Загрузка фото пока не подключена</p>
        <p className="mt-1 text-sm text-muted">
          Нужны ключи Cloudinary (docs/setup-keys.md § 4). Можно продолжить без фото — в карточке
          будет иконка категории.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={value.map((p) => p.url)} strategy={rectSortingStrategy}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {value.map((p, i) => (
              <SortablePhoto
                key={p.url}
                photo={p}
                index={i}
                onRemove={() => onChange(value.filter((x) => x.url !== p.url))}
              />
            ))}
            {Array.from({ length: pending }, (_, i) => (
              <li
                key={`pending-${i}`}
                className="grid aspect-[4/3] place-items-center rounded-[20px] bg-surface-2 text-muted"
              >
                <LoaderCircle className="animate-spin" aria-label="Загрузка" />
              </li>
            ))}
            {value.length + pending < MAX_PHOTOS && (
              <li>
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  className="grid aspect-[4/3] w-full place-items-center content-center gap-2 rounded-[20px] border border-dashed border-line text-muted transition-colors hover:border-accent hover:text-accent-text"
                >
                  <ImagePlus size={28} strokeWidth={1.5} aria-hidden />
                  <span className="text-sm font-medium">Добавить фото</span>
                </button>
              </li>
            )}
          </ul>
        </SortableContext>
      </DndContext>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        aria-label="Выбрать фото вещи"
        onChange={(e) => {
          if (e.target.files?.length) void add(e.target.files);
          e.target.value = '';
        }}
      />
      <p className="text-sm text-muted">
        {value.length} из {MAX_PHOTOS}. Перетащите, чтобы поменять порядок, — первое фото станет
        обложкой.
      </p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function SortablePhoto({
  photo,
  index,
  onRemove,
}: {
  photo: Photo;
  index: number;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: photo.url,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group relative aspect-[4/3] overflow-hidden rounded-[20px] bg-surface-2',
        isDragging && 'z-10 opacity-80 ring-2 ring-accent',
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- превью из Cloudinary нужного размера */}
      <img src={thumb(photo.url)} alt={`Фото ${index + 1}`} className="size-full object-cover" />
      {index === 0 && (
        <Badge tone="solid" className="absolute bottom-2 left-2">
          Обложка
        </Badge>
      )}
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Переместить фото ${index + 1}`}
        className="absolute top-2 left-2 grid size-8 cursor-grab place-items-center rounded-full bg-surface/90 text-text"
      >
        <GripVertical size={16} aria-hidden />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Удалить фото ${index + 1}`}
        className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-surface/90 text-text hover:text-danger"
      >
        <X size={16} aria-hidden />
      </button>
    </li>
  );
}
