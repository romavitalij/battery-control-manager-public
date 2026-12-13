"use client";

interface Props {
  open: boolean;
  onClose: () => void;
  onOpenExecutors: () => void;
  onOpenBackup: () => void;
  onOpenDealer: () => void;
}

// Меню "Налаштування": збирає в одному місці рідко потрібні дії
export default function SettingsModal({
  open,
  onClose,
  onOpenExecutors,
  onOpenBackup,
  onOpenDealer,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-3">
        <div className="flex justify-between items-center mb-2">
          <h2 className="text-xl font-bold text-white">Налаштування</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition text-lg"
          >
            ✕
          </button>
        </div>

        <button
          onClick={onOpenDealer}
          className="w-full text-left bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-4 py-3 rounded-lg text-sm border border-slate-700 transition"
        >
          🏢 Дані дилерського центру
          <span className="block text-xs font-normal text-slate-400 mt-0.5">
            Назва підприємства для друкованих бланків
          </span>
        </button>

        <button
          onClick={onOpenExecutors}
          className="w-full text-left bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-4 py-3 rounded-lg text-sm border border-slate-700 transition"
        >
          👥 Співробітники
          <span className="block text-xs font-normal text-slate-400 mt-0.5">
            Список виконавців робіт
          </span>
        </button>

        <button
          onClick={onOpenBackup}
          className="w-full text-left bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-4 py-3 rounded-lg text-sm border border-slate-700 transition"
        >
          📥 Резервна копія фото
          <span className="block text-xs font-normal text-slate-400 mt-0.5">
            Завантажити всі фото на комп&apos;ютер
          </span>
        </button>
      </div>
    </div>
  );
}
