/* ===== Inicialização e navegação ===== */
const App = {
  trocarAba(aba) {
    if (aba !== 'caderno') Caderno.salvarAgora();
    $$('#abas .aba').forEach(b => b.classList.toggle('ativa', b.dataset.aba === aba));
    $$('.painel').forEach(p => p.classList.toggle('ativo', p.id === 'painel-' + aba));
    if (aba === 'plano') Plano.render();
    if (aba === 'caderno') { Caderno.render(); if (Caderno.atualId) Caderno.opcoesEtapas($('#pagina-etapa'), Caderno.buscar(Caderno.atualId)?.etapaId); }
    if (aba === 'simulado') Simulado.render();
    if (aba === 'config') Config.render();
    window.scrollTo(0, 0);
  },

  renderTudo() {
    $('#ola-usuario').textContent = 'Olá, ' + Sessao.nome.split(' ')[0] + '!';
    Caderno.atualId = null;
    Plano.filtroMateria = ''; Plano.semanaOffset = null; Plano.notasAbertas.clear();
    this.trocarAba('plano');
    Plano.trocarVista('etapas');
    Chat.render();
  },

  entrar(login, novo = false) {
    Sessao.carregar(login);
    $('#tela-login').classList.add('oculto');
    $('#tela-app').classList.remove('oculto');
    this.renderTudo();
    if (novo) {
      dialogo({
        titulo: `🎉 Bem-vindo(a), ${Sessao.nome.split(' ')[0]}!`,
        html: `<p>Seu plano já começa com o roteiro <b>${escapar(ROTEIRO_PADRAO.titulo)}</b>. Você pode:</p>
          <ul>
            <li>Marcar cada etapa como <b>Pendente, Em andamento, Concluído ou Cancelado</b> e acompanhar a porcentagem;</li>
            <li>Abrir <b>📝 Anotações</b> em cada etapa e <b>✏️ Editar</b> datas e conteúdos;</li>
            <li>Cadastrar novas etapas ou importar sua própria planilha;</li>
            <li>Usar o <b>📓 Caderno</b>, gerar <b>📝 Simulados</b> e tirar dúvidas com o <b>💬 Tutor</b>.</li>
          </ul>
          <p>Para o tutor e os simulados funcionarem, cadastre sua chave da API em <b>⚙️ Configurações</b>.</p>`,
        botoes: [{ rotulo: 'Ir para Configurações', valor: 'cfg' }, { rotulo: 'Começar', valor: true, classe: 'btn-primario' }],
      }).then(r => { if (r === 'cfg') this.trocarAba('config'); });
    }
  },

  sair() {
    Caderno.salvarAgora();
    Sessao.sair();
    $('#chat').classList.add('oculto');
    $('#tela-app').classList.add('oculto');
    $('#tela-login').classList.remove('oculto');
    $('#login-usuario').focus();
  },

  iniciar() {
    Auth.iniciarTela((login, novo) => this.entrar(login, novo));
    Plano.iniciar(); Caderno.iniciar(); Chat.iniciar(); Simulado.iniciar(); Config.iniciar();
    $('#abas').onclick = e => { const b = e.target.closest('.aba'); if (b) this.trocarAba(b.dataset.aba); };
    $('#btn-sair').onclick = () => this.sair();
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (!$('#modal-etapa').classList.contains('oculto')) $('#modal-etapa').classList.add('oculto');
      else if (!$('#chat').classList.contains('oculto')) $('#chat').classList.add('oculto');
    });
    const ativo = Auth.sessaoAtiva();
    if (ativo && Armazem.ler(CHAVE_USUARIOS, {})[ativo]) this.entrar(ativo);
    else $('#login-usuario').focus();
  },
};

App.iniciar();
