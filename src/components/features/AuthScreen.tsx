import { useRef, useState } from 'react';
import HCaptcha from '@hcaptcha/react-hcaptcha';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { HCAPTCHA_SITE_KEY } from '../../config/env';
import type { UserData } from '../../types/user';
import { useLang } from '../../contexts/LangContext';
import { Button } from '../ui/Button';
import { AkashaLogo } from '../ui/AkashaLogo';
import { Footer } from '../layout/Footer';

interface AuthScreenProps {
  onLogin: (u: UserData) => void;
  isResettingPassword?: boolean;
  setIsResettingPassword?: (b: boolean) => void;
}

export const AuthScreen = ({
  onLogin,
  isResettingPassword = false,
  setIsResettingPassword,
}: AuthScreenProps) => {
  const { t, lang } = useLang();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<any>(null);

  const isDark =
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark');

  const resetCaptcha = () => {
    if (captchaRef.current) captchaRef.current.resetCaptcha();
    setCaptchaToken(null);
  };

  const handleAuth = async () => {
    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      if (!captchaToken && HCAPTCHA_SITE_KEY !== '') {
        setError(t('veuillez-valider-le-captcha-pour-continuer'));
        setLoading(false);
        return;
      }

      if (isRegistering) {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { captchaToken: captchaToken || undefined },
        });
        if (err) setError(err.message);
        else if (data.user) onLogin(data.user as unknown as UserData);
      } else {
        const { data, error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
          options: { captchaToken: captchaToken || undefined },
        });
        if (err) setError(err.message);
        else if (data.user) onLogin(data.user as unknown as UserData);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg || t('erreur-critique-de-connexion'));
    } finally {
      setLoading(false);
      resetCaptcha();
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError(t('auth_email_required'));
      return;
    }

    if (!captchaToken && HCAPTCHA_SITE_KEY !== '') {
      setError(t('veuillez-valider-le-captcha-pour-continuer'));
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: window.location.origin,
          captchaToken: captchaToken || undefined,
        }
      );

      if (err) setError(err.message);
      else setSuccessMessage(t('auth_email_sent'));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
    } finally {
      setLoading(false);
      resetCaptcha();
    }
  };

  const handleUpdatePassword = async () => {
    if (!newPassword.trim() || newPassword.length < 6) {
      setError(t('auth_password_min'));
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      const { error: err } = await supabase.auth.updateUser({
        password: newPassword.trim(),
      });

      if (err) {
        setError(err.message);
      } else {
        setSuccessMessage(t('auth_password_updated'));
        window.setTimeout(() => {
          if (setIsResettingPassword) setIsResettingPassword(false);
        }, 1200);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const renderAurora = () => (
    <div
      aria-hidden="true"
      className="akasha-aurora-container"
      style={{ height: '520px' }}
    >
      <div className="akasha-aurora-ribbon akasha-aurora-ribbon-1" />
      <div className="akasha-aurora-ribbon akasha-aurora-ribbon-2" />
      <div className="akasha-aurora-ribbon akasha-aurora-ribbon-3" />
    </div>
  );

  const renderBrand = (title: string, subtitle?: string) => (
    <div className="flex flex-col items-center text-center mb-7">
      <div className="w-14 h-14 rounded-2xl bg-[var(--glass-bg)] border border-[var(--glass-border)] backdrop-blur-md flex items-center justify-center text-[var(--primary)] mb-4">
        <AkashaLogo size={30} />
      </div>
      <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
        Akasha
      </span>
      <h1 className="mt-1.5 text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--text-main)] leading-tight">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-2 text-sm text-[var(--text-muted)]">{subtitle}</p>
      ) : null}
    </div>
  );

  const inputBaseClass =
    'w-full h-11 bg-[var(--glass-bg)] border border-[var(--card-border)] focus:border-[var(--primary)]/60 rounded-xl text-sm font-medium text-[var(--text-main)] placeholder:text-[var(--text-muted)] outline-none transition-colors';

  const labelClass =
    'text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] mb-1.5 block';

  if (isResettingPassword) {
    return (
      <div className="relative min-h-screen w-full overflow-x-clip bg-[var(--bg-base)] text-[var(--text-main)] flex flex-col">
        {renderAurora()}
        <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
          <div className="w-full max-w-[420px] bg-[var(--panel-bg)] border border-[var(--card-border)] rounded-2xl p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
            {renderBrand(
              t('auth_new_password_title'),
              t('auth_new_password_subtitle')
            )}

            {error && (
              <div className="bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)] p-3 rounded-xl mb-4 text-xs font-semibold">
                {error}
              </div>
            )}
            {successMessage && (
              <div className="bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] p-3 rounded-xl mb-4 text-xs font-semibold">
                {successMessage}
              </div>
            )}

            <div className="space-y-4">
              <label className="block">
                <span className={labelClass}>
                  {lang === 'fr' ? 'Nouveau mot de passe' : 'New password'}
                </span>
                <div className="relative flex items-center">
                  <Lock
                    size={16}
                    className="absolute left-3.5 text-[var(--text-muted)] pointer-events-none"
                  />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder={t('auth_new_password_placeholder')}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={`${inputBaseClass} pl-10 pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={
                      showNewPassword
                        ? lang === 'fr'
                          ? 'Masquer le mot de passe'
                          : 'Hide password'
                        : lang === 'fr'
                        ? 'Afficher le mot de passe'
                        : 'Show password'
                    }
                    className="absolute right-2 h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <Button
                className="w-full !py-3 text-sm"
                onClick={() => void handleUpdatePassword()}
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  t('auth_new_password_submit')
                )}
              </Button>

              {setIsResettingPassword && (
                <button
                  type="button"
                  onClick={() => setIsResettingPassword(false)}
                  className="w-full h-10 rounded-xl border border-[var(--card-border)] bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] text-xs font-semibold text-[var(--text-main)] flex items-center justify-center gap-2 transition-colors"
                >
                  <ArrowLeft size={14} />
                  {lang === 'fr'
                    ? 'Retour à la connexion'
                    : 'Back to sign in'}
                </button>
              )}
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[var(--bg-base)] text-[var(--text-main)] flex flex-col">
      {renderAurora()}

      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[420px] bg-[var(--panel-bg)] border border-[var(--card-border)] rounded-2xl p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
          {renderBrand(t('auth_title'))}

          <div className="p-1 rounded-xl bg-[var(--glass-bg)] border border-[var(--card-border)] flex mb-6">
            <button
              type="button"
              onClick={() => {
                setIsRegistering(false);
                setError('');
                setSuccessMessage('');
                resetCaptcha();
              }}
              className={`flex-1 h-9 rounded-lg text-xs font-semibold transition-colors ${
                !isRegistering
                  ? 'bg-[var(--primary)] text-[var(--primary-contrast)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {t('auth_login')}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRegistering(true);
                setError('');
                setSuccessMessage('');
                resetCaptcha();
              }}
              className={`flex-1 h-9 rounded-lg text-xs font-semibold transition-colors ${
                isRegistering
                  ? 'bg-[var(--primary)] text-[var(--primary-contrast)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {t('auth_register')}
            </button>
          </div>

          {error && (
            <div className="bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)] p-3 rounded-xl mb-4 text-xs font-semibold">
              {error}
            </div>
          )}
          {successMessage && (
            <div className="bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] p-3 rounded-xl mb-4 text-xs font-semibold">
              {successMessage}
            </div>
          )}

          <div className="space-y-4">
            <label className="block">
              <span className={labelClass}>{t('auth_email')}</span>
              <div className="relative flex items-center">
                <Mail
                  size={16}
                  className="absolute left-3.5 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder={t('auth_email')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${inputBaseClass} pl-10 pr-3.5`}
                />
              </div>
            </label>

            <label className="block">
              <span className={labelClass}>{t('auth_password')}</span>
              <div className="relative flex items-center">
                <Lock
                  size={16}
                  className="absolute left-3.5 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    isRegistering ? 'new-password' : 'current-password'
                  }
                  placeholder={t('auth_password')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputBaseClass} pl-10 pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? lang === 'fr'
                        ? 'Masquer le mot de passe'
                        : 'Hide password'
                      : lang === 'fr'
                      ? 'Afficher le mot de passe'
                      : 'Show password'
                  }
                  className="absolute right-2 h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {!isRegistering && (
                <div className="flex justify-end mt-1.5">
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    disabled={loading}
                    className="text-[11px] font-medium text-[var(--primary-text)] hover:underline transition-colors"
                  >
                    {t('auth_forgot')}
                  </button>
                </div>
              )}
            </label>

            {HCAPTCHA_SITE_KEY && (
              <div className="flex justify-center pt-1">
                <HCaptcha
                  sitekey={HCAPTCHA_SITE_KEY}
                  onVerify={(token: string) => setCaptchaToken(token)}
                  onExpire={() => setCaptchaToken(null)}
                  ref={captchaRef}
                  theme={isDark ? 'dark' : 'light'}
                />
              </div>
            )}

            <div className="pt-2">
              <Button
                className="w-full !py-3 text-sm"
                onClick={() => void handleAuth()}
                disabled={
                  loading ||
                  (isRegistering &&
                    !captchaToken &&
                    HCAPTCHA_SITE_KEY !== '')
                }
              >
                {loading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : isRegistering ? (
                  t('auth_register')
                ) : (
                  t('auth_login')
                )}
              </Button>

              <div className="mt-3 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                <Check
                  size={13}
                  className="text-[var(--success-text)] shrink-0"
                />
                <span>
                  {lang === 'fr'
                    ? 'Session conservée automatiquement sur cet appareil'
                    : 'Session automatically kept on this device'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};