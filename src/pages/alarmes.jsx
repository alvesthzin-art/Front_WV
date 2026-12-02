import { useEffect, useState } from 'react';

import {
  Bell,
  AlertTriangle,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';

import AlarmesKpiGrid from '../components/alarmes/alarmesKpiGrid';
import AlarmesTabela from '../components/alarmes/alarmesTabela';

import {
  listarAlarmes,
  reconhecerAlarme,
  mensagemErroAlarmes,
  desligarEquipamento,
  consultarComandoEquipamento
} from '../services/alarmes';

// ==========================================
// WATT VISION - PÁGINA DE ALARMES
// ==========================================

export default function Alarmes({ onVerEquipamento }) {

  const [alertas, setAlertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [erroAcao, setErroAcao] = useState('');

  // Mensagem de retorno do comando remoto.
  const [sucessoAcao, setSucessoAcao] = useState('');

  // ========================================
  // CARREGAMENTO AUTOMÁTICO DOS ALARMES
  // ========================================

  useEffect(() => {

    const controller = new AbortController();
    let ocupado = false;

    async function carregar() {

      // Impede carregamentos simultâneos.
      if (ocupado) return;

      ocupado = true;

      try {

        // Carrega os alarmes existentes.
        const lista = await listarAlarmes(controller.signal);

        // Identifica os equipamentos sem repetir consultas.
        const idsEquipamentos = [...new Set(
          lista
            .map(item => Number(item.id_equipamento))
            .filter(id => Number.isSafeInteger(id) && id > 0)
        )];

        // Consulta o estado dos comandos de cada equipamento.
        const comandos = new Map(
          await Promise.all(
            idsEquipamentos.map(async id => {

              try {

                const estado =
                  await consultarComandoEquipamento(id);

                return [id, estado];

              } catch {

                // Bloqueia o desligamento se a consulta falhar.
                return [id, {
                  bloqueia_desligamento: true
                }];

              }
            })
          )
        );

        // Relaciona os alarmes com o estado dos comandos.
        const alarmesAtualizados = lista.map(item => ({
          ...item,

          bloqueia_desligamento:
            comandos.get(Number(item.id_equipamento))
              ?.bloqueia_desligamento !== false
        }));

        // Atualiza os alarmes na interface.
        if (!controller.signal.aborted) {

          setAlertas(alarmesAtualizados);
          setErro('');

        }

      } catch (error) {

        if (!controller.signal.aborted) {
          setErro(mensagemErroAlarmes(error));
        }

      } finally {

        ocupado = false;

        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    // Realiza o primeiro carregamento.
    void carregar();
    
    // Atualiza os alarmes a cada dois segundos.
    const intervalo = setInterval(carregar, 2000);

    // Encerra as atualizações ao sair da página.
    return () => {
      controller.abort();
      clearInterval(intervalo);
    };

  }, []);

  // ========================================
  // INDICADORES DOS ALARMES
  // ========================================

  const ativos = alertas.filter(a =>
    ['Ativo', 'Reconhecido'].includes(a.status)
  );

  const criticos = ativos.filter(
    a => a.severidade === 'Crítico'
  ).length;

  const atencao = ativos.filter(
    a => a.severidade === 'Atenção'
  ).length;

  const valor = numero =>
    loading || erro ? '—' : numero;

  const kpis = [
    {
      id: 'ativos',
      label: 'Alarmes Ativos',
      value: valor(ativos.length),
      detail: 'Ativos e reconhecidos',
      tone: 'blue',
      icon: Bell
    },
    {
      id: 'criticos',
      label: 'Críticos',
      value: valor(criticos),
      detail: 'Requerem ação imediata',
      tone: 'red',
      icon: AlertTriangle
    },
    {
      id: 'atencao',
      label: 'Atenção',
      value: valor(atencao),
      detail: 'Alarmes em acompanhamento',
      tone: 'yellow',
      icon: AlertCircle
    },
    {
      id: 'resolvidos',
      label: 'Resolvidos',
      value: valor(
        alertas.filter(a => a.status === 'Resolvido').length
      ),
      detail: 'Total recebido da API',
      tone: 'green',
      icon: CheckCircle2
    },
  ];

  // ========================================
  // RECONHECER ALARME
  // ========================================

  async function handleReconhecer(id) {

    setSucessoAcao('');

    try {

      await reconhecerAlarme(id);

      // Atualiza o alarme reconhecido na interface.
      setAlertas(atuais =>
        atuais.map(item =>
          (item.id_alerta || item.id) === id
            ? {
              ...item,
              status: 'Reconhecido',
              reconhecido: true
            }
            : item
        )
      );

      setErroAcao('');

      return true;

    } catch (error) {

      setErroAcao(
        error.response
          ? mensagemErroAlarmes(error)
          : error.message
      );

      return false;
    }
  }

  // ========================================
  // DESLIGAMENTO REMOTO DO EQUIPAMENTO
  // ========================================

  // ========================================
  // DESLIGAMENTO REMOTO DO EQUIPAMENTO
  // ========================================

  // ========================================
  // DESLIGAMENTO REMOTO DO EQUIPAMENTO
  // ========================================

  async function handleDesligar(alarme) {

    setErroAcao('');
    setSucessoAcao('');

    try {

      // Identifica o equipamento.
      const idEquipamento = Number(alarme?.id_equipamento);

      if (
        !Number.isSafeInteger(idEquipamento) ||
        idEquipamento <= 0
      ) {
        throw new Error('Equipamento inválido.');
      }

      // Consulta a disponibilidade atual no backend.
      const estado = await consultarComandoEquipamento(
        idEquipamento
      );

      if (estado?.bloqueia_desligamento !== false) {
        throw new Error(
          'O desligamento está indisponível para este equipamento.'
        );
      }

      // Envia o comando original de desligamento.
      const resposta = await desligarEquipamento(
        idEquipamento
      );

      // Verifica se a solicitação foi aceita.
      if (resposta?.sucesso !== true) {
        throw new Error(
          resposta?.mensagem ||
          'Não foi possível solicitar o desligamento.'
        );
      }

      // Bloqueia novas solicitações para o equipamento.
      setAlertas(atuais =>
        atuais.map(item =>
          Number(item.id_equipamento) === idEquipamento
            ? {
              ...item,
              bloqueia_desligamento: true
            }
            : item
        )
      );

      // Informa apenas o envio do comando.
      setSucessoAcao(
        `Solicitação de desligamento enviada para ${alarme.equipamento}.`
      );

      return true;

    } catch (error) {

      // Exibe o erro diretamente no card.
      const mensagem =
        error.response?.data?.mensagem ||
        error.message ||
        'Não foi possível solicitar o desligamento.';

      throw new Error(mensagem);

    }
  }

  // ========================================
  // RENDERIZAÇÃO DA PÁGINA
  // ========================================

  return (

    <main className="min-h-screen bg-transparent p-6 text-slate-200 md:p-8">

      {/* Mensagens de erro */}
      {(erro || erroAcao) && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300"
        >
          {erro || erroAcao}
        </p>
      )}

      {/* Retorno da solicitação de desligamento */}
      {sucessoAcao && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300"
        >
          {sucessoAcao}
        </p>
      )}

      {/* Indicadores dos alarmes */}
      <AlarmesKpiGrid kpis={kpis} />

      {/* Tabela de alarmes e comandos */}
      <AlarmesTabela
        alertas={alertas}
        loading={loading}
        erro={erro}
        onReconhecer={handleReconhecer}
        onVerEquipamento={onVerEquipamento}
        onDesligar={handleDesligar}
      />

    </main>
  );
}