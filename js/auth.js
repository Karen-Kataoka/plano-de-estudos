/* ===== Usuários, login e dados de cada conta ===== */
const CHAVE_USUARIOS = 'pe_usuarios';
const CHAVE_SESSAO = 'pe_sessao';

function dadosIniciais() {
  return {
    plano: JSON.parse(JSON.stringify({
      titulo: ROTEIRO_PADRAO.titulo,
      etapas: ROTEIRO_PADRAO.etapas,
      cronograma: ROTEIRO_PADRAO.cronograma,
      horario: ROTEIRO_PADRAO.horario,
      premissas: ROTEIRO_PADRAO.premissas,
    })),
    caderno: [],
    simulados: [],
    chat: [],
    config: { chave: '', modelo: 'claude-opus-5-5' },
  };
}

const Sessao = {
  login: null,
  nome: '',
  dados: null,
  chaveDados() { return 'pe_dados_' + this.login; },
  carregar(login) {
    const usuarios = Armazem.ler(CHAVE_USUARIOS, {});
    this.login = login;
    this.nome = usuarios[login]?.nome || login;
    this.dados = Armazem.ler(this.chaveDados()) || dadosIniciais();
    // garante campos novos em dados antigos
    const base = dadosIniciais();
    for (const k of Object.keys(base)) if (this.dados[k] === undefined) this.dados[k] = base[k];
    for (const k of ['cronograma', 'horario', 'premissas']) if (!this.dados.plano[k]) this.dados.plano[k] = [];
    this.salvar();
  },
  salvar() {
    try { Armazem.gravar(this.chaveDados(), this.dados); }
    catch (e) { toast('⚠️ Não foi possível salvar: armazenamento do navegador cheio.'); console.error(e); }
  },
  sair() { this.login = null; this.dados = null; sessionStorage.removeItem(CHAVE_SESSAO); },
};

const Auth = {
  normalizar: u => u.trim().toLowerCase(),

  async cadastrar(nome, login, senha) {
    login = this.normalizar(login);
    const usuarios = Armazem.ler(CHAVE_USUARIOS, {});
    if (usuarios[login]) throw new Error('Este usuário já existe. Escolha outro nome de usuário.');
    const salt = novoId('s');
    usuarios[login] = { nome: nome.trim(), salt, hash: await hashSenha(senha, salt), criado: Date.now() };
    Armazem.gravar(CHAVE_USUARIOS, usuarios);
    return login;
  },

  async entrar(login, senha) {
    login = this.normalizar(login);
    const u = Armazem.ler(CHAVE_USUARIOS, {})[login];
    if (!u || (await hashSenha(senha, u.salt)) !== u.hash) throw new Error('Usuário ou senha incorretos.');
    sessionStorage.setItem(CHAVE_SESSAO, login);
    return login;
  },

  async alterarSenha(atual, nova) {
    const usuarios = Armazem.ler(CHAVE_USUARIOS, {});
    const u = usuarios[Sessao.login];
    if ((await hashSenha(atual, u.salt)) !== u.hash) throw new Error('Senha atual incorreta.');
    if (nova.length < 6) throw new Error('A nova senha precisa ter ao menos 6 caracteres.');
    u.salt = novoId('s');
    u.hash = await hashSenha(nova, u.salt);
    Armazem.gravar(CHAVE_USUARIOS, usuarios);
  },

  sessaoAtiva() { return sessionStorage.getItem(CHAVE_SESSAO); },

  iniciarTela(aoEntrar) {
    const fLogin = $('#form-login'), fCad = $('#form-cadastro');
    $('#link-cadastro').onclick = e => { e.preventDefault(); fLogin.classList.add('oculto'); fCad.classList.remove('oculto'); $('#cad-nome').focus(); };
    $('#link-login').onclick = e => { e.preventDefault(); fCad.classList.add('oculto'); fLogin.classList.remove('oculto'); $('#login-usuario').focus(); };

    fLogin.onsubmit = async e => {
      e.preventDefault();
      $('#login-erro').textContent = '';
      try {
        const login = await this.entrar($('#login-usuario').value, $('#login-senha').value);
        $('#login-senha').value = '';
        aoEntrar(login);
      } catch (err) { $('#login-erro').textContent = err.message; }
    };

    fCad.onsubmit = async e => {
      e.preventDefault();
      const erro = $('#cad-erro'); erro.textContent = '';
      const s1 = $('#cad-senha').value, s2 = $('#cad-senha2').value;
      if (s1 !== s2) { erro.textContent = 'As senhas não conferem.'; return; }
      try {
        const login = await this.cadastrar($('#cad-nome').value, $('#cad-usuario').value, s1);
        await this.entrar(login, s1);
        fCad.reset();
        fCad.classList.add('oculto'); fLogin.classList.remove('oculto');
        aoEntrar(login, true);
      } catch (err) { erro.textContent = err.message; }
    };
  },
};
