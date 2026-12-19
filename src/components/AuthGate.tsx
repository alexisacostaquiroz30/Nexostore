import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { BRAND_NAME, BRAND_SLOGAN, friendlyAuthError } from '../lib/validation';
import { BrandLogo } from './BrandLogo';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthGateProps {
  user: User | null;
  onVerifiedRefresh: () => Promise<void>;
}

export function AuthGate({ user, onVerifiedRefresh }: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Signed in but email not verified yet
  if (user && !user.emailVerified) {
    const handleResend = async () => {
      setBusy(true);
      setError('');
      setNotice('');
      try {
        await sendEmailVerification(user);
        setNotice('Te reenviamos el enlace de verificación. Revisa tu bandeja de entrada o spam.');
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code ?? '';
        setError(friendlyAuthError(code));
      } finally {
        setBusy(false);
      }
    };

    const handleCheckVerified = async () => {
      setBusy(true);
      setError('');
      setNotice('');
      try {
        await onVerifiedRefresh();
        if (!auth.currentUser?.emailVerified) {
          setError('Tu correo aún aparece pendiente de verificación. Abre el enlace enviado a tu correo.');
        }
      } catch {
        setError('No pudimos comprobar la verificación. Intenta de nuevo en unos segundos.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="bg-[#050507] px-8 py-6 flex items-center gap-4">
            <BrandLogo className="w-12 h-12" alt={BRAND_NAME} />
            <div>
              <p className="font-display text-base font-bold text-white tracking-tight">
                {BRAND_NAME}
              </p>
              <p className="text-xs text-zinc-400">{BRAND_SLOGAN}</p>
            </div>
          </div>

          <div className="p-8">
            <div className="w-10 h-10 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center mb-4">
              <Mail className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-zinc-950 tracking-tight mb-2">
              Verifica tu correo
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed mb-6">
              Enviamos un enlace de confirmación a{' '}
              <span className="font-semibold text-zinc-950">{user.email}</span> para proteger tu
              cuenta y tus registros de ventas.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
            {notice && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleCheckVerified}
                className="w-full py-2.5 px-4 bg-violet-700 text-white text-sm font-semibold rounded-lg hover:bg-violet-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                Ya verifiqué mi correo
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleResend}
                className="w-full py-2.5 px-4 bg-white text-zinc-800 border border-zinc-300 text-sm font-medium rounded-lg hover:bg-zinc-50 disabled:opacity-50 transition-colors"
              >
                Reenviar enlace de verificación
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full py-2 text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
              >
                Cerrar sesión e ingresar con otra cuenta
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setError('Ingresa tu correo electrónico.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        if (!password) {
          setError('Ingresa tu contraseña.');
          setBusy(false);
          return;
        }
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      } else if (mode === 'register') {
        if (password.length < 6) {
          setError('La contraseña debe tener al menos 6 caracteres.');
          setBusy(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('Las contraseñas no coinciden.');
          setBusy(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await sendEmailVerification(cred.user);
      } else {
        await sendPasswordResetEmail(auth, cleanEmail);
        setNotice(
          'Listo. Te enviamos un correo con el enlace para restablecer tu contraseña. Revisa tu bandeja de entrada o la carpeta de spam.'
        );
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setError(friendlyAuthError(code));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setError(friendlyAuthError(code));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 grid lg:grid-cols-12">
      {/* Obsidian Left Brand Panel matching logo background seamlessly */}
      <aside className="hidden lg:flex lg:col-span-5 bg-[#050507] text-zinc-100 p-12 flex-col justify-between">
        <div>
          <div className="flex items-center gap-3.5">
            <BrandLogo className="w-14 h-14" alt={BRAND_NAME} />
            <div>
              <span className="block font-display text-lg font-bold tracking-tight text-white">
                {BRAND_NAME}
              </span>
              <span className="block text-xs text-violet-300">{BRAND_SLOGAN}</span>
            </div>
          </div>

          <h1 className="mt-14 font-display text-4xl font-bold leading-tight tracking-tight text-white text-balance">
            Tus ventas por encargo, fiados y ganancia real en un solo lugar.
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-zinc-400 max-w-md">
            Panel privado de {BRAND_NAME} para zapatillas, relojes y accesorios: sin inventario,
            con control claro de abonos, costos extra y comprobantes listos para WhatsApp.
          </p>
        </div>

        <div className="space-y-4 border-t border-zinc-800/80 pt-8 text-sm text-zinc-300">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-white">Cuenta privada y respaldada</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Entra desde el celular o el computador con tus ventas sincronizadas en la nube.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-zinc-500 pt-2">
            <span>Zapatillas</span>
            <span aria-hidden="true">·</span>
            <span>Relojes</span>
            <span aria-hidden="true">·</span>
            <span>Accesorios</span>
            <span aria-hidden="true">·</span>
            <span>COP</span>
          </div>
        </div>
      </aside>

      {/* Right Auth Form */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 pb-20 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-6 flex items-center gap-3 bg-[#050507] rounded-xl px-4 py-3">
            <BrandLogo className="w-11 h-11" alt={BRAND_NAME} />
            <div>
              <p className="font-display text-base font-bold tracking-tight text-white">
                {BRAND_NAME}
              </p>
              <p className="text-xs text-violet-300">{BRAND_SLOGAN}</p>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-7 sm:p-9">
            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 mb-5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Volver a iniciar sesión
              </button>
            )}

            <h2 className="font-display text-2xl font-bold text-zinc-950 tracking-tight">
              {mode === 'login' && 'Iniciar sesión'}
              {mode === 'register' && 'Crear cuenta'}
              {mode === 'reset' && 'Recuperar contraseña'}
            </h2>
            <p className="mt-1.5 text-sm text-zinc-600">
              {mode === 'login' && 'Ingresa tus credenciales para ver tu control de ventas.'}
              {mode === 'register' && 'Crea tu cuenta personal para comenzar a registrar encargos.'}
              {mode === 'reset' && 'Escribe tu correo y te enviaremos un enlace para crear una nueva clave.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
              >
                {error}
              </div>
            )}
            {notice && (
              <div className="mt-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-zinc-700"
                    >
                      Contraseña
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs font-medium text-violet-700 hover:text-violet-900"
                      >
                        ¿Olvidaste tu contraseña?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-confirm"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Confirmar contraseña
                  </label>
                  <input
                    id="auth-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite tu contraseña"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 bg-violet-700 text-white text-sm font-semibold rounded-lg hover:bg-violet-800 disabled:opacity-50 transition-colors"
              >
                {busy
                  ? 'Procesando...'
                  : mode === 'login'
                  ? 'Entrar'
                  : mode === 'register'
                  ? 'Crear cuenta'
                  : 'Enviar enlace de recuperación'}
              </button>
            </form>

            {mode !== 'reset' && (
              <>
                <div className="my-5 flex items-center gap-3 text-xs text-zinc-400">
                  <div className="h-px flex-1 bg-zinc-200" />
                  <span>o continúa con</span>
                  <div className="h-px flex-1 bg-zinc-200" />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 bg-white text-zinc-800 border border-zinc-300 text-sm font-medium rounded-lg hover:bg-zinc-50 disabled:opacity-50 transition-colors"
                >
                  Continuar con Google
                </button>
              </>
            )}

            <div className="mt-6 pt-5 border-t border-zinc-100 text-center text-xs text-zinc-600">
              {mode === 'login' ? (
                <>
                  ¿Primera vez aquí?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-violet-700 hover:text-violet-900"
                  >
                    Crear una cuenta
                  </button>
                </>
              ) : mode === 'register' ? (
                <>
                  ¿Ya tienes cuenta?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-violet-700 hover:text-violet-900"
                  >
                    Iniciar sesión
                  </button>
                </>
              ) : null}
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-zinc-500 leading-relaxed">
            Para el acceso con correo y contraseña, asegúrate de tener habilitado el proveedor{' '}
            <span className="font-medium text-zinc-800">Correo electrónico/Contraseña</span> en
            Firebase Console.
          </p>
        </div>
      </main>
    </div>
  );
}
