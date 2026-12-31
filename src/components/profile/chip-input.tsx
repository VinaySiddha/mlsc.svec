'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ChipInputProps {
  values: string[];
  onChange: (next: string[]) => void;
  suggestions: string[];
  placeholder?: string;
  maxItems?: number;
  accent?: 'blue' | 'emerald';
}

export function ChipInput({
  values,
  onChange,
  suggestions,
  placeholder = 'Type and press Enter...',
  maxItems = 12,
  accent = 'blue',
}: ChipInputProps) {
  const [draft, setDraft] = useState('');

  const addChip = (raw: string) => {
    const clean = raw.trim().slice(0, 28);
    if (!clean) return;
    if (values.length >= maxItems) return;
    const exists = values.some((v) => v.toLowerCase() === clean.toLowerCase());
    if (exists) {
      setDraft('');
      return;
    }
    onChange([...values, clean]);
    setDraft('');
  };

  const removeChip = (chip: string) => {
    onChange(values.filter((v) => v !== chip));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addChip(draft);
    }
  };

  const remainingSuggestions = suggestions.filter(
    (s) => !values.some((v) => v.toLowerCase() === s.toLowerCase())
  );

  const chipTone =
    accent === 'emerald'
      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
      : 'border-[#4285F4]/30 bg-[#4285F4]/15 text-[#8AB4F8]';

  return (
    <div className="space-y-3">
      {/* Selected Chips */}
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((chip) => (
            <span
              key={chip}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium',
                chipTone
              )}
            >
              {chip}
              <button
                type="button"
                onClick={() => removeChip(chip)}
                className="rounded-full p-0.5 hover:bg-white/15 transition-colors"
                aria-label={`Remove ${chip}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="flex items-center gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={values.length >= maxItems}
          placeholder={values.length >= maxItems ? `Maximum ${maxItems} added` : placeholder}
          className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white placeholder:text-white/30"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!draft.trim() || values.length >= maxItems}
          onClick={() => addChip(draft)}
          className="h-9 rounded-xl border-white/[0.1] bg-white/[0.04] px-3 text-xs text-white/85 hover:bg-white/[0.08] shrink-0"
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Add
        </Button>
      </div>

      {/* Quick Suggestions */}
      {remainingSuggestions.length > 0 && values.length < maxItems && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-white/35 mr-1">Quick add:</span>
          {remainingSuggestions.slice(0, 8).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => addChip(s)}
              className="rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 py-0.5 text-[11px] text-white/55 hover:border-white/[0.2] hover:bg-white/[0.06] hover:text-white transition-colors"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
