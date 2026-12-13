"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { DEALER_NAME_KEY } from "@/lib/dealer-config";

interface Props {
  open: boolean;
  initialName: string;
  onClose: () => void;
  onSaved: (name: string) => void;
}

// Налаштування дилерського центру: назва, яка друкується в бланку заявки на ТО.
// Зберігається в таблиці system_settings (ключ dealer_name), тож однакова для всіх співробітників.
export default function DealerSettingsModal(props: Props) {
  // Внутрішня форма монтується заново при кожному відкритті,
  // тому початкове значення завжди актуальне, і ефекти не потрібні.
  if (!props.open) return null;
  return <DealerSettingsForm {...props} />;
}

function DealerSettingsForm({ initialName, onClose, onSaved }: Props) {
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    setSaving(true);
    setError("");
    const value = name.trim();
    const { error: dbError } = await supabase
      .from("system_settings")
      .upsert({ key: DEALER_NAME_KEY, value });
    setSaving(false);
    if (dbError) {
      console.error("Помилка збереження налаштувань:", dbError);
      setError("Не вдалося зберегти. Перевірте з'єднання та права доступу.");
      return;
    }
    onSaved(value);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">Дані дилерського центру</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition text-lg"
          >
            ✕
          </button>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
            Найменування підприємства
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ТОВ «Назва автоцентру»"
            maxLength={150}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white text-sm focus:border-yellow-500 focus:outline-none"
          />
          <p className="text-xs text-slate-500 mt-1">
            Друкується в бланку «Заявка на технічне обслуговування».
          </p>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <div className="flex gap-2 pt-2">
          <button
            onClick={onClose}
            className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2 rounded-lg text-sm"
          >
            Скасувати
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold py-2 rounded-lg text-sm disabled:opacity-50"
          >
            {saving ? "Збереження…" : "Зберегти"}
          </button>
        </div>
      </div>
    </div>
  );
}
