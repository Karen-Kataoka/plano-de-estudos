/* ===== Plano de estudos: etapas, status, progresso, anotações, agenda ===== */
const Plano = {
  notasAbertas: new Set(),
  filtroMateria: '',
  semanaOffset: null,
  editandoId: null,

  get p() { return Sessao.dados.plano; },
  get etapas() { return this.p.etapas; },
  materias() {
    const vistas = [];
    for (const e of this.etapas) if (!vistas.includes(e.materia)) vistas.push(e.materia);
    return vistas;
  },

  /* ---------- Progresso ---------- */
  progresso(lista = this.etapas) {
    const validas = lista.filter(e => e.status !== 'cancelado');
    const feitas = validas.filter(e => e.status === 'concluido').length;
    return { pct: validas.length ? Math.round((feitas / validas.length) * 100) : 0, feitas, total: validas.length };
  },
  contagem() {
    const c = { pendente: 0, andamento: 0, concluido: 0, cancelado: 0 };
    this.etapas.forEach(e => c[e.status]++);
    return c;
  },

  /* ---------- Renderização ---------- */
  render() {
    $('#plano-titulo').textContent = this.p.titulo || 'Meu plano';
    this.renderResumo();
    this.renderMaterias();
    this.renderLista();
    this.renderAgenda();
    this.renderHorario();
    $('#lista-materias').innerHTML = this.materias().map(m => `<option value="${escapar(m)}">`).join('');
  },

  renderResumo() {
    const { pct, feitas, total } = this.progresso();
    $('#anel-progresso').style.setProperty('--p', pct);
    $('#pct-progresso').textContent = pct + '%';
    $('#barra-progresso').style.width = pct + '%';
    const c = this.contagem();
    const exerc = this.etapas.filter(e => e.exercicio);
    const exFeitos = exerc.filter(e => e.exercicio === 'feito').length;
    $('#contadores').innerHTML = `
      <span class="contador" style="background:#e6f8ef;color:#11704a">✅ ${c.concluido} concluídas</span>
      <span class="contador" style="background:#fff3cf;color:#8a6100">🔄 ${c.andamento} em andamento</span>
      <span class="contador" style="background:#eef0f6;color:#4e5674">⏳ ${c.pendente} pendentes</span>
      <span class="contador" style="background:#fde3e3;color:#a52f2f">⛔ ${c.cancelado} canceladas</span>
      ${exerc.length ? `<span class="contador" style="background:var(--azul-claro);color:var(--azul-esc)">✍️ ${exFeitos}/${exerc.length} exercícios</span>` : ''}
      <span class="contador" style="color:var(--cinza)">${feitas} de ${total} etapas válidas</span>`;
  },

  renderMaterias() {
    $('#materias-progresso').innerHTML = this.materias().map(m => {
      const { pct, feitas, total } = this.progresso(this.etapas.filter(e => e.materia === m));
      return `<div class="mat-card ${this.filtroMateria === m ? 'selecionada' : ''}" data-materia="${escapar(m)}" style="--cor:${corMateria(m)}" title="Filtrar por ${escapar(m)}">
        <strong>${escapar(m)}</strong>
        <div class="barra"><div class="barra-preench" style="width:${pct}%"></div></div>
        <small>${pct}% · ${feitas}/${total}</small></div>`;
    }).join('');
  },

  etapaHTML(e) {
    const hoje = hojeISO();
    let prazo = '';
    if (e.status === 'concluido' && e.concluidoEm && e.fim) {
      const d = difDias(e.concluidoEm, e.fim);
      prazo = d > 0 ? `<span class="adiantada">🚀 concluída ${d} dia(s) antes</span>` : d < 0 ? `<span class="atrasada">concluída ${-d} dia(s) após o prazo</span>` : '<span class="adiantada">concluída no prazo</span>';
    } else if (e.fim && e.fim < hoje && (e.status === 'pendente' || e.status === 'andamento')) {
      prazo = `<span class="atrasada">⚠️ atrasada ${difDias(e.fim, hoje)} dia(s)</span>`;
    }
    const aberta = this.notasAbertas.has(e.id);
    return `<article class="etapa" data-id="${e.id}" data-status="${e.status}">
      <div class="etapa-cab">
        <div>
          <div class="etapa-titulo">${escapar(e.titulo)} <span class="tag-materia" style="--cor:${corMateria(e.materia)}">${escapar(e.materia)}</span></div>
          ${e.descricao ? `<p class="etapa-desc">${escapar(e.descricao)}</p>` : ''}
          <div class="etapa-meta">
            <span>📅 ${fmtData(e.inicio)} → ${fmtData(e.fim)}</span>
            ${e.horas ? `<span>⏱️ ${String(e.horas).replace('.', ',')} h</span>` : ''}
            ${e.status === 'concluido' && e.concluidoEm ? `<span>🏁 ${fmtData(e.concluidoEm)}</span>` : ''}
            ${prazo}
          </div>
        </div>
        <div class="etapa-ferr">
          <button class="btn-icone ${e.notas ? 'com-nota' : ''}" data-acao="notas" title="Anotações">📝</button>
          <button class="btn-icone" data-acao="editar" title="Editar etapa">✏️</button>
          <button class="btn-icone" data-acao="simulado" title="Gerar simulado desta etapa">🎯</button>
          <button class="btn-icone" data-acao="excluir" title="Excluir etapa">🗑️</button>
        </div>
      </div>
      <div class="etapa-linha">
        <div class="status-btns">
          ${Object.entries(STATUS).map(([k, s]) => `<button class="st ${k} ${e.status === k ? 'ativo' : ''}" data-status="${k}">${s.icone} ${s.rotulo}</button>`).join('')}
        </div>
        ${e.exercicio ? `<label class="exercicio ${e.exercicio === 'feito' ? 'feito' : ''}"><input type="checkbox" data-acao="exercicio" ${e.exercicio === 'feito' ? 'checked' : ''}> Exercício ${e.exercicio === 'feito' ? 'feito' : 'pendente'}</label>` : ''}
      </div>
      ${aberta ? `<div class="notas">
        <textarea data-acao="nota" placeholder="Escreva aqui suas anotações desta etapa…">${escapar(e.notas || '')}</textarea>
        <small data-salvo>${e.notasEm ? 'Salvo em ' + fmtDataHora(e.notasEm) : 'As anotações são salvas automaticamente.'}</small>
      </div>` : ''}
    </article>`;
  },

  renderLista() {
    const st = $('#filtro-status').value;
    const busca = $('#busca-etapa').value.trim().toLowerCase();
    const lista = this.etapas.filter(e =>
      (!st || e.status === st) &&
      (!this.filtroMateria || e.materia === this.filtroMateria) &&
      (!busca || [e.titulo, e.materia, e.descricao, e.notas].join(' ').toLowerCase().includes(busca)));
    const alvo = $('#lista-etapas');
    if (!this.etapas.length) { alvo.innerHTML = '<div class="vazio">Nenhuma etapa cadastrada. Clique em <b>➕ Nova etapa</b>, importe uma planilha ou carregue o roteiro padrão.</div>'; return; }
    if (!lista.length) { alvo.innerHTML = '<div class="vazio">Nenhuma etapa encontrada com esses filtros.</div>'; return; }
    const grupos = {};
    lista.forEach(e => (grupos[e.materia] ||= []).push(e));
    alvo.innerHTML = Object.entries(grupos).map(([m, es]) => {
      const { pct } = this.progresso(this.etapas.filter(e => e.materia === m));
      return `<div class="grupo-fase"><h3 style="--cor:${corMateria(m)}"><span class="bolinha"></span>${escapar(m)} <small>${pct}% concluído</small></h3>${es.map(e => this.etapaHTML(e)).join('')}</div>`;
    }).join('');
  },

  atualizarEtapaDOM(id) {
    const el = $(`.etapa[data-id="${id}"]`);
    const e = this.buscar(id);
    if (el && e) el.outerHTML = this.etapaHTML(e);
    this.renderResumo(); this.renderMaterias(); this.renderAgenda();
  },

  /* ---------- Ações ---------- */
  buscar(id) { return this.etapas.find(e => e.id === id); },

  async mudarStatus(id, status) {
    const e = this.buscar(id);
    if (!e || e.status === status) return;
    const antes = e.status;
    e.status = status;
    if (status === 'concluido') e.concluidoEm = hojeISO(); else delete e.concluidoEm;
    if (status === 'andamento' && !e.iniciadoEm) e.iniciadoEm = hojeISO();
    Sessao.salvar();
    this.atualizarEtapaDOM(id);
    const { pct, feitas, total } = this.progresso();
    toast(`${STATUS[status].icone} "${escapar(e.titulo)}" → ${STATUS[status].rotulo}<br>📊 Progresso: <b>${pct}% concluído</b> (${feitas} de ${total})`, 3500);

    // concluiu antes do prazo: oferece antecipar as próximas etapas da mesma matéria
    if (status === 'concluido' && antes !== 'concluido' && e.fim && e.concluidoEm < e.fim) {
      const ganho = difDias(e.concluidoEm, e.fim);
      const proximas = this.etapas.filter(x => x.materia === e.materia && x.id !== e.id && (x.status === 'pendente' || x.status === 'andamento') && x.inicio && x.inicio > e.concluidoEm);
      if (!proximas.length) return;
      const r = await dialogo({
        titulo: '🚀 Você concluiu antes do prazo!',
        html: `<p>"${escapar(e.titulo)}" estava prevista para terminar em <b>${fmtData(e.fim)}</b> e foi concluída <b>${ganho} dia(s) antes</b>.</p>
          <p>Quer ajustar as próximas ${proximas.length} etapa(s) de <b>${escapar(e.materia)}</b>?</p>`,
        botoes: [
          { rotulo: 'Manter datas', valor: 'manter' },
          { rotulo: 'Editar esta etapa', valor: 'editar', classe: 'btn-secundario' },
          { rotulo: `Antecipar ${ganho} dia(s)`, valor: 'antecipar', classe: 'btn-primario' },
        ],
      });
      if (r === 'antecipar') {
        proximas.forEach(x => {
          x.inicio = somaDias(x.inicio, -ganho);
          if (x.fim) x.fim = somaDias(x.fim, -ganho);
          if (x.inicio < e.concluidoEm) x.inicio = e.concluidoEm;
          if (x.fim && x.fim < x.inicio) x.fim = x.inicio;
        });
        e.fim = e.concluidoEm;
        Sessao.salvar(); this.render();
        toast(`📅 ${proximas.length} etapa(s) antecipadas em ${ganho} dia(s).`);
      } else if (r === 'editar') this.abrirEdicao(e.id);
    }
  },

  alternarExercicio(id, feito) {
    const e = this.buscar(id);
    e.exercicio = feito ? 'feito' : 'pendente';
    Sessao.salvar(); this.atualizarEtapaDOM(id);
    toast(feito ? '✍️ Exercício marcado como feito!' : 'Exercício voltou para pendente.');
  },

  alternarNotas(id) {
    if (this.notasAbertas.has(id)) this.notasAbertas.delete(id); else this.notasAbertas.add(id);
    this.atualizarEtapaDOM(id);
    if (this.notasAbertas.has(id)) $(`.etapa[data-id="${id}"] textarea`)?.focus();
  },

  _timerNota: null,
  salvarNota(id, texto, el) {
    clearTimeout(this._timerNota);
    this._timerNota = setTimeout(() => {
      const e = this.buscar(id);
      e.notas = texto; e.notasEm = Date.now();
      Sessao.salvar();
      const card = el.closest('.etapa');
      card.querySelector('[data-salvo]').textContent = '✔ Salvo em ' + fmtDataHora(e.notasEm);
      card.querySelector('[data-acao="notas"]').classList.toggle('com-nota', !!texto.trim());
    }, 500);
  },

  abrirEdicao(id = null) {
    this.editandoId = id;
    const e = id ? this.buscar(id) : null;
    $('#modal-etapa-titulo').textContent = e ? 'Editar etapa' : 'Nova etapa';
    $('#et-materia').value = e?.materia || this.filtroMateria || '';
    $('#et-titulo').value = e?.titulo || '';
    $('#et-desc').value = e?.descricao || '';
    $('#et-inicio').value = e?.inicio || hojeISO();
    $('#et-fim').value = e?.fim || '';
    $('#et-horas').value = e?.horas ?? '';
    $('#et-status').value = e?.status || 'pendente';
    $('#et-exercicio').value = e?.exercicio || '';
    $('#modal-etapa').classList.remove('oculto');
    $('#et-titulo').focus();
  },

  salvarEdicao() {
    const dados = {
      materia: $('#et-materia').value.trim() || 'Geral',
      titulo: $('#et-titulo').value.trim(),
      descricao: $('#et-desc').value.trim(),
      inicio: $('#et-inicio').value,
      fim: $('#et-fim').value,
      horas: $('#et-horas').value ? Number($('#et-horas').value) : null,
      status: $('#et-status').value,
      exercicio: $('#et-exercicio').value || null,
    };
    if (dados.fim && dados.inicio && dados.fim < dados.inicio) { toast('⚠️ O término não pode ser antes do início.'); return false; }
    let e;
    if (this.editandoId) {
      e = this.buscar(this.editandoId);
      const statusAntes = e.status;
      Object.assign(e, dados);
      if (dados.status === 'concluido' && statusAntes !== 'concluido') e.concluidoEm = hojeISO();
      if (dados.status !== 'concluido') delete e.concluidoEm;
    } else {
      e = { id: novoId('e'), notas: '', ...dados };
      if (e.status === 'concluido') e.concluidoEm = hojeISO();
      // insere após a última etapa da mesma matéria, para manter o agrupamento
      const ult = this.etapas.map(x => x.materia).lastIndexOf(e.materia);
      if (ult >= 0) this.etapas.splice(ult + 1, 0, e); else this.etapas.push(e);
    }
    Sessao.salvar();
    $('#modal-etapa').classList.add('oculto');
    this.render();
    const { pct } = this.progresso();
    toast(`💾 Etapa salva. Progresso: <b>${pct}% concluído</b>`);
    return true;
  },

  async excluir(id) {
    const e = this.buscar(id);
    if (!(await confirmar('Excluir etapa', `<p>Excluir <b>${escapar(e.titulo)}</b> (${escapar(e.materia)})? As anotações dela também serão apagadas.</p>`, 'Excluir', true))) return;
    this.p.etapas = this.etapas.filter(x => x.id !== id);
    Sessao.salvar(); this.render();
    toast('🗑️ Etapa excluída.');
  },

  async renomear() {
    const t = await pedirTexto('Renomear plano', this.p.titulo, 'Nome do plano');
    if (t) { this.p.titulo = t; Sessao.salvar(); this.render(); }
  },

  async carregarPadrao() {
    const ok = await confirmar('Carregar roteiro padrão',
      '<p>Isso substitui suas etapas e a agenda pelo roteiro da planilha <b>Planejamento_Estudos 2027</b> (59 etapas, 14/12/2026 a 28/02/2027).</p><p>Status e anotações atuais serão perdidos. Seu caderno e simulados são mantidos.</p>', 'Substituir', true);
    if (!ok) return;
    const base = dadosIniciais().plano;
    Sessao.dados.plano = base;
    this.filtroMateria = ''; this.semanaOffset = null;
    Sessao.salvar(); this.render();
    toast('📋 Roteiro padrão carregado.');
  },

  /* ---------- Importação de Excel ---------- */
  async importarExcel(arquivo) {
    try {
      toast('⏳ Lendo planilha…');
      await carregarScript('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');
      const wb = XLSX.read(await lerArquivo(arquivo), { type: 'array', cellDates: true });
      const { etapas, cronograma } = this.interpretarPlanilha(wb);
      if (!etapas.length) {
        await dialogo({ titulo: 'Planilha não reconhecida', html: `<p>Não encontrei uma tabela de etapas. A planilha precisa de uma linha de cabeçalho com pelo menos as colunas:</p>
          <ul><li><b>Matéria</b> (ou Curso, Disciplina)</li><li><b>Módulo</b> (ou Aula, Etapa, Tema)</li></ul>
          <p>Opcionais: <b>Início</b>, <b>Conclusão/Término</b>, <b>Status</b>, <b>Exercício</b>, <b>Descrição</b>, <b>Horas</b>.</p>` });
        return;
      }
      const r = await dialogo({
        titulo: '📥 Importar planilha',
        html: `<p>Encontrei <b>${etapas.length} etapas</b>${cronograma.length ? ` e <b>${cronograma.length} sessões de agenda</b>` : ''} em "${escapar(arquivo.name)}".</p><p>Como deseja importar?</p>`,
        botoes: [
          { rotulo: 'Cancelar', valor: null },
          { rotulo: 'Adicionar às atuais', valor: 'adicionar', classe: 'btn-secundario' },
          { rotulo: 'Substituir plano', valor: 'substituir', classe: 'btn-primario' },
        ],
      });
      if (!r) return;
      if (r === 'substituir') {
        this.p.etapas = etapas;
        this.p.titulo = arquivo.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ');
        if (cronograma.length) this.p.cronograma = cronograma;
      } else {
        this.p.etapas.push(...etapas);
        if (cronograma.length) this.p.cronograma.push(...cronograma);
      }
      this.filtroMateria = ''; this.semanaOffset = null;
      Sessao.salvar(); this.render();
      toast(`✅ ${etapas.length} etapas importadas.`);
    } catch (err) {
      console.error(err);
      toast('❌ Erro ao importar: ' + escapar(err.message), 5000);
    }
  },

  interpretarPlanilha(wb) {
    const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const paraISO = v => {
      if (v instanceof Date) return isoLocal(new Date(v.getTime() + 12 * 3600000));
      if (typeof v === 'number' && v > 20000) return new Date((v - 25569) * 86400000).toISOString().slice(0, 10);
      const m = String(v ?? '').match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
      if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      const m2 = String(v ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m2 ? m2[0] : '';
    };
    const paraStatus = v => {
      const s = norm(v);
      if (s.startsWith('conclu') || s === 'feito' || s === 'ok') return 'concluido';
      if (s.includes('andamento') || s.startsWith('fazendo') || s.startsWith('iniciado')) return 'andamento';
      if (s.startsWith('cancel')) return 'cancelado';
      return 'pendente';
    };
    const COL = {
      materia: /^(materia|curso|disciplina|fase|materia \/ curso|materia\/curso)$/,
      atividade: /^materia \/ atividade$|^atividade$/,
      titulo: /^(modulo|aula|etapa|tema|titulo|assunto|topico)$/,
      inicio: /^(inicio|inicio previsto|data|data prevista|data de inicio)$/,
      fim: /^(fim|termino|termino previsto|conclusao|conclusao prevista|prazo)/,
      status: /^status/,
      exercicio: /^exercicio/,
      descricao: /^(descricao|conteudo|observac)/,
      horas: /^(horas|carga horaria|carga)/,
      horario: /^horario$/, bloco: /^bloco$/, dia: /^dia$/, tipo: /^tipo$/, semana: /^semana$/,
    };
    const etapas = [], cronograma = [];
    for (const nome of wb.SheetNames) {
      const linhas = XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: '' });
      let mapa = null, modo = null;
      for (const linha of linhas) {
        const cel = linha.map(norm);
        const vazio = cel.every(c => !c);
        // detecta linha de cabeçalho
        const m = {};
        cel.forEach((c, i) => { for (const [k, re] of Object.entries(COL)) if (m[k] === undefined && re.test(c)) m[k] = i; });
        if (m.horario !== undefined && (m.atividade !== undefined || m.materia !== undefined) && m.descricao !== undefined) { mapa = m; modo = 'agenda'; continue; }
        if (m.materia !== undefined && m.titulo !== undefined) { mapa = m; modo = 'etapas'; continue; }
        if (vazio) { mapa = null; continue; }
        if (!mapa) continue;
        const v = k => (mapa[k] !== undefined ? linha[mapa[k]] : '');
        if (modo === 'etapas') {
          const titulo = String(v('titulo')).trim();
          if (!titulo) continue;
          const ex = norm(v('exercicio'));
          etapas.push({
            id: novoId('e'), materia: String(v('materia')).trim() || 'Geral', titulo,
            descricao: String(v('descricao') || '').trim(),
            inicio: paraISO(v('inicio')), fim: paraISO(v('fim')) || paraISO(v('inicio')),
            horas: Number(v('horas')) || null,
            status: paraStatus(v('status')),
            exercicio: mapa.exercicio !== undefined ? (ex.startsWith('feito') || ex.startsWith('conclu') ? 'feito' : 'pendente') : null,
            notas: '',
          });
        } else {
          const data = paraISO(v('inicio'));
          if (!data) continue;
          cronograma.push({
            semana: Number(v('semana')) || null, data, dia: String(v('dia')), horario: String(v('horario')), bloco: String(v('bloco')),
            materia: String(v('atividade') || v('materia')), conteudo: String(v('descricao')), tipo: String(v('tipo')),
          });
        }
      }
    }
    return { etapas, cronograma };
  },

  /* ---------- Agenda semanal ---------- */
  segundaDe(iso) { const d = parseISO(iso); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return isoLocal(d); },
  semanaBase() {
    const datas = this.p.cronograma.map(s => s.data).sort();
    const hoje = hojeISO();
    if (!datas.length) return this.segundaDe(hoje);
    if (hoje < datas[0]) return this.segundaDe(datas[0]);
    if (hoje > datas[datas.length - 1]) return this.segundaDe(datas[datas.length - 1]);
    return this.segundaDe(hoje);
  },
  etapaDaSessao(s) {
    let titulo = null;
    const mod = s.conteudo.match(/^(M[óo]dulo \d+)/i);
    const aula = s.conteudo.match(/^Aulas? (\d+)/i);
    if (mod) titulo = mod[1]; else if (aula) titulo = 'Aula ' + aula[1];
    if (!titulo) return null;
    return this.etapas.find(e => e.materia === s.materia && e.titulo.toLowerCase() === titulo.toLowerCase()) || null;
  },
  renderAgenda() {
    if (this.semanaOffset === null) this.semanaOffset = 0;
    const seg = somaDias(this.semanaBase(), this.semanaOffset * 7);
    const sab = somaDias(seg, 5);
    $('#agenda-titulo').textContent = `Semana de ${fmtData(seg)} a ${fmtData(sab)}`;
    const nomes = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const hoje = hojeISO();
    let html = '';
    for (let i = 0; i < 6; i++) {
      const dia = somaDias(seg, i);
      const sessoes = this.p.cronograma.filter(s => s.data === dia);
      html += `<div class="agenda-dia ${dia === hoje ? 'hoje' : ''}"><h4>${nomes[i]} <small>${fmtData(dia).slice(0, 5)}</small></h4>`;
      if (!sessoes.length) html += '<small style="color:var(--cinza)">Sem atividades</small>';
      for (const s of sessoes) {
        const et = this.etapaDaSessao(s);
        const cls = /pausa/i.test(s.tipo) ? 'pausa' : /feriado/i.test(s.tipo) ? 'feriado' : '';
        html += `<div class="sessao ${cls}" style="--cor:${corMateria(s.materia)}" ${et ? `data-etapa="${et.id}" title="Ver etapa ${escapar(et.titulo)}"` : ''}>
          ${et ? `<span class="st-mini" title="${STATUS[et.status].rotulo}">${STATUS[et.status].icone}</span>` : ''}
          <span class="hora">${escapar(s.horario)}</span><b>${escapar(s.materia)}</b>${escapar(s.conteudo)}</div>`;
      }
      html += '</div>';
    }
    $('#agenda').innerHTML = html;
  },
  irParaEtapa(id) {
    this.trocarVista('etapas');
    $('#filtro-status').value = ''; $('#busca-etapa').value = ''; this.filtroMateria = '';
    this.renderMaterias(); this.renderLista();
    const el = $(`.etapa[data-id="${id}"]`);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('destaque'); }
  },

  renderHorario() {
    $('#tabela-horario').innerHTML = (this.p.horario || []).map(([h, a]) => `<tr><td>${escapar(h)}</td><td>${escapar(a)}</td></tr>`).join('') || '<tr><td>—</td><td>Sem horário cadastrado</td></tr>';
    $('#lista-premissas').innerHTML = (this.p.premissas || []).map(p => `<li>${escapar(p)}</li>`).join('') || '<li>Sem premissas cadastradas.</li>';
  },

  trocarVista(v) {
    $$('#subabas-plano .subaba').forEach(b => b.classList.toggle('ativa', b.dataset.vista === v));
    ['etapas', 'agenda', 'horario'].forEach(x => $('#vista-' + x).classList.toggle('oculto', x !== v));
  },

  /* ---------- Eventos ---------- */
  iniciar() {
    $('#lista-etapas').addEventListener('click', e => {
      const card = e.target.closest('.etapa'); if (!card) return;
      const id = card.dataset.id;
      const st = e.target.closest('.st');
      if (st) return this.mudarStatus(id, st.dataset.status);
      const acao = e.target.closest('[data-acao]')?.dataset.acao;
      if (acao === 'notas') this.alternarNotas(id);
      else if (acao === 'editar') this.abrirEdicao(id);
      else if (acao === 'excluir') this.excluir(id);
      else if (acao === 'simulado') Simulado.paraEtapa(id);
    });
    $('#lista-etapas').addEventListener('change', e => {
      if (e.target.dataset.acao === 'exercicio') this.alternarExercicio(e.target.closest('.etapa').dataset.id, e.target.checked);
    });
    $('#lista-etapas').addEventListener('input', e => {
      if (e.target.dataset.acao === 'nota') this.salvarNota(e.target.closest('.etapa').dataset.id, e.target.value, e.target);
    });
    $('#materias-progresso').addEventListener('click', e => {
      const c = e.target.closest('.mat-card'); if (!c) return;
      this.filtroMateria = this.filtroMateria === c.dataset.materia ? '' : c.dataset.materia;
      this.trocarVista('etapas'); this.renderMaterias(); this.renderLista();
    });
    $('#subabas-plano').addEventListener('click', e => { const b = e.target.closest('.subaba'); if (b) this.trocarVista(b.dataset.vista); });
    $('#agenda').addEventListener('click', e => { const s = e.target.closest('[data-etapa]'); if (s) this.irParaEtapa(s.dataset.etapa); });
    $('#agenda-ant').onclick = () => { this.semanaOffset--; this.renderAgenda(); };
    $('#agenda-prox').onclick = () => { this.semanaOffset++; this.renderAgenda(); };
    $('#agenda-hoje').onclick = () => { this.semanaOffset = 0; this.renderAgenda(); };
    $('#filtro-status').onchange = () => this.renderLista();
    $('#busca-etapa').oninput = () => this.renderLista();
    $('#btn-nova-etapa').onclick = () => this.abrirEdicao();
    $('#btn-renomear-plano').onclick = () => this.renomear();
    $('#btn-roteiro-padrao').onclick = () => this.carregarPadrao();
    $('#input-excel').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) this.importarExcel(f); };
    $('#form-etapa').onsubmit = e => { e.preventDefault(); this.salvarEdicao(); };
    $('#et-cancelar').onclick = () => $('#modal-etapa').classList.add('oculto');
    $('#modal-etapa').onclick = e => { if (e.target.id === 'modal-etapa') $('#modal-etapa').classList.add('oculto'); };
  },
};
