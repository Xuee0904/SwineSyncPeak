import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  X,
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { toast } from '../utils/toast';
import useModalAnimation from '../hooks/useModalAnimation';
import { calcPasswordStrength, PASSWORD_REQUIREMENTS } from '../utils/passwordStrength';

const INPUT_BASE = [
  'w-full min-h-[44px] py-2.5 pl-10 pr-12 bg-white border rounded-xl text-slate-900 placeholder-slate-500',
  'text-base sm:text-sm focus:outline-none focus:ring-2 transition-colors',
].join(' ');
const INPUT_OK = 'border-[#8593a6] hover:border-slate-500 focus:border-emerald-700 focus:ring-emerald-700/20';
const INPUT_ERR = 'border-rose-700 focus:border-rose-700 focus:ring-rose-700/20 bg-rose-50/40';

/**
 * Reusable password field with accessible label, visibility toggle, and inline validation feedback.
 */
function PasswordField({
  id,
  label,
  placeholder,
  autoComplete,
  value,
  onChange,
  onBlur,
  visible,
  onToggleVisible,
  error,
  touched,
  inputRef,
}) {
  const showError = Boolean(touched && error);
  const errorId = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-10 flex items-center justify-center text-slate-600 pointer-events-none"
        >
          <Lock className="w-4 h-4" />
        </span>
        <input
          ref={inputRef}
          type={visible ? 'text' : 'password'}
          id={id}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={showError}
          aria-describedby={showError ? errorId : undefined}
          className={`${INPUT_BASE} ${showError ? INPUT_ERR : INPUT_OK}`}
        />
        <button
          type="button"
          onClick={onToggleVisible}
          className="absolute inset-y-0 right-0 w-11 min-h-[44px] flex items-center justify-center rounded-r-xl text-slate-600 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <div
        aria-hidden={!showError}
        className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out motion-reduce:transition-none ${
          showError ? 'grid-rows-[1fr] opacity-100 mt-1.5' : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden min-h-0">
          {showError && (
            <p id={errorId} role="alert" className="flex items-center gap-1.5 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * In-app modal allowing signed-in Staff and Administrators to change their password
 * after verifying their current credentials.
 */
export default function ChangePasswordModal({ isOpen, onClose, loggedInUser }) {
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [visibility, setVisibility] = useState({ current: false, next: false, confirm: false });
  const [touched, setTouched] = useState({ current: false, next: false, confirm: false });
  const [isSaving, setIsSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [isDone, setIsDone] = useState(false);

  const firstInputRef = useRef(null);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setVisibility({ current: false, next: false, confirm: false });
    setTouched({ current: false, next: false, confirm: false });
    setIsSaving(false);
    setServerError('');
    setIsDone(false);
  }

  const { shouldRender, requestClose, panelRef, overlayClassName, panelClassName } =
    useModalAnimation(isOpen, onClose, {
      canClose: !isSaving,
      initialFocusRef: firstInputRef,
    });

  if (!shouldRender) return null;

  const strength = calcPasswordStrength(newPassword);
  const isSameAsCurrent = Boolean(currentPassword && newPassword && newPassword === currentPassword);
  const errors = {};

  if (!currentPassword) {
    errors.current = 'Current password is required.';
  }

  if (!newPassword) {
    errors.next = 'New password is required.';
  } else if (isSameAsCurrent) {
    errors.next = 'New password cannot be the same as your current password.';
  } else if (newPassword.length < 8) {
    errors.next = 'Password must be at least 8 characters.';
  } else if (strength.score < 4) {
    errors.next = 'Your new password must meet all four security requirements.';
  }

  if (!confirmPassword) {
    errors.confirm = 'Please confirm your new password.';
  } else if (newPassword !== confirmPassword) {
    errors.confirm = 'Passwords do not match. Check both fields.';
  }

  const isValid = Object.keys(errors).length === 0;
  const markTouched = (field) => setTouched((prev) => ({ ...prev, [field]: true }));
  const toggleVisibility = (field) => setVisibility((prev) => ({ ...prev, [field]: !prev[field] }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ current: true, next: true, confirm: true });
    setServerError('');
    if (!isValid) return;

    setIsSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const email = userData?.user?.email || (typeof loggedInUser === 'object' ? loggedInUser?.email : '');

      if (!email) {
        setServerError('Unable to verify your active account session. Please sign in again.');
        return;
      }

      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });

      if (verifyError) {
        const msg = String(verifyError.message || '').toLowerCase();
        if (msg.includes('invalid login') || msg.includes('credentials')) {
          setServerError('Current password is incorrect. Please check and try again.');
        } else {
          setServerError(verifyError.message || 'Unable to verify your current password.');
        }
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
        data: { must_change_password: false },
      });

      if (updateError) {
        const lowerMsg = String(updateError.message || '').toLowerCase();
        if (updateError.code === 'same_password' || lowerMsg.includes('different from the old')) {
          setServerError('New password cannot be the same as your current password.');
        } else {
          setServerError(updateError.message || 'Could not update your password. Please try again.');
        }
        return;
      }

      setIsDone(true);
      toast.success('Password updated successfully.');
    } catch {
      setServerError('Something went wrong while updating your password. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const userDisplayName =
    typeof loggedInUser === 'object'
      ? loggedInUser?.name || loggedInUser?.user_metadata?.full_name || loggedInUser?.email || 'Account'
      : loggedInUser || 'Account';

  const fields = [
    {
      key: 'current',
      id: 'change-current-password',
      label: 'Current password',
      placeholder: 'Enter current password',
      autoComplete: 'current-password',
      value: currentPassword,
      onChange: (val) => { setCurrentPassword(val); if (serverError) setServerError(''); },
      inputRef: firstInputRef,
    },
    {
      key: 'next',
      id: 'change-new-password',
      label: 'New password',
      placeholder: 'Enter new password',
      autoComplete: 'new-password',
      value: newPassword,
      onChange: setNewPassword,
    },
    {
      key: 'confirm',
      id: 'change-confirm-password',
      label: 'Confirm new password',
      placeholder: 'Re-enter new password',
      autoComplete: 'new-password',
      value: confirmPassword,
      onChange: setConfirmPassword,
    },
  ];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto ${overlayClassName}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      id="change-password-modal-overlay"
      onClick={(e) => { if (e.target === e.currentTarget && !isSaving) requestClose(); }}
    >
      <div
        ref={panelRef}
        id="change-password-modal-content"
        className={[
          'relative w-full bg-white shadow-2xl border border-slate-200',
          'rounded-t-3xl sm:rounded-3xl',
          'h-auto max-h-[92dvh] sm:max-h-[90dvh]',
          'sm:max-w-md sm:my-auto',
          'flex flex-col overflow-hidden',
          panelClassName,
        ].join(' ')}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0"
            >
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="change-password-title" className="text-base font-extrabold font-display text-slate-900 tracking-tight truncate">
                Change Password
              </h2>
              <p className="text-xs text-slate-600 truncate">
                Signed in as {userDisplayName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !isSaving && requestClose()}
            disabled={isSaving}
            aria-label="Close change password dialog"
            id="close-change-password-btn"
            className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
          {isDone ? (
            <div className="flex flex-col items-center text-center py-4 gap-3" role="status">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-emerald-700" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Password Updated</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Your password has been updated. Your active SwineSync session remains signed in.
                </p>
              </div>
              <button
                type="button"
                id="change-password-done-btn"
                onClick={() => requestClose()}
                className="mt-2 w-full min-h-[44px] py-2.5 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white text-sm font-bold rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-700"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {serverError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-800 font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

              {fields.map((field) => (
                <PasswordField
                  key={field.key}
                  id={field.id}
                  label={field.label}
                  placeholder={field.placeholder}
                  autoComplete={field.autoComplete}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={() => markTouched(field.key)}
                  visible={visibility[field.key]}
                  onToggleVisible={() => toggleVisibility(field.key)}
                  error={errors[field.key]}
                  touched={touched[field.key] || (field.key === 'next' && isSameAsCurrent)}
                  inputRef={field.inputRef}
                />
              ))}

              <div
                aria-hidden={newPassword.length === 0}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                  newPassword.length > 0
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden min-h-0">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">Password strength</span>
                      <span className="text-xs font-bold" style={{ color: strength.color }}>
                        {strength.label}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-out motion-reduce:transition-none"
                        style={{ width: `${strength.pct}%`, backgroundColor: strength.color }}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                      {PASSWORD_REQUIREMENTS.map(({ key, label }) => {
                        const met = strength.checks[key];
                        return (
                          <div key={key} className="flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="flex items-center justify-center w-4 h-4 rounded-full border-2 shrink-0 transition-colors duration-200 motion-reduce:transition-none"
                              style={{
                                borderColor: met ? '#047857' : '#64748b',
                                backgroundColor: met ? '#047857' : 'transparent',
                              }}
                            >
                              {met && (
                                <svg viewBox="0 0 10 8" className="w-2.5 h-2.5" fill="none">
                                  <path
                                    d="M1 4l3 3 5-6"
                                    stroke="white"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </span>
                            <span
                              className="text-xs font-medium"
                              style={{ color: met ? '#047857' : '#475569' }}
                            >
                              {label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => !isSaving && requestClose()}
                  disabled={isSaving}
                  id="change-password-cancel-btn"
                  className="flex-1 min-h-[44px] py-2.5 border border-slate-300 hover:bg-slate-50 active:bg-slate-100 text-slate-700 text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  id="change-password-submit-btn"
                  className="flex-1 min-h-[44px] py-2.5 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white text-sm font-bold rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-700"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
