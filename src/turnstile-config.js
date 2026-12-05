export const needsCaptcha = screen => ['login','signup','reset'].includes(screen);
export const showsCaptcha = screen => needsCaptcha(screen) || ['verify','verify-reset'].includes(screen);
export const captchaOptions = token => token ? { captchaToken: token } : {};
