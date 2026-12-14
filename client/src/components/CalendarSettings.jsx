import { useEffect, useState } from 'react';
import { getCalendar, saveCalendar, removeCalendar, syncCalendar } from '../api/api.js';

const PROVIDERS = [
  {
    id: 'google',
    name: 'Google Agenda',
    connectedText: 'Google Agenda conectada.',
    fieldLabel: 'Endereco secreto',
    steps: [
      'No Google Agenda (no computador), abra as Configuracoes.',
      'Clique na sua agenda, na lateral.',
      'Em "Integrar agenda", copie o "Endereco secreto no formato iCal".',
    ],
  },
  {
    id: 'outlook',
    name: 'Outlook',
    connectedText: 'Outlook conectado.',
    fieldLabel: 'Link ICS',
    steps: [
      'No Outlook na web, abra Configuracoes > Calendario > Calendarios compartilhados.',
      'Em "Publicar um calendario", escolha a agenda e "Pode exibir todos os detalhes".',
      'Clique em Publicar e copie o link ICS.',
    ],
  },
];

/** Connect/disconnect external calendars through their iCal links. The links are
 * write-only: the server never sends them back. */
export default function CalendarSettings({ onClose, onSynced }) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');

  const reload = () => getCalendar().then(setStatus);

  useEffect(() => {
    reload().catch((err) => setError(err.message));
  }, []);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" role="dialog" aria-label="Agendas" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Agendas</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>

        {error && <p className="calendar-error">{error}</p>}
        {PROVIDERS.map((provider) => (
          <CalendarBlock
            key={provider.id}
            provider={provider}
            status={status?.[provider.id]}
            reload={reload}
            onSynced={onSynced}
          />
        ))}
      </div>
    </div>
  );
}

function CalendarBlock({ provider, status, reload, onSynced }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      await reload();
    } catch (err) {
      setError(err.message || 'Erro ao salvar');
    } finally {
      setBusy(false);
    }
  }

  function handleConnect(e) {
    e.preventDefault();
    run(async () => {
      await saveCalendar(provider.id, url.trim());
      setUrl('');
      const { changed } = await syncCalendar();
      if (changed) onSynced();
    });
  }

  return (
    <section className="calendar-block">
      <h3>{provider.name}</h3>
      {status?.connected ? (
        <div className="task-form">
          <p>{provider.connectedText}</p>
          {status.lastSyncAt && (
            <p className="calendar-note">Ultima atualizacao: {new Date(status.lastSyncAt).toLocaleString('pt-BR')}</p>
          )}
          {(error || status.lastError) && <p className="calendar-error">{error || status.lastError}</p>}
          <div className="modal-actions">
            <button
              type="button"
              className="danger-btn"
              disabled={busy}
              onClick={() => run(() => removeCalendar(provider.id))}
            >
              Desconectar
            </button>
          </div>
        </div>
      ) : (
        <form className="task-form" onSubmit={handleConnect}>
          <ol className="calendar-note calendar-steps">
            {provider.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <label className="field">
            <span>{provider.fieldLabel}</span>
            <input type="password" autoComplete="off" value={url} onChange={(e) => setUrl(e.target.value)} required />
          </label>
          {error && <p className="calendar-error">{error}</p>}
          <div className="modal-actions">
            <button type="submit" className="primary-btn" disabled={busy}>
              {busy ? 'Conectando...' : 'Conectar'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
