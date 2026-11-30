import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

const TIPOS_ASSOCIACAO = ['Não associado', 'Local', 'Setor', 'Equipamento'];

function DispositivoFormModal({
  isOpen,
  onClose,
  dispositivoParaEditar,
  locais = [],
  setores = [],
  equipamentos = [],
  pzemsDisponiveis = [],
  onSalvar,
}) {
  const isEdicao = Boolean(dispositivoParaEditar);
  const hojeIso = new Date().toISOString().split('T')[0];

  const opcoesLocais =
    locais.length > 0
      ? locais
      : [
          { id_local: 1, nome: 'Planta Industrial Osasco' },
          { id_local: 2, nome: 'Planta Industrial Jandira' },
          { id_local: 3, nome: 'Subestação Central' },
        ];

  const opcoesSetores =
    setores.length > 0
      ? setores
      : [
          { id_setor: 1, id_local: 1, nome: 'Elétrica' },
          { id_setor: 2, id_local: 1, nome: 'HVAC' },
          { id_setor: 3, id_local: 2, nome: 'Produção' },
        ];

  const opcoesEquipamentos =
    equipamentos.length > 0
      ? equipamentos
      : [
          { id_equipamento: 1, id_setor: 1, nome: 'Painel Elétrico PE-12' },
          { id_equipamento: 2, id_setor: 2, nome: 'Compressor HVAC-03' },
        ];

  const estadoInicial = {
    nome: '',
    id: '',
    modelo: 'ESP32-DevKitC',
    numeroSerie: '',
    macAddress: '',
    firmware: 'v1.0.0',
    dataInstalacao: hojeIso,
    monitoradoPor: 'Não associado',
    id_local: '',
    local: '',
    id_setor: '',
    setor: '',
    id_equipamento: '',
    equipamento: '',
    id_pzem: '',
    ssid: '',
    ipEstatico: '',
    broker: 'broker.hivemq.com',
    porta: '1883',
    topico: 'wattvision/medicoes',
    clientId: '',
    intervalo: '30s',
  };

  const [form, setForm] = useState(estadoInicial);
  const [pzemSelecionadoId, setPzemSelecionadoId] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (dispositivoParaEditar) {
      setPzemSelecionadoId('');
      const equipEncontrado = opcoesEquipamentos.find(
        (eq) =>
          (dispositivoParaEditar.id_equipamento &&
            Number(eq.id_equipamento || eq.id) ===
              Number(dispositivoParaEditar.id_equipamento)) ||
          (dispositivoParaEditar.equipamento &&
            (eq.nome || eq.nome_equipamento) === dispositivoParaEditar.equipamento)
      );

      const idSetorEfetivo =
        equipEncontrado?.id_setor || dispositivoParaEditar.id_setor;
      const setorEncontrado = opcoesSetores.find(
        (s) =>
          (idSetorEfetivo && Number(s.id_setor || s.id) === Number(idSetorEfetivo)) ||
          (dispositivoParaEditar.setor &&
            (s.nome || s.nome_setor) === dispositivoParaEditar.setor)
      );

      const idLocalEfetivo =
        setorEncontrado?.id_local ||
        equipEncontrado?.id_local ||
        dispositivoParaEditar.id_local;
      const localEncontrado = opcoesLocais.find(
        (l) =>
          (idLocalEfetivo && Number(l.id_local || l.id) === Number(idLocalEfetivo)) ||
          (dispositivoParaEditar.local &&
            (l.nome || l.nome_local) === dispositivoParaEditar.local)
      );

      const tipoAssociacaoResolvido =
        dispositivoParaEditar.monitoradoPor ||
        (equipEncontrado || dispositivoParaEditar.id_equipamento
          ? 'Equipamento'
          : setorEncontrado || dispositivoParaEditar.id_setor
            ? 'Setor'
            : localEncontrado || dispositivoParaEditar.id_local
              ? 'Local'
              : 'Não associado');

      const intervaloBruto =
        dispositivoParaEditar.intervalo ||
        (dispositivoParaEditar.tx_interval_sec
          ? `${dispositivoParaEditar.tx_interval_sec}s`
          : '30s');

      const dataBruta =
        dispositivoParaEditar.dataInstalacao ||
        dispositivoParaEditar.data_instalacao ||
        hojeIso;
      const dataFormatada = String(dataBruta).includes('T')
        ? String(dataBruta).split('T')[0]
        : dataBruta;

      setForm({
        ...estadoInicial,
        ...dispositivoParaEditar,
        id:
          dispositivoParaEditar.identificador ||
          dispositivoParaEditar.id_identificador ||
          dispositivoParaEditar.id ||
          '',
        modelo: dispositivoParaEditar.modelo || 'ESP32-DevKitC',
        numeroSerie:
          dispositivoParaEditar.numeroSerie ||
          dispositivoParaEditar.numero_serie ||
          '',
        macAddress:
          dispositivoParaEditar.macAddress ||
          dispositivoParaEditar.mac_address ||
          '',
        firmware:
          dispositivoParaEditar.firmware ||
          dispositivoParaEditar.versao_firmware ||
          'v1.0.0',
        dataInstalacao: dataFormatada,
        ipEstatico:
          dispositivoParaEditar.ipEstatico || dispositivoParaEditar.ip || '',
        porta: String(
          dispositivoParaEditar.porta || dispositivoParaEditar.port || '1883'
        ),
        topico:
          dispositivoParaEditar.topico ||
          dispositivoParaEditar.topic ||
          'wattvision/medicoes',
        clientId:
          dispositivoParaEditar.clientId ||
          dispositivoParaEditar.client_id ||
          '',
        intervalo: intervaloBruto,
        monitoradoPor: tipoAssociacaoResolvido,
        id_local:
          tipoAssociacaoResolvido !== 'Não associado'
            ? localEncontrado?.id_local ||
              localEncontrado?.id ||
              dispositivoParaEditar.id_local ||
              ''
            : '',
        local:
          tipoAssociacaoResolvido !== 'Não associado'
            ? localEncontrado?.nome ||
              localEncontrado?.nome_local ||
              dispositivoParaEditar.local ||
              ''
            : '',
        id_setor:
          tipoAssociacaoResolvido === 'Setor' ||
          tipoAssociacaoResolvido === 'Equipamento'
            ? setorEncontrado?.id_setor ||
              setorEncontrado?.id ||
              dispositivoParaEditar.id_setor ||
              ''
            : '',
        setor:
          tipoAssociacaoResolvido === 'Setor' ||
          tipoAssociacaoResolvido === 'Equipamento'
            ? setorEncontrado?.nome ||
              setorEncontrado?.nome_setor ||
              dispositivoParaEditar.setor ||
              ''
            : '',
        id_equipamento:
          tipoAssociacaoResolvido === 'Equipamento'
            ? equipEncontrado?.id_equipamento ||
              equipEncontrado?.id ||
              dispositivoParaEditar.id_equipamento ||
              ''
            : '',
        equipamento:
          tipoAssociacaoResolvido === 'Equipamento'
            ? equipEncontrado?.nome ||
              equipEncontrado?.nome_equipamento ||
              dispositivoParaEditar.equipamento ||
              ''
            : '',
        id_pzem: dispositivoParaEditar.id_pzem || '',
      });
    } else {
      setPzemSelecionadoId('');
      setForm({
        ...estadoInicial,
        dataInstalacao: new Date().toISOString().split('T')[0],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispositivoParaEditar, isOpen]);

  if (!isOpen) return null;

  const handleChange = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const selecionarPzem = (id) => {
    setPzemSelecionadoId(id);
    const pzem = pzemsDisponiveis.find(
      (item) => String(item.id_pzem || item.id_dispositivo_iot || item.id) === String(id)
    );
    if (!pzem) return;

    setForm((prev) => ({
      ...prev,
      id_dispositivo_iot: pzem.id_dispositivo_iot || '',
      id: pzem.identificador || pzem.codigo_identificacao || pzem.id || '',
      modelo: pzem.modelo || '',
      numeroSerie: pzem.numeroSerie || pzem.numero_serie || '',
      macAddress: pzem.macAddress || pzem.mac_address || '',
      firmware: pzem.firmware || pzem.versao_firmware || '',
      ssid: pzem.ssid || '',
      ipEstatico: pzem.ipEstatico || pzem.ip || '',
      broker: pzem.broker || '',
      porta: String(pzem.porta || pzem.port || 1883),
      topico: pzem.topico || pzem.topic || '',
      clientId: pzem.clientId || pzem.client_id || '',
    }));
  };

  const handleChangeTipoAssociacao = (novoTipo) => {
    if (isEdicao) return;
    setForm((prev) => ({
      ...prev,
      monitoradoPor: novoTipo,
      ...(novoTipo === 'Não associado'
        ? {
            id_local: '',
            local: '',
            id_setor: '',
            setor: '',
            id_equipamento: '',
            equipamento: '',
            id_pzem: '',
          }
        : novoTipo === 'Local'
          ? {
              id_setor: '',
              setor: '',
              id_equipamento: '',
              equipamento: '',
            }
          : novoTipo === 'Setor'
            ? {
                id_equipamento: '',
                equipamento: '',
              }
            : {}),
    }));
  };

  const handleSelecionarLocal = (nomeSelecionado) => {
    const selecionado = opcoesLocais.find(
      (l) => (l.nome || l.nome_local) === nomeSelecionado
    );
    setForm((prev) => ({
      ...prev,
      local: nomeSelecionado,
      id_local: selecionado?.id_local || selecionado?.id || '',
      setor: '',
      id_setor: '',
      equipamento: '',
      id_equipamento: '',
    }));
  };

  const handleSelecionarSetor = (nomeSelecionado) => {
    const selecionado = opcoesSetores.find(
      (s) => (s.nome || s.nome_setor) === nomeSelecionado
    );
    const localPai = selecionado?.id_local
      ? opcoesLocais.find(
          (l) => Number(l.id_local || l.id) === Number(selecionado.id_local)
        )
      : null;

    setForm((prev) => ({
      ...prev,
      ...(localPai
        ? {
            id_local: localPai.id_local || localPai.id,
            local: localPai.nome || localPai.nome_local,
          }
        : {}),
      setor: nomeSelecionado,
      id_setor: selecionado?.id_setor || selecionado?.id || '',
      equipamento: '',
      id_equipamento: '',
    }));
  };

  const handleSelecionarEquipamento = (nomeSelecionado) => {
    const selecionado = opcoesEquipamentos.find(
      (eq) => (eq.nome || eq.nome_equipamento) === nomeSelecionado
    );

    const setorPai = selecionado?.id_setor
      ? opcoesSetores.find(
          (s) => Number(s.id_setor || s.id) === Number(selecionado.id_setor)
        )
      : null;

    const idLocalPai = setorPai?.id_local || selecionado?.id_local;
    const localPai = idLocalPai
      ? opcoesLocais.find(
          (l) => Number(l.id_local || l.id) === Number(idLocalPai)
        )
      : null;

    setForm((prev) => ({
      ...prev,
      ...(localPai
        ? {
            id_local: localPai.id_local || localPai.id,
            local: localPai.nome || localPai.nome_local,
          }
        : {}),
      ...(setorPai
        ? {
            id_setor: setorPai.id_setor || setorPai.id,
            setor: setorPai.nome || setorPai.nome_setor,
          }
        : {}),
      equipamento: nomeSelecionado,
      id_equipamento: selecionado?.id_equipamento || selecionado?.id || '',
    }));
  };

  const setoresFiltrados = form.id_local
    ? opcoesSetores.filter(
        (s) => !s.id_local || Number(s.id_local) === Number(form.id_local)
      )
    : opcoesSetores;

  const equipamentosFiltrados = form.id_setor
    ? opcoesEquipamentos.filter(
        (eq) => !eq.id_setor || Number(eq.id_setor) === Number(form.id_setor)
      )
    : opcoesEquipamentos;

  const handleSubmit = (e) => {
    e.preventDefault();

    const identificadorLimpo = (form.id || '').trim();
    const dadosNormalizados = {
      ...form,
      pzemSelecionadoId,
      identificador: identificadorLimpo,
      clientId: (form.clientId || identificadorLimpo.toLowerCase()).trim(),
      // Isola apenas o escopo escolhido (regra chk_pm_escopo no banco)
      id_local:
        form.monitoradoPor === 'Local' && form.id_local
          ? Number(form.id_local)
          : null,
      local: form.monitoradoPor !== 'Não associado' ? form.local : '',
      id_setor:
        form.monitoradoPor === 'Setor' && form.id_setor
          ? Number(form.id_setor)
          : null,
      setor:
        form.monitoradoPor === 'Setor' || form.monitoradoPor === 'Equipamento'
          ? form.setor
          : '',
      id_equipamento:
        form.monitoradoPor === 'Equipamento' && form.id_equipamento
          ? Number(form.id_equipamento)
          : null,
      equipamento:
        form.monitoradoPor === 'Equipamento' ? form.equipamento : '',
      id_pzem:
        form.monitoradoPor !== 'Não associado' && form.id_pzem
          ? Number(form.id_pzem)
          : null,
    };

    onSalvar(dadosNormalizados);
    onClose();
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl bg-[#070A15] border border-[#17315F]/60 text-sm text-[#C0C5C8] placeholder-[#4A525B] focus:outline-none focus:border-[#2C57A8]';
  const campoTecnicoClass = `${inputClass} cursor-not-allowed opacity-70`;
  const selectAssociacaoClass = `${inputClass} ${
    isEdicao ? 'opacity-60 cursor-not-allowed bg-slate-900/50' : ''
  }`;
  const labelClass = 'block text-xs font-medium text-[#C0C5C8] mb-1.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="wv-modal-panel w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#0C141F] border border-[#17315F] shadow-2xl">
        <div className="flex items-start justify-between p-6 border-b border-[#17315F]/40">
          <div>
            <h2 className="text-lg font-bold text-white">
              {isEdicao ? 'Editar dispositivo' : 'Cadastrar dispositivo'}
            </h2>
            <p className="text-xs text-[#9ca1a6] mt-0.5">
              {isEdicao
                ? 'Atualize os parâmetros configuráveis do ponto de medição.'
                : 'Adicione um novo ponto de medição ao Watt Vision.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#9ca1a6] hover:text-white p-1 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          {!isEdicao && (
            <div className="rounded-xl border border-[#17315F]/60 bg-[#070A15] p-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#C0C5C8]">
                    PZEMs conectados
                  </h3>
                  <p className="mt-1 text-[11px] text-[#8994A5]">
                    Selecione o PZEM para carregar os dados técnicos recebidos.
                  </p>
                </div>
                <span className="rounded-full bg-[#17315F] px-2.5 py-1 text-[11px] text-[#9FC5FF]">
                  {pzemsDisponiveis.length} disponíveis
                </span>
              </div>
              <select
                required
                value={pzemSelecionadoId}
                onChange={(event) => selecionarPzem(event.target.value)}
                className={inputClass}
              >
                <option value="">Selecione um PZEM conectado...</option>
                {pzemsDisponiveis.map((pzem) => (
                  <option
                    key={pzem.id_pzem || pzem.id_dispositivo_iot || pzem.id}
                    value={pzem.id_pzem || pzem.id_dispositivo_iot || pzem.id}
                  >
                    {pzem.identificador || `PZEM ${pzem.id}`} · {pzem.macAddress || pzem.mac_address || 'MAC não informado'}
                  </option>
                ))}
              </select>
              {pzemsDisponiveis.length === 0 && (
                <p className="mt-2 text-[11px] text-amber-400">
                  Nenhum PZEM conectado foi encontrado.
                </p>
              )}
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-[#C0C5C8] mb-3">Identificação</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Nome do Dispositivo *</label>
                <input
                  type="text"
                  required
                  placeholder="Medidor Bloco A"
                  value={form.nome}
                  onChange={(e) => handleChange('nome', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Identificação *</label>
                <input
                  type="text"
                  required
                  placeholder="ESP32-005"
                  value={form.id}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>Modelo</label>
                <input
                  type="text"
                  value={form.modelo}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>Número de Série *</label>
                <input
                  type="text"
                  required
                  placeholder="WV-ESP32-0005"
                  value={form.numeroSerie}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>MAC Address *</label>
                <input
                  type="text"
                  required
                  placeholder="24:6F:28:A1:0B:05"
                  value={form.macAddress}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>Versão de Firmware</label>
                <input
                  type="text"
                  value={form.firmware}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>Data de Instalação</label>
                <input
                  type="date"
                  value={form.dataInstalacao}
                  onChange={(e) => handleChange('dataInstalacao', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#C0C5C8] mb-2">
              Associação do dispositivo
            </h3>
            <label className={labelClass}>Monitorado por</label>
            <div
              className={`grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 rounded-xl bg-[#070A15] border border-[#17315F]/50 ${
                isEdicao ? 'opacity-60' : ''
              }`}
            >
              {TIPOS_ASSOCIACAO.map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  disabled={isEdicao}
                  onClick={() => handleChangeTipoAssociacao(tipo)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    isEdicao ? 'cursor-not-allowed' : 'cursor-pointer'
                  } ${
                    form.monitoradoPor === tipo
                      ? 'bg-[#2C57A8] text-white'
                      : 'text-[#9ca1a6] hover:text-white'
                  }`}
                >
                  {tipo}
                </button>
              ))}
            </div>

            {form.monitoradoPor !== 'Não associado' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className={labelClass}>Local *</label>
                  <select
                    required
                    disabled={isEdicao}
                    value={form.local}
                    onChange={(e) => handleSelecionarLocal(e.target.value)}
                    className={selectAssociacaoClass}
                  >
                    <option value="">Selecione um local...</option>
                    {opcoesLocais.map((l) => {
                      const nomeLocal = l.nome || l.nome_local;
                      return (
                        <option key={l.id_local || l.id || nomeLocal} value={nomeLocal}>
                          {nomeLocal}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {(form.monitoradoPor === 'Setor' ||
                  form.monitoradoPor === 'Equipamento') && (
                  <div>
                    <label className={labelClass}>Setor *</label>
                    <select
                      required
                      disabled={isEdicao}
                      value={form.setor}
                      onChange={(e) => handleSelecionarSetor(e.target.value)}
                      className={selectAssociacaoClass}
                    >
                      <option value="">Selecione um setor...</option>
                      {setoresFiltrados.map((s) => {
                        const nomeSetor = s.nome || s.nome_setor;
                        return (
                          <option key={s.id_setor || s.id || nomeSetor} value={nomeSetor}>
                            {nomeSetor}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                {form.monitoradoPor === 'Equipamento' && (
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Equipamento *</label>
                    <select
                      required
                      disabled={isEdicao}
                      value={form.equipamento}
                      onChange={(e) => handleSelecionarEquipamento(e.target.value)}
                      className={selectAssociacaoClass}
                    >
                      <option value="">Selecione um equipamento...</option>
                      {equipamentosFiltrados.map((eq) => {
                        const nomeEq = eq.nome || eq.nome_equipamento;
                        return (
                          <option
                            key={eq.id_equipamento || eq.id || nomeEq}
                            value={nomeEq}
                          >
                            {nomeEq}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                {!isEdicao && (
                  <div className="sm:col-span-2">
                    <label className={labelClass}>
                      Sensor PZEM (ID que está enviando dados)
                    </label>
                    {pzems.length > 0 ? (
                      <select
                        value={form.id_pzem}
                        onChange={(e) => handleChange('id_pzem', e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Criar novo PZEM automaticamente</option>
                        {pzems.map((pz) => {
                          const idPz = pz.id_pzem || pz.id;
                          return (
                            <option key={idPz} value={idPz}>
                              PZEM #{idPz} — {pz.numero_serie || 'Sem série'}
                            </option>
                          );
                        })}
                      </select>
                    ) : (
                      <input
                        type="number"
                        min="1"
                        placeholder="Ex: 1 (deixe vazio para criar automático)"
                        value={form.id_pzem}
                        onChange={(e) => handleChange('id_pzem', e.target.value)}
                        className={inputClass}
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {isEdicao && (
              <p className="text-[11px] text-[#9ca1a6] mt-2">
                Gerenciado na tela Operacional
              </p>
            )}
            <p className="text-[11px] text-[#4A525B] mt-1">
              Cada dispositivo representa um único ponto de medição direto
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#C0C5C8] mb-3">Rede & MQTT</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>SSID da rede Wi-Fi *</label>
                <input
                  type="text"
                  required
                  placeholder="WattVisionWiFi"
                  value={form.ssid}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>IP estático *</label>
                <input
                  type="text"
                  required
                  placeholder="192.168.1.42"
                  value={form.ipEstatico}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>Endereço do Broker *</label>
                <input
                  type="text"
                  required
                  value={form.broker}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>Porta *</label>
                <input
                  type="text"
                  required
                  value={form.porta}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>Tópico *</label>
                <input
                  type="text"
                  required
                  value={form.topico}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
              <div>
                <label className={labelClass}>Client ID</label>
                <input
                  type="text"
                  placeholder="esp32-005"
                  value={form.clientId}
                  readOnly
                  className={campoTecnicoClass}
                />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#C0C5C8] mb-3">Parâmetros</h3>
            <div>
              <label className={labelClass}>Intervalo de transmissão</label>
              <select
                value={form.intervalo}
                disabled
                className={campoTecnicoClass}
              >
                <option value="5s">5 segundos</option>
                <option value="10s">10 segundos</option>
                <option value="30s">30 segundos</option>
                <option value="60s">1 minuto</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#17315F]/40">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#17315F] text-sm font-semibold text-[#C0C5C8] hover:bg-[#17315F]/40 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#2C57A8] hover:bg-[#3566C2] text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              {isEdicao ? 'Salvar alterações' : 'Cadastrar dispositivo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default DispositivoFormModal;