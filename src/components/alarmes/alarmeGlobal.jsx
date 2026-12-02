import { useEffect, useRef, useState } from 'react';
import {
    AlertTriangle,
    Volume2,
    VolumeX,
} from 'lucide-react';

import { listarAlarmesGlobal } from '../../services/alarmes';

// Intervalo de consulta à API.
// Consulta os alarmes a cada segundo.
const INTERVALO_CONSULTA = 1000;

// Intervalo entre os sinais sonoros.
const INTERVALO_SOM = 2000;

// Normaliza textos recebidos da API.
const normalizar = (valor) =>
    String(valor ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

export default function AlarmeGlobal({ onOpenAlarmes }) {

    // Estados da sinalização global.
    const [alarmes, setAlarmes] = useState([]);
    const [silenciados, setSilenciados] = useState([]);
    const [somHabilitado, setSomHabilitado] = useState(false);
    const [falhaConsulta, setFalhaConsulta] = useState(false);

    // Referência do sistema de áudio do navegador.
    const audioRef = useRef(null);

    // ==================================================
    // CONSULTA GLOBAL DE ALARMES
    // ==================================================
    useEffect(() => {

        let montado = true;
        let consultando = false;
        let atualizacaoPendente = false;

        const controller = new AbortController();

        async function consultarAlarmes() {

            if (!montado) return;

            // Caso exista uma consulta em andamento,
            // solicita uma nova atualização ao finalizar.
            if (consultando) {
                atualizacaoPendente = true;
                return;
            }

            consultando = true;

            try {

                // Consulta rápida, sem informações complementares.
                const lista = await listarAlarmesGlobal(
                    controller.signal
                );

                // Mantém a regra original dos alarmes críticos.
                const criticos = lista.filter((alarme) =>
                    normalizar(alarme.severidade) === 'critico' &&
                    normalizar(alarme.status) === 'ativo'
                );

                if (montado) {

                    setAlarmes(criticos);
                    setFalhaConsulta(false);

                    // Preserva o funcionamento do silenciamento.
                    setSilenciados((anteriores) =>
                        anteriores.filter((id) =>
                            criticos.some((alarme) =>
                                String(
                                    alarme.id ?? alarme.id_alerta
                                ) === id
                            )
                        )
                    );
                }

            } catch (erro) {

                if (montado) {
                    setFalhaConsulta(true);

                    console.error(
                        '[ALARME GLOBAL] Erro na consulta:',
                        erro
                    );
                }

            } finally {

                consultando = false;

                // Executa uma atualização pendente imediatamente.
                if (montado && atualizacaoPendente) {

                    atualizacaoPendente = false;

                    void consultarAlarmes();
                }
            }
        }

        // Recebe a notificação de um alarme recém-cadastrado.
        function atualizarImediatamente() {
            void consultarAlarmes();
        }

        window.addEventListener(
            'wattvision:alarme-criado',
            atualizarImediatamente
        );

        // Consulta inicial.
        void consultarAlarmes();

        // Monitoramento periódico de segurança.
        const intervalo = setInterval(() => {

            if (!consultando) {
                void consultarAlarmes();
            }

        }, INTERVALO_CONSULTA);

        // Libera os recursos ao sair do sistema.
        return () => {

            montado = false;

            controller.abort();

            clearInterval(intervalo);

            window.removeEventListener(
                'wattvision:alarme-criado',
                atualizarImediatamente
            );
        };

    }, []);
    // ==================================================
    // HABILITAÇÃO DO ÁUDIO
    // ==================================================

    async function habilitarSom() {

        try {
            const AudioContext =
                window.AudioContext ||
                window.webkitAudioContext;

            if (!AudioContext) return;

            if (!audioRef.current) {
                audioRef.current = new AudioContext();
            }

            await audioRef.current.resume();

            setSomHabilitado(
                audioRef.current.state === 'running'
            );

        } catch (erro) {
            console.error(
                '[ALARME GLOBAL] Erro no áudio:',
                erro
            );
        }
    }

    // Habilita o áudio na primeira interação
    // do usuário com o sistema.
    useEffect(() => {

        function primeiraInteracao() {
            habilitarSom();
        }

        window.addEventListener(
            'pointerdown',
            primeiraInteracao,
            { once: true }
        );

        return () => {
            window.removeEventListener(
                'pointerdown',
                primeiraInteracao
            );
        };

    }, []);

    // Libera os recursos de áudio ao sair do sistema.
    useEffect(() => {

        return () => {
            const contexto = audioRef.current;

            audioRef.current = null;

            if (contexto && contexto.state !== 'closed') {
                contexto.close().catch(() => { });
            }
        };

    }, []);

    // ==================================================
    // IDENTIFICA ALARMES NÃO SILENCIADOS
    // ==================================================

    const alarmesSonoros = alarmes.filter((alarme) =>
        !silenciados.includes(
            String(alarme.id ?? alarme.id_alerta)
        )
    );

    const possuiAlarme = alarmes.length > 0;
    const deveTocar = alarmesSonoros.length > 0;

    // ==================================================
    // GERAÇÃO DO SINAL SONORO
    // ==================================================

    useEffect(() => {

        if (!deveTocar || !somHabilitado) return;

        const contexto = audioRef.current;

        if (!contexto || contexto.state !== 'running') {
            return;
        }

        const osciladores = new Set();

        function emitirSom() {

            if (contexto.state !== 'running') return;

            const oscilador = contexto.createOscillator();
            const volume = contexto.createGain();

            const agora = contexto.currentTime;

            // Frequências alternadas para sinal de alerta.
            oscilador.type = 'sine';

            oscilador.frequency.setValueAtTime(750, agora);

            oscilador.frequency.setValueAtTime(
                1000,
                agora + 0.25
            );

            oscilador.frequency.setValueAtTime(
                750,
                agora + 0.50
            );

            // Controla a intensidade do sinal.
            volume.gain.setValueAtTime(0, agora);

            volume.gain.linearRampToValueAtTime(
                0.12,
                agora + 0.03
            );

            volume.gain.setValueAtTime(
                0.12,
                agora + 0.70
            );

            volume.gain.linearRampToValueAtTime(
                0,
                agora + 0.80
            );

            oscilador.connect(volume);
            volume.connect(contexto.destination);

            osciladores.add(oscilador);

            oscilador.onended = () => {
                osciladores.delete(oscilador);
                oscilador.disconnect();
                volume.disconnect();
            };

            oscilador.start(agora);
            oscilador.stop(agora + 0.80);
        }

        // Emite imediatamente ao detectar o alarme.
        emitirSom();

        // Repete o sinal enquanto não for silenciado.
        const intervalo = setInterval(
            emitirSom,
            INTERVALO_SOM
        );

        return () => {

            clearInterval(intervalo);

            osciladores.forEach((oscilador) => {
                try {
                    oscilador.stop();
                } catch {
                    // Oscilador já finalizado.
                }
            });
        };

    }, [deveTocar, somHabilitado]);

    // ==================================================
    // SILENCIAMENTO DO ALARME
    // ==================================================

    function silenciarAlarmes() {

        // Silencia somente os alarmes atuais.
        // Um novo alarme voltará a emitir som.
        setSilenciados(
            alarmes.map((alarme) =>
                String(alarme.id ?? alarme.id_alerta)
            )
        );
    }

    // Não ocupa espaço quando não há alarmes críticos.
    if (!possuiAlarme) return null;

    const alarmeAtual = alarmesSonoros[0] ?? alarmes[0];

    // ==================================================
    // INTERFACE VISUAL GLOBAL
    // ==================================================

    return (
        <>
            <style>{`
        @keyframes wattVisionAlarmeCritico {
          0%, 100% {
            background-color: #7f1d1d;
            box-shadow: 0 0 12px rgba(239, 68, 68, 0.3);
          }

          50% {
            background-color: #b91c1c;
            box-shadow: 0 0 24px rgba(239, 68, 68, 0.7);
          }
        }
/* Estilos exclusivos da sinalização, com prioridade sobre o tema. */
        .wattvision-alarme-critico {
          animation: wattVisionAlarmeCritico 1.5s ease-in-out infinite;
        }
        html[data-theme] .theme-app #wv-alarme-global,
        html[data-theme] .theme-app #wv-alarme-global * {
          color: #FFFFFF !important;
          -webkit-text-fill-color: #FFFFFF !important;
        }
        html[data-theme] .theme-app #wv-alarme-global svg {
          stroke: #FFFFFF !important;
        }
        html[data-theme] .theme-app #wv-alarme-global h2 {
          font-size: 22px !important;
          font-weight: 800 !important;
        }
        html[data-theme] .theme-app #wv-alarme-global p {
          font-size: 15px !important;
          font-weight: 600 !important;
        }
        html[data-theme] .theme-app #wv-alarme-global button {
          background: #450A0A !important;
          border: 1px solid #FCA5A5 !important;
          font-size: 14px !important;
          font-weight: 700 !important;
        }
        html[data-theme] .theme-app #wv-alarme-global button:last-child {
          background: #FFFFFF !important;
          color: #991B1B !important;
          -webkit-text-fill-color: #991B1B !important;
          border-color: #FFFFFF !important;
        }
        html[data-theme] .theme-app #wv-alarme-global button:hover {
          opacity: 0.85;
        }
        @media (prefers-reduced-motion: reduce) {
          .wattvision-alarme-critico {
            animation: none;
          }
        }
      `}</style>

            <div
                id="wv-alarme-global"
                role="alert"
                className="
          wattvision-alarme-critico
          sticky top-0 z-50
          mx-3 my-3
          rounded-xl
          border border-red-500
          bg-red-900
          p-4
          text-white
        "
            >

                <div className="
          flex flex-wrap items-center
          justify-between gap-4
        ">

                    {/* Identificação do alarme */}
                    <div className="flex items-center gap-4">

                        <AlertTriangle
                            size={44}
                            strokeWidth={2.5}
                            className="shrink-0 !text-white"
                        />
                        <div>

                            <h2 className="text-lg font-bold">
                                ALARME CRÍTICO
                            </h2>

                            <p className="text-sm font-semibold">
                                {alarmes.length} alarme(s) crítico(s)
                                ativo(s)
                            </p>

                            <p className="mt-1 text-sm text-red-100">
                                {alarmeAtual.mensagem ||
                                    alarmeAtual.descricao ||
                                    'Equipamento fora dos limites operacionais.'}
                            </p>

                            {falhaConsulta && (
                                <p className="mt-1 text-xs text-yellow-200">
                                    Comunicação indisponível.
                                    Exibindo último estado conhecido.
                                </p>
                            )}

                        </div>
                    </div>

                    {/* Botões de controle */}
                    <div className="flex flex-wrap gap-2">

                        {!somHabilitado ? (

                            <button
                                type="button"
                                onClick={habilitarSom}
                                className="
                  flex items-center gap-2
                  rounded-lg bg-white
                  px-4 py-2 text-sm
                  font-semibold text-red-900
                "
                            >
                                <Volume2 size={18} />
                                Habilitar som
                            </button>

                        ) : deveTocar ? (

                            <button
                                type="button"
                                onClick={silenciarAlarmes}
                                className="
                  flex items-center gap-2
                  rounded-lg bg-black/30
                  px-4 py-2 text-sm
                  font-semibold
                  hover:bg-black/50
                "
                            >
                                <VolumeX size={18} />
                                Silenciar
                            </button>

                        ) : (

                            <button
                                type="button"
                                onClick={() => setSilenciados([])}
                                className="
                  flex items-center gap-2
                  rounded-lg bg-black/30
                  px-4 py-2 text-sm
                  font-semibold
                "
                            >
                                <Volume2 size={18} />
                                Reativar som
                            </button>

                        )}

                        <button
                            type="button"
                            onClick={onOpenAlarmes}
                            className="
                rounded-lg bg-white
                px-4 py-2 text-sm
                font-bold text-red-900
                hover:bg-red-100
              "
                        >
                            Visualizar alarmes
                        </button>

                    </div>
                </div>
            </div>
        </>
    );
}