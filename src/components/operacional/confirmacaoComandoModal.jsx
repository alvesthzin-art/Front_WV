import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Power,
  X,
  AlertTriangle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';

export default function ConfirmacaoComandoModal({
  acao,
  equipamento,
  onConfirmar,
  onCancelar,
}) {
  // Estados internos do modal.
  const [inspecao, setInspecao] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const enviandoRef = useRef(false);

  // Identifica o comando solicitado.
  const religar = acao === 'LIGAR';

  // Identifica o tema atual do sistema.
  const temaClaro =
    document.documentElement.dataset.theme === 'light';

  // Fecha o modal pela tecla ESC.
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !enviandoRef.current) {
        onCancelar();
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onCancelar]);

  // Executa o comando somente após confirmação.
  async function confirmar() {
    if (enviandoRef.current) return;
    if (religar && !inspecao) return;

    enviandoRef.current = true;
    setEnviando(true);
    setErro('');

    try {
      const resultado = await onConfirmar();

      if (resultado === false) {
        setErro('Não foi possível concluir a solicitação.');
        return;
      }

      onCancelar();

    } catch (error) {
      setErro(
        error.response?.data?.mensagem ||
        error.message ||
        'Não foi possível enviar o comando.'
      );

    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  // Configuração visual conforme o comando.
  const titulo = religar
    ? 'Religar equipamento'
    : 'Desligar equipamento';

  const corIcone = religar
    ? 'text-emerald-500'
    : 'text-red-500';

  const fundoIcone = religar
    ? 'bg-emerald-500/10'
    : 'bg-red-500/10';

  const corBotao = religar
    ? 'bg-emerald-600 hover:bg-emerald-700'
    : 'bg-red-600 hover:bg-red-700';

  return createPortal(
    <div
      className="
        fixed inset-0 z-[9999]
        flex items-center justify-center
        bg-black/70 p-4 backdrop-blur-sm
      "
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`
          w-full max-w-lg max-h-[90vh]
          overflow-y-auto rounded-2xl
          border p-6 shadow-2xl
          ${temaClaro
            ? 'border-slate-200 bg-white text-slate-900'
            : 'border-[#1B2A40] bg-[#0C141F] text-slate-100'}
        `}
      >
        {/* Cabeçalho */}
        <div className="flex items-center gap-4">

          <div className={`rounded-xl p-3 ${fundoIcone}`}>
            <Power size={28} className={corIcone} />
          </div>

          <div className="flex-1">
            <h2 className="text-xl font-bold">
              {titulo}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Watt Vision | Controle operacional
            </p>
          </div>

          <button
            type="button"
            autoFocus
            disabled={enviando}
            onClick={onCancelar}
            aria-label="Fechar"
            className="rounded-lg p-2 text-slate-400"
          >
            <X size={20} />
          </button>

        </div>

        {/* Equipamento selecionado */}
        <div
          className={`
            mt-6 rounded-xl border p-4
            ${temaClaro
              ? 'border-slate-200 bg-slate-50'
              : 'border-[#1B2A40] bg-[#070A15]'}
          `}
        >
          <p className="text-xs text-slate-500">
            Equipamento selecionado
          </p>

          <h3 className="mt-1 text-lg font-bold">
            {equipamento}
          </h3>
        </div>

        {/* Aviso de segurança */}
        <div
          className={`
            mt-4 flex items-start gap-3
            rounded-xl border p-4
            ${religar
              ? 'border-amber-500/30 bg-amber-500/10'
              : 'border-red-500/30 bg-red-500/10'}
          `}
        >
          {religar ? (
            <ShieldCheck
              size={24}
              className="shrink-0 text-amber-500"
            />
          ) : (
            <AlertTriangle
              size={24}
              className="shrink-0 text-red-500"
            />
          )}

          <div>
            <h3 className="text-sm font-bold">
              {religar
                ? 'Verificação de segurança'
                : 'Atenção, operador!'}
            </h3>

            <p className="mt-2 text-sm leading-relaxed">
              {religar
                ? 'Antes de religar, certifique-se de que a causa do alarme foi corrigida e que o equipamento pode operar com segurança.'
                : 'Ao confirmar, será enviado um comando de desligamento remoto ao dispositivo responsável pelo equipamento.'}
            </p>
          </div>
        </div>

        {/* Confirmação obrigatória para religamento */}
        {religar && (
          <label
            className="
              mt-5 flex cursor-pointer
              items-start gap-3 text-sm
            "
          >
            <input
              type="checkbox"
              checked={inspecao}
              disabled={enviando}
              onChange={(e) => setInspecao(e.target.checked)}
              className="
                mt-1 h-4 w-4 shrink-0
                accent-emerald-600
              "
            />

            <span>
              Confirmo que inspecionei o equipamento,
              corrigi o problema e verifiquei as
              condições seguras para o religamento.
            </span>
          </label>
        )}

        {/* Mensagem de erro */}
        {erro && (
          <div
            role="alert"
            className="
              mt-4 rounded-lg border
              border-red-500/30 bg-red-500/10
              p-3 text-sm text-red-500
            "
          >
            {erro}
          </div>
        )}

        {/* Informação operacional */}
        <p className="mt-5 text-xs text-slate-500">
          A solicitação será encaminhada ao sistema
          de controle. O envio do comando não garante,
          por si só, o acionamento físico do equipamento.
        </p>

        {/* Botões de ação */}
        <div className="mt-6 flex flex-wrap justify-end gap-3">

          <button
            type="button"
            disabled={enviando}
            onClick={onCancelar}
            className="
              rounded-xl border border-slate-500/30
              px-5 py-3 text-sm font-semibold
              hover:bg-slate-500/10
              disabled:opacity-50
            "
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={enviando || (religar && !inspecao)}
            onClick={confirmar}
            className={`
              flex items-center justify-center gap-2
              rounded-xl px-5 py-3 text-sm
              font-semibold text-white
              disabled:cursor-not-allowed
              disabled:opacity-40
              ${corBotao}
            `}
          >
            {enviando ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Power size={17} />
            )}

            {enviando
              ? 'Enviando comando...'
              : religar
                ? 'Confirmar religamento'
                : 'Confirmar desligamento'}
          </button>

        </div>
      </div>
    </div>,
    document.body
  );
}