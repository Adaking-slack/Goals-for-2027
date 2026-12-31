import { useEffect, useState, type FormEvent } from 'react';
import { MOODBOARD_BACKGROUND_OPTIONS } from '../constants';
import { ModalShell } from '@/modules/content/components/ModalShell';
import type { MoodBoard, MoodBoardBackground, MoodBoardLayout } from '../types';

interface BoardSettingsModalProps {
  open: boolean;
  onClose: () => void;
  board: MoodBoard;
  onSave: (patch: {
    title: string;
    description: string;
    background: MoodBoardBackground;
    gridSpacing: MoodBoard['gridSpacing'];
    preferredLayout: MoodBoardLayout;
  }) => Promise<void>;
}

export function BoardSettingsModal({
  open,
  onClose,
  board,
  onSave,
}: BoardSettingsModalProps) {
  const [title, setTitle] = useState(board.title);
  const [description, setDescription] = useState(board.description);
  const [background, setBackground] = useState<MoodBoardBackground>(board.background);
  const [gridSpacing, setGridSpacing] = useState<MoodBoard['gridSpacing']>(board.gridSpacing);
  const [preferredLayout, setPreferredLayout] = useState<MoodBoardLayout>(board.preferredLayout);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(board.title);
    setDescription(board.description);
    setBackground(board.background);
    setGridSpacing(board.gridSpacing);
    setPreferredLayout(board.preferredLayout);
  }, [open, board]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        background,
        gridSpacing,
        preferredLayout,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Board settings"
      description="Customize this board's background style, grid density, and default layout."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="bs-title" className="text-sm font-medium text-text-primary">
            Board title
          </label>
          <input
            id="bs-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-h-10 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="bs-desc" className="text-sm font-medium text-text-primary">
            Description
          </label>
          <textarea
            id="bs-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-primary">Canvas / Board background</span>
          <div className="grid grid-cols-2 gap-2">
            {MOODBOARD_BACKGROUND_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBackground(opt.id)}
                className={`pressable min-h-9 cursor-pointer rounded-xl border px-3 text-xs font-medium ${
                  background === opt.id
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-border-subtle bg-subtle text-text-secondary hover:bg-accent-soft'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-primary">Grid spacing</span>
          <div className="grid grid-cols-3 gap-2">
            {(['compact', 'comfortable', 'airy'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setGridSpacing(mode)}
                className={`pressable min-h-9 cursor-pointer rounded-xl border px-2 text-xs font-medium capitalize ${
                  gridSpacing === mode
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-border-subtle bg-subtle text-text-secondary hover:bg-accent-soft'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-primary">Default layout</span>
          <div className="grid grid-cols-2 gap-2">
            {(['canvas', 'grid'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreferredLayout(mode)}
                className={`pressable min-h-9 cursor-pointer rounded-xl border px-3 text-xs font-medium capitalize ${
                  preferredLayout === mode
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-border-subtle bg-subtle text-text-secondary hover:bg-accent-soft'
                }`}
              >
                {mode === 'canvas' ? 'Free-form Canvas' : 'Pinterest Grid'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={onClose}
            className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
