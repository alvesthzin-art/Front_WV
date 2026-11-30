import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Plus } from 'lucide-react';
import api from '../services/api';
import ConectividadeKpiGrid from '../components/conectividade/conectividadeKpiGrid';
import ConectividadeTabela from '../components/conectividade/conectividadeTabela';
import DispositivoFormModal from '../components/conectividade/dispositivoFormModal';
import DispositivoDetalhesModal from '../components/conectividade/dispositivoDetalhesModal';

const VINCULOS_KEY = 'wattvision_vinculos_dispositivos';

function getVinculosSalvos() {
  try {
    return JSON.parse(localStorage.getItem(VINCULOS_KEY) || '{}');
  } catch {
    return {};
  }
}

function setVinculoSalvo(idDispositivo, idsVinculo) {
  if (!idDispositivo) return;
  const atual = getVinculosSalvos();
  atual[String(idDispositivo)] = {
    monitoradoPor: idsVinculo.monitoradoPor || 'Não associado',
    id_equipamento: idsVinculo.id_equipamento ? Number(idsVinculo.id_equipamento) : null,
    id_setor: idsVinculo.id_setor ? Number(idsVinculo.id_setor) : null,
    id_local: idsVinculo.id_local ? Number(idsVinculo.id_local) : null,
    id_ponto_medicao: idsVinculo.id_ponto_medicao ? Number(idsVinculo.id_ponto_medicao) : null,
    id_pzem: idsVinculo.id_pzem ? Number(idsVinculo.id_pzem) : null,
  };
  localStorage.setItem(VINCULOS_KEY, JSON.stringify(atual));
}

function removerVinculoSalvo(idDispositivo) {
  if (!idDispositivo) return;
  const atual = getVinculosSalvos();
  delete atual[String(idDispositivo)];
  localStorage.setItem(VINCULOS_KEY, JSON.stringify(atual));
}

function normalizarDispositivoApi(raw) {
  const idNumerico =
    Number(raw.id_dispositivo_iot) ||
    (!Number.isNaN(Number(raw.id)) ? Number(raw.id) : null);

  const tipoVinculo = raw.id_equipamento
    ? 'EQUIPAMENTO'
    : raw.id_setor
      ? 'SETOR'
      : raw.id_local
        ? 'LOCAL'
        : 'NÃO ASSOCIADO';

  const nomeVinculo =
    raw.nome_equipamento ||
    raw.nome_setor ||
    raw.nome_local ||
    '— Não associado';

  const statusBruto = String(raw.status || 'offline').toLowerCase();
  const statusNormalizado =
    statusBruto === 'online'
      ? 'Online'
      : statusBruto === 'instavel' || statusBruto === 'instável'
        ? 'Instável'
        : 'Offline';

  const wifiAtivo = Number(raw.wifi ?? 0) === 1;
  const mqttAtivo = Number(raw.mqtt ?? 0) === 1;

  return {
    ...raw,
    id_dispositivo_iot: idNumerico,
    id:
      raw.identificador ||
      raw.codigo_identificacao ||
      `ESP32-${String(idNumerico || 1).padStart(3, '0')}`,
    identificador: raw.identificador || raw.codigo_identificacao || '',
    nome: raw.nome || 'Dispositivo IoT',
    modelo: raw.modelo || 'ESP32-DevKitC',
    numeroSerie: raw.numero_serie || raw.numeroSerie || '—',
    macAddress: raw.mac_address || raw.macAddress || '—',
    firmware: raw.versao_firmware || raw.firmware || 'v1.0.0',
    dataInstalacao: raw.data_instalacao || raw.dataInstalacao || '',
    intervalo: raw.tx_interval_sec
      ? `${raw.tx_interval_sec}s`
      : raw.intervalo || '30s',
    pontoAtivo: wifiAtivo || mqttAtivo || tipoVinculo !== 'NÃO ASSOCIADO',
    monitoradoPor:
      tipoVinculo === 'EQUIPAMENTO'
        ? 'Equipamento'
        : tipoVinculo === 'SETOR'
          ? 'Setor'
          : tipoVinculo === 'LOCAL'
            ? 'Local'
            : 'Não associado',
    vinculoTipo: tipoVinculo,
    relacionadoNome: nomeVinculo,
    local: raw.nome_local || '',
    setor: raw.nome_setor || '',
    equipamento: raw.nome_equipamento || '',
    id_pzem: raw.id_pzem || null,
    ssid: raw.ssid || raw.ssid_wifi || 'WattVisionWiFi',
    ipEstatico: raw.ip || raw.ip_estatico || raw.ipEstatico || '',
    broker: raw.broker || raw.broker_mqtt || 'broker.hivemq.com',
    porta: String(raw.port || raw.porta_mqtt || raw.porta || '1883'),
    topico:
      raw.topic || raw.topico_mqtt || raw.topico || 'wattvision/medicoes',
    clientId: raw.client_id || raw.client_id_mqtt || raw.clientId || '',
    wifi: wifiAtivo ? 1 : 0,
    mqtt: mqttAtivo ? 1 : 0,
    protocolo: 'MQTT',
    ultimoContato: raw.data_comunicacao || raw.ultimoContato || '—',
    status: statusNormalizado,
  };
}

function Conectividade() {
  const [dispositivos, setDispositivos] = useState([]);
  const [eventosHistorico, setEventosHistorico] = useState([]);
  const [locais, setLocais] = useState([]);
  const [setores, setSetores] = useState([]);
  const [equipamentos, setEquipamentos] = useState([]);
  const [pzemsDisponiveis, setPzemsDisponiveis] = useState([]);
  // Armazena os sensores PZEM cadastrados no banco.
  const [pzems, setPzems] = useState([]);
  const [configuracaoGlobal, setConfiguracaoGlobal] = useState({
    offline: 5,
    instavel: 2,
    reconexaoEstavel: 3,
    alarmeOffline: true,
    alarmeReconectar: false,
    registrarHistorico: true,
  });

  const [loading, setLoading] = useState(true);
  const [modalFormAberto, setModalFormAberto] = useState(false);
  const [dispositivoEditando, setDispositivoEditando] = useState(null);
  const [dispositivoDetalhes, setDispositivoDetalhes] = useState(null);

  const resolverHierarquiaAtual = useCallback(
    (raw, listaPontos, listaPzems, listaLocais, listaSetores, listaEquipamentos) => {
      const idNum =
        Number(raw.id_dispositivo_iot) ||
        (!Number.isNaN(Number(raw.id)) ? Number(raw.id) : null);

      const pontoBanco = idNum
        ? listaPontos.find(
          (pm) =>
            Number(pm.id_dispositivo_iot) === idNum &&
            (pm.status === 'Ativo' || !pm.status)
        ) || listaPontos.find((pm) => Number(pm.id_dispositivo_iot) === idNum)
        : null;

      const vinculoCache = idNum ? getVinculosSalvos()[String(idNum)] || {} : {};

      const idPontoEfetivo =
        pontoBanco?.id_ponto_medicao ||
        pontoBanco?.id ||
        vinculoCache.id_ponto_medicao ||
        null;

      const pzemBanco = idPontoEfetivo
        ? listaPzems.find(
          (pz) =>
            Number(pz.id_ponto_medicao) === Number(idPontoEfetivo) &&
            (pz.status === 'Ativo' || !pz.status)
        ) ||
        listaPzems.find(
          (pz) => Number(pz.id_ponto_medicao) === Number(idPontoEfetivo)
        )
        : null;

      const temVinculoBanco = Boolean(
        raw.id_equipamento ||
        raw.id_setor ||
        raw.id_local ||
        pontoBanco?.id_equipamento ||
        pontoBanco?.id_setor ||
        pontoBanco?.id_local
      );

      const idEquipamento = temVinculoBanco
        ? (raw.id_equipamento ?? pontoBanco?.id_equipamento ?? null)
        : (vinculoCache.id_equipamento ?? null);

      const equipAtual = idEquipamento
        ? listaEquipamentos.find(
          (eq) => Number(eq.id_equipamento || eq.id) === Number(idEquipamento)
        )
        : null;

      const idSetorAtual = idEquipamento
        ? (equipAtual?.id_setor ?? raw.id_setor ?? pontoBanco?.id_setor ?? null)
        : temVinculoBanco
          ? (raw.id_setor ?? pontoBanco?.id_setor ?? null)
          : (vinculoCache.id_setor ?? null);

      const setorAtual = idSetorAtual
        ? listaSetores.find(
          (s) => Number(s.id_setor || s.id) === Number(idSetorAtual)
        )
        : null;

      const idLocalAtual = idSetorAtual
        ? (setorAtual?.id_local ??
          equipAtual?.id_local ??
          raw.id_local ??
          pontoBanco?.id_local ??
          null)
        : temVinculoBanco
          ? (raw.id_local ?? pontoBanco?.id_local ?? null)
          : (vinculoCache.id_local ?? null);

      const localAtual = idLocalAtual
        ? listaLocais.find(
          (l) => Number(l.id_local || l.id) === Number(idLocalAtual)
        )
        : null;

      const nomeEquipamentoAtual =
        equipAtual?.nome ||
        equipAtual?.nome_equipamento ||
        equipAtual?.equipamento ||
        raw.nome_equipamento ||
        '';

      const nomeSetorAtual =
        setorAtual?.nome ||
        setorAtual?.nome_setor ||
        equipAtual?.setor ||
        raw.nome_setor ||
        '';

      const nomeLocalAtual =
        localAtual?.nome ||
        localAtual?.nome_local ||
        setorAtual?.local ||
        equipAtual?.local ||
        raw.nome_local ||
        '';

      return normalizarDispositivoApi({
        ...raw,
        id_equipamento: idEquipamento ? Number(idEquipamento) : null,
        nome_equipamento: nomeEquipamentoAtual,
        id_setor: idSetorAtual ? Number(idSetorAtual) : null,
        nome_setor: nomeSetorAtual,
        id_local: idLocalAtual ? Number(idLocalAtual) : null,
        nome_local: nomeLocalAtual,
        // Status confirmado pelo cadastro do sensor, sem utilizar o cache.
        status_pzem: pontoBanco ? (pzemBanco?.status ?? null) : null,
        id_pzem:
          pzemBanco?.id_pzem ||
          pzemBanco?.id ||
          vinculoCache.id_pzem ||
          raw.id_pzem ||
          null,
      });
    },
    []
  );

  const carregarDadosConectividade = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setLoading(true);
      try {
        const [
          resDispositivos,
          resPontos,
          resPzems,
          resLocais,
          resSetores,
          resEquipamentos,
          resAlertas,
          resDetectados,
        ] = await Promise.all([
          api.get('/dispositivos-iot'),
          api.get('/pontos-medicao').catch(() => ({ data: [] })),
          api.get('/pzems').catch(() => api.get('/pzem')).catch(() => ({ data: [] })),
          api.get('/locais').catch(() => ({ data: [] })),
          api.get('/setores').catch(() => ({ data: [] })),
          api.get('/equipamentos').catch(() => ({ data: [] })),
          api.get('/alertas').catch(() => ({ data: [] })),
          // Consulta os dispositivos detectados via MQTT.
          api.get('/dispositivos-iot/detectados'),
        ]);

        const extrair = (res) =>
          Array.isArray(res.data) ? res.data : res.data?.dados || [];

        const listaDispositivos = extrair(resDispositivos);
        const listaPontos = extrair(resPontos);
        const listaPzems = extrair(resPzems);
        const listaLocais = extrair(resLocais);
        const listaSetores = extrair(resSetores);
        const listaEquipamentos = extrair(resEquipamentos);

        setPzems(listaPzems);
        setLocais(listaLocais);
        setSetores(listaSetores);
        setEquipamentos(listaEquipamentos);

        const normalizados = listaDispositivos.map((raw) =>
          resolverHierarquiaAtual(
            raw,
            listaPontos,
            listaPzems,
            listaLocais,
            listaSetores,
            listaEquipamentos
          )
        );
        setDispositivos(normalizados);
        // Extrai os dispositivos detectados via MQTT,
        // independentemente de estarem cadastrados no banco.
        // Extrai os dispositivos detectados via MQTT.
        const listaDetectados = extrair(resDetectados);

        // Cria uma lista com os MACs já cadastrados no banco.
        const macsCadastrados = new Set(
          listaDispositivos.map((dispositivo) =>
            String(dispositivo.mac_address || '').trim().toUpperCase()
          )
        );

        // Disponibiliza somente dispositivos ainda não cadastrados.
        setPzemsDisponiveis(
          listaDetectados.filter((dispositivo) =>
            !macsCadastrados.has(
              String(dispositivo.mac_address || '').trim().toUpperCase()
            )
          )
        );
        setDispositivoDetalhes((atual) =>
          atual
            ? normalizados.find(
              (d) => d.id_dispositivo_iot === atual.id_dispositivo_iot
            ) || atual
            : null
        );

        const listaAlertas = extrair(resAlertas);
        const eventosComunicacao = listaAlertas
          .filter(
            (a) =>
              a.categoria === 'comunicacao' ||
              a.id_tipo_alerta === 2 ||
              String(a.mensagem || '')
                .toLowerCase()
                .includes('conex')
          )
          .map((a, idx) => ({
            id: a.id_alerta || a.id || idx + 1,
            dispositivo:
              a.codigo_dispositivo ||
              `ESP32-${String(a.id_dispositivo_iot || 1).padStart(3, '0')}`,
            subtitulo: a.nome_equipamento || '',
            evento: a.status === 'Resolvido' ? 'Reconectado' : 'Desconectado',
            dataHora: a.criado_em || 'Hoje',
            relativo: a.tempo_relativo || 'recente',
            duracao: a.duracao || '—',
          }));

        if (eventosComunicacao.length > 0) {
          setEventosHistorico(eventosComunicacao);
        }
      } catch (error) {
        console.error('Erro ao carregar dados de conectividade:', error);
      } finally {
        if (!silencioso) setLoading(false);
      }
    },
    [resolverHierarquiaAtual]
  );

  useEffect(() => {
    carregarDadosConectividade();

    const aoFocar = () => carregarDadosConectividade(true);
    window.addEventListener('focus', aoFocar);

    const intervalo = setInterval(() => {
      carregarDadosConectividade(true);
    }, 5000);

    return () => {
      window.removeEventListener('focus', aoFocar);
      clearInterval(intervalo);
    };
  }, [carregarDadosConectividade]);

  const buscarDispositivoPorId = async (idBanco) => {
    if (!idBanco) return null;
    try {
      const [
        resDisp,
        resPontos,
        resPzems,
        resLocais,
        resSetores,
        resEquipamentos,
      ] = await Promise.all([
        api.get(`/dispositivos-iot/${idBanco}`),
        api.get('/pontos-medicao').catch(() => ({ data: [] })),
        api.get('/pzems').catch(() => api.get('/pzem')).catch(() => ({ data: [] })),
        api.get('/locais').catch(() => ({ data: [] })),
        api.get('/setores').catch(() => ({ data: [] })),
        api.get('/equipamentos').catch(() => ({ data: [] })),
      ]);

      const extrair = (res) =>
        Array.isArray(res.data) ? res.data : res.data?.dados || [];

      const bruto = resDisp.data?.dados ?? resDisp.data;
      const item = Array.isArray(bruto) ? bruto[0] : bruto;

      const listaPontos = extrair(resPontos);
      const listaPzems = extrair(resPzems);
      const listaLocais = extrair(resLocais);
      const listaSetores = extrair(resSetores);
      const listaEquipamentos = extrair(resEquipamentos);

      setPzems(listaPzems);
      setLocais(listaLocais);
      setSetores(listaSetores);
      setEquipamentos(listaEquipamentos);

      return item
        ? resolverHierarquiaAtual(
          item,
          listaPontos,
          listaPzems,
          listaLocais,
          listaSetores,
          listaEquipamentos
        )
        : null;
    } catch (error) {
      console.error(`Erro ao buscar GET /dispositivos-iot/${idBanco}:`, error);
      return null;
    }
  };

  const handleAbrirDetalhes = async (dev) => {
    setDispositivoDetalhes(dev);
    const atualizado = await buscarDispositivoPorId(dev.id_dispositivo_iot);
    if (atualizado) setDispositivoDetalhes(atualizado);
  };

  const handleAbrirEdicao = async (dev) => {
    setDispositivoDetalhes(null);
    setDispositivoEditando(dev);
    setModalFormAberto(true);

    const atualizado = await buscarDispositivoPorId(dev.id_dispositivo_iot);
    if (atualizado) setDispositivoEditando(atualizado);
  };

  const handleSalvarDispositivo = async (dadosForm) => {
    const idBanco =
      dadosForm.id_dispositivo_iot || dispositivoEditando?.id_dispositivo_iot;
    const identificador = (
      dadosForm.id ||
      dadosForm.identificador ||
      ''
    ).trim();
    const hojeIso = new Date().toISOString().split('T')[0];

    const payloadConectividade = {
      id_empresa: Number(dadosForm.id_empresa) || 1,
      nome: (dadosForm.nome || '').trim(),
      identificador,
      mac_address: (
        dadosForm.macAddress ||
        dadosForm.mac_address ||
        ''
      ).trim(),
      modelo: (dadosForm.modelo || 'ESP32-DevKitC').trim(),
      numero_serie: (
        dadosForm.numeroSerie ||
        dadosForm.numero_serie ||
        ''
      ).trim(),
      ip: (dadosForm.ipEstatico || dadosForm.ip || '').trim(),
      versao_firmware: (
        dadosForm.firmware ||
        dadosForm.versao_firmware ||
        'v1.0.0'
      ).trim(),
      data_instalacao:
        dadosForm.dataInstalacao || dadosForm.data_instalacao || hojeIso,
      ssid: (dadosForm.ssid || 'WattVisionWiFi').trim(),
      broker: (dadosForm.broker || 'broker.hivemq.com').trim(),
      port: Number(dadosForm.porta || dadosForm.port) || 1883,
      topic: (
        dadosForm.topico ||
        dadosForm.topic ||
        'wattvision/medicoes'
      ).trim(),
      client_id: (
        dadosForm.clientId ||
        dadosForm.client_id ||
        identificador.toLowerCase()
      ).trim(),
      tx_interval_sec:
        parseInt(dadosForm.intervalo || dadosForm.tx_interval_sec, 10) || 30,
      wifi: Number(dadosForm.wifi ?? 0),
      mqtt: Number(dadosForm.mqtt ?? 0),
      status: (dadosForm.status || 'offline').toLowerCase(),
    };

    const monitoradoPor = dadosForm.monitoradoPor || 'Não associado';
    const temVinculo =
      monitoradoPor !== 'Não associado' &&
      Boolean(dadosForm.id_local || dadosForm.id_setor || dadosForm.id_equipamento);

    // Cria ou atualiza o ponto de medição do dispositivo.
    const criarPontoSeNecessario = async (idFinal) => {

      if (!idFinal || !temVinculo) return null;

      // Consulta os pontos existentes no banco.
      const resPontos = await api.get('/pontos-medicao');

      const listaPontos = Array.isArray(resPontos.data)
        ? resPontos.data
        : resPontos.data?.dados || [];

      // Verifica se o dispositivo já possui um ponto.
      const pontoExistente = listaPontos.find(
        (ponto) =>
          Number(ponto.id_dispositivo_iot) === Number(idFinal)
      );

      // Prepara a associação selecionada pelo usuário.
      const payloadPonto = {
        nome: `Ponto ${payloadConectividade.nome}`,
        descricao: `Medição via ${identificador}`,
        data_instalacao: String(
          pontoExistente?.data_instalacao || hojeIso
        ).slice(0, 10),
        status: 'Ativo',

        id_local: monitoradoPor === 'Local'
          ? Number(dadosForm.id_local)
          : null,

        id_setor: monitoradoPor === 'Setor'
          ? Number(dadosForm.id_setor)
          : null,

        id_equipamento: monitoradoPor === 'Equipamento'
          ? Number(dadosForm.id_equipamento)
          : null,

        id_dispositivo_iot: Number(idFinal),
      };

      // Atualiza o ponto existente sem duplicar registros.
      if (pontoExistente) {

        const idPonto =
          pontoExistente.id_ponto_medicao || pontoExistente.id;

        await api.put(
          `/pontos-medicao/${idPonto}`,
          payloadPonto
        );

        return Number(idPonto);
      }

      // Cria um ponto caso ainda não exista.
      const resposta = await api.post(
        '/pontos-medicao',
        payloadPonto
      );

      const retorno = resposta.data?.dados ?? resposta.data;

      const idPonto =
        retorno.id_ponto_medicao ||
        retorno.id ||
        retorno.insertId;

      if (!idPonto) {
        throw new Error('A API não retornou o ID do ponto criado.');
      }

      return Number(idPonto);
    };

    try {
      if (idBanco) {

        // Atualiza o dispositivo já cadastrado.
        await api.put(
          `/dispositivos-iot/${idBanco}`,
          payloadConectividade
        );

        // Cria ou atualiza a associação do dispositivo.
        if (temVinculo) {

          const idPonto = await criarPontoSeNecessario(idBanco);

          // Consulta os sensores cadastrados no banco.
          const resPzems = await api.get('/pzems');

          const listaPzems = Array.isArray(resPzems.data)
            ? resPzems.data
            : resPzems.data?.dados || [];

          // Verifica se o ponto já possui um sensor vinculado.
          const pzemExistente = listaPzems.find(
            (pzem) =>
              Number(pzem.id_ponto_medicao) === Number(idPonto)
          );

          // Cadastra o sensor somente se ainda não existir.
          if (!pzemExistente) {

            await api.post('/pzems', {

              id_ponto_medicao: Number(idPonto),

              // Identificador interno gerado a partir do ESP32.
              numero_serie: `PZEM-${identificador}`,

              modelo: 'PZEM-004T',
              versao: '3.0',
              data_instalacao: hojeIso,
              status: 'Ativo'

            });

            console.log('[PZEM] Sensor cadastrado com sucesso.');

          }
        }

      } else {
        const resPost = await api.post('/dispositivos-iot', payloadConectividade);
        const retorno = resPost.data?.dados ?? resPost.data;
        let idFinal =
          retorno?.id_dispositivo_iot || retorno?.id || retorno?.insertId;

        if (!idFinal && identificador) {
          const resLista = await api.get('/dispositivos-iot');
          const lista = Array.isArray(resLista.data)
            ? resLista.data
            : resLista.data?.dados || [];
          const criado = lista.find((d) => d.identificador === identificador);
          if (criado) idFinal = criado.id_dispositivo_iot || criado.id;
        }

        if (idFinal && temVinculo) {
          // Respeita a constraint chk_pm_escopo: apenas UM escopo preenchido
          const payloadPonto = {
            nome: `Ponto ${payloadConectividade.nome}`,
            descricao: `Medição via ${identificador}`,
            data_instalacao: hojeIso,
            status: 'Ativo',
            // Utiliza os IDs selecionados no formulário.
            // Somente o escopo escolhido será preenchido.
            id_local: monitoradoPor === 'Local'
              ? Number(dadosForm.id_local)
              : null,

            id_setor: monitoradoPor === 'Setor'
              ? Number(dadosForm.id_setor)
              : null,

            id_equipamento: monitoradoPor === 'Equipamento'
              ? Number(dadosForm.id_equipamento)
              : null,
            id_dispositivo_iot: Number(idFinal),
          };

          let idPontoCriado = null;
          try {
            const resPonto = await api.post('/pontos-medicao', payloadPonto);
            const retPonto = resPonto.data?.dados ?? resPonto.data;
            idPontoCriado =
              retPonto?.id_ponto_medicao ||
              retPonto?.id ||
              retPonto?.insertId ||
              null;
          } catch (errPonto) {
            console.error(
              'Erro ao cadastrar Ponto de Medição (POST /pontos-medicao):',
              errPonto.response?.status,
              errPonto.response?.data || errPonto.message
            );
          }

          if (!idPontoCriado) {
            const resPontosLista = await api
              .get('/pontos-medicao')
              .catch(() => ({ data: [] }));
            const listaPts = Array.isArray(resPontosLista.data)
              ? resPontosLista.data
              : resPontosLista.data?.dados || [];
            const pontoCriado = listaPts.find(
              (p) => Number(p.id_dispositivo_iot) === Number(idFinal)
            );
            if (pontoCriado) {
              idPontoCriado = pontoCriado.id_ponto_medicao || pontoCriado.id;
            }
          }

          const idPzemInformado = dadosForm.id_pzem
            ? Number(dadosForm.id_pzem)
            : null;
          let idPzemFinal = idPzemInformado;

          if (idPontoCriado) {
            try {
              if (idPzemInformado) {
                await api
                  .put(`/pzems/${idPzemInformado}`, {
                    id_ponto_medicao: Number(idPontoCriado),
                    status: 'Ativo',
                  })
                  .catch(() =>
                    api.patch(`/pzems/${idPzemInformado}`, {
                      id_ponto_medicao: Number(idPontoCriado),
                      status: 'Ativo',
                    })
                  );
              } else {
                const payloadPzem = {
                  id_ponto_medicao: Number(idPontoCriado),
                  numero_serie:
                    (dadosForm.numeroSeriePzem || dadosForm.numero_serie_pzem || '').trim() ||
                    `PZEM-${idPontoCriado}-${Date.now().toString().slice(-4)}`,
                  modelo: 'PZEM-004T',
                  versao: 'v3.0',
                  data_instalacao: hojeIso,
                  status: 'Ativo',
                };

                const resPzem = await api
                  .post('/pzems', payloadPzem)
                  .catch((err) => {
                    if (err.response?.status === 404) {
                      return api.post('/pzem', payloadPzem);
                    }
                    throw err;
                  });

                const retPzem = resPzem.data?.dados ?? resPzem.data;
                idPzemFinal =
                  retPzem?.id_pzem || retPzem?.id || retPzem?.insertId || null;
              }
            } catch (errPzem) {
              console.error(
                'Erro ao salvar PZEM no banco (POST /pzems):',
                errPzem.response?.status,
                errPzem.response?.data || errPzem.message
              );
              alert(
                `Dispositivo salvo, mas houve erro ao cadastrar o PZEM: ${errPzem.response?.data?.mensagem || errPzem.message
                }`
              );
            }
          } else {
            console.warn(
              'PZEM não foi cadastrado porque o Ponto de Medição não retornou um ID.'
            );
          }

          setVinculoSalvo(idFinal, {
            monitoradoPor,
            id_local: payloadPonto.id_local,
            id_setor: payloadPonto.id_setor,
            id_equipamento: payloadPonto.id_equipamento,
            id_ponto_medicao: idPontoCriado,
            id_pzem: idPzemFinal,
          });

          await criarPontoSeNecessario(idFinal).catch(() => { });
        }
      }

      setModalFormAberto(false);
      setDispositivoEditando(null);
      await carregarDadosConectividade(true);
    } catch (err) {
      const msg =
        err.response?.data?.mensagem || 'Dados do dispositivo IoT inválidos.';
      console.error('Erro ao salvar dispositivo IoT:', err.response?.data || err);
      // Propaga o erro para o formulário exibir a mensagem.
      throw err;
    }
  };

  const handleAlterarStatusDispositivo = async (dev, novoStatus) => {
    const idBanco = dev.id_dispositivo_iot;
    if (!idBanco) return;

    const statusLower = novoStatus.toLowerCase();
    const payload = {
      status: statusLower,
      wifi: statusLower === 'offline' ? 0 : 1,
      mqtt: statusLower === 'online' ? 1 : 0,
    };

    try {
      await api
        .patch(`/dispositivos-iot/${idBanco}/status`, payload)
        .catch(() => api.put(`/dispositivos-iot/${idBanco}/status`, payload));

      const atualizarItem = (item) =>
        item.id_dispositivo_iot === idBanco
          ? {
            ...item,
            status: novoStatus,
            wifi: payload.wifi,
            mqtt: payload.mqtt,
            pontoAtivo:
              payload.wifi === 1 ||
              payload.mqtt === 1 ||
              item.vinculoTipo !== 'NÃO ASSOCIADO',
          }
          : item;

      setDispositivos((prev) => prev.map(atualizarItem));
      setDispositivoDetalhes((atual) => (atual ? atualizarItem(atual) : null));
    } catch (error) {
      console.error(
        `Erro ao atualizar status /dispositivos-iot/${idBanco}/status:`,
        error.response?.data || error
      );
      alert(
        error.response?.data?.mensagem ||
        'Não foi possível atualizar o status do dispositivo.'
      );
    }
  };

  // Altera somente o status administrativo do PZEM associado.
  const handleAlterarStatusPzem = async (dev, novoStatus) => {
    const idPzem = Number(dev.id_pzem);
    if (!Number.isSafeInteger(idPzem) || idPzem <= 0) return;
    if (!['Ativo', 'Inativo'].includes(novoStatus)) return;

    const acao = novoStatus === 'Inativo' ? 'desativar' : 'reativar';
    if (!window.confirm(`Deseja ${acao} o PZEM de ${dev.nome}? O histórico será preservado.`)) return;

    try {
      const resposta = await api.patch(`/pzems/${idPzem}/status`, {
        status: novoStatus,
      });
      const statusConfirmado = resposta.data?.dados?.status;
      // Atualiza a interface com o status retornado pelo servidor.
      const atualizarItem = (item) => Number(item.id_pzem) === idPzem
        ? { ...item, status_pzem: statusConfirmado }
        : item;
      setDispositivos((prev) => prev.map(atualizarItem));
      setDispositivoDetalhes((atual) => atual ? atualizarItem(atual) : null);
      await carregarDadosConectividade(true);
    } catch (error) {
      console.error('Erro ao alterar status do PZEM:', error);
      alert(error.response?.data?.mensagem || 'Não foi possível alterar o status do PZEM.');
    }
  };

  const handleExcluirDispositivo = async (dev) => {
    const idBanco = dev.id_dispositivo_iot;
    if (!idBanco) return;

    const confirmou = window.confirm(
      `Tem certeza que deseja excluir o dispositivo "${dev.nome}" (${dev.id})?`
    );
    if (!confirmou) return;

    try {
      await api.delete(`/dispositivos-iot/${idBanco}`);
      removerVinculoSalvo(idBanco);

      setDispositivos((prev) =>
        prev.filter((item) => item.id_dispositivo_iot !== idBanco)
      );

      setDispositivoDetalhes((atual) =>
        atual?.id_dispositivo_iot === idBanco ? null : atual
      );
    } catch (error) {
      console.error(
        `Erro ao excluir DELETE /dispositivos-iot/${idBanco}:`,
        error.response?.data || error
      );
      alert(
        error.response?.data?.mensagem ||
        'Não foi possível excluir o dispositivo IoT.'
      );
    }
  };

  const metricas = useMemo(
    () => ({
      total: dispositivos.length,
      online: dispositivos.filter((d) => d.status === 'Online').length,
      instaveis: dispositivos.filter((d) => d.status === 'Instável').length,
      offline: dispositivos.filter((d) => d.status === 'Offline').length,
    }),
    [dispositivos]
  );

  const handleSalvarConfiguracao = async (novaConfig) => {
    setConfiguracaoGlobal(novaConfig);
    await api
      .put('/configuracoes/conectividade', {
        tempo_offline_min: novaConfig.offline,
        tempo_instavel_min: novaConfig.instavel,
        tempo_reconexao_min: novaConfig.reconexaoEstavel,
        alarme_offline: novaConfig.alarmeOffline,
        alarme_reconectar: novaConfig.alarmeReconectar,
        registrar_historico: novaConfig.registrarHistorico,
      })
      .catch(() => { });
  };

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#C0C5C8] tracking-tight">
            Conectividade
          </h1>
          <p className="text-sm text-[#9ca1a6] mt-0.5">
            Gerencie os dispositivos responsáveis pela coleta e transmissão das medições do Watt Vision
          </p>
        </div>

        <button
          onClick={() => {
            setDispositivoEditando(null);
            setModalFormAberto(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2C57A8] hover:bg-[#3566C2] text-white text-sm font-semibold transition-colors shadow-lg shadow-[#2C57A8]/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus size={16} />
          Cadastrar dispositivo
        </button>
      </div>

      <ConectividadeKpiGrid metricas={metricas} />

      <ConectividadeTabela
        dispositivos={dispositivos}
        eventosHistorico={eventosHistorico}
        configuracaoGlobal={configuracaoGlobal}
        loading={loading}
        onSalvarConfiguracao={handleSalvarConfiguracao}
        onVerDetalhes={handleAbrirDetalhes}
        onEditar={handleAbrirEdicao}
        onAlterarStatus={handleAlterarStatusDispositivo}
        onAlterarStatusPzem={handleAlterarStatusPzem}
        onExcluir={handleExcluirDispositivo}
      />

      <DispositivoFormModal
        isOpen={modalFormAberto}
        onClose={() => {
          setModalFormAberto(false);
          setDispositivoEditando(null);
        }}
        dispositivoParaEditar={dispositivoEditando}
        locais={locais}
        setores={setores}
        equipamentos={equipamentos}
        pzemsDisponiveis={pzemsDisponiveis}
        pzems={pzems}
        onSalvar={handleSalvarDispositivo}
      />

      <DispositivoDetalhesModal
        dispositivo={dispositivoDetalhes}
        onClose={() => setDispositivoDetalhes(null)}
        onEditar={handleAbrirEdicao}
        onAlterarStatus={handleAlterarStatusDispositivo}
        onExcluir={handleExcluirDispositivo}
      />
    </div>
  );
}

export default Conectividade;
