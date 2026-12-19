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
  otherPlaceholder = 'Enter a custom domain, then click + (e.g., Cloud Computing)',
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
      <span className="block text-sm font-medium text-[#0F172A]">
        {title} ({selectedDomains.length} selected)
      </span>
      {helperText && <p className="mt-0.5 text-xs text-[#64748B]">{helperText}</p>}

      <div className="mt-2.5 space-y-3">
        {sections.map((section, idx) => {
          const isLastSection = idx === sections.length - 1;
          return (
            <div key={section.label ?? idx}>
              {section.label && (
                <p className="mb-2 text-xs font-medium text-[#64748B]">{section.label}</p>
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
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#172554]'
                          : 'border-slate-200 bg-white text-[#64748B] hover:border-slate-300 hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="pr-2">{dom}</span>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />}
                    </button>
                  );
                })}

                {isLastSection && (
                  <button
                    type="button"
                    onClick={handleOtherToggle}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      otherOpen || customDomains.length > 0
                        ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#172554]'
                        : 'border-slate-200 bg-white text-[#64748B] hover:border-slate-300 hover:text-[#0F172A]'
                    }`}
                  >
                    <span className="pr-2">Other (Add Custom)</span>
                    {otherOpen || customDomains.length > 0 ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {otherOpen && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-3">
          <div>
            <label htmlFor={inputId} className="block text-xs font-semibold text-[#0F172A]">
              Add Other Domain(s)
            </label>
            <div className="mt-1.5 flex items-center gap-2">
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
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addDraftDomains(true)}
                aria-label="Add custom domain"
                title="Add custom domain"
                className="inline-flex h-[38px] shrink-0 items-center justify-center gap-1 rounded-lg bg-[#2563EB] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline text-xs">Add</span>
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Click <span className="font-semibold text-[#172554]">+</span> (or press Enter) to add
              as many custom domains as you want.
            </p>
          </div>

          {customDomains.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {customDomains.map((custom) => (
                <span
                  key={custom}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2563EB]/30 bg-white px-2.5 py-1 text-xs font-medium text-[#172554]"
                >
                  {custom}
                  <button
                    type="button"
                    onClick={() => removeCustomDomain(custom)}
                    aria-label={`Remove ${custom}`}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#DC2626]"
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
