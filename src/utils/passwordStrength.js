/**
 * Evaluate password strength against SwineSync security requirements.
 * Shared across password reset and in-app change-password flows.
 */
export function calcPasswordStrength(password = '') {
  const checks = {
    minLength: password.length >= 8,
    hasNumber: /\d/.test(password),
    hasUppercase: /[A-Z]/.test(password),
    hasSpecialChar: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const levels = [
    { label: 'Too Weak', color: '#b91c1c', pct: 15 },
    { label: 'Weak', color: '#c2410c', pct: 30 },
    { label: 'Fair', color: '#a16207', pct: 55 },
    { label: 'Good', color: '#1d4ed8', pct: 75 },
    { label: 'Strong', color: '#047857', pct: 100 },
  ];
  return { checks, score, ...(levels[score] ?? levels[0]) };
}

export const PASSWORD_REQUIREMENTS = [
  { key: 'minLength', label: 'Min. 8 characters' },
  { key: 'hasUppercase', label: 'One uppercase letter' },
  { key: 'hasNumber', label: 'One number' },
  { key: 'hasSpecialChar', label: 'One special character' },
];
