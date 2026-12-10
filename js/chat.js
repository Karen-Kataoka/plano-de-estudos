/* ===== Chatbot: tutor de estudos ===== */
const Chat = {
  ocupado: false,

  get historico() { return Sessao.dados.chat; },

  contextoPlano() {
    const hoje = hojeISO();
    const { pct, feitas, total } = Plano.progresso();
    const linha = e => `- ${e.materia} – ${e.titulo} (${STATUS[e.status].rotulo}; ${fmtData(e.inicio)} a ${fmtData(e.fim)})${e.notas ? ' | anotações: ' + e.notas.slice(0, 200).replace(/\n/g, ' ') : ''}`;
    const andamento = Plano.etapas.filter(e => e.status === 'andamento');
    const atrasadas = Plano.etapas.filter(e => (e.status === 'pendente' || e.status === 'andamento') && e.fim && e.fim < hoje);
    const proximas = Plano.etapas.filter(e => e.status === 'pendente' && e.inicio >= hoje).sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(0, 6);
    const hojeSessoes = Plano.p.cronograma.filter(s => s.data === hoje && !/pausa/i.test(s.tipo));
    return [
      `Hoje é ${fmtData(hoje)}. Plano: "${Plano.p.titulo}". Progresso: ${pct}% (${feitas} de ${total} etapas).`,
      `Matérias: ${Plano.materias().join(', ')}.`,
      hojeSessoes.length ? `Agenda de hoje:\n${hojeSessoes.map(s => `- ${s.horario}: ${s.materia} – ${s.conteudo}`).join('\n')}` : '',
      andamento.length ? `Etapas em andamento:\n${andamento.map(linha).join('\n')}` : 'Nenhuma etapa em andamento.',
      atrasadas.length ? `Etapas atrasadas:\n${atrasadas.slice(0, 8).map(linha).join('\n')}` : '',
      proximas.length ? `Próximas etapas:\n${proximas.map(linha).join('\n')}` : '',
    ].filter(Boolean).join('\n\n');
  },

  system() {
    return `Você é o Tutor de Estudos do aplicativo "Plano de Estudos", conversando com ${Sessao.nome}.
Responda sempre em português do Brasil, de forma clara, didática e encorajadora.
- Explique conceitos com exemplos simples; em programação, mostre trechos curtos de código.
- Quando o aluno pedir revisão ou parecer inseguro, faça perguntas curtas para checar o entendimento.
- Ajude também a organizar a rotina de estudos usando o plano abaixo.
- Seja objetivo: respostas curtas por padrão, aprofundando quando o aluno pedir.

Situação atual do plano do aluno:
${this.contextoPlano()}`;
  },

  render() {
    const box = $('#chat-msgs');
    if (!this.historico.length) {
      box.innerHTML = `<div class="msg bot"><p>Olá, ${escapar(Sessao.nome.split(' ')[0])}! 👋 Sou seu tutor de estudos.</p><p>Pergunte qualquer dúvida sobre as matérias do seu plano, peça explicações, exemplos ou exercícios.</p>${IA.configurada() ? '' : '<p>⚠️ Para eu funcionar, cadastre sua chave da API em <b>⚙️ Configurações</b>.</p>'}</div>`;
    } else {
      box.innerHTML = this.historico.map(m => m.role === 'user'
        ? `<div class="msg usuario">${escapar(m.content)}</div>`
        : `<div class="msg bot">${markdown(m.content)}</div>`).join('');
    }
    $('#chat-sugestoes').classList.toggle('oculto', this.historico.length > 0);
    box.scrollTop = box.scrollHeight;
  },

  async enviar(texto) {
    texto = texto.trim();
    if (!texto || this.ocupado) return;
    this.ocupado = true;
    $('#chat-enviar').disabled = true;
    this.historico.push({ role: 'user', content: texto });
    Sessao.salvar();
    this.render();

    const box = $('#chat-msgs');
    const bolha = document.createElement('div');
    bolha.className = 'msg bot digitando';
    box.appendChild(bolha);
    box.scrollTop = box.scrollHeight;

    try {
      const resposta = await IA.conversar({
        system: this.system(),
        mensagens: this.historico.slice(-20).map(m => ({ role: m.role, content: m.content })),
        aoTexto: parcial => { bolha.innerHTML = markdown(parcial); box.scrollTop = box.scrollHeight; },
      });
      this.historico.push({ role: 'assistant', content: resposta });
      if (this.historico.length > 60) this.historico.splice(0, this.historico.length - 60);
      Sessao.salvar();
      this.render();
    } catch (err) {
      console.error(err);
      this.historico.pop();      // remove a pergunta sem resposta para não quebrar a alternância
      Sessao.salvar();
      this.render();
      const e = document.createElement('div');
      e.className = 'msg bot erro-msg';
      e.textContent = '⚠️ ' + IA.mensagemErro(err);
      box.appendChild(e);
      $('#chat-texto').value = texto;
    } finally {
      this.ocupado = false;
      $('#chat-enviar').disabled = false;
      box.scrollTop = box.scrollHeight;
    }
  },

  abrir(textoInicial) {
    $('#chat').classList.remove('oculto');
    this.render();
    if (textoInicial) $('#chat-texto').value = textoInicial;
    $('#chat-texto').focus();
  },

  iniciar() {
    $('#chat-botao').onclick = () => $('#chat').classList.contains('oculto') ? this.abrir() : $('#chat').classList.add('oculto');
    $('#chat-fechar').onclick = () => $('#chat').classList.add('oculto');
    $('#chat-limpar').onclick = async () => {
      if (!this.historico.length) return;
      if (await confirmar('Nova conversa', '<p>Apagar o histórico desta conversa com o tutor?</p>', 'Apagar', true)) {
        Sessao.dados.chat = []; Sessao.salvar(); this.render();
      }
    };
    $('#chat-form').onsubmit = e => { e.preventDefault(); const t = $('#chat-texto'); const v = t.value; t.value = ''; t.style.height = ''; this.enviar(v); };
    $('#chat-texto').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chat-form').requestSubmit(); } });
    $('#chat-texto').addEventListener('input', e => { e.target.style.height = ''; e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'; });
    $('#chat-sugestoes').onclick = e => { if (e.target.tagName === 'BUTTON') this.enviar(e.target.textContent); };
  },
};
