import { useEffect, useRef } from 'react';

interface CodeInputProps {
  value: string;
  length?: number;
  disabled?: boolean;
  onChange?: (value: string) => void;
  onFilled?: (value: string) => void;
  autoFocus?: boolean;
  invalid?: boolean;
}

/**
 * Fixed-length numeric code input. Typing advances focus, a pasted block is
 * split across the boxes, and reaching the last digit fires `onFilled` once so
 * the caller can submit immediately. The joined value is owned by the caller so
 * that clearing the parent state (for example after a rejected code) also clears
 * the boxes; `maxLength` is 6 per box so a full code can be pasted into any box.
 */
export function CodeInput({
  value,
  length = 6,
  disabled = false,
  onChange,
  onFilled,
  autoFocus = false,
  invalid = false,
}: CodeInputProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const slots = Array.from({ length }, (_, index) => value[index] ?? '');

  useEffect(() => {
    if (autoFocus) inputs.current[0]?.focus();
  }, [autoFocus]);

  function commit(next: string): void {
    const bounded = next.slice(0, length);
    onChange?.(bounded);
    if (bounded.length === length) onFilled?.(bounded);
  }

  function focusAt(index: number): void {
    const target = inputs.current[Math.max(0, Math.min(index, length - 1))];
    target?.focus();
    target?.select();
  }

  function distribute(digits: string, startIndex: number): void {
    const next = (value.slice(0, startIndex) + digits).slice(0, length);
    commit(next);
    focusAt(Math.min(next.length, length - 1));
  }

  function handleChange(index: number, raw: string): void {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 0) {
      commit(value.slice(0, index));
      return;
    }
    if (digits.length > 1) {
      distribute(digits, index);
      return;
    }
    const next = (value.slice(0, index) + digits + value.slice(index + 1)).slice(0, length);
    commit(next);
    if (index < length - 1) focusAt(index + 1);
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Backspace' && slots[index] === '' && index > 0) {
      event.preventDefault();
      commit(value.slice(0, index - 1));
      focusAt(index - 1);
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      focusAt(index - 1);
    }
    if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault();
      focusAt(index + 1);
    }
  }

  return (
    <div
      className={invalid ? 'code-input code-input--invalid' : 'code-input'}
      data-testid="code-input"
      onPaste={(event) => {
        const text = event.clipboardData.getData('text');
        if (text.length > 0) {
          event.preventDefault();
          const digits = text.replace(/\D/g, '').slice(0, length);
          if (digits.length > 0) distribute(digits, 0);
        }
      }}
    >
      {slots.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            inputs.current[index] = element;
          }}
          className="code-input__box"
          data-testid={`code-digit-${index}`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={length}
          value={digit}
          disabled={disabled}
          aria-label={`第 ${index + 1} 位验证码`}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  );
}
