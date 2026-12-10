/* ===== Configurações: chave da API, modelo, backup, senha ===== */
const Config = {
  render() {
    const c = Sessao.dados.config;
    $('#cfg-chave').value = c.chave || '';
    $('#cfg-modelo').value = c.modelo || 'claude-opus-5-5';
    $('#cfg-salvo').textContent = '';
  },

  iniciar() {
    $('#btn-salvar-cfg').onclick = () => {
      const chave = $('#cfg-chave').value.trim();
      if (chave && !chave.startsWith('sk-ant-')) { $('#cfg-salvo').textContent = ''; toast('⚠️ A chave da Anthropic começa com "sk-ant-".'); return; }
      Object.assign(Sessao.dados.config, { chave, modelo: $('#cfg-modelo').value });
      Sessao.salvar();
      $('#cfg-salvo').textContent = '✔ Configurações salvas';
    };

    $('#btn-exportar').onclick = () => {
      const copia = JSON.parse(JSON.stringify(Sessao.dados));
      copia.config.chave = '';                     // nunca exporta a chave da API
      baixar(`backup-plano-estudos-${Sessao.login}-${hojeISO()}.json`, JSON.stringify({ app: 'plano-de-estudos', versao: 1, dados: copia }, null, 1));
    };

    $('#input-backup').onchange = async e => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      try {
        const j = JSON.parse(await lerArquivo(f, 'text'));
        if (j.app !== 'plano-de-estudos' || !j.dados?.plano) throw new Error('Arquivo de backup inválido.');
        if (!(await confirmar('Importar backup', '<p>Substituir todos os seus dados (plano, caderno, simulados e conversa) pelos do backup?</p>', 'Substituir', true))) return;
        const chave = Sessao.dados.config.chave;
        Sessao.dados = j.dados;
        Sessao.dados.config = { ...j.dados.config, chave };
        Sessao.salvar();
        Sessao.carregar(Sessao.login);
        App.renderTudo();
        toast('✅ Backup importado.');
      } catch (err) { toast('❌ ' + escapar(err.message), 4000); }
    };

    $('#btn-alterar-senha').onclick = async () => {
      const msg = $('#senha-msg');
      try {
        await Auth.alterarSenha($('#cfg-senha-atual').value, $('#cfg-senha-nova').value);
        $('#cfg-senha-atual').value = ''; $('#cfg-senha-nova').value = '';
        msg.style.color = ''; msg.textContent = '✔ Senha alterada';
      } catch (err) { msg.style.color = 'var(--vermelho)'; msg.textContent = err.message; }
    };
  },
};
