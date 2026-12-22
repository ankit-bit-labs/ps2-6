// Small, dependency-free validators shared by auth and management forms.
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isEmail = (value = '') => EMAIL_PATTERN.test(String(value).trim());

export const isStrongEnoughPassword = (value = '') => String(value).length >= 6;

export const required = (value, label = 'This field') => {
  if (!String(value ?? '').trim()) return `${label} is required.`;
  return '';
};

export const validateLogin = ({ identifier, password }) => {
  if (!String(identifier ?? '').trim()) return 'Enter your email, username or employee ID.';
  if (!password) return 'Enter your password.';
  return '';
};

export const validateRegistration = ({ fullName, email, username, password, confirmPassword }) => {
  if (String(fullName ?? '').trim().length < 2) return 'Enter your full name.';
  if (!isEmail(email)) return 'Enter a valid email address.';
  const cleanUsername = String(username ?? '').trim();
  if (cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
    return 'Username must be at least 3 characters with no spaces.';
  }
  if (!isStrongEnoughPassword(password)) return 'Password must be at least 6 characters.';
  if (password !== confirmPassword) return 'Passwords do not match.';
  return '';
};

export const validatePasswordChange = ({ currentPassword, newPassword, confirmPassword }) => {
  if (!currentPassword) return 'Enter your current password.';
  if (!isStrongEnoughPassword(newPassword)) return 'New password must be at least 6 characters.';
  if (newPassword !== confirmPassword) return 'New passwords do not match.';
  if (currentPassword === newPassword) return 'New password must be different from the current password.';
  return '';
};

export const validateAccountDraft = (draft = {}, { requirePassword = false } = {}) => {
  if (String(draft.fullName ?? '').trim().length < 2) return 'Full name is required.';
  if (!isEmail(draft.email)) return 'A valid email address is required.';
  const username = String(draft.username ?? '').trim();
  if (username.length < 3 || /\s/.test(username)) return 'Username must be at least 3 characters with no spaces.';
  if (!draft.role) return 'Select a role.';
  if (requirePassword && !isStrongEnoughPassword(draft.password)) {
    return 'Password must be at least 6 characters.';
  }
  if (draft.password && !isStrongEnoughPassword(draft.password)) {
    return 'Password must be at least 6 characters.';
  }
  return '';
};

export const passwordStrength = (value = '') => {
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.min(score, 4);
};
