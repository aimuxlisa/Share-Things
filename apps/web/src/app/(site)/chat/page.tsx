import { MessageCircle } from 'lucide-react';

/** Десктоп: правая колонка без выбранного диалога. На телефоне виден только список. */
export default function ChatIndex() {
  return (
    <div className="hidden h-full place-items-center p-6 text-center text-muted lg:grid">
      <div className="grid justify-items-center gap-2">
        <MessageCircle size={28} aria-hidden />
        <p>Выберите диалог слева</p>
      </div>
    </div>
  );
}
