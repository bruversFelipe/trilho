import { useEffect, useState } from 'react';
import { changePassword, getMe, saveSession, updateMe } from '../api/api.js';

/** The account's own data: name, e-mail, password and logout. */
export default function ProfileModal({ onClose, onSaved, onLogout, onOpenCalendar }) {
  const [account, setAccount] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [dataStatus, setDataStatus] = useState(null); // { ok, text } | null
  const [passwordStatus, setPasswordStatus] = useState(null);

  function fill(me) {
    setAccount(me);
    setName(me.name);
    setEmail(me.email || '');
  }

  useEffect(() => {
    getMe()
      .then(fill)
      .catch((err) => setDataStatus({ ok: false, text: err.message }));
  }, []);

  const emailChanged = !!account?.email && email.trim().toLowerCase() !== account.email;

  async function run(setStatus, action, done) {
    setBusy(true);
    setStatus(null);
    try {
      await action();
      setStatus({ ok: true, text: done });
    } catch (err) {
      setStatus({ ok: false, text: err.message || 'Erro ao salvar' });
    } finally {
      setBusy(false);
    }
  }

  function handleSaveData(e) {
    e.preventDefault();
    run(
      setDataStatus,
      async () => {
        const me = await updateMe({ name, email, currentPassword: emailPassword });
        fill(me);
        setEmailPassword('');
        onSaved(me);
      },
      'Dados salvos.'
    );
  }

  function handleSavePassword(e) {
    e.preventDefault();
    run(
      setPasswordStatus,
      async () => {
        const { token } = await changePassword(currentPassword, newPassword);
        saveSession({ token, user: account }); // the old token just stopped working
        setCurrentPassword('');
        setNewPassword('');
      },
      'Senha alterada. Os outros aparelhos foram desconectados.'
    );
  }

  const status = (value) =>
    value && <p className={value.ok ? 'calendar-note' : 'auth-error'}>{value.text}</p>;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" role="dialog" aria-label="Perfil" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Perfil</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>

        {account ? (
          <>
            <form className="task-form" onSubmit={handleSaveData}>
              <label className="field">
                <span>Nome</span>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
              </label>
              <p className="calendar-note">
                Usuario: <strong>@{account.username}</strong> (nao muda)
              </p>
              <label className="field">
                <span>E-mail</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              </label>
              {emailChanged && (
                <label className="field">
                  <span>Senha atual, para trocar o e-mail</span>
                  <input
                    type="password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </label>
              )}
              {status(dataStatus)}
              <div className="modal-actions">
                <button type="submit" className="primary-btn" disabled={busy}>
                  Salvar dados
                </button>
              </div>
            </form>

            <form className="task-form profile-section" onSubmit={handleSavePassword}>
              <label className="field">
                <span>Senha atual</span>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>
              <label className="field">
                <span>Senha nova</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </label>
              {status(passwordStatus)}
              <div className="modal-actions">
                <button type="submit" className="primary-btn" disabled={busy}>
                  Trocar senha
                </button>
              </div>
            </form>
          </>
        ) : (
          status(dataStatus) || <p className="calendar-note">Carregando...</p>
        )}

        {/* The header has no room for this one on phones. */}
        <button type="button" className="link-btn auth-switch profile-section profile-calendar" onClick={onOpenCalendar}>
          Google Agenda
        </button>

        <button type="button" className="link-btn auth-switch profile-section" onClick={onLogout}>
          Sair da conta
        </button>
      </div>
    </div>
  );
}
