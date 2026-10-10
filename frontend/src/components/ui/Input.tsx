import React, { forwardRef, InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import './Input.css';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      size = 'md',
      fullWidth = false,
      className = '',
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id || React.useId();
    const errorId = error ? `${inputId}-error` : undefined;
    const helperId = helperText ? `${inputId}-helper` : undefined;

    const wrapperClassNames = [
      'input-wrapper',
      `input-wrapper--${size}`,
      fullWidth ? 'input-wrapper--full-width' : '',
      error ? 'input-wrapper--error' : '',
      className,
    ].filter(Boolean).join(' ');

    const inputClassNames = [
      'input',
      leftIcon ? 'input--has-left-icon' : '',
      rightIcon ? 'input--has-right-icon' : '',
    ].filter(Boolean).join(' ');

    return (
      <div className={wrapperClassNames}>
        {label && (
          <label htmlFor={inputId} className="input__label">
            {label}
          </label>
        )}
        <div className="input__field-wrapper">
          {leftIcon && <span className="input__icon input__icon--left">{leftIcon}</span>}
          <input
            ref={ref}
            id={inputId}
            className={inputClassNames}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={errorId || helperId}
            {...props}
          />
          {rightIcon && <span className="input__icon input__icon--right">{rightIcon}</span>}
        </div>
        {error && (
          <p id={errorId} className="input__error" role="alert">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p id={helperId} className="input__helper">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'> {
  label?: string;
  error?: string;
  helperText?: string;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  showCharCount?: boolean;
  maxLength?: number;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      error,
      helperText,
      size = 'md',
      fullWidth = false,
      showCharCount = false,
      maxLength,
      className = '',
      id,
      ...props
    },
    ref
  ) => {
    const textareaId = id || React.useId();
    const errorId = error ? `${textareaId}-error` : undefined;
    const helperId = helperText ? `${textareaId}-helper` : undefined;
    const charCountId = showCharCount ? `${textareaId}-charcount` : undefined;

    const wrapperClassNames = [
      'input-wrapper',
      `input-wrapper--${size}`,
      fullWidth ? 'input-wrapper--full-width' : '',
      error ? 'input-wrapper--error' : '',
      className,
    ].filter(Boolean).join(' ');

    return (
      <div className={wrapperClassNames}>
        {label && (
          <label htmlFor={textareaId} className="input__label">
            {label}
          </label>
        )}
        <div className="input__field-wrapper">
          <textarea
            ref={ref}
            id={textareaId}
            className="input input--textarea"
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={[errorId, helperId, charCountId].filter(Boolean).join(' ') || undefined}
            {...props}
          />
        </div>
        {error && (
          <p id={errorId} className="input__error" role="alert">
            {error}
          </p>
        )}
        {!error && (helperText || showCharCount) && (
          <div className="input__footer">
            {helperText && <p id={helperId} className="input__helper">{helperText}</p>}
            {showCharCount && maxLength && (
              <p id={charCountId} className="input__char-count">
                {props.value?.length || 0} / {maxLength}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';