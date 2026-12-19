import React, { useEffect, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { parseCustomDomains } from '../../constants/campus';
import { TechnicalDomain } from '../../types/campus';

export interface DomainSection {
  label?: string;
  domains: TechnicalDomain[];
}

interface DomainSelectorProps {
  title: string;
  helperText?: string;
  sections: DomainSection[];
  selectedDomains: TechnicalDomain[];
  onChange: (nextDomains: TechnicalDomain[]) => void;
  inputId?: string;
  otherPlaceholder?: string;
  columnsClassName?: string;
}

export const DomainSelector: React.FC<DomainSelectorProps> = ({
  title,
  helperText,
  sections,
  selectedDomains,
  onChange,
  inputId = 'other-domain-input',
  otherPlaceholder = 'Type a topic and tap +',
  columnsClassName = 'sm:grid-cols-2 lg:grid-cols-3',
}) => {
  const allPresets = sections.flatMap((s) => s.domains);
  const presetSet = new Set(allPresets.map((d) => d.trim().toLowerCase()));
  const customDomains = selectedDomains.filter((d) => !presetSet.has(d.trim().toLowerCase()));

  const [otherOpen, setOtherOpen] = useState(customDomains.length > 0);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (customDomains.length > 0) {
      setOtherOpen(true);
    }
  }, [customDomains.length]);

  const togglePreset = (domain: TechnicalDomain) => {
    const key = domain.trim().toLowerCase();
    const exists = selectedDomains.some((d) => d.trim().toLowerCase() === key);
    if (exists) {
      onChange(selectedDomains.filter((d) => d.trim().toLowerCase() !== key));
    } else {
      onChange([...selectedDomains, domain]);
    }
  };

  const addDraftDomains = (refocusInput = false) => {
    const parsed = parseCustomDomains(draft);
    if (parsed.length === 0) {
      if (refocusInput) inputRef.current?.focus();
      return;
    }

    const existingKeys = new Set(selectedDomains.map((d) => d.trim().toLowerCase()));
    const toAdd: TechnicalDomain[] = [];
    for (const item of parsed) {
      const key = item.trim().toLowerCase();
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        toAdd.push(item);
      }
    }

    if (toAdd.length > 0) {
      onChange([...selectedDomains, ...toAdd]);
    }
    setDraft('');
    if (refocusInput) {
      inputRef.current?.focus();
    }
  };

  const removeCustomDomain = (target: string) => {
    const key = target.trim().toLowerCase();
    onChange(selectedDomains.filter((d) => d.trim().toLowerCase() !== key));
  };

  const handleOtherToggle = () => {
    if (!otherOpen) {
      setOtherOpen(true);
      setTimeout(() => inputRef.current?.focus(), 0);
    } else if (customDomains.length === 0) {
      setDraft('');
      setOtherOpen(false);
    } else {
      inputRef.current?.focus();
    }
  };

  return (
    <div>
      <span className="block text-[15px] font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
        {title} ({selectedDomains.length} selected)
      </span>
      {helperText && (
        <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">{helperText}</p>
      )}

      <div className="mt-3 space-y-3">
        {sections.map((section, idx) => {
          const isLastSection = idx === sections.length - 1;
          return (
            <div key={section.label ?? idx}>
              {section.label && (
                <p className="mb-2 text-sm font-medium text-[#6F6A5C] dark:text-[#B6A98D]">
                  {section.label}
                </p>
              )}
              <div className={`grid gap-2 ${columnsClassName}`}>
                {section.domains.map((dom) => {
                  const active = selectedDomains.some(
                    (d) => d.trim().toLowerCase() === dom.trim().toLowerCase()
                  );
                  return (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => togglePreset(dom)}
                      className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 text-left text-sm font-medium transition-colors ${
                        active
                          ? 'border-[#FFC107] bg-[#FFF3C4] text-[#4A3300] dark:border-[#FFC107] dark:bg-[#FFC107]/25 dark:text-[#FAF3E0]'
                          : 'border-[#F0E8D0] bg-white text-[#6F6A5C] hover:bg-[#FFFBF0] hover:text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#B6A98D] dark:hover:text-[#F0E8D0]'
                      }`}
                    >
                      <span className="pr-2">{dom}</span>
                      {active && <Check className="h-4 w-4 shrink-0 text-[#4A3300] dark:text-[#FFC107]" />}
                    </button>
                  );
                })}

                {isLastSection && (
                  <button
                    type="button"
                    onClick={handleOtherToggle}
                    className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 text-left text-sm font-medium transition-colors ${
                      otherOpen || customDomains.length > 0
                        ? 'border-[#FFC107] bg-[#FFF3C4] text-[#4A3300] dark:border-[#FFC107] dark:bg-[#FFC107]/25 dark:text-[#FAF3E0]'
                        : 'border-[#F0E8D0] bg-white text-[#6F6A5C] hover:bg-[#FFFBF0] hover:text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#B6A98D] dark:hover:text-[#F0E8D0]'
                    }`}
                  >
                    <span className="pr-2">Other</span>
                    {otherOpen || customDomains.length > 0 ? (
                      <Check className="h-4 w-4 shrink-0 text-[#4A3300] dark:text-[#FFC107]" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-[#4A3300]" />
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {otherOpen && (
        <div className="mt-3 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-3.5 space-y-3 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
          <div>
            <label htmlFor={inputId} className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Add other topics
            </label>
            <div className="mt-2 flex items-center gap-2">
              <input
                ref={inputRef}
                id={inputId}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDraftDomains(true);
                  }
                }}
                onBlur={() => addDraftDomains(false)}
                placeholder={otherPlaceholder}
                className="min-h-[44px] flex-1 rounded-full border border-[#F0E8D0] bg-white px-4 py-2 text-[15px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:outline-none dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addDraftDomains(true)}
                aria-label="Add topic"
                title="Add topic"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFC107] text-[#3B2A00] transition-colors hover:bg-[#E59F00] dark:bg-[#FFC107] dark:text-[#3B2A00]"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              Tap + or press Enter to add as many as you want.
            </p>
          </div>

          {customDomains.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {customDomains.map((custom) => (
                <span
                  key={custom}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3C4] px-3 py-1 text-sm font-medium text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FAF3E0]"
                >
                  {custom}
                  <button
                    type="button"
                    onClick={() => removeCustomDomain(custom)}
                    aria-label={`Remove ${custom}`}
                    className="rounded-full p-0.5 text-[#4A3300]/70 hover:text-[#EA0038] dark:text-[#FAF3E0]/70"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
