import { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import api from '../../services/api';

// Grandezas e unidades utilizadas pelo sistema.
const grandezas = {
  tensao: { nome: 'Tensão', unidade: 'V' },
  corrente: { nome: 'Corrente', unidade: 'A' },
  potencia: { nome: 'Potência', unidade: 'W' },
  energia: { nome: 'Energia', unidade: 'kWh' },
};

// Formata os valores para o padrão brasileiro.
function formatarValor(valor) {
  return Number(valor).toLocaleString('pt-BR', {
    maximumFractionDigits: 3,
  });
}

export default function CardMetaMedicao({
  onDefinirMeta,
}) {

  // Estados exclusivos do card de metas.
  const [metas, setMetas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);

  // Consulta os limites cadastrados.
  useEffect(() => {

    const controller = new AbortController();
    let ocupado = false;

    async function carregarMetas() {

      // Evita consultas simultâneas.
      if (ocupado) return;

      ocupado = true;

      try {

        // Utiliza a rota que já existe no backend.
        const resposta = await api.get('/limites', {
          signal: controller.signal,
        });

        // Aceita os dois formatos de retorno da API.
        const dados = Array.isArray(resposta.data)
          ? resposta.data
          : resposta.data?.dados;

        if (!Array.isArray(dados)) {
          throw new Error('Resposta de limites inválida.');
        }

        // Identifica a data local atual.
        const agora = new Date();

        const hoje = [
          agora.getFullYear(),
          String(agora.getMonth() + 1).padStart(2, '0'),
          String(agora.getDate()).padStart(2, '0'),
        ].join('-');

        // Seleciona somente limites ativos e vigentes.
        const metasAtivas = dados.filter(item => {

          const inicio = item.periodo_inicial
            ? String(item.periodo_inicial).slice(0, 10)
            : null;

          const fim = item.periodo_final
            ? String(item.periodo_final).slice(0, 10)
            : null;

          return (
            Number(item.ativa) === 1 &&
            (!inicio || inicio <= hoje) &&
            (!fim || fim >= hoje)
          );
        });

        if (!controller.signal.aborted) {
          setMetas(metasAtivas);
          setErro(false);
        }

      } catch {

        if (!controller.signal.aborted) {
          setErro(true);
        }

      } finally {

        ocupado = false;

        if (!controller.signal.aborted) {
          setCarregando(false);
        }
      }
    }

    // Carrega imediatamente ao abrir a página.
    void carregarMetas();

    // Atualiza automaticamente a cada cinco segundos.
    const intervalo = setInterval(carregarMetas, 5000);

    // Encerra as consultas ao sair da página.
    return () => {
      controller.abort();
      clearInterval(intervalo);
    };

  }, []);

  return (
    <article className="
      flex min-h-[126px] min-w-0 flex-col
      rounded-[20px] border border-[#263448]
      bg-[#0C141F] p-4
      shadow-[0_2px_20px_0_rgba(0,0,0,0.25)]
    ">

      {/* Cabeçalho do card */}
      <div className="flex items-center gap-3">

        <div className="
          wv-measurement-card-icon
          wv-measurement-card-icon-meta
          flex h-9 w-9 shrink-0
          items-center justify-center
          rounded-xl border border-[#263448]
          bg-[#101827]
        ">
          <Target
            size={17}
            strokeWidth={1.8}
            className="text-[#65758B]"
          />
        </div>

        <span className="text-[12px] font-medium text-[#91A4BD]">
          Metas e limites
        </span>

      </div>

      {/* Estado de carregamento */}
      {carregando ? (

        <p className="mt-3 text-[13px] text-[#91A4BD]">
          Carregando metas...
        </p>

      ) : erro ? (

        <p className="mt-3 text-[12px] text-red-400">
          Não foi possível consultar as metas.
        </p>

      ) : metas.length === 0 ? (

        <p className="mt-3 text-[13px] text-[#526176]">
          Nenhuma meta ativa
        </p>

      ) : (

        <>
          {/* Quantidade de limites ativos */}
          <p className="mt-2 text-[15px] font-semibold text-[#C0C5C8]">
            {metas.length}{' '}
            {metas.length === 1
              ? 'limite ativo'
              : 'limites ativos'}
          </p>

          {/* Lista de metas cadastradas */}
          <div className="mt-2 max-h-[100px] space-y-2 overflow-y-auto">

            {metas.map(meta => {

              const grandeza = grandezas[meta.grandeza] || {
                nome: meta.grandeza,
                unidade: '',
              };

              const cor =
                meta.severidade === 'critico'
                  ? 'text-red-400'
                  : meta.severidade === 'atencao'
                    ? 'text-amber-400'
                    : 'text-emerald-400';

              return (
                <div
                  key={meta.id}
                  className="border-b border-[#263448] pb-2"
                >

                  <p
                    title={meta.descricao}
                    className="truncate text-[11px] text-[#91A4BD]"
                  >
                    {meta.descricao || 'Limite cadastrado'}
                  </p>

                  <p className={`text-[12px] font-semibold ${cor}`}>
                    {grandeza.nome}{' '}
                    {meta.operador}{' '}
                    {formatarValor(meta.valor)}{' '}
                    {grandeza.unidade}
                  </p>

                </div>
              );
            })}

          </div>
        </>

      )}

      {/* Mantém a abertura original do modal */}
      <button
        type="button"
        onClick={onDefinirMeta}
        className="
          mt-2 w-fit rounded-sm text-left
          text-[12px] font-medium text-[#3979E8]
          transition hover:text-[#79A7FF]
          focus:outline-none
          focus:ring-2 focus:ring-[#5A8F97]
        "
      >
        {metas.length > 0
          ? 'Gerenciar metas →'
          : 'Definir agora →'}
      </button>

    </article>
  );
}