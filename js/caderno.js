/* ===== Caderno virtual ===== */
const Caderno = {
  atualId: null,
  _timer: null,

  get paginas() { return Sessao.dados.caderno; },
  buscar(id) { return this.paginas.find(p => p.id === id); },

  render() {
    const busca = $('#busca-caderno').value.trim().toLowerCase();
    const textoPuro = html => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent; };
    const lista = [...this.paginas]
      .sort((a, b) => b.atualizado - a.atualizado)
      .filter(p => !busca || (p.titulo + ' ' + textoPuro(p.conteudo)).toLowerCase().includes(busca));
    $('#lista-paginas').innerHTML = lista.map(p => {
      const et = p.etapaId ? Plano.buscar(p.etapaId) : null;
      return `<li data-id="${p.id}" class="${p.id === this.atualId ? 'ativo' : ''}">
        <strong>${escapar(p.titulo || 'Sem título')}</strong>
        <small>${fmtDataHora(p.atualizado)}${et ? ' · ' + escapar(et.materia + ' – ' + et.titulo) : ''}</small></li>`;
    }).join('') || '<li style="cursor:default;color:var(--cinza)">Nenhuma página.</li>';

    const temPagina = !!this.buscar(this.atualId);
    $('#caderno-vazio').classList.toggle('oculto', temPagina);
    $('#caderno-editor').classList.toggle('oculto', !temPagina);
  },

  opcoesEtapas(sel, valor) {
    sel.innerHTML = '<option value="">— Sem vínculo com etapa —</option>' +
      Plano.materias().map(m => `<optgroup label="${escapar(m)}">${Plano.etapas.filter(e => e.materia === m)
        .map(e => `<option value="${e.id}" ${e.id === valor ? 'selected' : ''}>${escapar(e.titulo)}</option>`).join('')}</optgroup>`).join('');
  },

  abrir(id) {
    this.salvarAgora();
    this.atualId = id;
    const p = this.buscar(id);
    if (p) {
      $('#pagina-titulo').value = p.titulo;
      $('#pagina-conteudo').innerHTML = p.conteudo;
      this.opcoesEtapas($('#pagina-etapa'), p.etapaId);
      $('#pagina-salvo').textContent = '';
    }
    this.render();
  },

  nova(etapaId = '') {
    const et = etapaId ? Plano.buscar(etapaId) : null;
    const p = { id: novoId('p'), titulo: et ? `${et.materia} – ${et.titulo}` : 'Nova página', conteudo: '', etapaId, criado: Date.now(), atualizado: Date.now() };
    this.paginas.push(p);
    Sessao.salvar();
    this.abrir(p.id);
    $('#pagina-titulo').select();
  },

  agendarSalvar() {
    $('#pagina-salvo').textContent = 'digitando…';
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.salvarAgora(), 600);
  },

  salvarAgora() {
    clearTimeout(this._timer);
    const p = this.buscar(this.atualId);
    if (!p) return;
    const titulo = $('#pagina-titulo').value.trim() || 'Sem título';
    const conteudo = $('#pagina-conteudo').innerHTML;
    const etapaId = $('#pagina-etapa').value;
    if (p.titulo === titulo && p.conteudo === conteudo && p.etapaId === etapaId) return;
    Object.assign(p, { titulo, conteudo, etapaId, atualizado: Date.now() });
    Sessao.salvar();
    $('#pagina-salvo').textContent = '✔ salvo';
    this.render();
  },

  async excluir() {
    const p = this.buscar(this.atualId); if (!p) return;
    if (!(await confirmar('Excluir página', `<p>Excluir a página <b>${escapar(p.titulo)}</b> do caderno?</p>`, 'Excluir', true))) return;
    Sessao.dados.caderno = this.paginas.filter(x => x.id !== p.id);
    this.atualId = null;
    Sessao.salvar(); this.render();
  },

  // formato: 'word' ou 'pdf'; tudo: true exporta o caderno inteiro
  async exportar(formato, tudo = false) {
    this.salvarAgora();
    let paginas, nome;
    if (tudo) {
      paginas = [...this.paginas].sort((a, b) => a.criado - b.criado);
      if (!paginas.length) { toast('📓 O caderno ainda não tem páginas.'); return; }
      nome = `Caderno - ${Sessao.nome} - ${fmtData(hojeISO()).replace(/\//g, '-')}`;
    } else {
      const p = this.buscar(this.atualId); if (!p) return;
      paginas = [p]; nome = p.titulo || 'Página';
    }
    try {
      if (formato === 'word') { toast('⏳ Gerando arquivo Word…'); await Exportar.word(paginas, nome); toast('📄 Arquivo Word baixado.'); }
      else Exportar.pdf(paginas, nome);
    } catch (err) {
      console.error(err);
      toast('❌ Não foi possível exportar: ' + escapar(err.message), 5000);
    }
  },

  iniciar() {
    $('#btn-nova-pagina').onclick = () => this.nova();
    $('#lista-paginas').onclick = e => { const li = e.target.closest('li[data-id]'); if (li) this.abrir(li.dataset.id); };
    $('#busca-caderno').oninput = () => this.render();
    $('#pagina-titulo').oninput = () => this.agendarSalvar();
    $('#pagina-etapa').onchange = () => this.salvarAgora();
    $('#pagina-conteudo').addEventListener('input', () => this.agendarSalvar());
    $('#pagina-conteudo').addEventListener('paste', e => {      // cola como texto simples para não trazer estilos estranhos
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    });
    $('#ferramentas').addEventListener('mousedown', e => {
      const b = e.target.closest('button[data-cmd]'); if (!b) return;
      e.preventDefault();
      const val = b.dataset.val || null;
      if (b.dataset.cmd === 'formatBlock') {
        const atual = document.queryCommandValue('formatBlock').toLowerCase();
        document.execCommand('formatBlock', false, atual === 'h2' ? 'P' : 'H2');
      } else document.execCommand(b.dataset.cmd, false, val);
      this.agendarSalvar();
    });
    $('#btn-excluir-pagina').onclick = () => this.excluir();
    $('#btn-pagina-word').onclick = () => this.exportar('word');
    $('#btn-pagina-pdf').onclick = () => this.exportar('pdf');
    $('#btn-caderno-word').onclick = () => this.exportar('word', true);
    $('#btn-caderno-pdf').onclick = () => this.exportar('pdf', true);
    window.addEventListener('beforeunload', () => this.salvarAgora());
  },
};
