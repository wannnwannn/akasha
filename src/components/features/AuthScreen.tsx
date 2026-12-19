import { useRef, useState } from 'react';
import HCaptcha from '@hcaptcha/react-hcaptcha';
import { Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { HCAPTCHA_SITE_KEY } from '../../config/env';
import type { UserData } from '../../types/user';
import { useLang } from '../../contexts/LangContext';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { AkashaLogo } from '../ui/AkashaLogo';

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
  const { t } = useLang();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<any>(null);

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

  if (isResettingPassword) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center p-4 flex-col">
        <div className="max-w-md w-full bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-3xl p-8 shadow-2xl relative overflow-hidden z-10">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-rose-500 via-[var(--primary)] to-amber-500" />

          <div className="text-center mb-10">
            <div className="w-20 h-20 bg-[var(--bg-base)] border border-[var(--border-color)] rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl text-[var(--primary)]">
              <AkashaLogo size={48} />
            </div>
            <h1 className="text-2xl font-black text-[var(--text-main)] tracking-tight uppercase">
              {t('auth_new_password_title')}
            </h1>
            <p className="text-[var(--text-muted)] font-medium mt-2">
              {t('auth_new_password_subtitle')}
            </p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-500 p-4 rounded-xl mb-6 text-sm font-bold">
              {error}
            </div>
          )}
          {successMessage && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 p-4 rounded-xl mb-6 text-sm font-bold">
              {successMessage}
            </div>
          )}

          <div className="space-y-4">
            <Input
              type="password"
              placeholder={t('auth_new_password_placeholder')}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button
              className="w-full !py-3.5 text-base mt-4"
              onClick={() => void handleUpdatePassword()}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="animate-spin" />
              ) : (
                t('auth_new_password_submit')
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center p-4 flex-col">
      <div className="max-w-md w-full bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-3xl p-8 shadow-2xl relative overflow-hidden z-10">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-rose-500 via-[var(--primary)] to-amber-500" />

        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-[var(--bg-base)] border border-[var(--border-color)] rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl text-[var(--primary)]">
            <AkashaLogo size={48} />
          </div>
          <h1 className="text-3xl font-black text-[var(--text-main)] tracking-tight uppercase">
            Akasha
          </h1>
          <p className="text-[var(--text-muted)] font-medium mt-2">
            {t('auth_title')}
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-500 p-4 rounded-xl mb-6 text-sm font-bold">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 p-4 rounded-xl mb-6 text-sm font-bold">
            {successMessage}
          </div>
        )}

        <div className="space-y-4">
          <Input
            type="email"
            placeholder={t('auth_email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <div className="space-y-1.5">
            <Input
              type="password"
              placeholder={t('auth_password')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {!isRegistering && (
              <div className="flex justify-end pr-2">
                <button
                  type="button"
                  onClick={() => void handleForgotPassword()}
                  disabled={loading}
                  className="text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors"
                >
                  {t('auth_forgot')}
                </button>
              </div>
            )}
          </div>

          {HCAPTCHA_SITE_KEY && (
            <div className="flex justify-center pt-2">
              <HCaptcha
                sitekey={HCAPTCHA_SITE_KEY}
                onVerify={(token: string) => setCaptchaToken(token)}
                onExpire={() => setCaptchaToken(null)}
                ref={captchaRef}
                theme="dark"
              />
            </div>
          )}

          <div className="pt-6 flex flex-col gap-3">
            <Button
              className="w-full !py-3.5 text-base"
              onClick={() => void handleAuth()}
              disabled={
                loading ||
                (isRegistering &&
                  !captchaToken &&
                  HCAPTCHA_SITE_KEY !== '')
              }
            >
              {loading ? (
                <Loader2 className="animate-spin" />
              ) : isRegistering ? (
                t('auth_register')
              ) : (
                t('auth_login')
              )}
            </Button>

            <Button
              variant="ghost"
              className="w-full border border-[var(--border-color)]"
              onClick={() => {
                setIsRegistering(!isRegistering);
                setError('');
                setSuccessMessage('');
                resetCaptcha();
              }}
              disabled={loading}
            >
              {isRegistering
                ? t('auth_switch_to_login')
                : t('auth_register')}
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-8 text-center text-xs text-[var(--text-muted)] space-y-4 max-w-sm z-0">
        <p>
          © {new Date().getFullYear()} Akasha Tracker.{' '}
          {t('auth_copyright')}
        </p>
        <div className="flex justify-center gap-4 items-center opacity-40 grayscale">
          <img
            src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg"
            alt="TMDB"
            className="h-3"
          />
        </div>
        <p className="opacity-60 text-[10px]">
          This product uses the TMDB API but is not endorsed or certified by
          TMDB.
        </p>
        <a
          href="/legal.html"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block underline hover:text-[var(--text-main)] transition-colors"
        >
          {t('auth_legal')}
        </a>
      </div>
    </div>
  );
};