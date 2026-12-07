// Client-safe OTP contract shared by the form and server routes.
export const LOGIN_CODE_LENGTH = 4;
export const LOGIN_CODE_PATTERN = new RegExp(`^\\d{${LOGIN_CODE_LENGTH}}$`);
